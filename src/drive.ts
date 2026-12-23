// Only this configuration goes into IndexedDB. A token belongs to the current tab.
export type DriveSettings = {
  clientId: string
  account: string
  email?: string
  deviceId: string
  progressSynced?: string
  packsSynced?: string
}

const scope = 'https://www.googleapis.com/auth/drive.appdata'
const api = 'https://www.googleapis.com/drive/v3'
export const validClientId = (id: string) => /^[\w-]+\.apps\.googleusercontent\.com$/.test(id)
type Token = { access_token: string; expires_in: number; scope: string; error?: string }
type GoogleOAuth = {
  initTokenClient(config: {
    client_id: string
    scope: string
    include_granted_scopes: boolean
    callback: (response: Token) => void
    error_callback: (error: { type: string }) => void
  }): { requestAccessToken(): void }
}

let loading: Promise<GoogleOAuth> | undefined
function loadOAuth() {
  // Keep the offline app independent of Google until the learner requests access.
  if (!loading) {
    loading = new Promise<GoogleOAuth>((resolve, reject) => {
      const script = document.createElement('script')
      const fail = () => {
        clearTimeout(timer)
        script.remove()
        loading = undefined
        reject(Error('Couldn’t load Google sign-in. Check your connection and try again.'))
      }
      const timer = setTimeout(fail, 15000)
      script.src = 'https://accounts.google.com/gsi/client'
      script.onload = () => {
        clearTimeout(timer)
        const oauth = (window as Window & { google?: { accounts?: { oauth2?: GoogleOAuth } } }).google
          ?.accounts?.oauth2
        if (oauth) resolve(oauth)
        else fail()
      }
      script.onerror = fail
      document.head.append(script)
    })
  }
  return loading
}

async function authorize(clientId: string, signal: AbortSignal) {
  if (!validClientId(clientId)) throw Error('Enter a Google Web application client ID.')
  const oauth = await loadOAuth()
  signal.throwIfAborted()
  return new Promise<Token>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Google sign-in timed out. Try again.')), 120000)
    const fail = (message: string) => {
      clearTimeout(timer)
      reject(Error(message))
    }
    try {
      oauth
        .initTokenClient({
          client_id: clientId,
          scope,
          include_granted_scopes: false,
          callback(response) {
            clearTimeout(timer)
            if (response.error || !response.access_token || !response.scope?.split(' ').includes(scope))
              fail('Google Drive access wasn’t granted. Check the client ID and permissions.')
            else resolve(response)
          },
          error_callback(error) {
            fail(
              error.type === 'popup_closed'
                ? 'Google sign-in was canceled.'
                : 'Couldn’t open Google sign-in. Allow pop-ups for this site and try again.',
            )
          },
        })
        .requestAccessToken()
    } catch {
      fail('Couldn’t start Google sign-in. Check your client ID and try again.')
    }
  })
}

let session: { clientId: string; account: string; token: string; expires: number } | undefined
export function forgetToken() {
  session = undefined
}

async function request(token: string, signal: AbortSignal, url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: { ...init?.headers, Authorization: 'Bearer ' + token },
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
  }).catch(() => {
    throw Error('Couldn’t reach Google Drive. Check your connection and try again.')
  })
  if (response.status === 401) {
    forgetToken()
    throw Error('Google sign-in expired. Try again to sign in.')
  }
  if (response.status === 403)
    throw Error('Drive denied access. Check that the Google Drive API is enabled and access is allowed.')
  if (!response.ok) throw Error(`Google Drive returned error ${response.status}. Try again later.`)
  return response
}

async function signIn(clientId: string, signal: AbortSignal, expectedAccount?: string) {
  const { access_token: token, expires_in } = await authorize(clientId, signal)
  signal.throwIfAborted()
  const expires = Date.now() + (Number(expires_in) - 60) * 1000
  const response = await request(token, signal, api + '/about?fields=user(permissionId,emailAddress)')
  const { user } = await response.json()
  signal.throwIfAborted()
  if (typeof user?.permissionId !== 'string' || !user.permissionId)
    throw Error('Couldn’t identify the Google Drive account.')
  if (expectedAccount && user.permissionId !== expectedAccount)
    throw Error('Different Google account selected. Sign in with the account linked in Options.')
  session = { clientId, account: user.permissionId, token, expires }
  return { ...session, email: user.emailAddress as string | undefined }
}

export async function connectDrive(clientId: string, signal: AbortSignal): Promise<DriveSettings> {
  const { account, email } = await signIn(clientId, signal)
  return { clientId, account, email, deviceId: crypto.randomUUID() }
}

export type DriveFile = { id: string; name: string; size: string; version: string }
export type Drive = {
  list(prefix: string): Promise<DriveFile[]>
  read(file: DriveFile): Promise<unknown>
  write(name: string, data: unknown, existing?: DriveFile): Promise<void>
}

const limit = 20 * 1024 * 1024
export async function openDrive(
  settings: DriveSettings,
  signal: AbortSignal,
  checkLocal: () => Promise<void>,
): Promise<Drive> {
  const { clientId, account } = settings
  const { token } =
    session &&
    session.clientId === clientId &&
    session.account === account &&
    Date.now() < session.expires
      ? session
      : await signIn(clientId, signal, account)
  const send = (url: string, init?: RequestInit) => request(token, signal, url, init)
  await checkLocal()
  return {
    async list(prefix) {
      const params = new URLSearchParams({
        spaces: 'appDataFolder',
        q: `trashed = false and name contains '${prefix}'`,
        fields: 'nextPageToken,incompleteSearch,files(id,name,size,version)',
      })
      const files: DriveFile[] = []
      for (;;) {
        const page = await (await send(api + '/files?' + params)).json()
        if (page.incompleteSearch || !Array.isArray(page.files))
          throw Error('Google Drive returned an incomplete file list. Try again.')
        files.push(...page.files)
        if (!page.nextPageToken) return files.sort((a, b) => a.id.localeCompare(b.id))
        params.set('pageToken', page.nextPageToken)
      }
    },
    async read(file) {
      if (Number(file.size) > limit) throw Error('A sync file exceeds 20 MB.')
      const response = await send(api + '/files/' + encodeURIComponent(file.id) + '?alt=media')
      return response.json().catch(() => {
        throw Error('Couldn’t read a sync file in Google Drive.')
      })
    },
    async write(name, data, existing) {
      const body = JSON.stringify(data)
      if (new Blob([body]).size > limit) throw Error('A sync file exceeds 20 MB.')
      const path = existing ? '/' + encodeURIComponent(existing.id) : ''
      const url = 'https://www.googleapis.com/upload/drive/v3/files' + path + '?uploadType=resumable'
      const metadata = existing ? {} : { name, parents: ['appDataFolder'], mimeType: 'application/json' }
      const response = await send(url, {
        method: existing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Upload-Content-Type': 'application/json' },
        body: JSON.stringify(metadata),
      })
      const location = response.headers.get('Location')
      if (!location?.startsWith('https://www.googleapis.com/upload/drive/'))
        throw Error('Google Drive couldn’t start the upload. Try again.')
      await checkLocal()
      await send(location, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body })
    },
  }
}

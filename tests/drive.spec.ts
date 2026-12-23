import { expect, test, type Page } from '@playwright/test'
import { starter, placement } from '../src/content'
import manifest from '../package.json' with { type: 'json' }

const clientId = '123-example.apps.googleusercontent.com'
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
const sync = (page: Page) => page.getByRole('button', { name: 'Sync progression' })

// Use the browser's real storage and HTTP client, with isolated stand-ins for Google.
function fakeGoogle() {
  const files = new Map<string, { name: string; version: number; contents: string }>()
  const uploads = new Map<string, string>()
  const calls: string[] = []
  let account = 'user1'
  async function setup(page: Page) {
    await page.route('https://accounts.google.com/gsi/client', (route) => {
      calls.push('load')
      return route.fulfill({
        contentType: 'text/javascript',
        body: `window.google = { accounts: { oauth2: { initTokenClient(config) {
          return { requestAccessToken() {
            if (config.client_id === 'cancel.apps.googleusercontent.com')
              return config.error_callback({type:'popup_closed'})
            if (config.client_id !== '${clientId}' || config.include_granted_scopes ||
                config.scope !== 'https://www.googleapis.com/auth/drive.appdata')
              return config.callback({error:'invalid_scope'})
            config.callback({access_token:'test-token',scope:config.scope,expires_in:3600})
          } }
        } } } }`,
      })
    })
    await page.route('https://www.googleapis.com/**', async (route) => {
      const request = route.request()
      const { pathname, searchParams } = new URL(request.url())
      calls.push(pathname)
      expect(request.headers().authorization).toBe('Bearer test-token')
      if (pathname === '/drive/v3/about')
        return route.fulfill({
          json: { user: { permissionId: account, emailAddress: 'tutor@example.org' } },
        })
      if (pathname === '/drive/v3/files') {
        expect(searchParams.get('spaces')).toBe('appDataFolder')
        const prefix = searchParams.get('q')!.split("'")[1]
        const rows = [...files]
          .filter(([, file]) => file.name.startsWith(prefix))
          .map(([id, file]) => ({
            id,
            name: file.name,
            size: String(file.contents.length),
            version: String(file.version),
          }))
        if (rows.length > 1 && !searchParams.has('pageToken'))
          return route.fulfill({ json: { files: rows.slice(0, 1), nextPageToken: 'next' } })
        return route.fulfill({ json: { files: searchParams.has('pageToken') ? rows.slice(1) : rows } })
      }
      const key = pathname.split('/').pop()!
      if (request.method() === 'GET') {
        expect(searchParams.get('alt')).toBe('media')
        return route.fulfill({ contentType: 'application/json', body: files.get(key)!.contents })
      }
      if (request.method() === 'PUT') {
        const contents = request.postData()!
        expect(contents).not.toMatch(/test-token|apps.googleusercontent|tutor@example|deviceId/)
        files.set(key, {
          name: uploads.get(key)!,
          version: (files.get(key)?.version ?? 0) + 1,
          contents,
        })
        return route.fulfill({ json: { id: key } })
      }
      expect(searchParams.get('uploadType')).toBe('resumable')
      const creating = request.method() === 'POST'
      const id = creating ? String(files.size) : key
      if (creating) expect(request.postDataJSON().parents).toEqual(['appDataFolder'])
      uploads.set(id, creating ? request.postDataJSON().name : files.get(id)!.name)
      return route.fulfill({
        headers: {
          Location: 'https://www.googleapis.com/upload/drive/v3/files/' + id,
          'Access-Control-Expose-Headers': 'Location',
        },
      })
    })
    await page.goto('./')
    await expect(page.getByText('Offline ready')).toBeVisible()
    await expect(page.locator('.version')).toHaveText('v' + manifest.version)
    await page.evaluate(() => document.fonts.ready)
  }
  return {
    setup,
    calls,
    files,
    changeAccount: () => {
      account = 'user2'
    },
  }
}

async function connect(page: Page) {
  await click(page, 'Options')
  await page.getByLabel('Google API Client ID').fill(clientId)
  await click(page, 'Connect')
  await expect(page.getByText('Connected as tutor@example.org')).toBeVisible()
}

test('local settings, explicit authorization, offline use and account mismatch', async ({
  page,
  context,
}, info) => {
  const google = fakeGoogle()
  await google.setup(page)
  await click(page, 'Progress')
  await expect(sync(page)).toHaveCount(0)
  await click(page, 'Options')
  await expect(page.getByRole('heading', { name: 'Progress and packs synchronization' })).toBeVisible()
  for (const width of [320, 390, 768, 940, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await page.screenshot({ path: info.outputPath('options-' + width + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  const input = page.getByLabel('Google API Client ID')
  await input.fill('invalid')
  await expect(page.getByRole('button', { name: 'Connect', exact: true })).toBeDisabled()
  expect(google.calls).toEqual([])
  await input.fill('cancel.apps.googleusercontent.com')
  await click(page, 'Connect')
  await expect(page.getByRole('alert')).toContainText('canceled')
  await connect(page)
  expect(google.calls).toEqual(['load', '/drive/v3/about'])
  await page.screenshot({ path: info.outputPath('connected.png') })
  await context.setOffline(true)
  await page.reload()
  await click(page, 'Options')
  await expect(input).toHaveValue(clientId)
  await click(page, 'Progress')
  await expect(sync(page)).toBeDisabled()
  await context.setOffline(false)
  google.changeAccount()
  await sync(page).click()
  await expect(page.getByRole('alert')).toContainText('Different Google account')
  expect(google.calls).toEqual(['load', '/drive/v3/about', 'load', '/drive/v3/about'])
  await click(page, 'Options')
  await click(page, 'Disconnect')
  await expect(input).toHaveValue('')
  await page.reload()
  await click(page, 'Progress')
  await expect(sync(page)).toHaveCount(0)
  await click(page, 'Library')
  await expect(page.getByRole('button', { name: 'Sync packs' })).toHaveCount(0)
})

async function install(page: Page, title: string) {
  await click(page, 'Library')
  await page.locator('input[type=file]').setInputFiles({
    name: 'example.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        ...starter,
        id: 'travel',
        version: 1,
        title,
        items: [
          { ...placement[0], note: title === 'Travel' ? 'Read き as ki.' : 'Remember the reading ki.' },
        ],
      }),
    ),
  })
  await click(page, 'Install pack')
  await expect(page.getByText(title + ' installed.')).toBeVisible()
}

test('a rejected token prompts a fresh sign-in on retry without losing practice', async ({ page }) => {
  const google = fakeGoogle()
  await google.setup(page)
  await connect(page)
  await click(page, 'Study')
  await click(page, 'Start assessment')
  await click(page, 'ki')
  await click(page, 'Next')
  await click(page, 'Progress')
  await page.route(
    'https://www.googleapis.com/drive/v3/files?*',
    (route) => route.fulfill({ status: 401, json: {} }),
    { times: 1 },
  )
  await sync(page).click()
  await expect(page.getByRole('alert')).toContainText('sign-in expired')
  await expect(page.getByText('Reading · 1/1 independent')).toBeVisible()
  expect(google.files.size).toBe(0)
  await sync(page).click()
  await expect(page.getByText('Progress synced.')).toBeVisible()
  expect(google.calls.filter((path) => path === '/drive/v3/about')).toHaveLength(2)
  expect(google.files.size).toBe(1)
  const saved = await page.context().storageState({ indexedDB: true })
  expect(JSON.stringify(saved)).not.toContain('test-token')
})

test('two browsers exchange progress and sync packs separately with explicit conflict resolution', async ({
  page,
  browser,
  baseURL,
}, info) => {
  const google = fakeGoogle()
  const desktop = await browser.newPage({ baseURL, viewport: { width: 1280, height: 880 } })
  try {
    for (const p of [page, desktop]) {
      await google.setup(p)
      await connect(p)
    }
    await click(page, 'Study')
    await click(page, 'Start assessment')
    await click(page, 'ki')
    await click(page, 'Next')
    await install(page, 'Travel')
    await click(page, 'Progress')
    await sync(page).click()
    await expect(page.getByText('Progress synced.')).toBeVisible()
    await page.screenshot({ path: info.outputPath('progress-sync.png') })
    expect(google.files.size).toBe(1)
    expect(google.files.get('0')!.contents).not.toContain('Travel')
    await click(desktop, 'Progress')
    await sync(desktop).click()
    await expect(desktop.getByText('Reading · 1/1 independent')).toBeVisible()
    await sync(page).click()
    await expect(page.getByText('Progress synced.')).toBeVisible()
    expect(google.calls).toContain('/drive/v3/files/1')
    await click(desktop, 'Library')
    await expect(desktop.locator('.pack').getByText('Travel', { exact: true })).toHaveCount(0)
    await click(page, 'Library')
    await click(page, 'Sync packs')
    await expect(page.getByText(/Packs synced/)).toBeVisible()
    expect(google.files.size).toBe(3)
    await install(desktop, 'Travel revised')
    await click(desktop, 'Sync packs')
    await expect(desktop.getByText('Choose which copy to keep')).toBeVisible()
    await desktop.screenshot({ path: info.outputPath('conflict.png') })
    await desktop.getByRole('radio', { name: /This device/ }).check()
    await click(desktop, 'Apply choices and sync')
    await expect(desktop.getByText(/Packs synced/)).toBeVisible()
    expect(JSON.parse(google.files.get('2')!.contents).title).toBe('Travel revised')
    await click(page, 'Sync packs')
    await expect(page.getByText('Choose which copy to keep')).toBeVisible()
    await expect(page.getByText('First difference in entry 1 · note')).toBeVisible()
    await page.screenshot({ path: info.outputPath('phone-conflict.png') })
    await click(page, 'Cancel')
    await expect(page.locator('.pack').getByText('Travel', { exact: true })).toBeVisible()
    await click(page, 'Sync packs')
    await page.getByRole('radio', { name: /Google Drive/ }).check()
    await click(page, 'Apply choices and sync')
    await expect(page.locator('.pack').getByText('Travel revised')).toBeVisible()
    await expect(page.locator('.pack').getByText(/· v1$/)).toBeVisible()
    await click(page, 'Sync packs')
    await expect(page.getByText('Packs are up to date.')).toBeVisible()
    await page.reload()
    await click(page, 'Library')
    await expect(page.getByText('Travel revised')).toBeVisible()
  } finally {
    await desktop.close()
  }
})

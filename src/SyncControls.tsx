import { useEffect, useRef, useState } from 'react'
import { Cloud, CloudCheck, Download, RefreshCw } from 'lucide-react'
import { connectDrive, forgetToken, openDrive, validClientId, type DriveSettings } from './drive'
import { download, Intro, jsonForTransfer, type Save } from './Panels'
import { preparePacks, syncPacks, syncProgress, type PackPlan } from './sync'
import type { State } from './store'
import { packLevel, type Pack, type Item } from './model'

function useDriveAction() {
  const pending = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const [error, setError] = useState('')
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      pending.current?.abort()
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return
    pending.current = new AbortController()
    setBusy(true)
    setError('')
    try {
      await action(pending.current.signal)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Google Drive is unavailable. Try again.')
    } finally {
      pending.current = null
      setBusy(false)
    }
  }
  const notice = error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : (
    !online && <small>Offline. Reconnect to use Google Drive.</small>
  )
  return { busy, online, notice, run, clear: () => setError('') }
}

export function Options({
  settings,
  save,
  children,
}: {
  settings?: DriveSettings
  save: Save
  children: React.ReactNode
}) {
  const [input, setInput] = useState('')
  const { busy, online, notice, run, clear } = useDriveAction()
  const id = input.trim()
  const valid = validClientId(id)
  return (
    <main className="panel narrow">
      <Intro title="Options">These settings apply only to this browser.</Intro>
      {children}
      <section>
        <h2>Progress and packs synchronization</h2>
        <div className="sheet data driveOptions">
          <h3>Google Drive synchronization</h3>
          <p>
            {settings
              ? 'Use Sync progression in Progress or Sync packs in Library. Each sync runs only when you start it.'
              : 'Use the same client ID and Google account on each device. Connecting grants access only to the tutor’s hidden folder in Drive.'}
          </p>
          <label htmlFor="clientId">Google API Client ID</label>
          <input
            id="clientId"
            value={settings?.clientId ?? input}
            autoCapitalize="none"
            spellCheck={false}
            autoComplete="off"
            placeholder="…apps.googleusercontent.com"
            readOnly={!!settings}
            disabled={busy}
            aria-invalid={!settings && !!id && !valid}
            aria-describedby="clientHelp"
            onChange={(event) => {
              setInput(event.target.value)
              clear()
            }}
          />
          {settings ? (
            <small id="clientHelp">
              Disconnect to remove the settings from this browser. Your files stay in Drive.
            </small>
          ) : (
            <small id="clientHelp" className={id && !valid ? 'error' : ''}>
              {id && !valid
                ? 'The client ID must end in .apps.googleusercontent.com.'
                : 'Use the Web application client ID. Never enter a client secret.'}
            </small>
          )}
          <div className="actions">
            {settings ? (
              <>
                <span role="status" className="linked">
                  <CloudCheck />
                  Connected{settings.email && ' as ' + settings.email}
                </span>
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      if (await save((s) => ({ ...s, drive: undefined }))) {
                        forgetToken()
                        setInput('')
                      }
                    })
                  }
                >
                  Disconnect
                </button>
              </>
            ) : (
              <button
                className="primary"
                disabled={!valid || busy || !online}
                onClick={() =>
                  run(async (signal) => {
                    const drive = await connectDrive(id, signal)
                    if (!(await save((s) => ({ ...s, drive })))) forgetToken()
                  })
                }
              >
                <Cloud />
                {busy ? 'Connecting…' : 'Connect'}
              </button>
            )}
          </div>
          {notice}
        </div>
      </section>
    </main>
  )
}

type Props = {
  kind: 'progress' | 'packs'
  settings: DriveSettings
  state: State
  read: () => Promise<State>
  save: Save
}

export function SyncControl({ kind, settings, state, read, save }: Props) {
  const { busy, online, notice, run, clear } = useDriveAction()
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<{ plan: PackPlan; revision: number }>()
  const progress = kind === 'progress'
  const last = progress ? settings.progressSynced : settings.packsSynced
  const label = progress ? 'Sync progression' : 'Sync packs'
  function start(choices?: Map<string, Pack>) {
    setMessage('')
    run(async (signal) => {
      async function checkLocal() {
        const current = await read()
        signal.throwIfAborted()
        if (state.revision !== current.revision || (pending && pending.revision !== current.revision))
          throw Error('Local data changed. Reload this tab and sync again.')
      }
      const drive = await openDrive(settings, signal, checkLocal)
      if (progress) {
        const changes = await syncProgress(drive, state, settings.deviceId)
        signal.throwIfAborted()
        const driveSettings = { ...settings, progressSynced: new Date().toISOString() }
        if (await save((s) => ({ ...s, ...changes, drive: driveSettings })))
          setMessage(changes.profile.size ? 'Progress synced.' : 'No progress to sync yet.')
      } else {
        const plan = pending?.plan ?? (await preparePacks(drive, state.packs))
        if (!choices && plan.conflicts.length) {
          setPending({ plan, revision: state.revision })
          return
        }
        // Never reuse a stale plan after a failed or partially completed upload.
        const { packs, received, uploaded } = await syncPacks(drive, state.packs, plan, choices).finally(
          () => setPending(undefined),
        )
        signal.throwIfAborted()
        const driveSettings = { ...settings, packsSynced: new Date().toISOString() }
        if (await save((s) => ({ ...s, packs, drive: driveSettings })))
          setMessage(
            received || uploaded
              ? `Packs synced. Downloaded ${received}, uploaded ${uploaded}.`
              : packs.length
                ? 'Packs are up to date.'
                : 'No imported packs to sync yet.',
          )
      }
    })
  }
  return (
    <section className="sync">
      {pending ? (
        <PackChoices
          plan={pending.plan}
          busy={busy}
          online={online}
          apply={start}
          cancel={() => {
            setPending(undefined)
            clear()
          }}
        />
      ) : (
        <div className="syncRow">
          <button className="outline" disabled={busy || !online} onClick={() => start()}>
            <RefreshCw /> {busy ? 'Syncing…' : label}
          </button>
          <div>
            {message && <strong role="status">{message}</strong>}
            <small>
              {last
                ? 'Last sync · ' + new Date(last).toLocaleString()
                : progress
                  ? 'Merges the latest result for each skill with Google Drive.'
                  : 'Shares imported packs and keeps the newest versions.'}
            </small>
          </div>
        </div>
      )}
      {notice}
    </section>
  )
}

function PackChoices({
  plan,
  busy,
  online,
  apply,
  cancel,
}: {
  plan: PackPlan
  busy: boolean
  online: boolean
  apply: (choices: Map<string, Pack>) => void
  cancel: () => void
}) {
  const [choices, setChoices] = useState(new Map<string, Pack>())
  return (
    <div className="notice">
      <h3>Choose which copy to keep</h3>
      <p>
        These packs have different content at the same version. The chosen copy replaces the other on
        this device or in Drive. The version stays the same.
      </p>
      {plan.conflicts.map(({ id, version, options, difference }) => (
        <fieldset key={id} disabled={busy}>
          <legend>
            {id} · v{version}
          </legend>
          {difference && (
            <small>
              First difference in entry {difference.index + 1} · {difference.field}
            </small>
          )}
          {options.map(({ pack, file }, i) => {
            const source = file ? 'Google Drive' : 'This device'
            const entry: Item | undefined = difference && pack.items[difference.index]
            const value = difference && entry?.[difference.field]
            return (
              <div key={file?.id ?? 'local'} className="copy">
                <label>
                  <input
                    type="radio"
                    name={'pack-' + id}
                    checked={choices.get(id) === pack}
                    onChange={() => setChoices(new Map(choices).set(id, pack))}
                  />
                  <span>
                    <strong>{source}</strong>
                    <small>
                      {pack.title} ·{' '}
                      {pack.items.length === 1 ? '1 entry' : pack.items.length + ' entries'}
                      {packLevel(pack) && ' · ' + packLevel(pack)}
                      {pack.format === 'japanese-pack/2' &&
                        pack.recordings &&
                        ' · ' + Object.keys(pack.recordings).length + ' recordings'}
                    </small>
                    {difference && (
                      <span className="difference">
                        {typeof value === 'object' ? JSON.stringify(value) : (value ?? 'Missing')}
                      </span>
                    )}
                  </span>
                </label>
                <button
                  className="circle"
                  aria-label={`Download ${source} copy of ${id}`}
                  onClick={() =>
                    download(`${id}-${i + 1}.json`, jsonForTransfer(pack), 'application/json')
                  }
                >
                  <Download />
                </button>
              </div>
            )
          })}
        </fieldset>
      ))}
      <div className="actions">
        <button
          className="primary"
          disabled={!online || busy || choices.size !== plan.conflicts.length}
          onClick={() => apply(choices)}
        >
          {busy ? 'Syncing…' : 'Apply choices and sync'}
        </button>
        <button className="textBtn" disabled={busy} onClick={cancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

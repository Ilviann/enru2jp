import { useEffect, useState, type ChangeEvent } from 'react'
import {
  ArrowRight,
  ChevronDown,
  Download,
  FileText,
  FolderInput,
  Layers,
  Search,
  Upload,
  BookOpen,
  Blocks,
  MessagesSquare,
} from 'lucide-react'
import { Detail, skillIcons } from './Study'
import { englishParts } from './assembly'
import {
  exportData,
  identity,
  packSchema,
  parseData,
  personal,
  report,
  skills,
  totals,
  type Activity,
  type Item,
  type Pack,
  type Profile,
  type Summary,
} from './model'
import { starter } from './content'
import { addPack, imported, type State } from './store'

export type Save = (change: (s: State) => State) => Promise<boolean>

export function download(name: string, data: string, type: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function downloadProfile(profile: Profile) {
  download(
    'japanese-progress-' + new Date().toISOString().slice(0, 10) + '.json',
    JSON.stringify(exportData(profile), null, 2),
    'application/json',
  )
}
function Picker({ onRead, children }: { onRead: (value: unknown) => void; children: React.ReactNode }) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function read(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    setError('')
    setPending(true)
    try {
      if (file.size > 20 * 1024 * 1024) throw Error('This file exceeds 20 MB.')
      onRead(JSON.parse(await file.text()))
    } catch (err) {
      setError(
        err instanceof SyntaxError
          ? 'Couldn’t read this JSON file.'
          : err instanceof Error
            ? err.message
            : 'Import failed.',
      )
    } finally {
      setPending(false)
    }
  }
  return (
    <div>
      <label className="outline picker">
        <input disabled={pending} onChange={read} type="file" accept=".json,application/json" />
        {children}
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
export function Intro({ title, children }: { title: string; children: string }) {
  return (
    <header className="intro">
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  )
}
export function Overview({ profile, more }: { profile: Profile; more?: () => void }) {
  const items = personal(profile)
  return (
    <>
      <div className="rowHead">
        <h2>{more ? 'Your progress' : 'Skills'}</h2>
        {more && (
          <button className="textBtn" onClick={more}>
            View details <ArrowRight />
          </button>
        )}
      </div>
      <div className={'skillGrid ' + (more ? 'brief' : '')}>
        {(more ? skills.slice(0, 3) : skills).map((skill) => {
          const t = totals(items, skill)
          const Icon = skillIcons[skill]
          const percent = t.attempts ? Math.round((t.independent / t.attempts) * 100) : 0
          return (
            <div className="skill" key={skill}>
              <div>
                <Icon />
                {skill}
              </div>
              <strong>{t.attempts ? percent + '%' : '—'}</strong>
              <small>
                {!t.count
                  ? 'No practice yet'
                  : more
                    ? 'Independent'
                    : t.independent + ' of ' + t.attempts + ' independent'}
              </small>
              <div className="bar">
                <span style={{ width: percent + '%' }} />
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
function SummaryList({ rows }: { rows: Summary[] }) {
  const [limit, setLimit] = useState(40)
  return (
    <div className="list">
      {rows.slice(0, limit).map((row) => (
        <div className="summary" key={JSON.stringify([row.kind, row.jp, row.kana])}>
          <strong>
            {row.jp}
            {row.kana && row.kana !== row.jp ? ' ・ ' + row.kana : ''}
          </strong>
          <small>{row.jp === row.en ? row.kind : row.en}</small>
          <div className="summaryStats">
            {skills.map((k) => {
              const s = row.skills[k]
              return (
                s && (
                  <span key={k}>
                    {k} · {s.independent}/{s.attempts} independent
                  </span>
                )
              )
            })}
          </div>
        </div>
      ))}
      {rows.length > limit && (
        <button className="loadMore" onClick={() => setLimit(limit + 40)}>
          Show more
        </button>
      )}
    </div>
  )
}
export function Progress({ state, sync }: { state: State; sync: React.ReactNode }) {
  const [tab, setTab] = useState('Items')
  const rows =
    tab === 'Items'
      ? personal(state.profile)
      : [...state.profile.values()].filter(
          (r) => r.kind === (tab === 'Patterns' ? 'syntax' : tab.toLowerCase().slice(0, -1)),
        )
  const [q, setQ] = useState('')
  const filtered = rows.filter((s) => matches(s, q))
  return (
    <main className="panel">
      <Intro title="Your progress">See how often you answer independently, by skill and topic.</Intro>
      {sync}
      <Overview profile={state.profile} />
      <div className="rowHead">
        <h2>Practice details</h2>
      </div>
      <div className="filterRow">
        <div className="toggles">
          {['Items', 'Patterns', 'Themes', 'Domains'].map((t) => (
            <button
              key={t}
              className={t === tab ? 'active' : ''}
              onClick={() => {
                setTab(t)
                setQ('')
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <SearchBox value={q} update={setQ} />
      </div>
      {filtered.length ? (
        <SummaryList key={tab + q} rows={filtered} />
      ) : (
        <p>{q ? 'No matching entries.' : 'Complete an activity to see progress here.'}</p>
      )}
    </main>
  )
}
function SearchBox({ value, update }: { value: string; update: (s: string) => void }) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        aria-label="Search"
        value={value}
        onChange={(e) => update(e.target.value)}
        placeholder="Search in English or Japanese"
      />
    </label>
  )
}
const matches = (item: Pick<Item, 'jp' | 'kana' | 'en' | 'pattern' | 'alternatives'>, q: string) =>
  [item.jp, item.kana, item.en, item.pattern, ...(item.alternatives ?? [])]
    .join(' ')
    .toLowerCase()
    .includes(q.trim().toLowerCase())

function LibraryEntry({
  item,
  state,
  practice,
}: {
  item: Item
  state: State
  practice: (activity: Activity) => void
}) {
  // Only mounted cards need voice listeners and randomized examples.
  const [open, setOpen] = useState(false)
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className={item.jp.length > 6 ? 'longEntry' : undefined}>
        <b lang="ja">{item.jp}</b>
        <span>{item.en}</span>
        <small>
          {item.dialogue ? 'Dialogue' : item.kind === 'kanji' ? 'Kanji' : (item.pattern ?? item.theme)}
        </small>
        <ChevronDown />
      </summary>
      {open && (
        <div className="expanded">
          <Detail item={item} state={state} />
          <div className="actions">
            {item.dialogue ? (
              <button className="outline" onClick={() => practice({ item, skill: 'Reading' })}>
                <MessagesSquare /> Practice dialogue
              </button>
            ) : (
              <button
                className="outline"
                onClick={() => practice({ item, skill: 'Reading', teach: true })}
              >
                <BookOpen /> Practice this
              </button>
            )}
            {item.parts && (
              <>
                <button
                  className="outline"
                  onClick={() => practice({ item, skill: 'Grammar', buildIn: 'ja' })}
                >
                  Build in Japanese
                </button>
                {englishParts(item).length >= 2 && (
                  <button
                    className="outline"
                    onClick={() => practice({ item, skill: 'Grammar', buildIn: 'en' })}
                  >
                    Build in English
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </details>
  )
}

// Start an exercise without revealing the answer by opening a card first.
function QuickPractice({ items, practice }: { items: Item[]; practice: (a: Activity) => void }) {
  const conversations = items.filter((i) => i.dialogue)
  const builds = items.filter((i) => i.parts)
  const english = builds.filter((i) => englishParts(i).length >= 2)
  function pick(pool: Item[]) {
    return pool[Math.floor(Math.random() * pool.length)]
  }
  if (!conversations.length && !builds.length) return null
  return (
    <section aria-label="Quick practice">
      <h2>Quick practice</h2>
      <div className="quickPractice">
        {!!conversations.length && (
          <button
            className="outline"
            onClick={() => practice({ item: pick(conversations), skill: 'Reading' })}
          >
            <MessagesSquare /> Dialogue quiz
          </button>
        )}
        {!!builds.length && (
          <button
            className="outline"
            onClick={() => practice({ item: pick(builds), skill: 'Grammar', buildIn: 'ja' })}
          >
            <Blocks /> Build in Japanese
          </button>
        )}
        {!!english.length && (
          <button
            className="outline"
            onClick={() => practice({ item: pick(english), skill: 'Grammar', buildIn: 'en' })}
          >
            <Blocks /> Build in English
          </button>
        )}
      </div>
    </section>
  )
}

export function Library({
  state,
  sync,
  items,
  practice,
  save,
  busy,
}: {
  state: State
  sync: React.ReactNode
  items: Item[]
  practice: (activity: Activity) => void
  save: Save
  busy: boolean
}) {
  const [q, setQ] = useState(''),
    [topic, setTopic] = useState('')
  const [kind, setKind] = useState('')
  const [pack, setPack] = useState<Pack>()
  const [limit, setLimit] = useState(40)
  const [message, setMessage] = useState('')
  const filtered = items.filter(
    (i) =>
      (!topic || i.domain === topic) &&
      (!kind || (kind === 'dialogue' ? i.dialogue : i.kind === kind)) &&
      matches(i, q),
  )
  const query = q.trim().toLowerCase()
  if (query) {
    // A long sentence mentioning the word may precede the card itself.
    const exact = (i: Item) =>
      i.jp === query || i.en.toLowerCase() === query
        ? 3
        : i.kana === query || i.pattern?.toLowerCase() === query
          ? 2
          : Number(i.alternatives?.includes(query) ?? false)
    filtered.sort((a, b) => exact(b) - exact(a))
  }
  useEffect(() => {
    // A long-running offline tab may predate the format of a newly downloaded pack.
    if (import.meta.env.PROD && navigator.onLine && navigator.serviceWorker?.controller)
      navigator.serviceWorker
        .getRegistration()
        .then((r) => r?.update())
        .catch(() => {
          // Local imports still work without a connection to the server.
        })
  }, [])
  function read(file: unknown) {
    setMessage('')
    setPack(undefined)
    const result = packSchema.safeParse(file)
    if (!result.success) {
      const issue = result.error.issues[0]
      const path = issue.path.map((part) => (typeof part === 'number' ? part + 1 : part)).join(' → ')
      const detail =
        issue.code === 'unrecognized_keys'
          ? `Unsupported field “${issue.keys[0]}”. Check for a tutor update or correct the field name.`
          : issue.message
      throw Error(`Invalid learning pack. ${path ? path + '. ' : ''}${detail}`)
    }
    addPack(state, result.data)
    setPack(result.data)
  }
  return (
    <main className="panel">
      <Intro title="Library">
        Practice with a random question or browse the cards in your learning packs.
      </Intro>
      <QuickPractice items={items} practice={practice} />
      <div className="rowHead">
        <h2>Learning packs</h2>
        <Picker onRead={read}>
          <FolderInput /> Import pack
        </Picker>
      </div>
      {sync}
      {pack && (
        <section className="notice">
          <h3>
            {pack.title} · v{pack.version}
          </h3>
          <p>
            {pack.items.length} entries.{' '}
            {state.packs.some((p) => p.id === pack.id)
              ? 'This updates the existing pack.'
              : 'Items with the same spelling and reading replace matching content.'}{' '}
            Installing a pack leaves your progress unchanged.
          </p>
          <div className="actions">
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                if (await save((s) => addPack(s, pack))) {
                  setMessage(pack.title + ' installed.')
                  setPack(undefined)
                  setQ('')
                  setTopic('')
                  setKind('')
                  setLimit(40)
                }
              }}
            >
              Install pack
            </button>
            <button className="textBtn" onClick={() => setPack(undefined)}>
              Cancel
            </button>
          </div>
        </section>
      )}
      {message && <p role="status">{message}</p>}
      <div className="packs">
        {[starter, ...state.packs].map((p) => (
          <div key={p.id} className="pack">
            <Layers />
            <div>
              <strong>{p.title}</strong>
              {p.id === starter.id && <small>JLPT N5 practice and everyday Japanese</small>}
              <small>
                {p.items.length} entries · v{p.version}
              </small>
            </div>
            <button
              className="circle"
              aria-label={'Export ' + p.title}
              onClick={() => download(p.id + '.json', JSON.stringify(p, null, 2), 'application/json')}
            >
              <Download />
            </button>
          </div>
        ))}
      </div>
      <div className="rowHead">
        <h2>
          Browse entries <small>{filtered.length}</small>
        </h2>
      </div>
      <div className="filterRow libraryFilters">
        <SearchBox
          value={q}
          update={(s) => {
            setLimit(40)
            setQ(s)
          }}
        />
        <select
          aria-label="Filter by type"
          value={kind}
          onChange={(e) => {
            setLimit(40)
            setKind(e.target.value)
          }}
        >
          <option value="">All types</option>
          <option value="word">Words</option>
          <option value="kana">Kana</option>
          <option value="kanji">Kanji</option>
          <option value="construction">Grammar</option>
          <option value="phrase">Phrases</option>
          <option value="dialogue">Dialogue</option>
        </select>
        <select
          aria-label="Filter by domain"
          value={topic}
          onChange={(e) => {
            setLimit(40)
            setTopic(e.target.value)
          }}
        >
          <option value="">All domains</option>
          {[...new Set(items.map((i) => i.domain))].map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </div>
      <div className="list">
        {!filtered.length && <p>No matching entries.</p>}
        {filtered.slice(0, limit).map((i) => (
          <LibraryEntry key={identity(i)} item={i} state={state} practice={practice} />
        ))}
      </div>
      {filtered.length > limit && (
        <button className="loadMore" onClick={() => setLimit(limit + 40)}>
          Show more
        </button>
      )}
    </main>
  )
}

export function DataPanel({ state, save, busy }: { state: State; save: Save; busy: boolean }) {
  const [incoming, setIncoming] = useState<Profile>()
  const [confirm, setConfirm] = useState(false)
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState(false)
  function read(file: unknown) {
    setIncoming(undefined)
    setConfirm(false)
    setMessage('')
    const data = parseDataSafe(file)
    if (!data.size) throw Error('This export has no practice data.')
    setIncoming(data)
  }
  async function apply(replace: boolean) {
    if (!incoming) return
    if (await save((s) => imported(s, incoming, replace))) {
      setIncoming(undefined)
      setMessage(replace ? 'Local progress replaced.' : 'Progress merged.')
    }
  }
  const hasData = !!state.profile.size
  return (
    <main className="panel narrow">
      <Intro title="Your data">
        Your browser saves progress locally. Export a backup before clearing site data.
      </Intro>
      <section className="sheet data">
        <h2>Transfer progress</h2>
        <p>
          Use a JSON file to back up or restore all skill summaries. Learning packs are managed
          separately in Library.
        </p>
        <div className="actions">
          <button className="primary" disabled={!hasData} onClick={() => downloadProfile(state.profile)}>
            <Download /> Export progress
          </button>
          <Picker onRead={read}>
            <Upload /> Import progress
          </Picker>
        </div>
        {message && (
          <div className="success" role="status">
            {message}
          </div>
        )}
        {incoming && (
          <section className="notice">
            <h3>{personal(incoming).length} entries in this file</h3>
            <p>
              {confirm
                ? 'Replace all progress on this device? You can export your current progress first.'
                : hasData
                  ? 'Merge keeps the most recently practiced summary for each skill. Replace discards local progress.'
                  : 'Import these summaries on this device.'}
            </p>
            <div className="actions">
              {!confirm && (
                <button className="primary" disabled={busy} onClick={() => apply(false)}>
                  {hasData ? 'Merge' : 'Import'}
                </button>
              )}
              {hasData && (
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => (confirm ? apply(true) : setConfirm(true))}
                >
                  {confirm ? 'Confirm replacement' : 'Replace'}
                </button>
              )}
              <button className="textBtn" onClick={() => setIncoming(undefined)}>
                Cancel
              </button>
            </div>
          </section>
        )}
      </section>
      <section className="sheet data">
        <h2>Progress report</h2>
        <p>A plain-text description of your practice across skills, themes and domains.</p>
        <div className="actions">
          <button className="outline" disabled={!hasData} onClick={() => setPreview(!preview)}>
            <FileText />
            {preview ? 'Close report' : 'Preview report'}
          </button>
          <button
            className="textBtn"
            disabled={!hasData}
            onClick={() =>
              download('japanese-progress.txt', report(state.profile), 'text/plain;charset=utf-8')
            }
          >
            <Download /> Save text
          </button>
        </div>
        {preview && <pre>{report(state.profile)}</pre>}
      </section>
    </main>
  )
}
function parseDataSafe(file: unknown) {
  try {
    return parseData(file)
  } catch {
    throw Error('Invalid progress file. Choose an exported Japanese Tutor progress JSON file.')
  }
}

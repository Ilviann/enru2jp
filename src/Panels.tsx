import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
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
  Shuffle,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { JapaneseText, Word } from './Japanese'
import { AudioButton } from './audio'
import { Detail, skillIcons } from './Study'
import { activityTypes } from './ContextStudy'
import { englishParts } from './assembly'
import { vary } from './generation'
import {
  exportData,
  identity,
  packSchema,
  parseData,
  personal,
  report,
  skills,
  totals,
  levels,
  readyFor,
  exerciseActivity,
  playable,
  familiar,
  isFamiliar,
  packLevel,
  type Exercise,
  type LibraryItem,
  type Level,
  type Activity,
  type Item,
  type Pack,
  type Profile,
  type Summary,
} from './model'
import { starter, resolveEntries } from './content'
import { addPack, imported, clearProgress, removePack, type State } from './store'

export type Save = (change: (s: State) => State) => Promise<boolean>

export function download(name: string, data: string, type: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function entryCount(count: number) {
  return count === 1 ? '1 entry' : count + ' entries'
}
export function jsonForTransfer(value: unknown) {
  // A compact import near the limit can exceed it when pretty-printed.
  const json = JSON.stringify(value, null, 2)
  return new Blob([json]).size > 20 * 1024 * 1024 ? JSON.stringify(value) : json
}
function downloadProfile(profile: Profile) {
  download(
    'japanese-progress-' + new Date().toISOString().slice(0, 10) + '.json',
    jsonForTransfer(exportData(profile)),
    'application/json',
  )
}
function downloadPack(pack: Pack) {
  download(pack.id + '.json', jsonForTransfer(pack), 'application/json')
}
function RemovalDialog({
  pack,
  state,
  busy,
  onCancel,
  onConfirm,
}: {
  pack?: Pack
  state: State
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('button')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      role="alertdialog"
      aria-labelledby="remove-title"
      aria-describedby="remove-description"
      className="removal sheet"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <div className="eyebrow">
        <TriangleAlert /> This device only
      </div>
      <h2 id="remove-title">{pack ? 'Remove “' + pack.title + '”?' : 'Clear all progress?'}</h2>
      <div id="remove-description">
        <p>
          {pack
            ? 'This removes ' +
              entryCount(pack.items.length) +
              ' and any recordings in this pack. Your practice history stays. Shared cards revert to their definitions in the remaining packs.'
            : 'This permanently deletes all local skill scores, practice counts and review schedules across every pack, including removed packs. The placement check will restart. Your packs and settings stay.'}
        </p>
        <p>
          {pack
            ? 'You’ll need a copy to reinstall this pack.'
            : 'Export a backup first if you may want to restore your progress.'}{' '}
          Google Drive copies stay in Drive. A later sync can bring{' '}
          {pack ? 'this pack' : 'your progress'} back.
        </p>
      </div>
      <div className="actions">
        <button className="outline" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button className="primary destructive" disabled={busy} onClick={onConfirm}>
          {pack ? 'Confirm removal' : 'Confirm clear progress'}
        </button>
      </div>
      {(pack || !!state.profile.size) && (
        <button
          className="textBtn"
          disabled={busy}
          onClick={() => (pack ? downloadPack(pack) : downloadProfile(state.profile))}
        >
          <Download /> {pack ? 'Save pack first' : 'Save progress first'}
        </button>
      )}
    </dialog>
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
export function StudyOptions({
  state,
  save,
  busy,
  deviceVoice,
}: {
  state: State
  save: Save
  busy: boolean
  deviceVoice?: SpeechSynthesisVoice
}) {
  function toggle(field: 'showFurigana' | 'textToSpeech', label: string) {
    return (
      <button
        className="readingSwitch"
        role="switch"
        aria-label={label}
        aria-checked={state[field]}
        disabled={busy}
        onClick={() => save((s) => ({ ...s, [field]: !s[field] }))}
      >
        {state[field] ? 'On' : 'Off'}
        <span />
      </button>
    )
  }
  return (
    <>
      <section className="sheet data readingSetting">
        <div className="rowHead">
          <h2>Furigana</h2>
          {toggle('showFurigana', 'Show furigana')}
        </div>
        <div>
          <p>
            Show kana above kanji when a reading is available. Tap a kanji to explore its meaning and
            readings.
          </p>
          <Word item={{ jp: '日本語', kana: 'にほんご' }} />
        </div>
      </section>
      <section className="sheet data readingSetting">
        <div className="rowHead">
          <h2>Text-to-speech</h2>
          {toggle('textToSpeech', 'Use text-to-speech')}
        </div>
        <div>
          <p>
            Use a Japanese voice on this device for playback and listening practice.
            {state.textToSpeech && (
              <small role="status">
                {state.mode === 'Silent'
                  ? 'Silent mode pauses playback. Choose Normal or Headphones to listen.'
                  : !deviceVoice
                    ? 'No Japanese voice detected. Check your device’s speech settings.'
                    : (deviceVoice.name || 'Japanese') +
                      (deviceVoice.localService ? ' · Available offline' : ' · Requires internet')}
              </small>
            )}
          </p>
          <AudioButton text="こんにちは。日本語の音声です。" caption label="Test voice" />
        </div>
      </section>
    </>
  )
}

export function Target({
  state,
  items,
  save,
  busy,
}: {
  state: State
  items: LibraryItem[]
  save: Save
  busy: boolean
}) {
  const installed = levels.filter((l) => items.some((i) => i.level === l))
  return (
    <section className="sheet data targetSetting">
      <div className="rowHead">
        <h2>
          <label htmlFor="level">JLPT target</label>
        </h2>
        <select
          id="level"
          disabled={busy}
          value={state.target}
          aria-describedby="targetHelp"
          onChange={(event) => {
            const target = event.target.value as Level
            void save((s) => ({ ...s, target }))
          }}
        >
          {levels.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <p id="targetHelp">
        Practice up to {state.target}, alongside earlier levels and ungraded packs. New material waits
        until its prerequisites are familiar. You can try any level in Library.
      </p>
      <small>
        Installed levels · {installed.join(' · ')}
        {!installed.includes(state.target) &&
          ' — Import a matching pack in Library to study ' + state.target + '.'}
      </small>
    </section>
  )
}
function LevelSummary({ items, profile }: { items: LibraryItem[]; profile: Profile }) {
  return (
    <section aria-label="Progress by JLPT level">
      <div className="rowHead">
        <h2>By JLPT level</h2>
        <small>Installed material</small>
      </div>
      <div className="list levelSummary">
        {levels.map((level) => {
          const group = resolveEntries(items, (i) => i.level === level)
          if (!group.length) return null
          const practiced = group.flatMap((i) => profile.get(i.key ?? identity(i)) ?? [])
          const familiarCount = practiced.filter(isFamiliar).length
          return (
            <details key={level}>
              <summary>
                <b>{level}</b>
                <span>
                  {practiced.length} of {group.length} practiced
                </span>
                <small>{familiarCount} familiar</small>
                <ChevronDown />
              </summary>
              <div className="levelSkills">
                <small>
                  Familiar means at least 80% in reading or, for a sentence pattern, grammar.
                </small>
                {skills.map((skill) => {
                  const t = totals(practiced, skill)
                  return (
                    <div key={skill}>
                      <strong>{skill}</strong>
                      <small>
                        {t.count
                          ? t.confident + ' of ' + t.count + ' at 80% or higher'
                          : 'No practice yet'}
                      </small>
                    </div>
                  )
                })}
              </div>
            </details>
          )
        })}
      </div>
    </section>
  )
}
function SummaryList({ rows }: { rows: Summary[] }) {
  const [limit, setLimit] = useState(40)
  return (
    <div className="list">
      {rows.slice(0, limit).map((row) => (
        <div className="summary" key={JSON.stringify([row.kind, row.jp, row.kana])}>
          <strong>
            <JapaneseText text={row.jp} />
            {row.kana && row.kana !== row.jp ? ' ・ ' + row.kana : ''}
          </strong>
          <small>
            <JapaneseText text={row.jp === row.en ? row.kind : row.en} />
          </small>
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
export function Progress({
  state,
  sync,
  items,
}: {
  state: State
  sync: React.ReactNode
  items: LibraryItem[]
}) {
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
      <LevelSummary items={items} profile={state.profile} />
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

const exerciseTypes = Object.keys(activityTypes) as Exercise['type'][]
function LibraryEntry({
  item,
  state,
  practice,
  voice,
}: {
  item: LibraryItem
  state: State
  practice: (activity: Activity) => void
  voice: boolean
}) {
  // Only expanded cards need to render the examples and practice controls.
  const [open, setOpen] = useState(false)
  const variant = useMemo(
    () => (open && item.generator ? vary({ item, skill: 'Grammar' }) : undefined),
    [open, item],
  )
  const missing = item.requires?.filter((r) => !familiar(state.profile, r))
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className={item.jp.length > 6 ? 'longEntry' : undefined}>
        <b lang="ja">
          <JapaneseText text={item.jp} />
        </b>
        <span>
          <JapaneseText text={item.en} />
        </span>
        <small>
          {item.level && item.level !== 'N5' && item.level + ' · '}
          <JapaneseText
            text={
              item.dialogue ? 'Dialogue' : item.kind === 'kanji' ? 'Kanji' : (item.pattern ?? item.theme)
            }
          />
        </small>
        <ChevronDown />
      </summary>
      {open && (
        <div className="expanded">
          {!!missing?.length && (
            <p className="hint">
              To unlock in daily practice, learn{' '}
              <JapaneseText text={missing.map((r) => ('jp' in r ? r.jp : r.pattern)).join(', ')} />. You
              can try it here now.
            </p>
          )}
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
                {variant?.sentence && (
                  <button className="outline" onClick={() => practice(variant)}>
                    <Shuffle /> Build a new sentence
                  </button>
                )}
              </>
            )}
          </div>
          {item.exercises && (
            <div className="entryExercises">
              {item.exercises.map((exercise, i) => {
                const { label, icon: Icon } = activityTypes[exercise.type]
                const available = playable(exercise, state.mode, voice)
                const hasKanji = /\p{Script=Han}/u.test(exercise.title)
                return (
                  <div key={i}>
                    {hasKanji && (
                      <p>
                        <JapaneseText text={exercise.title} />
                      </p>
                    )}
                    <button
                      className="outline"
                      aria-label={label + ' · ' + exercise.title}
                      disabled={!available}
                      onClick={() => practice(exerciseActivity(item, exercise))}
                    >
                      <Icon /> {label}
                      {!hasKanji && ' · ' + exercise.title}
                    </button>
                    {!available && (
                      <small>
                        {state.mode === 'Silent'
                          ? 'Switch out of Silent mode for listening.'
                          : !state.textToSpeech
                            ? 'Turn on text-to-speech in Options.'
                            : 'Add a Japanese device voice for this conversation.'}
                      </small>
                    )}
                    {!readyFor(state.profile, exercise) && (
                      <small>Available here before it unlocks in daily practice.</small>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </details>
  )
}

// Start an exercise without revealing the answer by opening a card first.
function QuickPractice({
  items,
  practice,
  state,
  voice,
  manual,
}: {
  items: LibraryItem[]
  practice: (a: Activity) => void
  state: State
  voice: boolean
  manual: boolean
}) {
  const conversations = items.filter((i) => i.dialogue)
  const builds = items.filter((i) => i.parts)
  const english = builds.filter((i) => englishParts(i).length >= 2)
  const activities = items.flatMap(
    (item) =>
      item.exercises
        ?.filter((e) => manual || readyFor(state.profile, e))
        .map((e) => exerciseActivity(item, e)) ?? [],
  )
  function pick<T>(pool: T[]) {
    return pool[Math.floor(Math.random() * pool.length)]
  }
  if (!conversations.length && !builds.length && !activities.length) return null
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
            onClick={() => practice(vary({ item: pick(builds), skill: 'Grammar', buildIn: 'ja' }))}
          >
            <Blocks /> Build in Japanese
          </button>
        )}
        {!!english.length && (
          <button
            className="outline"
            onClick={() => practice(vary({ item: pick(english), skill: 'Grammar', buildIn: 'en' }))}
          >
            <Blocks /> Build in English
          </button>
        )}
        {exerciseTypes.map((type) => {
          const all = activities.filter((a) => a.exercise!.type === type)
          if (!all.length) return null
          const options = all.filter((a) => playable(a.exercise!, state.mode, voice))
          const { icon: Icon, label } = activityTypes[type]
          return (
            <button
              key={type}
              className="outline"
              disabled={!options.length}
              onClick={() => practice(pick(options))}
            >
              <Icon />
              {label}
            </button>
          )
        })}
      </div>
      {activities.some((a) => a.skill === 'Listening') &&
        !activities.some((a) => a.skill === 'Listening' && playable(a.exercise!, state.mode, voice)) && (
          <small className="voiceNote">
            {state.mode === 'Silent'
              ? 'Listening is off in Silent mode.'
              : !state.textToSpeech
                ? 'Turn on text-to-speech in Options.'
                : 'Listening needs a Japanese device voice or an included recording.'}
          </small>
        )}
    </section>
  )
}

export function Library({
  state,
  sync,
  items,
  pool,
  voice,
  practice,
  save,
  busy,
}: {
  state: State
  sync: React.ReactNode
  items: LibraryItem[]
  pool: LibraryItem[]
  voice: boolean
  practice: (activity: Activity) => void
  save: Save
  busy: boolean
}) {
  const [q, setQ] = useState(''),
    [topic, setTopic] = useState('')
  const [kind, setKind] = useState('')
  const [level, setLevel] = useState('')
  const [pack, setPack] = useState<Pack>()
  const [removing, setRemoving] = useState<Pack>()
  const [limit, setLimit] = useState(40)
  const [message, setMessage] = useState('')
  const byLevel = useMemo(
    () => resolveEntries(items, level ? (i) => (i.level ?? 'ungraded') === level : undefined),
    [items, level],
  )
  const filtered = byLevel.filter(
    (i) =>
      (!topic || i.domain === topic) &&
      (!kind ||
        (kind === 'dialogue'
          ? i.dialogue
          : kind.startsWith('exercise-')
            ? i.exercises?.some((e) => 'exercise-' + e.type === kind)
            : i.kind === kind)) &&
      (matches(i, q) ||
        i.exercises?.some((e) => e.title.toLowerCase().includes(q.trim().toLowerCase()))),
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
      {items.some((i) => i.level !== 'N5') && (
        <div className="levelFilter">
          <label htmlFor="browse-level">Filter by level</label>
          <select
            id="browse-level"
            value={level}
            onChange={(e) => {
              setLevel(e.target.value)
              setLimit(40)
              setTopic('')
              setQ('')
              setKind('')
            }}
          >
            <option value="">All levels</option>
            {levels
              .filter((l) => items.some((i) => i.level === l))
              .map((l) => (
                <option key={l}>{l}</option>
              ))}
            {items.some((i) => !i.level) && <option value="ungraded">Ungraded</option>}
          </select>
          <small>
            {level
              ? 'Quick practice and browsing use this level. Your daily target stays the same.'
              : 'Quick practice follows your target. Choose a level to practice it directly.'}
          </small>
        </div>
      )}
      <QuickPractice
        items={level ? byLevel : pool}
        practice={practice}
        state={state}
        voice={voice}
        manual={!!level}
      />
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
            <JapaneseText text={pack.title} /> · v{pack.version}
          </h3>
          <p>
            {entryCount(pack.items.length)}. {packLevel(pack) && 'JLPT ' + packLevel(pack) + '. '}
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
                  setLevel('')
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
              <strong>
                <JapaneseText text={p.title} />
              </strong>
              {p.id === starter.id && <small>JLPT N5 practice and everyday Japanese</small>}
              {p.id !== starter.id && packLevel(p) && <small>JLPT {packLevel(p)}</small>}
              <small>
                {entryCount(p.items.length)} · v{p.version}
              </small>
            </div>
            <button className="circle" aria-label={'Export ' + p.title} onClick={() => downloadPack(p)}>
              <Download />
            </button>
            {p.id !== starter.id && (
              <button
                className="circle removePack"
                disabled={busy}
                aria-label={'Remove ' + p.title}
                onClick={() => {
                  setMessage('')
                  setRemoving(p)
                }}
              >
                <Trash2 />
              </button>
            )}
          </div>
        ))}
      </div>
      {removing && (
        <RemovalDialog
          pack={removing}
          state={state}
          busy={busy}
          onCancel={() => setRemoving(undefined)}
          onConfirm={async () => {
            if (await save((s) => removePack(s, removing))) {
              setMessage(removing.title + ' removed. Progress kept.')
              setPack(undefined)
              setTopic('')
              setKind('')
              setQ('')
              setLimit(40)
              setLevel('')
            }
            setRemoving(undefined)
          }}
        />
      )}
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
          {exerciseTypes.map((t) => (
            <option key={t} value={'exercise-' + t}>
              {activityTypes[t].label}
            </option>
          ))}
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
          {[...new Set(byLevel.map((i) => i.domain))].map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </div>
      <div className="list">
        {!filtered.length && <p>No matching entries.</p>}
        {filtered.slice(0, limit).map((i) => (
          <LibraryEntry
            key={i.sourcePack + '/' + i.key}
            item={i}
            state={state}
            practice={practice}
            voice={voice}
          />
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
  const [clearing, setClearing] = useState(false)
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
            <h3>{entryCount(personal(incoming).length)} in this file</h3>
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
        {preview && (
          <pre>
            <JapaneseText text={report(state.profile)} />
          </pre>
        )}
      </section>
      <section className="sheet data">
        <h2>Start over</h2>
        <p>Clear this device’s learning history and restart placement. Keep your packs and settings.</p>
        <div className="actions">
          <button
            className="outline removePack"
            disabled={busy || (!hasData && !state.placementStep)}
            onClick={() => {
              setMessage('')
              setClearing(true)
            }}
          >
            <Trash2 /> Clear progress
          </button>
        </div>
        {clearing && (
          <RemovalDialog
            state={state}
            busy={busy}
            onCancel={() => setClearing(false)}
            onConfirm={async () => {
              if (await save(clearProgress)) {
                setIncoming(undefined)
                setConfirm(false)
                setPreview(false)
                setMessage('Local progress cleared. Your packs and settings are unchanged.')
                window.scrollTo({ top: 0, behavior: 'instant' })
              }
              setClearing(false)
            }}
          />
        )}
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

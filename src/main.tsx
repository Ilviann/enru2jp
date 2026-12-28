import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  House,
  ChartNoAxesColumn,
  LibraryBig,
  Database,
  Settings,
  Volume2,
  VolumeX,
  Headphones,
  Check,
  WifiOff,
  CloudCheck,
  RefreshCw,
  Sunrise,
  Brain,
} from 'lucide-react'
import { choose, modes, identity, type Activity, type Mode } from './model'
import { placement, catalog, preparePractice } from './content'
import { dailyActivity } from './memoryPhrases'
import { practiced, storage, type State } from './store'
import { DataPanel, Library, Overview, Progress, StudyOptions, Target, type Save } from './Panels'
import { Options, SyncControl } from './SyncControls'
import { Study } from './Study'
import { JapaneseProvider } from './Japanese'
import { ContextStudy } from './ContextStudy'
import { MemoryCheck } from './MemoryCheck'
import { prepareMemory } from './memory'
import { stopPlayback, useVoice, VoiceContext } from './audio'
import { version } from '../package.json'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/lora'
import './style.css'
import './curriculum.css'
import './japanese.css'
import './memory.css'

const pages = {
  Study: House,
  Progress: ChartNoAxesColumn,
  Library: LibraryBig,
  Data: Database,
  Options: Settings,
}
type Page = keyof typeof pages
const choices = [
  { icon: Volume2, info: 'All exercises' },
  { icon: VolumeX, info: 'Text only' },
  { icon: Headphones, info: 'No speaking' },
]
const goTop = () => window.scrollTo({ top: 0, behavior: 'instant' })
function Status() {
  const [online, setOnline] = useState(navigator.onLine)
  const [cached, setCached] = useState(false)
  const [failed, setFailed] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    const worker = navigator.serviceWorker
    let controlled = !!worker?.controller
    const changed = () => {
      // First install also claims the page. Only offer a reload on later updates.
      if (controlled && worker.controller) setUpdateReady(true)
      controlled = !!worker.controller
    }
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    if (import.meta.env.PROD) {
      if (worker) {
        worker.addEventListener('controllerchange', changed)
        worker
          .register(import.meta.env.BASE_URL + 'sw.js', { scope: import.meta.env.BASE_URL })
          .then(() => navigator.serviceWorker.ready)
          .then(() => setCached(true))
          .catch(() => setFailed(true))
      } else setFailed(true)
    }
    return () => {
      worker?.removeEventListener('controllerchange', changed)
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  const label = !online
    ? 'Offline'
    : cached
      ? 'Offline ready'
      : failed
        ? 'Online only'
        : import.meta.env.DEV
          ? 'Local preview'
          : 'Preparing offline'
  return (
    <div className="status">
      {updateReady ? (
        <button onClick={() => window.location.reload()}>
          <RefreshCw /> Reload to update
        </button>
      ) : (
        <span className="connection">
          {online ? <CloudCheck /> : <WifiOff />} {label}
        </span>
      )}
      <span className="version" title="Japanese Tutor version">
        v{version}
      </span>
    </div>
  )
}
function Nav({ page, navigate }: { page: Page; navigate: (p: Page) => void }) {
  return (
    <header className="top">
      <div className="wrap">
        <button className="brand" onClick={() => navigate('Study')}>
          <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" />
          Japanese Tutor
        </button>
        <nav aria-label="Main">
          {(Object.keys(pages) as Page[]).map((name) => {
            const Icon = pages[name]
            return (
              <button
                key={name}
                onClick={() => navigate(name)}
                aria-current={page === name ? 'page' : undefined}
              >
                <Icon />
                {name}
              </button>
            )
          })}
        </nav>
        <Status />
      </div>
    </header>
  )
}
function App() {
  const [state, setState] = useState<State>()
  const [page, setPage] = useState<Page>('Study')
  const [memory, setMemory] = useState(false)
  const [current, setCurrent] = useState<{ activity: Activity; assessing: boolean; index: number }>()
  const [error, setError] = useState('')
  const [db] = useState(() =>
    storage(import.meta.env.BASE_URL, () =>
      setError('Close other Japanese Tutor tabs to finish updating local storage.'),
    ),
  )
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const [done, setDone] = useState(false)
  const [recent, setRecent] = useState<string[]>([])
  const [index, setIndex] = useState(0)
  const deviceVoice = useVoice()
  const voice = state?.textToSpeech && state.mode !== 'Silent' ? deviceVoice : undefined
  const items = useMemo(() => catalog(state?.packs ?? []), [state?.packs])
  const throughTarget = useMemo(
    () => preparePractice(items, state?.target ?? 'N5'),
    [items, state?.target],
  )
  const pool = useMemo(
    () => (state ? throughTarget(state.profile) : []),
    [throughTarget, state?.profile],
  )
  const reviewing = memory && !current
  const deck = useMemo(
    () => (reviewing && state ? prepareMemory(pool, state.profile, items) : undefined),
    [reviewing, pool, state?.profile, items],
  )
  useEffect(() => {
    db.read()
      .then((data) => {
        setState(data)
        setError('')
      })
      .catch((error) =>
        setError(
          error?.name === 'AbortError' || error?.name === 'QuotaExceededError'
            ? 'Couldn’t open your data. Check free space and reload. Keep this site’s data so the tutor can retry.'
            : 'Can’t open local storage. Enable site data and reload.',
        ),
      )
  }, [db])
  if (!state) return <div className="loading">{error || 'Opening Japanese Tutor…'}</div>
  const ready = state.placementStep >= placement.length
  const started = state.placementStep > 0
  const save: Save = async (change) => {
    if (busy.current) return false
    busy.current = true
    setSaving(true)
    try {
      const data = await db.update(state.revision, change)
      if (data.packs !== state.packs || data.target !== state.target || !data.profile.size) {
        setRecent([])
        setDone(false)
      }
      setState(data)
      setError('')
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed. Check your browser storage.')
      return false
    } finally {
      busy.current = false
      setSaving(false)
    }
  }
  function navigate(p: Page) {
    stopPlayback()
    setMemory(false)
    setCurrent(undefined)
    setDone(false)
    setPage(p)
    goTop()
  }
  function start(activity: Activity, assessing = false, scheduled = activity.item) {
    stopPlayback()
    setCurrent({ activity, assessing, index: index + 1 })
    setIndex(index + 1)
    // Skipping a vocabulary introduction should also defer its sentence.
    const deferred = scheduled === activity.item ? [] : [identity(scheduled)]
    setRecent([identity(activity.item), ...deferred, ...recent].slice(0, 3))
    goTop()
  }
  const recommend = () => {
    const activity = choose(pool, state.profile, state.mode, !!voice, recent, Date.now(), state.target)
    start(dailyActivity(activity, pool, state.profile, items), false, activity.item)
  }
  const begin = () =>
    ready ? recommend() : start({ item: placement[state.placementStep], skill: 'Reading' }, true)
  const next = (override?: Activity) => {
    if (current?.assessing && !ready) begin()
    else if (current?.assessing) {
      setCurrent(undefined)
      setDone(true)
      goTop()
    } else if (current && override) start(override)
    else recommend()
  }
  const selectMode = (mode: Mode) => save((s) => ({ ...s, mode }))
  const Lesson = current?.activity.exercise ? ContextStudy : Study
  const sync = (kind: 'progress' | 'packs') =>
    state.drive && (
      <SyncControl kind={kind} state={state} settings={state.drive} save={save} read={db.read} />
    )
  const title = ready
    ? 'Ready to study'
    : started
      ? 'Pick up where you left off'
      : 'Find your starting point'
  return (
    <>
      <Nav page={page} navigate={navigate} />
      {error && (
        <div role="alert" className="saveError">
          {error}
        </div>
      )}
      <VoiceContext.Provider value={voice}>
        <JapaneseProvider items={deck?.learned ?? items} show={state.showFurigana} showExamples={!deck}>
          <div className="wrap body">
            {current ? (
              <Lesson
                key={current.index}
                {...current}
                state={state}
                items={pool}
                voice={!!voice}
                busy={saving}
                onSave={(result) =>
                  save((s) =>
                    practiced(
                      s,
                      current.activity.item,
                      current.activity.skill,
                      result,
                      current.assessing,
                    ),
                  )
                }
                next={next}
                exit={() => navigate('Study')}
              />
            ) : deck ? (
              <MemoryCheck
                state={state}
                deck={deck}
                save={save}
                busy={saving}
                practice={recommend}
                exit={() => navigate('Study')}
              />
            ) : page === 'Progress' ? (
              <Progress state={state} items={items} sync={sync('progress')} />
            ) : page === 'Library' ? (
              <Library
                state={state}
                sync={sync('packs')}
                save={save}
                busy={saving}
                items={items}
                pool={pool}
                voice={!!voice}
                practice={start}
              />
            ) : page === 'Data' ? (
              <DataPanel state={state} save={save} busy={saving} />
            ) : page === 'Options' ? (
              <Options settings={state.drive} save={save}>
                <StudyOptions state={state} save={save} busy={saving} deviceVoice={deviceVoice} />
                <Target state={state} save={save} items={items} busy={saving} />
              </Options>
            ) : (
              <main className="home">
                <section className="hero">
                  <div className="landscape" aria-hidden="true" />
                  <div className="heroText">
                    <div className="eyebrow">
                      <Sunrise />
                      {ready ? (done ? 'Placement complete' : 'Daily practice') : 'Placement check'}
                    </div>
                    <h1>
                      {title}
                      <em>{ready ? '?' : '.'}</em>
                    </h1>
                    <p>
                      {ready
                        ? done
                          ? 'Your first results are below. Continue with practice tailored to you.'
                          : 'One exercise or a whole session. Go at your own pace.'
                        : started
                          ? state.placementStep +
                            ' of ' +
                            placement.length +
                            ' questions complete. Your answers are saved.'
                          : 'Six quick questions to tailor your Japanese practice to what you already know.'}
                    </p>
                    <div className="actions">
                      <button className="primary" disabled={saving} onClick={begin}>
                        {ready ? 'Start practice' : started ? 'Continue' : 'Start assessment'}{' '}
                        <ArrowRight />
                      </button>
                      {ready ? (
                        <button
                          className="outline memoryStart"
                          disabled={saving}
                          onClick={() => {
                            setMemory(true)
                            goTop()
                          }}
                        >
                          <Brain /> Memory check
                        </button>
                      ) : (
                        <button
                          className="textBtn"
                          disabled={saving}
                          onClick={() => save((s) => ({ ...s, placementStep: placement.length }))}
                        >
                          Skip assessment
                        </button>
                      )}
                    </div>
                  </div>
                </section>
                <section>
                  <div className="rowHead">
                    <h2>Study mode</h2>
                    {(state.target !== 'N5' || items.some((i) => i.level && i.level !== 'N5')) && (
                      <button className="textBtn" onClick={() => navigate('Options')}>
                        Target · {state.target} <ArrowRight />
                      </button>
                    )}
                  </div>
                  <div className="modes" role="group" aria-label="Study mode">
                    {modes.map((mode, i) => {
                      const { icon: Icon, info } = choices[i]
                      return (
                        <button
                          key={mode}
                          disabled={saving}
                          className="mode"
                          aria-pressed={mode === state.mode}
                          onClick={() => selectMode(mode)}
                        >
                          <div className="modeIcon">
                            <Icon />
                          </div>
                          <div>
                            <strong>{mode}</strong>
                            <small>{info}</small>
                          </div>
                          <span className="radio">{mode === state.mode && <Check />}</span>
                        </button>
                      )
                    })}
                  </div>
                  {!deviceVoice && state.textToSpeech && state.mode !== 'Silent' && (
                    <p className="voiceNote">
                      No Japanese voice detected. Listening requires a device voice or a pack recording.
                    </p>
                  )}
                </section>
                <section>
                  <Overview profile={state.profile} more={() => navigate('Progress')} />
                </section>
              </main>
            )}
          </div>
        </JapaneseProvider>
      </VoiceContext.Provider>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

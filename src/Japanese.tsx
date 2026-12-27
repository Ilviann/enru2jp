import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Lightbulb, Minus, Plus, X } from 'lucide-react'
import { AudioButton, stopPlayback, VoiceContext } from './audio'
import { readingParts, type Item } from './model'
import { lookup, type Tables } from './kanji'

type Term = Pick<Item, 'jp' | 'kana'>
type Target = { glyph: string; term?: Term }
const Guide = createContext<{
  show: boolean
  showExamples: boolean
  current?: string
  open: (target: Target, quiet: boolean) => void
}>({ show: true, showExamples: true, open: () => {} })
export const LookupHelp = createContext<{ used?: () => void; quiet?: boolean }>({})

export function JapaneseProvider({
  show,
  showExamples = true,
  items,
  children,
}: {
  show: boolean
  showExamples?: boolean
  items: Item[]
  children: ReactNode
}) {
  const [dialog, setDialog] = useState<{ target: Target; quiet: boolean }>()
  const value = useMemo(
    () => ({
      show,
      showExamples,
      open(target: Target, quiet: boolean) {
        stopPlayback()
        setDialog({ target, quiet })
      },
    }),
    [show, showExamples],
  )
  const voice = useContext(VoiceContext)
  return (
    <Guide.Provider value={value}>
      {children}
      {dialog && (
        <VoiceContext.Provider value={dialog.quiet ? undefined : voice}>
          <KanjiDialog initial={dialog.target} items={items} close={() => setDialog(undefined)} />
        </VoiceContext.Provider>
      )}
    </Guide.Provider>
  )
}

// Keep the annotated group together. A compound reading such as 今日 (きょう)
// often cannot be split faithfully into readings of its individual characters.
function Glyphs({ text, term }: { text: string; term?: Term }) {
  const { open, current } = useContext(Guide)
  const { used, quiet } = useContext(LookupHelp)
  if (!/\p{Script=Han}/u.test(text)) return text
  return text.split(/(\p{Script=Han})/gu).map((glyph, i) =>
    i % 2 && glyph !== current ? (
      <button
        key={i}
        type="button"
        lang="ja"
        aria-haspopup="dialog"
        aria-label={'Look up ' + glyph}
        className="kanji"
        onClick={(event) => {
          // A library summary may contain a character button.
          event.preventDefault()
          event.stopPropagation()
          used?.()
          open({ glyph, term }, !!quiet)
        }}
      >
        {glyph}
      </button>
    ) : (
      glyph
    ),
  )
}

function Ruby({ text, reading }: { text: string; reading?: string }) {
  const { show } = useContext(Guide)
  const base = <Glyphs text={text} term={reading ? { jp: text, kana: reading } : undefined} />
  return show && reading ? (
    <ruby>
      {base}
      <rt>{reading}</rt>
    </ruby>
  ) : (
    base
  )
}

export function Word({ item }: { item: Pick<Item, 'jp' | 'kana' | 'jpReadings'> }) {
  const { show } = useContext(Guide)
  const parts = item.jp === item.kana ? [{ text: item.jp, reading: undefined }] : readingParts(item)
  // Older packs can have one long, unsegmented reading. Allow both lines to wrap.
  const stacked = show && parts.some((p) => p.reading && (p.text.length > 7 || p.reading.length > 14))
  return (
    <span className={stacked ? 'word stacked' : 'word'} lang="ja">
      {stacked ? (
        <>
          <span>{item.kana}</span>
          <Glyphs text={item.jp} />
        </>
      ) : (
        parts.map(({ text, reading }, i) => <Ruby key={i} text={text} reading={reading} />)
      )}
    </span>
  )
}

export function JapaneseText({ text, readings }: { text: string; readings?: string[] }) {
  if (!readings) return <Glyphs text={text} />
  return text
    .split(/(\p{Script=Han}+)/gu)
    .map((part, i) => (i % 2 ? <Ruby key={i} text={part} reading={readings[(i - 1) / 2]} /> : part))
}

// The selection control and lookup buttons must be siblings. The selection
// control also covers the rest of the tile so kana and whitespace still work.
export function Choice({
  text,
  onClick,
  disabled,
  tile,
  item,
}: {
  text: string
  onClick: () => void
  disabled: boolean
  tile?: 'add' | 'remove'
  item?: Item
}) {
  const lang = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text) ? 'ja' : undefined
  const className = tile ? 'tileChoice' : 'answerChoice'
  if (!/\p{Script=Han}/u.test(text) && (!lang || tile))
    return (
      <button className={className} lang={lang} disabled={disabled} onClick={onClick}>
        {text}
      </button>
    )
  const Icon = tile ? (tile === 'add' ? Plus : Minus) : ArrowRight
  return (
    <span className="lookupChoice">
      <button className={className} aria-label={text} disabled={disabled} onClick={onClick}>
        <Icon aria-hidden="true" />
      </button>
      <span className="lookupLabel" lang="ja">
        {item ? <Word item={item} /> : <Glyphs text={text} />}
      </span>
    </span>
  )
}

let pending: Promise<Tables> | undefined
function loadTables() {
  async function get(url: URL) {
    const response = await fetch(url)
    if (!response.ok) throw Error('Dictionary unavailable')
    return (await response.json()).entries
  }
  // Vite fingerprints these files and the service worker caches them. Defer
  // parsing until the first tap, then share the same tables for later lookups.
  return (pending ??= Promise.all([
    get(new URL('../data/kanjidic.json', import.meta.url)),
    get(new URL('../data/kanjivg.json', import.meta.url)),
    import('./mnemonics'),
  ])
    .then(([dictionary, components, { mnemonics }]) => ({ dictionary, components, mnemonics }))
    .catch((error) => {
      pending = undefined
      throw error
    }))
}

function KanjiDialog({ initial, items, close }: { initial: Target; items: Item[]; close: () => void }) {
  const [history, setHistory] = useState([initial])
  const current = history[history.length - 1]
  const [tables, setTables] = useState<Tables>()
  const [failed, setFailed] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const dismiss = useRef<HTMLButtonElement>(null)
  const guide = useContext(Guide)
  const open = (next: Target) => {
    if (next.glyph !== current.glyph) {
      stopPlayback()
      setHistory([...history.slice(-15), next])
    }
  }
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useLayoutEffect(() => {
    scroll.current!.scrollTop = 0
    dismiss.current?.focus({ preventScroll: true })
  }, [current])
  useEffect(() => {
    let active = true
    if (!failed)
      loadTables().then(
        (data) => {
          if (active) setTables(data)
        },
        () => {
          if (active) setFailed(true)
        },
      )
    return () => {
      active = false
    }
  }, [failed])
  return (
    <dialog
      className="kanjiGuide"
      aria-label={'Kanji guide for ' + current.glyph}
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="guideBar">
        {history.length > 1 ? (
          <button
            className="textBtn"
            onClick={() => {
              stopPlayback()
              setHistory(history.slice(0, -1))
            }}
          >
            <ArrowLeft /> Back to {history.at(-2)!.glyph}
          </button>
        ) : (
          <div className="eyebrow">
            <BookOpen /> Kanji guide
          </div>
        )}
        <button ref={dismiss} className="circle" aria-label="Close kanji guide" onClick={close}>
          <X />
        </button>
      </div>
      <div className="guideBody" ref={scroll}>
        {!tables && !failed ? (
          <p role="status">Looking up {current.glyph}…</p>
        ) : (
          <Guide.Provider value={{ ...guide, open, current: current.glyph }}>
            <KanjiEntry
              key={current.glyph}
              target={current}
              items={items}
              tables={tables ?? { dictionary: {}, components: {}, mnemonics: {} }}
            />
          </Guide.Provider>
        )}
        {failed && (
          <p role="alert">
            The offline dictionary couldn’t load.{' '}
            <button className="textBtn" onClick={() => setFailed(false)}>
              Try again
            </button>
          </p>
        )}
      </div>
    </dialog>
  )
}

function ReadingRow({ title, readings }: { title: string; readings: string[] }) {
  if (!readings.length) return null
  return (
    <div>
      <dt>
        <JapaneseText text={title} />
      </dt>
      <dd lang="ja">{readings.join('、').replaceAll('.', '·')}</dd>
      <AudioButton text={readings.join('、').replaceAll('.', '')} label={'Play ' + title} />
    </div>
  )
}
function KanjiEntry({ target, items, tables }: { target: Target; items: Item[]; tables: Tables }) {
  const { showExamples } = useContext(Guide)
  const { glyph, term } = target
  const info = lookup(glyph, tables, items)
  const {
    definition,
    other,
    radical,
    shape,
    highlight,
    strokes,
    parts,
    mnemonic,
    sound,
    family,
    on,
    kun,
    special,
    taught,
    card,
  } = info
  const compound = term && term.jp !== glyph && term.jp.length <= 8 ? term : undefined
  const words = info.words.filter((i) => i.jp !== compound?.jp).slice(0, compound ? 1 : 2)
  const labeled = (c: string) => <Glyphs text={c} />
  const hasReadings = !!(on.length || kun.length || special)
  return (
    <>
      <div className="guideHeading">
        <div className="guideSymbol" lang="ja">
          {shape || highlight ? (
            <svg viewBox="0 0 109 109" role="img" aria-label={glyph}>
              <path d={shape} />
              <path d={highlight} stroke="var(--red)" />
            </svg>
          ) : (
            glyph
          )}
        </div>
        <div>
          <h2>
            <JapaneseText text={definition ?? 'No definition available'} />
          </h2>
          {!!other.length && <p>{other.slice(0, 4).join(', ')}</p>}
          <small>
            <span lang="ja">{glyph}</span>
            {strokes ? ' · ' + strokes + (strokes === 1 ? ' stroke' : ' strokes') : ''}
          </small>
        </div>
      </div>
      <dl className="guideFacts">
        {radical && (
          <div>
            <dt>Radical</dt>
            <dd>
              <b lang="ja">{labeled(radical.glyph)}</b> {radical.name} <small>#{radical.number}</small>
            </dd>
          </div>
        )}
        {!!parts.length && (
          <div>
            <dt>Other parts</dt>
            <dd>
              {parts.map((p) => (
                <span key={p.glyph}>
                  <b lang="ja">{labeled(p.glyph)}</b> {p.name}
                </span>
              ))}
            </dd>
          </div>
        )}
        {compound && <ReadingRow title={compound.jp} readings={[compound.kana]} />}
        <ReadingRow title="On’yomi" readings={on} />
        <ReadingRow title="Kun’yomi" readings={kun} />
        {special && <ReadingRow title="Name" readings={[special]} />}
        {!hasReadings && (
          <ReadingRow
            title="Readings"
            readings={taught.length ? taught : term?.jp === glyph ? [term.kana] : []}
          />
        )}
      </dl>
      {kun.some((s) => s.includes('.')) && <small>The dot marks kana written after the kanji.</small>}
      <section className="guideMemory">
        <h3>
          <Lightbulb /> Memory aids
        </h3>
        {mnemonic && (
          <p>
            <JapaneseText text={mnemonic} />
          </p>
        )}
        {sound && (
          <p>
            Listen for <b lang="ja">{on[0]}</b> in both {glyph} and {labeled(sound.jp)} (
            {sound.en.toLowerCase()}).
          </p>
        )}
        {family && (
          <p>
            Find the same radical in {labeled(family.jp)} ({family.en.toLowerCase()}).
          </p>
        )}
        {!mnemonic && !family && !sound && (
          <p>
            Picture {definition?.toLowerCase() ?? glyph} in a scene you know. Say the reading as you
            trace the shape with your eyes.
          </p>
        )}
      </section>
      {!!words.length && (
        <section className="guideWords">
          <h3>In words</h3>
          {words.map((w) => (
            <div key={w.jp + w.kana}>
              <Word item={w} />
              <span>
                <JapaneseText text={w.en} />
              </span>
              <AudioButton text={w.kana} label={'Play ' + w.jp} />
            </div>
          ))}
        </section>
      )}
      {showExamples && card && !words.length && (
        <div className="guideExample">
          <div lang="ja">
            <JapaneseText text={card.example} readings={card.readings} />{' '}
            <AudioButton text={card.example} label="Play example" />
          </div>
          <p>
            <JapaneseText text={card.translation} />
          </p>
        </div>
      )}
      <small className="guideSource">
        <a href="https://www.edrdg.org/wiki/KANJIDIC_Project.html" target="_blank" rel="noreferrer">
          KANJIDIC2
        </a>{' '}
        ·{' '}
        <a href="https://kanjivg.tagaini.net/" target="_blank" rel="noreferrer">
          KanjiVG
        </a>{' '}
        ·{' '}
        <a href={import.meta.env.BASE_URL + 'kanji-sources.txt'} target="_blank" rel="noreferrer">
          Credits and licenses
        </a>
      </small>
    </>
  )
}

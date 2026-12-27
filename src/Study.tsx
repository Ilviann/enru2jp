import { useState, useRef, useEffect, useMemo } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Lightbulb,
  RotateCcw,
  Shuffle,
  Eye,
  ArrowUpRight,
  BookOpen,
  AudioLines,
  Mic,
  PenLine,
  Blocks,
  MessagesSquare,
} from 'lucide-react'
import { toHiragana } from 'wanakana'
import { placement, answers, shuffled } from './content'
import { assembly, matchesAssembly } from './assembly'
import { asExample, newPhrase } from './generation'
import {
  accepts,
  afterLesson,
  hasJapanese,
  examplePools,
  identity,
  personal,
  totals,
  type Item,
  type Result,
  type Activity,
  type UsageExample,
} from './model'
import { AudioButton, LineAudio, SpokenChoice } from './audio'
import { Choice, JapaneseText, LookupHelp, Word } from './Japanese'
import { type State } from './store'

export const skillIcons = {
  Reading: BookOpen,
  Listening: AudioLines,
  Speaking: Mic,
  Recall: PenLine,
  Grammar: Blocks,
}

function Sentence({
  item,
  state,
  translate = true,
}: {
  item: UsageExample
  state: State
  translate?: boolean
}) {
  return (
    <div className="sentence">
      <div>
        <div lang="ja">
          <JapaneseText text={item.example} readings={item.readings} />
        </div>
        {translate && (
          <span>
            <JapaneseText text={item.translation} /> <LineAudio text={item.translation} />
          </span>
        )}
      </div>
      {state.mode !== 'Silent' && (
        <AudioButton text={item.example} label={'Play sentence: ' + item.example} />
      )}
    </div>
  )
}
function Example({
  options,
  state,
  advanced = false,
}: {
  options: UsageExample[]
  state: State
  advanced?: boolean
}) {
  const [index, setIndex] = useState(() =>
    options.length > 1 ? Math.floor(Math.random() * options.length) : 0,
  )
  const item = options[index % options.length]
  return (
    <div className="example">
      {advanced && <small>In context</small>}
      <div aria-live={options.length > 1 ? 'polite' : undefined} aria-atomic="true">
        <Sentence key={item.example} item={item} state={state} />
      </div>
      {options.length > 1 && (
        <button className="textBtn" onClick={() => setIndex((i) => (i + 1) % options.length)}>
          <Shuffle /> {advanced ? 'Another sentence' : 'Another example'}
        </button>
      )}
    </div>
  )
}
function GeneratedExample({ item, state }: { item: Item; state: State }) {
  const [sentence, setSentence] = useState(() => newPhrase(item))
  const next = useMemo(() => sentence && newPhrase(item, sentence.jp), [item, sentence])
  if (!sentence) return null
  return (
    <div className="example">
      <small>Same pattern, new words</small>
      <div aria-live="polite" aria-atomic="true">
        <Sentence key={sentence.jp} item={asExample(sentence)} state={state} />
      </div>
      {next && (
        <button className="textBtn" onClick={() => setSentence(next)}>
          <Shuffle /> Another variation
        </button>
      )}
    </div>
  )
}
function Examples({ item, state, single = false }: { item: Item; state: State; single?: boolean }) {
  const pools = single ? null : examplePools(item, state.profile)
  return (
    <div className="examples">
      <Example options={[item]} state={state} />
      {!single && item.generator && <GeneratedExample item={item} state={state} />}
      {pools && pools.regular.length > 0 && <Example options={pools.regular} state={state} />}
      {pools && pools.advanced.length > 0 && <Example options={pools.advanced} state={state} advanced />}
    </div>
  )
}
const pronounce = (item: Item) => (item.kind === 'kanji' || item.kind === 'word' ? item.kana : item.jp)
function Dialogue({
  line,
  state,
  translate,
}: {
  line: NonNullable<Item['dialogue']>
  state: State
  translate: boolean
}) {
  return (
    <div className="dialogue">
      <p>
        <JapaneseText text={line.situation} />
        <LineAudio text={line.situation} />
      </p>
      <Sentence item={line} state={state} translate={translate} />
    </div>
  )
}
export function Detail({ item, state }: { item: Item; state: State }) {
  return (
    <div className="detail">
      {item.dialogue && <Dialogue line={item.dialogue} state={state} translate />}
      <div className={item.jp.length > 6 ? 'jp long' : 'jp'}>
        <Word item={item} />
      </div>
      <div className="definition">
        <JapaneseText text={item.en} />{' '}
        {state.mode !== 'Silent' && <AudioButton text={pronounce(item)} />}
      </div>
      <p>
        <JapaneseText text={item.note} /> <LineAudio text={item.note} label="Play note" />
      </p>
      {item.pattern && (
        <small className="pattern">
          <JapaneseText text={item.pattern} /> <LineAudio text={item.pattern} label="Play pattern" />
        </small>
      )}
      <Examples item={item} state={state} />
    </div>
  )
}
export function AnswerInput({
  speaking = false,
  dictation = false,
  busy,
  submit,
}: {
  speaking?: boolean
  dictation?: boolean
  busy: boolean
  submit: (v: string) => void
}) {
  const [input, setInput] = useState('')
  const [romaji, setRomaji] = useState(true)
  const typed = romaji ? toHiragana(input) : input
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (speaking || input.trim()) submit(speaking ? input : typed)
      }}
    >
      {!speaking && (
        <div className="toggles">
          {['Romaji', 'Japanese'].map((label, i) => (
            <button
              type="button"
              className={romaji === (i === 0) ? 'active' : ''}
              key={label}
              onClick={() => {
                setInput('')
                setRomaji(i === 0)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <input
        lang={speaking || !romaji ? 'ja' : 'en'}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-label="Your answer"
        placeholder={
          speaking ? 'Type or dictate (optional)' : romaji ? 'Type in romaji' : 'Type in Japanese'
        }
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
      {!speaking && romaji && (
        <div className="translit" lang="ja">
          <JapaneseText text={typed} />{' '}
          {!dictation && <LineAudio text={typed} label="Play your answer" />}
        </div>
      )}
      {!dictation && (speaking || !romaji) && <LineAudio text={input} label="Play your answer" />}
      <button disabled={busy || (!speaking && !input.trim())} className="primary">
        {speaking ? 'Reveal answer' : 'Check answer'} <ArrowRight />
      </button>
    </form>
  )
}
export type StudyProps = {
  activity: Activity
  state: State
  items: Item[]
  assessing: boolean
  busy: boolean
  onSave: (result: Result) => Promise<boolean>
  voice: boolean
  next: (override?: Activity) => void
  exit: () => void
}
export function Study({
  activity,
  state,
  items,
  assessing,
  busy,
  onSave,
  next,
  exit,
  voice,
}: StudyProps) {
  const { skill } = activity
  const item = activity.sentence ?? activity.item
  const [teaching, setTeaching] = useState(!!activity.teach)
  const dialogue = skill === 'Reading' && !assessing ? item.dialogue : undefined
  const [choices] = useState(() =>
    dialogue
      ? shuffled([item.jp, ...dialogue.choices])
      : skill === 'Reading' || skill === 'Listening'
        ? answers(item, items)
        : [],
  )
  const [build] = useState(() => {
    if (skill !== 'Grammar') return
    const direction =
      activity.buildIn ?? (totals(personal(state.profile), 'Grammar').attempts % 2 ? 'en' : 'ja')
    return assembly(item, items, direction)
  })
  const [used, setUsed] = useState<number[]>([])
  const [input, setInput] = useState('')
  const [consulted, setConsulted] = useState(false)
  const [hint, setHint] = useState(false)
  const [mistake, setMistake] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [result, setResult] = useState<Result>()
  const counter = useRef(state.placementStep + 1)
  const feedback = useRef<HTMLDivElement>(null)
  const checkTiles = useRef<HTMLDivElement>(null)
  const retry = useRef<HTMLDivElement>(null)
  const clue = useRef<HTMLParagraphElement>(null)
  const Icon = dialogue ? MessagesSquare : skillIcons[skill]
  const stat = state.profile.get(identity(activity.item))?.skills[skill]
  const firstTry = !stat || stat.score < 0.65
  const clueText = activity.sentence
    ? activity.item.jp + ' · ' + activity.item.en
    : dialogue || firstTry
      ? item.note
      : skill === 'Recall'
        ? 'The reading begins with ' + item.kana[0] + '…'
        : item.example + ' · ' + item.translation
  const reading = skill === 'Reading',
    listening = skill === 'Listening',
    speaking = skill === 'Speaking'
  const prompts = {
    Reading: dialogue?.continuation
      ? 'What would you say next?'
      : dialogue
        ? 'Which reply fits?'
        : item.kind === 'kana'
          ? 'How do you read this?'
          : 'What does this mean?',
    Listening: 'What do you hear?',
    Speaking: 'Say this in Japanese',
    Recall: item.kind === 'kanji' ? 'Type the kanji or a reading' : 'Type this in Japanese',
    Grammar: build?.lang === 'en' ? 'Build the sentence in English' : 'Build the sentence in Japanese',
  }
  const answer = dialogue ? item.jp : item.en
  const finalCheck = assessing && counter.current === placement.length
  const supported = hint || !!mistake || consulted
  const followup =
    activity.teach && result ? afterLesson(item, state.profile, state.mode, voice) : undefined
  useEffect(() => {
    if (result) feedback.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [result])
  useEffect(() => {
    if (build && used.length === build.solution.length)
      checkTiles.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [build, used.length])
  useEffect(() => {
    // On a phone the tile bank or the six options can fill the screen.
    // Bring a new message above them back into view.
    const message = retry.current ?? clue.current
    message?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [mistake, hint])
  async function finish(r: Result) {
    if (result || busy) return
    if (await onSave(r)) setResult(r)
  }
  function check(value: string) {
    const correct = build
      ? matchesAssembly(
          item,
          build,
          used.map((i) => build.tiles[i]),
        )
      : reading || listening
        ? value === answer
        : accepts(item, value)
    if (correct) void finish(supported ? 'assisted' : 'independent')
    else if (!mistake && !assessing && choices.length !== 2) {
      setMistake(value)
      if (firstTry) setHint(true)
      if (skill === 'Grammar') setUsed([])
    } else void finish('missed')
  }
  // Keep the result and navigation together even on a short phone. A
  // construction can have a model, a note and several generated examples.
  const extended = !!item.generator && !assessing
  const explanation = result && (
    <>
      {(result !== 'independent' || firstTry) && (
        <p>
          {activity.sentence && (
            <>
              <Word item={activity.item} /> · <JapaneseText text={activity.item.en} />
              <br />
            </>
          )}
          <JapaneseText text={item.note} /> <LineAudio text={item.note} label="Play note" />
        </p>
      )}
      <Examples item={item} state={state} single={assessing} />
    </>
  )
  return (
    <LookupHelp.Provider
      value={{
        used: !teaching && !result && !revealed ? () => setConsulted(true) : undefined,
        quiet: listening && !result,
      }}
    >
      <main className="session">
        <div className="sessionTop">
          {assessing || !result ? (
            <button className="textBtn" onClick={exit} disabled={busy}>
              <ArrowLeft /> {assessing ? 'Pause' : 'Finish'}
            </button>
          ) : (
            <span />
          )}
          {assessing ? (
            <span>
              Placement · {counter.current} of {placement.length}
            </span>
          ) : (
            <span>
              <JapaneseText text={item.theme} />
            </span>
          )}
          {!assessing && !result ? (
            <button className="textBtn" disabled={busy} onClick={() => next()}>
              Skip <ArrowUpRight />
            </button>
          ) : (
            <span />
          )}
        </div>
        <section className="sheet exercise">
          {assessing && (
            <div className="meter">
              <div
                style={{ width: (100 * (counter.current - Number(!result))) / placement.length + '%' }}
              />
            </div>
          )}
          <div className="eyebrow">
            <Icon size={16} /> {teaching ? 'Mini-lesson' : dialogue ? 'Dialogue' : skill}
          </div>
          {teaching ? (
            <>
              <Detail item={item} state={state} />
              <button className="primary" onClick={() => setTeaching(false)}>
                Try it <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <h1>{prompts[skill]}</h1>
              {activity.sentence && (
                <small className="pattern">
                  New sentence · <JapaneseText text={item.pattern!} />
                </small>
              )}
              {dialogue ? (
                <Dialogue line={dialogue} state={state} translate={!!result || hint} />
              ) : reading || build?.lang === 'en' ? (
                <div className={item.jp.length > 6 ? 'jp long' : 'jp'}>
                  <Word item={item} />{' '}
                  <AudioButton label={'Play prompt: ' + item.jp} text={pronounce(item)} />
                </div>
              ) : listening ? (
                <AudioButton large text={pronounce(item)} />
              ) : (
                <h2 className="cue">
                  <JapaneseText text={item.en} /> <LineAudio text={item.en} />
                </h2>
              )}
              {!result && !revealed && (
                <>
                  {speaking ? (
                    <p>
                      Speak aloud, then compare your answer. You can also use your keyboard’s dictation.
                    </p>
                  ) : null}
                  {consulted && !hint && !mistake && <small role="status">Kanji help used</small>}
                  {!!mistake && (
                    <div className="retry" role="status" ref={retry}>
                      Not quite. Give it one more try.
                    </div>
                  )}
                  {hint && !assessing && (
                    <p className="hint" ref={clue}>
                      <Lightbulb />{' '}
                      <span>
                        {activity.sentence && 'Compare with '}
                        <JapaneseText text={clueText} />
                      </span>
                      {!(listening && choices.some(hasJapanese)) && (
                        <LineAudio text={clueText} label="Play hint" />
                      )}
                    </p>
                  )}
                  {(reading || listening) && (
                    <div className="choices" lang={dialogue ? 'ja' : 'en'}>
                      {choices.map((c) => (
                        <SpokenChoice key={c} text={c} locked={listening}>
                          <Choice text={c} disabled={busy || mistake === c} onClick={() => check(c)} />
                        </SpokenChoice>
                      ))}
                    </div>
                  )}
                  {(speaking || skill === 'Recall') && (
                    <AnswerInput
                      busy={busy}
                      speaking={speaking}
                      submit={(value) => {
                        if (speaking) {
                          setInput(value)
                          setRevealed(true)
                        } else check(value)
                      }}
                    />
                  )}
                  {build && (
                    <>
                      <div
                        className="tiles target"
                        role="group"
                        aria-label="Your sentence"
                        lang={build.lang}
                      >
                        {used.map((i) => (
                          <Choice
                            key={i}
                            tile="remove"
                            text={build.tiles[i]}
                            disabled={busy}
                            onClick={() => setUsed(used.filter((n) => n !== i))}
                          />
                        ))}
                        {!used.length && (
                          <span lang="en">Choose {build.solution.length} tiles in order</span>
                        )}
                        {!!used.length && (
                          <small lang="en" aria-live="polite">
                            {used.length} / {build.solution.length}
                          </small>
                        )}
                        {build.lang === 'ja' && (
                          <LineAudio
                            text={used.map((i) => build.tiles[i]).join('')}
                            label="Play your sentence"
                          />
                        )}
                      </div>
                      <div className="tiles" role="group" aria-label="Available tiles" lang={build.lang}>
                        {build.tiles.map((t, i) => (
                          <SpokenChoice key={i} tile text={t}>
                            <Choice
                              tile="add"
                              text={t}
                              disabled={
                                busy || used.includes(i) || used.length === build.solution.length
                              }
                              onClick={() => setUsed([...used, i])}
                            />
                          </SpokenChoice>
                        ))}
                      </div>
                      <div ref={checkTiles} className="actions checkTiles">
                        <button
                          className="circle"
                          disabled={busy || !used.length}
                          aria-label="Clear words"
                          onClick={() => setUsed([])}
                        >
                          <RotateCcw />
                        </button>
                        <button
                          className="primary"
                          disabled={busy || used.length !== build.solution.length}
                          onClick={() =>
                            check(used.map((i) => build.tiles[i]).join(build.lang === 'en' ? ' ' : ''))
                          }
                        >
                          Check answer <ArrowRight />
                        </button>
                      </div>
                    </>
                  )}
                  {!speaking && (
                    <div className="actions extra">
                      {!assessing && !hint && (
                        <button className="textBtn" onClick={() => setHint(true)}>
                          <Lightbulb /> Hint
                        </button>
                      )}
                      <button className="textBtn" disabled={busy} onClick={() => finish('missed')}>
                        {assessing ? 'I’m not sure' : 'Show answer'}
                      </button>
                    </div>
                  )}
                </>
              )}
              {revealed && !result && (
                <div className="reveal">
                  {input && (
                    <p lang="ja">
                      <JapaneseText text={input} /> <LineAudio text={input} label="Play your answer" />
                    </p>
                  )}
                  <Detail item={item} state={state} />
                  <p>How did you do?</p>
                  <div className="ratings">
                    {(['missed', 'assisted', 'independent'] as const).map((r, i) => (
                      <button key={r} disabled={busy} onClick={() => finish(r)}>
                        {['Missed it', 'Close', 'Got it'][i]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {result && (
                <div className="feedback" aria-live="polite">
                  <div className="answerSummary" ref={feedback}>
                    <div className={result === 'missed' ? 'retry' : 'success'}>
                      {result !== 'missed' ? <Check /> : <Eye />}
                      {speaking
                        ? 'Self-assessment saved'
                        : result === 'missed'
                          ? 'Let’s review'
                          : result === 'assisted'
                            ? 'Correct with help'
                            : 'Correct'}
                    </div>
                    <div className="definition">
                      <span lang="ja">
                        <JapaneseText text={item.jp} />
                        {item.jp !== item.kana ? ' (' + item.kana + ')' : ''}
                      </span>{' '}
                      · <JapaneseText text={item.en} />
                      {state.mode !== 'Silent' && <AudioButton text={pronounce(item)} />}
                    </div>
                    {!extended && explanation}
                    <div className="actions">
                      {!assessing && (
                        <button className="outline" onClick={exit} disabled={busy}>
                          Finish
                        </button>
                      )}
                      <button className="primary" disabled={busy} onClick={() => next(followup)}>
                        {finalCheck ? 'See results' : followup ? 'Practice again' : 'Next'}{' '}
                        <ArrowRight />
                      </button>
                    </div>
                  </div>
                  {extended && <div className="patternReview">{explanation}</div>}
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </LookupHelp.Provider>
  )
}

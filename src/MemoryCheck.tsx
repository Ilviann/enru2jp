import { useContext, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Brain,
  Check,
  ChevronRight,
  Eye,
  Headphones,
  Languages,
  ListChecks,
  LockKeyhole,
  RotateCcw,
  ScanText,
  Shuffle,
} from 'lucide-react'
import { AudioButton, pronounce, SpokenChoice, stopPlayback, VoiceContext } from './audio'
import { shuffled } from './content'
import { Choice, JapaneseText, LookupHelp, Word } from './Japanese'
import {
  checks,
  kinds,
  memoryRound,
  type MemoryDeck,
  inJapanese,
  spoken,
  type Check as Kind,
  type MemoryQuestion,
  type Selection,
} from './memory'
import { practiced, type State } from './store'
import type { Result } from './model'
import type { Save } from './Panels'

const descriptions = {
  read: 'Choose the English meaning',
  kanji: 'Recognize a single character',
  kana: 'Read hiragana and katakana',
  translate: 'Choose the Japanese text',
  transcribe: 'Match speech to Japanese',
  listen: 'Match speech to English',
}
const material = { all: 'Both', words: 'Words', phrases: 'Phrases' }
type Material = keyof typeof material

function reviewCounts(deck: MemoryDeck) {
  const words = deck.words.pools.read.entries.length
  const phrases = deck.phrases.pools.read.entries.length
  return [
    deck.available.includes('kana') && deck.pools.kana.entries.length + ' kana',
    deck.available.includes('kanji') && deck.pools.kanji.entries.length + ' kanji',
    deck.words.available.includes('read') && words + ' words',
    deck.phrases.available.includes('read') && phrases + (phrases === 1 ? ' phrase' : ' phrases'),
  ]
    .filter(Boolean)
    .join(' · ')
}
const icons = {
  read: BookOpen,
  kanji: ScanText,
  translate: Languages,
  transcribe: AudioLines,
  listen: Headphones,
}
type Attempt = { result: Result | 'skipped'; selected?: string }
type Round = { selection: Selection; questions: MemoryQuestion[]; index: number; attempts: Attempt[] }

function ReviewLine({ question: { item } }: { question: MemoryQuestion }) {
  return (
    <div className="memoryPair">
      <div>
        <Word item={item} />
        <p>
          <JapaneseText text={item.en} />
        </p>
      </div>
      <AudioButton text={pronounce(item)} label={'Play answer: ' + item.jp} />
    </div>
  )
}

function Question({
  question,
  attempt,
  busy,
  answer,
  advance,
  last,
  finish,
}: {
  question: MemoryQuestion
  attempt?: Attempt
  busy: boolean
  answer: (attempt: Attempt) => void
  advance: () => void
  finish: () => void
  last: boolean
}) {
  const { kind, item, options } = question
  const listening = spoken(kind)
  const japanese = inJapanese(kind)
  const [help, setHelp] = useState(false)
  const feedback = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const available = !!useContext(VoiceContext) || !listening
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (attempt) {
      feedback.current?.focus({ preventScroll: true })
      feedback.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [attempt])
  function choose(selected?: string) {
    const correct = selected === question.answer
    answer({ result: correct ? (help ? 'assisted' : 'independent') : 'missed', selected })
  }
  return (
    <LookupHelp.Provider
      value={{ used: attempt ? undefined : () => setHelp(true), quiet: listening && !attempt }}
    >
      <section className="sheet exercise memoryQuestion">
        <div className="eyebrow">
          <Brain /> {checks[kind].name}
        </div>
        <h1 tabIndex={-1} ref={title}>
          {checks[kind].prompt}
        </h1>
        {attempt ? (
          <div className="feedback" aria-live="polite" tabIndex={-1} ref={feedback}>
            <div className={attempt.result === 'missed' ? 'retry' : 'success'}>
              {attempt.result === 'missed' ? (
                <>
                  <Eye /> Let’s review
                </>
              ) : (
                <>
                  <Check /> {attempt.result === 'assisted' ? 'Correct with help' : 'Correct'}
                </>
              )}
            </div>
            <ReviewLine question={question} />
            {attempt.result === 'missed' && attempt.selected && (
              <p className="memorySelected">
                You chose “<JapaneseText text={attempt.selected} />”
              </p>
            )}
            {item.pattern ? (
              <p className="pattern">
                <JapaneseText text={item.pattern} />
              </p>
            ) : (
              <p>
                <JapaneseText text={item.note} />
              </p>
            )}
            <div className="actions">
              {!last && (
                <button className="outline" disabled={busy} onClick={finish}>
                  Finish
                </button>
              )}
              <button className="primary" disabled={busy} onClick={advance}>
                {last ? 'See results' : 'Next'} <ArrowRight />
              </button>
            </div>
          </div>
        ) : (
          <>
            {listening ? (
              <AudioButton
                large
                autoPlay
                text={pronounce(item)}
                label={item.kind === 'word' ? 'Replay word' : 'Replay phrase'}
              />
            ) : kind === 'translate' ? (
              <h2 className="cue">
                <JapaneseText text={item.en} />
              </h2>
            ) : (
              <div className={kind === 'read' ? 'jp long' : 'jp'}>
                <Word item={item} />
              </div>
            )}
            {available && (
              <>
                {japanese && options.some((o) => /\p{Script=Han}/u.test(o.text)) && (
                  <small className="choiceHelp">Tap a kanji for help or → to choose.</small>
                )}
                {help && (
                  <small className="usedHelp" role="status">
                    Kanji help used
                  </small>
                )}
                <div
                  className={'choices' + (kind === 'read' || kind === 'listen' ? ' phraseChoices' : '')}
                  lang={japanese ? 'ja' : 'en'}
                >
                  {options.map((option) => (
                    <SpokenChoice
                      key={option.text}
                      text={option.item ? pronounce(option.item) : option.text}
                      locked={listening}
                    >
                      <Choice
                        text={option.text}
                        item={option.item}
                        disabled={busy}
                        onClick={() => choose(option.text)}
                      />
                    </SpokenChoice>
                  ))}
                </div>
                <div className="actions extra">
                  <button className="textBtn" disabled={busy} onClick={() => choose()}>
                    Show answer
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </section>
    </LookupHelp.Provider>
  )
}

export function MemoryCheck({
  state,
  deck,
  busy,
  save,
  practice,
  exit,
}: {
  state: State
  deck: MemoryDeck
  busy: boolean
  save: Save
  practice: () => void
  exit: () => void
}) {
  const voice = !!useContext(VoiceContext)
  const [round, setRound] = useState<Round>()
  const [error, setError] = useState('')
  const [focus, setFocus] = useState<Material>('all')
  const active = focus === 'all' ? deck : deck[focus]
  const { available } = active
  const canFocus = deck.words.available.includes('read') && deck.phrases.available.includes('read')
  function enabled(kind: Selection) {
    return available.some((k) => (kind === 'mixed' || k === kind) && (voice || !spoken(k)))
  }
  function move(next?: Round) {
    stopPlayback()
    if (!next && !canFocus) setFocus('all')
    setRound(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function begin(selection: Selection, repeat?: MemoryQuestion[]) {
    const questions = repeat
      ? repeat
          .filter((q) => voice || !spoken(q.kind))
          .map((q) => ({ ...q, options: shuffled(q.options) }))
      : memoryRound(selection, active, voice, round?.questions)
    if (!questions.length) {
      setError('No matching questions are available in this mode.')
      return
    }
    setError('')
    move({ selection, questions, index: 0, attempts: [] })
  }
  function checkButton(kind: Kind) {
    const Icon = kind === 'kana' ? null : icons[kind]
    const ready = enabled(kind)
    const hint =
      kind === 'kana'
        ? 'Learn two different sounds'
        : kind === 'kanji'
          ? 'Learn two different meanings'
          : 'Practice words or phrases'
    return (
      <button
        key={kind}
        aria-label={checks[kind].name}
        aria-describedby={'hint-' + kind}
        disabled={busy || !ready}
        className="sheet checkType"
        onClick={() => begin(kind)}
      >
        <span className="modeIcon" aria-hidden="true">
          {Icon ? <Icon /> : 'あ'}
        </span>
        <span>
          <strong>{checks[kind].name}</strong>
          <small id={'hint-' + kind}>{available.includes(kind) ? descriptions[kind] : hint}</small>
        </span>
        {ready ? <ChevronRight /> : <LockKeyhole />}
      </button>
    )
  }
  if (!round)
    return (
      <main className="panel memoryMenu">
        <div className="memoryIntro">
          <div>
            <div className="memoryTitle">
              <button className="textBtn" aria-label="Back to study" onClick={exit}>
                <ArrowLeft />
                <span>Back to study</span>
              </button>
              <h1>Memory check</h1>
            </div>
            <p>
              {enabled('mixed')
                ? 'Review up to six cards per round.'
                : 'Each check needs two distinct answers.'}
            </p>
            {enabled('mixed') && <small>{reviewCounts(deck)}</small>}
            {available.length < kinds.length && (
              <small>
                Answer correctly without help and keep a Reading score of at least 50%. For grammar
                cards, a Grammar score also counts.
              </small>
            )}
          </div>
          {enabled('mixed') ? (
            <button className="primary" disabled={busy} onClick={() => begin('mixed')}>
              <Shuffle /> Mixed check
            </button>
          ) : (
            <button className="primary" disabled={busy} onClick={practice}>
              Start practice <ArrowRight />
            </button>
          )}
        </div>
        <section>
          <h2>Characters</h2>
          <div className="checkGrid">
            {checkButton('kana')}
            {checkButton('kanji')}
          </div>
        </section>
        <section>
          <div className="filterRow">
            <h2>Translation and listening</h2>
            {canFocus && (
              <div className="toggles" role="group" aria-label="Translation and listening material">
                {(Object.keys(material) as Material[]).map((key) => (
                  <button
                    key={key}
                    className={focus === key ? 'active' : ''}
                    aria-pressed={focus === key}
                    disabled={busy}
                    onClick={() => setFocus(key)}
                  >
                    {material[key]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="checkGrid">
            {checkButton('read')}
            {checkButton('translate')}
          </div>
          {!voice && (
            <p className="voiceNote">
              {state.mode === 'Silent'
                ? 'Switch to Normal or Headphones on the study screen to listen.'
                : !state.textToSpeech
                  ? 'Turn on text-to-speech in Options to listen.'
                  : 'Listening needs a Japanese voice on this device.'}
            </p>
          )}
          <div className="checkGrid">{kinds.filter(spoken).map(checkButton)}</div>
        </section>
        {error && <p role="alert">{error}</p>}
      </main>
    )
  const { questions, selection, index, attempts } = round
  const current = questions[index]
  const attempt = attempts[index]
  async function answer(response: Attempt) {
    if (busy || attempt) return
    const result = response.result
    if (
      result !== 'skipped' &&
      !(await save((s) => practiced(s, current.source, checks[current.kind].skill, result, false)))
    )
      return
    const next = { ...round!, attempts: [...attempts, response] }
    if (result === 'skipped') move({ ...next, index: index + 1 })
    else setRound(next)
  }
  if (current)
    return (
      <main className="session">
        <div className="sessionTop">
          {!attempt ? (
            <button className="textBtn" onClick={exit} disabled={busy}>
              <ArrowLeft /> Finish
            </button>
          ) : (
            <span />
          )}
          <span>
            Memory check · {index + 1} of {questions.length}
          </span>
          {!attempt ? (
            <button className="textBtn" disabled={busy} onClick={() => answer({ result: 'skipped' })}>
              Skip <ArrowUpRight />
            </button>
          ) : (
            <span />
          )}
        </div>
        <Question
          key={index}
          question={current}
          attempt={attempt}
          busy={busy}
          answer={answer}
          finish={exit}
          advance={() => move({ ...round, index: index + 1 })}
          last={index + 1 === questions.length}
        />
      </main>
    )
  const review = questions.filter(
    (q, i) => attempts[i].result !== 'independent' && (voice || !spoken(q.kind)),
  )
  return (
    <main className="session memoryReview">
      <div className="eyebrow">
        <ListChecks /> Memory check
      </div>
      <h1>Round complete</h1>
      <p>
        Answered independently · {attempts.filter((a) => a.result === 'independent').length} of{' '}
        {questions.length}
      </p>
      <div className="sheet">
        {questions.map((q, i) => (
          <div className="reviewRow" key={i}>
            <small>
              {checks[q.kind].name} ·{' '}
              {
                { independent: 'Correct', assisted: 'With help', missed: 'Review', skipped: 'Skipped' }[
                  attempts[i].result
                ]
              }
            </small>
            <ReviewLine question={q} />
          </div>
        ))}
      </div>
      <div className="actions">
        <button className="outline" onClick={exit}>
          Finish
        </button>
        <button className="outline" onClick={() => move()}>
          Choose a check
        </button>
        {review.length > 0 && (
          <button className="outline" onClick={() => begin(selection, review)}>
            <RotateCcw /> Retry {review.length}
          </button>
        )}
        <button className="primary" disabled={!enabled(selection)} onClick={() => begin(selection)}>
          Another round <ArrowRight />
        </button>
      </div>
      {!enabled(selection) && (selection === 'mixed' || !available.includes(selection)) && (
        <p className="voiceNote">Practice two distinct answers to unlock another round.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  )
}

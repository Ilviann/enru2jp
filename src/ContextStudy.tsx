import { useContext, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Eye,
  Lightbulb,
  BookOpenText,
  BookA,
  Headphones,
  TextCursorInput,
  Table2,
} from 'lucide-react'
import { ConversationAudio, LineAudio, SpokenChoice, VoiceContext } from './audio'
import { shuffled } from './content'
import {
  hasJapanese,
  matchesJapanese,
  type Exercise,
  type Question,
  type Result,
  type Turn,
} from './model'
import { AnswerInput, type StudyProps } from './Study'
import { Choice, JapaneseText, LookupHelp } from './Japanese'

export const activityTypes = {
  cloze: { label: 'Fill in the blank', icon: TextCursorInput },
  usage: { label: 'Word in context', icon: BookA },
  reading: { label: 'Read a passage', icon: BookOpenText },
  listening: { label: 'Listen and answer', icon: Headphones },
  lookup: { label: 'Find information', icon: Table2 },
}
function language(text: string) {
  return hasJapanese(text) ? 'ja' : 'en'
}
function Passage({ text, readings }: { text: string; readings?: string[] }) {
  const voice = useContext(VoiceContext)
  if (!voice || !hasJapanese(text))
    return (
      <div lang={language(text)}>
        <JapaneseText text={text} readings={readings} />
      </div>
    )
  // Keep the author's furigana aligned across sentences and line breaks.
  let start = 0
  const lines = text.match(/[^。！？\n]+[。！？]*[」』]?|[。！？]+/gu) ?? [text]
  return (
    <div className="passageLines">
      {lines.map((line, i) => {
        const end = start + (line.match(/\p{Script=Han}+/gu)?.length ?? 0)
        const segment = readings?.slice(start, end)
        start = end
        return (
          <div key={i}>
            <div lang={language(line)}>
              <JapaneseText text={line} readings={segment} />
            </div>
            <LineAudio text={line} />
          </div>
        )
      })}
    </div>
  )
}
function Conversation({ turns, review = false }: { turns: Turn[]; review?: boolean }) {
  return (
    <dl className="conversation">
      {turns.map((turn, i) => (
        <div key={i}>
          <dt lang={language(turn.speaker)}>
            <JapaneseText text={turn.speaker} /> <LineAudio text={turn.speaker} label="Play name" />
          </dt>
          <dd lang="ja" className="turnText">
            <span>
              <JapaneseText text={turn.text} />
            </span>{' '}
            <LineAudio text={turn.text} />
          </dd>
          {review && turn.translation && (
            <dd className="translation">
              <JapaneseText text={turn.translation} /> <LineAudio text={turn.translation} />
            </dd>
          )}
        </div>
      ))}
    </dl>
  )
}
function Source({ exercise: e }: { exercise: Exclude<Exercise, { type: 'listening' }> }) {
  if (!e.text && e.type !== 'reading' && e.type !== 'lookup') return null
  return (
    <div className="material" role="region" aria-label="Reference material" tabIndex={0}>
      {e.text && <Passage text={e.text} readings={e.type === 'reading' ? e.readings : undefined} />}
      {e.type === 'reading' && e.turns && <Conversation turns={e.turns} />}
      {e.type === 'lookup' && (
        <table lang="ja" aria-label={e.title}>
          <thead>
            <tr>
              {e.table.columns.map((cell, i) => (
                <th key={i} scope="col">
                  <JapaneseText text={cell} />
                  {i === 0 && <LineAudio text={e.table.columns.join('、')} label="Play headings" />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {e.table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      <JapaneseText text={cell} />
                      <LineAudio text={row.join('、')} label="Play row" />
                    </th>
                  ) : (
                    <td key={j}>
                      <JapaneseText text={cell} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
function Review({ exercise: e }: { exercise: Exercise }) {
  if (e.type === 'listening')
    return (
      <section className="material transcript">
        <h3>Transcript</h3>
        <Conversation turns={e.turns} review />
      </section>
    )
  if (e.type === 'reading' && (e.translation || e.turns?.some((t) => t.translation)))
    return (
      <details className="material translation">
        <summary>Show translation</summary>
        {e.translation && (
          <p>
            <JapaneseText text={e.translation} /> <LineAudio text={e.translation} />
          </p>
        )}
        {e.turns && <Conversation turns={e.turns} review />}
      </details>
    )
  return null
}
function Prompt({
  question,
  blank,
  result,
  locked,
}: {
  question: Question
  blank: boolean
  result?: Result
  locked: boolean
}) {
  const [before, after] = question.prompt.split('___')
  return (
    <h2 className="question" lang={language(question.prompt)}>
      {blank ? (
        <>
          <JapaneseText text={before} />
          <span className="blank">
            {result ? <JapaneseText text={question.answer} /> : <span aria-label="Blank">　</span>}
          </span>
          <JapaneseText text={after} />
        </>
      ) : (
        <JapaneseText text={question.prompt} />
      )}
      {!locked && (
        <LineAudio
          text={blank ? before + (result ? question.answer : '、') + after : question.prompt}
          label="Play question"
        />
      )}
    </h2>
  )
}

export function ContextStudy(props: StudyProps) {
  const [index, setIndex] = useState(0)
  const [speed, setSpeed] = useState(1)
  return (
    <OneQuestion
      key={index}
      {...props}
      index={index}
      speed={speed}
      onSpeed={setSpeed}
      advance={() => {
        setIndex(index + 1)
        window.scrollTo({ top: 0, behavior: 'instant' })
      }}
    />
  )
}

function OneQuestion({
  activity,
  busy,
  onSave,
  exit,
  next,
  index,
  advance,
  speed,
  onSpeed,
}: StudyProps & {
  index: number
  advance: () => void
  speed: number
  onSpeed: (speed: number) => void
}) {
  const exercise = activity.exercise!
  const { label, icon: Icon } = activityTypes[exercise.type]
  const count = exercise.questions.length
  const last = index === count - 1
  const q = exercise.questions[index]
  const [choices] = useState(() => ('distractors' in q ? shuffled([q.answer, ...q.distractors]) : []))
  const [result, setResult] = useState<Result>()
  const locked = !result && exercise.type === 'listening' && ('input' in q || choices.some(hasJapanese))
  const [mistake, setMistake] = useState('')
  const [consulted, setConsulted] = useState(false)
  const [hint, setHint] = useState(false)
  const feedback = useRef<HTMLDivElement>(null)
  const help = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const focus = result ? feedback.current : help.current
    if (focus) {
      focus.focus({ preventScroll: true })
      focus.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [result, mistake, hint])
  async function finish(value: Result) {
    if (busy || result) return
    if (await onSave(value)) setResult(value)
  }
  function answer(value: string) {
    const correct =
      'input' in q ? matchesJapanese(value, [q.answer, ...(q.alternatives ?? [])]) : value === q.answer
    if (correct) void finish(mistake || hint || consulted ? 'assisted' : 'independent')
    else if (mistake || choices.length === 2) void finish('missed')
    else {
      setMistake(value)
      setHint(!!q.hint)
    }
  }
  return (
    <LookupHelp.Provider value={{ used: result ? undefined : () => setConsulted(true), quiet: locked }}>
      <main className="session">
        <div className="sessionTop">
          {!result ? (
            <button className="textBtn" disabled={busy} onClick={exit}>
              <ArrowLeft /> Finish
            </button>
          ) : (
            <span />
          )}
          <span>
            {activity.item.level && activity.item.level + ' · '}Question {index + 1} of {count}
          </span>
          {!result ? (
            <button className="textBtn" disabled={busy} onClick={() => next()}>
              Skip <ArrowUpRight />
            </button>
          ) : (
            <span />
          )}
        </div>
        <section className="sheet exercise contextStudy">
          <div className="eyebrow">
            <Icon size={16} /> {label}
          </div>
          <h1>
            <JapaneseText text={exercise.title} />{' '}
            {!locked && <LineAudio text={exercise.title} label="Play title" />}
          </h1>
          {exercise.type === 'listening' ? (
            <ConversationAudio
              key={result ?? 'attempt'}
              speed={speed}
              onSpeed={onSpeed}
              turns={exercise.turns}
              recording={exercise.recording ? activity.item.recordings?.[exercise.recording] : undefined}
            />
          ) : (
            <Source exercise={exercise} />
          )}
          <Prompt question={q} blank={exercise.type === 'cloze'} result={result} locked={locked} />
          {!result ? (
            <>
              {'input' in q ? (
                <AnswerInput busy={busy} dictation submit={answer} />
              ) : (
                <div className="choices contextChoices">
                  {choices.map((c) => (
                    <SpokenChoice key={c} text={c} locked={locked}>
                      <Choice text={c} disabled={busy || mistake === c} onClick={() => answer(c)} />
                    </SpokenChoice>
                  ))}
                </div>
              )}
              {consulted && !hint && !mistake && <small role="status">Kanji help used</small>}
              {(mistake || hint) && (
                <div role="status" tabIndex={-1} ref={help} className="clue">
                  {mistake && <div className="retry">Not quite. Try once more.</div>}
                  {hint && (
                    <p className="hint">
                      <Lightbulb />
                      <span>
                        <JapaneseText text={q.hint!} />
                      </span>
                      {!locked && <LineAudio text={q.hint!} label="Play hint" />}
                    </p>
                  )}
                </div>
              )}
              <div className="actions extra">
                {q.hint && !hint && (
                  <button className="textBtn" disabled={busy} onClick={() => setHint(true)}>
                    <Lightbulb /> Hint
                  </button>
                )}
                <button className="textBtn" disabled={busy} onClick={() => finish('missed')}>
                  Show answer
                </button>
              </div>
            </>
          ) : (
            <div ref={feedback} tabIndex={-1} className="feedback" aria-live="polite">
              <div className={result === 'missed' ? 'retry' : 'success'}>
                {result === 'missed' ? <Eye /> : <Check />}
                {result === 'missed'
                  ? 'Let’s review'
                  : result === 'assisted'
                    ? 'Correct with help'
                    : 'Correct'}
              </div>
              <div className="definition" lang={language(q.answer)}>
                <JapaneseText text={q.answer} /> <LineAudio text={q.answer} label="Play answer" />
              </div>
              <p>
                <JapaneseText text={q.explanation} />{' '}
                <LineAudio text={q.explanation} label="Play explanation" />
              </p>
              {last && <Review exercise={exercise} />}
              <div className="actions">
                <button className="outline" disabled={busy} onClick={exit}>
                  Finish
                </button>
                <button className="primary" disabled={busy} onClick={last ? () => next() : advance}>
                  {last ? 'Next' : 'Next question'} <ArrowRight />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </LookupHelp.Provider>
  )
}

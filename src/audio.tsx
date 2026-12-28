import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Volume2, Square, Play } from 'lucide-react'
import { hasJapanese, type Item, type Turn } from './model'

// Isolated words and characters can have several readings. Use the one on the card.
export const pronounce = (item: Item) =>
  item.kind === 'kanji' || item.kind === 'word' ? item.kana : item.jp

const synth = window.speechSynthesis
function voices() {
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return []
  return (
    synth
      ?.getVoices()
      .filter((v) => /^ja([-_]|$)/i.test(v.lang) && (navigator.onLine || v.localService))
      .sort((a, b) => Number(b.localService) - Number(a.localService)) ?? []
  )
}
function japanese() {
  return voices()[0]
}
export function useVoice() {
  const [voice, setVoice] = useState(japanese)
  useEffect(() => {
    const update = () => {
      const current = japanese()
      // Some browsers hand out fresh wrapper objects after every focus.
      // Returning to the app should not restart a listening prompt.
      setVoice((previous) =>
        previous?.voiceURI === current?.voiceURI &&
        previous?.lang === current?.lang &&
        previous?.localService === current?.localService &&
        previous?.name === current?.name
          ? previous
          : current,
      )
    }
    synth?.addEventListener('voiceschanged', update)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      synth?.removeEventListener('voiceschanged', update)
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return voice
}
// One set of device listeners for the whole app, even for long tables and
// conversations. A hidden context also suppresses controls in Silent mode.
export const VoiceContext = createContext<SpeechSynthesisVoice | undefined>(undefined)
let stopCurrent: (() => void) | undefined
export function stopPlayback() {
  const stop = stopCurrent
  stopCurrent = undefined
  stop?.()
}

// Explanations can quote several Japanese examples inside English prose.
// Speak the quoted Japanese rather than sending the explanation to a Japanese voice.
function spokenText(text: string) {
  if (!/[a-zA-Zа-яА-Я]/u.test(text)) return text.trim()
  return text
    .split(/[a-zA-Zа-яА-Я]+/u)
    .map((s) =>
      s.replace(
        /^[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}0-9０-９]+|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}0-9０-９ー。！？]+$/gu,
        '',
      ),
    )
    .filter(hasJapanese)
    .join('、')
}
export function LineAudio({ text, label = 'Play line' }: { text: string; label?: string }) {
  const voice = useContext(VoiceContext)
  if (!voice || !hasJapanese(text)) return null
  const spoken = spokenText(text)
  return <AudioButton text={spoken} label={label + ': ' + spoken} />
}
// Keep the answer target independent of its speaker, including in tile banks.
export function SpokenChoice({
  text,
  children,
  tile = false,
  locked = false,
}: {
  text: string
  children: ReactNode
  tile?: boolean
  locked?: boolean
}) {
  const voice = useContext(VoiceContext)
  if (!voice || locked || !hasJapanese(text)) return children
  return (
    <span className={tile ? 'spokenTile' : 'spokenChoice'}>
      {children}
      <LineAudio text={text} label={tile ? 'Play tile' : 'Play choice'} />
    </span>
  )
}

// Keep turn boundaries even on devices with only one Japanese voice. Cancel
// pending callbacks on skip, navigation or replay so older turns cannot resume.
export function ConversationAudio({
  turns,
  recording,
  speed,
  onSpeed,
}: {
  turns: Turn[]
  recording?: string
  speed: number
  onSpeed: (speed: number) => void
}) {
  const voice = useContext(VoiceContext)
  const [playing, setPlaying] = useState(false)
  const [failedClip, setFailedClip] = useState(false)
  const [error, setError] = useState(false)
  const cancel = useRef<() => void>(() => {})
  useEffect(
    () => () => {
      if (stopCurrent === cancel.current) stopPlayback()
    },
    [turns, recording],
  )
  const clip = failedClip ? undefined : recording
  function play() {
    stopPlayback()
    if (playing) return
    setError(false)
    setPlaying(true)
    let active = true
    function finish() {
      if (!active) return
      active = false
      stopCurrent = undefined
      setPlaying(false)
    }
    if (clip) {
      const audio = new Audio(clip)
      audio.playbackRate = speed
      stopCurrent = cancel.current = () => {
        finish()
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      }
      const fail = () => {
        if (!active) return
        finish()
        setFailedClip(true)
      }
      audio.onended = finish
      audio.onerror = fail
      void audio.play().catch(fail)
      return
    }
    const available = voice ? voices() : []
    if (!available.length) {
      finish()
      setError(true)
      return
    }
    const names = [...new Set(turns.map((t) => t.speaker))]
    stopCurrent = cancel.current = () => {
      finish()
      synth.cancel()
    }
    function say(index: number) {
      if (!active) return
      const turn = turns[index]
      if (!turn) return finish()
      const speaker = names.indexOf(turn.speaker)
      const msg = new SpeechSynthesisUtterance(turn.text)
      msg.voice = available[speaker % available.length]
      msg.lang = msg.voice.lang
      msg.pitch = available.length === 1 && speaker % 2 ? 0.88 : 1
      msg.rate = speed
      msg.onend = () => {
        if (active) say(index + 1)
      }
      msg.onerror = () => {
        if (!active) return
        finish()
        setError(true)
      }
      synth.speak(msg)
    }
    say(0)
  }
  const disabled = !playing && !clip && !voice
  return (
    <div className="conversationAudio">
      <button className="primary" onClick={play} disabled={disabled}>
        {playing ? <Square /> : <Play />}
        {playing ? 'Stop' : 'Play conversation'}
      </button>
      <select
        aria-label="Playback speed"
        value={speed}
        disabled={playing}
        onChange={(event) => onSpeed(Number(event.target.value))}
      >
        <option value="0.65">0.65×</option>
        <option value="0.85">0.85×</option>
        <option value="1">1×</option>
        <option value="1.15">1.15×</option>
      </select>
      {(disabled || error || failedClip) && (
        <small role="alert">
          {disabled || error
            ? 'Audio unavailable. Skip this exercise to continue.'
            : voice
              ? 'The recording could not play. Try again with the device voice.'
              : 'The recording could not play. Skip this exercise to continue.'}
        </small>
      )}
    </div>
  )
}
export function AudioButton({
  text,
  large = false,
  autoPlay = false,
  caption = false,
  label = 'Play Japanese audio',
}: {
  text: string
  large?: boolean
  autoPlay?: boolean
  caption?: boolean
  label?: string
}) {
  const voice = useContext(VoiceContext)
  const cancel = useRef<() => void>(undefined)
  const [error, setError] = useState(false)
  const [playing, setPlaying] = useState(false)
  useEffect(
    () => () => {
      if (stopCurrent === cancel.current) stopPlayback()
    },
    [text, voice],
  )
  function speak(rate: number) {
    if (!voice) return
    setError(false)
    stopPlayback()
    let active = true
    const msg = new SpeechSynthesisUtterance(text)
    stopCurrent = cancel.current = () => {
      active = false
      setPlaying(false)
      synth.cancel()
    }
    msg.voice = voice
    msg.lang = voice.lang
    msg.rate = rate
    msg.onstart = () => {
      if (active) setPlaying(true)
    }
    msg.onend = () => {
      if (!active) return
      active = false
      stopCurrent = undefined
      setPlaying(false)
    }
    msg.onerror = (e) => {
      if (!active) return
      active = false
      stopCurrent = undefined
      setPlaying(false)
      if (!['interrupted', 'canceled'].includes(e.error)) setError(true)
    }
    synth.speak(msg)
  }
  useEffect(() => {
    if (autoPlay && voice) speak(0.94)
  }, [autoPlay, text, voice])
  if (!voice) return large ? <p>Japanese audio is unavailable. Skip this exercise to continue.</p> : null
  return (
    <span className="audio">
      <button
        type="button"
        className={
          (caption ? 'outline ' : 'circle ') + (large ? 'large ' : '') + (playing ? 'playing' : '')
        }
        aria-label={label}
        onClick={() => speak(0.94)}
      >
        <Volume2 />
        {caption && label}
      </button>
      {large && (
        <button type="button" className="textBtn" onClick={() => speak(0.65)}>
          Play slowly
        </button>
      )}
      {error && <small role="alert">Couldn’t play Japanese audio. You can continue without it.</small>}
    </span>
  )
}

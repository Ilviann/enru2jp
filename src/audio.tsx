import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
const synth = window.speechSynthesis
function japanese() {
  return synth
    ?.getVoices()
    .filter((v) => /^ja([-_]|$)/i.test(v.lang) && (navigator.onLine || v.localService))
    .sort((a, b) => Number(b.localService) - Number(a.localService))[0]
}
export function useVoice() {
  const [voice, setVoice] = useState(japanese)
  useEffect(() => {
    const update = () => setVoice(japanese())
    synth?.addEventListener('voiceschanged', update)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    update()
    return () => {
      synth?.removeEventListener('voiceschanged', update)
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return voice
}
let current: SpeechSynthesisUtterance | undefined
export function AudioButton({
  text,
  large = false,
  label = 'Play Japanese audio',
}: {
  text: string
  large?: boolean
  label?: string
}) {
  const voice = useVoice()
  const utterance = useRef<SpeechSynthesisUtterance>(undefined)
  const [error, setError] = useState(false)
  const [playing, setPlaying] = useState(false)
  useEffect(
    () => () => {
      if (current && current === utterance.current) {
        synth?.cancel()
        current = undefined
      }
    },
    [text],
  )
  function speak(rate: number) {
    if (!voice) return
    setError(false)
    synth.cancel()
    const msg = new SpeechSynthesisUtterance(text)
    current = utterance.current = msg
    msg.voice = voice
    msg.lang = voice.lang
    msg.rate = rate
    msg.onstart = () => setPlaying(true)
    msg.onend = () => {
      if (current === msg) current = undefined
      setPlaying(false)
    }
    msg.onerror = (e) => {
      if (current === msg) current = undefined
      setPlaying(false)
      if (!['interrupted', 'canceled'].includes(e.error)) setError(true)
    }
    synth.speak(msg)
  }
  if (!voice) return large ? <p>Japanese audio is unavailable. Skip this exercise to continue.</p> : null
  return (
    <span className="audio">
      <button
        className={'circle ' + (large ? 'large ' : '') + (playing ? 'playing' : '')}
        aria-label={label}
        onClick={() => speak(0.94)}
      >
        <Volume2 />
      </button>
      {large && (
        <button className="textBtn" onClick={() => speak(0.65)}>
          Play slowly
        </button>
      )}
      {error && <small role="alert">Couldn’t play Japanese audio. You can continue without it.</small>}
    </span>
  )
}

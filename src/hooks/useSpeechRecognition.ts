import { useCallback, useEffect, useRef, useState } from 'react'

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
}

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null
  const w = window as SpeechWindow
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function speechSupported(): boolean {
  return Boolean(getSpeechCtor())
}

export function useSpeechRecognition(options?: {
  lang?: string
  onFinal?: (transcript: string) => void
}) {
  const [supported] = useState(() => speechSupported())
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const onFinalRef = useRef(options?.onFinal)
  onFinalRef.current = options?.onFinal

  useEffect(() => () => {
    recognitionRef.current?.abort()
  }, [])

  const stop = useCallback(() => {
    recognitionRef.current?.stop()
    setListening(false)
  }, [])

  const start = useCallback(() => {
    const Ctor = getSpeechCtor()
    if (!Ctor) {
      setError('Voice input isn’t supported in this browser.')
      return
    }
    setError('')
    setInterim('')
    try {
      recognitionRef.current?.abort()
      const recognition = new Ctor()
      recognition.lang = options?.lang ?? 'en-US'
      recognition.continuous = false
      recognition.interimResults = true
      recognition.onresult = (event) => {
        let finalText = ''
        let live = ''
        for (let i = 0; i < event.results.length; i += 1) {
          const chunk = event.results[i]?.[0]?.transcript ?? ''
          // Final results sit at the end in most browsers; treat last as interim if still going.
          if (i === event.results.length - 1) live = chunk
          else finalText += `${chunk} `
        }
        const combined = `${finalText}${live}`.trim()
        setInterim(combined)
        if (combined) onFinalRef.current?.(combined)
      }
      recognition.onerror = (event) => {
        if (event.error === 'aborted' || event.error === 'no-speech') {
          setListening(false)
          return
        }
        setError(event.error === 'not-allowed'
          ? 'Microphone permission blocked.'
          : 'Couldn’t catch that — try again.')
        setListening(false)
      }
      recognition.onend = () => setListening(false)
      recognitionRef.current = recognition
      recognition.start()
      setListening(true)
    } catch {
      setError('Couldn’t start the microphone.')
      setListening(false)
    }
  }, [options?.lang])

  const toggle = useCallback(() => {
    if (listening) stop()
    else start()
  }, [listening, start, stop])

  return { supported, listening, interim, error, start, stop, toggle }
}

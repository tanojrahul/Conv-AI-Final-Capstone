import { useCallback, useEffect, useState } from 'react'
import { useUi } from '@/store/ui'
import type { Lang } from './types'

const BCP47: Record<Lang, string> = { en: 'en-IN', te: 'te-IN' }

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices()
  return voices.find((v) => v.lang === BCP47[lang]) ?? voices.find((v) => v.lang.startsWith(lang))
}

export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

/** Browser TTS for now; swaps to our fine-tuned Telugu/English voice model once it's served from the API. */
export function useSpeech() {
  const rate = useUi((s) => s.speechRate)
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => () => {
    if (speechSupported) speechSynthesis.cancel()
  }, [])

  const speak = useCallback(
    (text: string, lang: Lang, opts: { rate?: number; onEnd?: () => void } = {}) => {
      if (!speechSupported || !text) return
      speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = BCP47[lang]
      u.rate = opts.rate ?? rate
      const v = pickVoice(lang)
      if (v) u.voice = v
      u.onstart = () => setSpeaking(true)
      u.onend = () => {
        setSpeaking(false)
        opts.onEnd?.()
      }
      u.onerror = () => setSpeaking(false)
      speechSynthesis.speak(u)
    },
    [rate],
  )

  const stop = useCallback(() => {
    if (speechSupported) speechSynthesis.cancel()
    setSpeaking(false)
  }, [])

  return { speak, stop, speaking, supported: speechSupported }
}

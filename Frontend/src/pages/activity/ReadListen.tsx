import { motion } from 'motion/react'
import { Eye, EyeOff, Pause, Play, Snail, Volume2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Card } from '@/components/ui'
import { useSpeech } from '@/lib/speech'
import type { Lang, ListeningPayload, ReadingPayload } from '@/lib/types'
import { cn, isTelugu } from '@/lib/utils'
import { QuestionRunner } from './QuestionRunner'

const SENTENCES = /(?<=[.!?।])\s+/

export function Reading({ p, contentId, target, onComplete, onProgress }: { p: ReadingPayload; contentId: string; target: Lang; onComplete: (a: Record<string, string>) => void; onProgress: (v: number) => void }) {
  const { t } = useTranslation()
  const { speak } = useSpeech()
  const [showTr, setShowTr] = useState(false)
  const [started, setStarted] = useState(false)
  const passage = (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{p.title}</h1>
        <button onClick={() => speak(p.passage, target)} className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300" aria-label={t('activity.playAudio')}>
          <Volume2 className="size-5" />
        </button>
      </div>
      <p className={cn('text-lg leading-loose', isTelugu(p.passage) && 'te')}>
        {p.passage.split(SENTENCES).map((s, i) => (
          <span key={i} onClick={() => speak(s, target)} className="cursor-pointer rounded-md px-0.5 transition hover:bg-marigold-100 dark:hover:bg-marigold-500/15">
            {s}{' '}
          </span>
        ))}
      </p>
      <button onClick={() => setShowTr(!showTr)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 dark:text-brand-300">
        {showTr ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        {showTr ? t('activity.hideTranslation') : t('activity.showTranslation')}
      </button>
      {showTr && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={cn('mt-3 rounded-2xl bg-slate-50 p-4 text-slate-600 dark:bg-white/5 dark:text-slate-300', isTelugu(p.passage_translation) && 'te')}>
          {p.passage_translation}
        </motion.p>
      )}
      {p.glossary.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">{t('activity.glossary')}</p>
          <div className="flex flex-wrap gap-2">
            {p.glossary.map((g) => (
              <span key={g.term} className="rounded-full bg-sky-50 px-3 py-1 text-sm font-semibold text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
                <b className={cn(isTelugu(g.term) && 'te')}>{g.term}</b> · <span className={cn(isTelugu(g.translation) && 'te')}>{g.translation}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </Card>
  )

  if (!started)
    return (
      <div className="space-y-6 pb-32">
        {passage}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-ink-800 dark:bg-ink-950/90">
          <div className="mx-auto flex max-w-3xl px-5 py-4">
            <Button size="lg" className="w-full sm:ml-auto sm:w-auto" onClick={() => setStarted(true)}>
              {t('common.continue')}
            </Button>
          </div>
        </div>
      </div>
    )
  return (
    <div className="space-y-6">
      <details className="card p-4">
        <summary className="cursor-pointer font-bold">{p.title}</summary>
        <p className={cn('mt-3 leading-relaxed', isTelugu(p.passage) && 'te')}>{p.passage}</p>
      </details>
      <QuestionRunner contentId={contentId} questions={p.questions} onComplete={onComplete} onProgress={onProgress} />
    </div>
  )
}

export function Listening({ p, contentId, target, onComplete, onProgress }: { p: ListeningPayload; contentId: string; target: Lang; onComplete: (a: Record<string, string>) => void; onProgress: (v: number) => void }) {
  const { t } = useTranslation()
  const { speak, stop, speaking, supported } = useSpeech()
  const [showScript, setShowScript] = useState(!supported)
  const [plays, setPlays] = useState(0)
  const spoken = p.script.replace(/^[AB]:\s*/gm, '')

  const play = (slow = false) => {
    if (speaking) return stop()
    setPlays((n) => n + 1)
    speak(spoken, target, { rate: slow ? 0.6 : undefined })
  }

  return (
    <div className="space-y-6">
      <Card className="flex flex-col items-center p-8 text-center">
        <h1 className="text-2xl font-extrabold">{p.title}</h1>
        <div className="relative mt-8">
          {speaking && <span className="absolute inset-0 animate-ping rounded-full bg-rose-400/40" />}
          <motion.button whileTap={{ scale: 0.92 }} onClick={() => play()} className="relative grid size-28 place-items-center rounded-full bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-[0_8px_0_0_#9f1239]" aria-label={t('activity.playAudio')}>
            {speaking ? <Pause className="size-12" /> : <Play className="size-12 translate-x-1" />}
          </motion.button>
        </div>
        <div className="mt-6 flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => play(true)}>
            <Snail className="size-4" /> {t('activity.slow')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowScript(!showScript)}>
            {showScript ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            {showScript ? t('activity.hideScript') : t('activity.showScript')}
          </Button>
        </div>
        {showScript && (
          <div className="mt-6 w-full space-y-2 text-left">
            {p.script.split('\n').map((line, i) => {
              const [who, ...rest] = line.split(':')
              const text = rest.length ? rest.join(':').trim() : line
              return (
                <div key={i} className={cn('flex gap-2', who === 'B' && 'flex-row-reverse')}>
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-xs font-black text-white', who === 'B' ? 'bg-sky-500' : 'bg-rose-500')}>{rest.length ? who : '•'}</span>
                  <p className={cn('rounded-2xl bg-slate-50 px-4 py-2 font-semibold dark:bg-white/5', isTelugu(text) && 'te')}>{text}</p>
                </div>
              )
            })}
            <p className={cn('pt-2 text-sm text-slate-500', isTelugu(p.script_translation) && 'te')}>{p.script_translation}</p>
          </div>
        )}
      </Card>
      {(plays > 0 || showScript) && <QuestionRunner contentId={contentId} questions={p.questions} onComplete={onComplete} onProgress={onProgress} />}
    </div>
  )
}

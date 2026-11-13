import { motion } from 'motion/react'
import { BookMarked, Search, Volume2, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Button, ButtonLink, Card, EmptyState, PageHeader, Pill, ProgressBar, Segmented, Skeleton } from '@/components/ui'
import { post } from '@/lib/api'
import { celebrate } from '@/lib/confetti'
import { useDue, useInvalidateProgress, useWords } from '@/lib/queries'
import { useSpeech } from '@/lib/speech'
import type { WordState } from '@/lib/types'
import { cn, isTelugu, relativeTime } from '@/lib/utils'
import { useAuth } from '@/store/auth'
import { FlashcardDeck } from './activity/Flashcards'

const STATE_TONE = { new: 'slate', learning: 'rose', review: 'brand', mastered: 'green' } as const

function Session() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const user = useAuth((s) => s.user)!
  const { data, isLoading } = useDue()
  const invalidate = useInvalidateProgress()
  const [progress, setProgress] = useState(0)
  const [done, setDone] = useState(false)
  const deck = data?.cards ?? []

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-ink-950">
      <header className="mx-auto flex h-16 max-w-3xl items-center gap-4 px-5">
        <button onClick={() => nav('/review')} className="rounded-full p-2 text-slate-400 hover:bg-slate-200/60" aria-label={t('common.close')}>
          <X className="size-6" />
        </button>
        <ProgressBar value={done ? 1 : progress} tone="green" />
      </header>
      <main className="mx-auto max-w-3xl px-5 pt-6">
        {isLoading ? (
          <Skeleton className="mx-auto h-80 max-w-md rounded-4xl" />
        ) : done || deck.length === 0 ? (
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-16 text-center">
            <p className="text-6xl">🎉</p>
            <h1 className="mt-4 text-3xl font-black">{done ? t('review.sessionDone') : t('review.empty')}</h1>
            <Button size="lg" className="mt-8" onClick={() => nav('/review')}>
              {t('common.continue')}
            </Button>
          </motion.div>
        ) : (
          <FlashcardDeck
            target={user.target_lang}
            cards={deck.map((w) => ({ key: String(w.word_id), front: w.term, back: w.translation, transliteration: w.transliteration, example: w.example }))}
            onProgress={setProgress}
            onGrade={(c, g) => void post('/review', { word_id: Number(c.key), grade: g })}
            onComplete={() => {
              setDone(true)
              celebrate()
              invalidate()
            }}
          />
        )}
      </main>
    </div>
  )
}

export default function ReviewPage({ session = false }: { session?: boolean }) {
  const { t, i18n } = useTranslation()
  const user = useAuth((s) => s.user)!
  const { speak } = useSpeech()
  const due = useDue()
  const [state, setState] = useState<'all' | WordState['state']>('all')
  const [q, setQ] = useState('')
  const words = useWords(state === 'all' ? undefined : state, q || undefined)

  if (session) return <Session />

  const dueCount = due.data?.total_due ?? 0
  return (
    <div>
      <PageHeader title={t('review.title')} sub={t('review.sub')} />
      <Card className="relative mb-8 overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="grid size-20 place-items-center rounded-3xl bg-gradient-to-br from-fuchsia-500 to-pink-500 text-3xl font-black text-white shadow-lg shadow-fuchsia-500/30">{dueCount}</div>
          <div className="flex-1">
            <p className="text-xl font-extrabold">{t('review.due')}</p>
            <p className="te text-slate-500">{dueCount ? t('home.reviewDue', { count: dueCount }) : t('home.reviewNone')}</p>
          </div>
          <ButtonLink to="/review/session" size="lg" className={cn(!dueCount && 'pointer-events-none opacity-50')}>
            {t('home.reviewNow')}
          </ButtonLink>
        </div>
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">{t('review.allWords')}</h2>
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('review.search')} className="h-10 w-56 rounded-xl border-2 border-slate-200 bg-white pl-9 pr-3 text-sm font-semibold outline-none focus:border-brand-500 dark:border-ink-700 dark:bg-ink-900" />
        </label>
      </div>
      <Segmented
        className="mb-5 flex w-full overflow-x-auto sm:w-auto"
        value={state}
        onChange={setState}
        options={[{ value: 'all' as const, label: '∗' }, ...(['new', 'learning', 'review', 'mastered'] as const).map((s) => ({ value: s, label: t(`review.states.${s}`) }))]}
      />
      {words.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : !words.data?.length ? (
        <Card>
          <EmptyState icon={<BookMarked className="size-7" />} title={t('review.empty')} sub={t('review.emptySub')} action={<ButtonLink to="/path">{t('nav.path')}</ButtonLink>} />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {words.data.map((w) => (
            <Card key={w.word_id} className="flex items-start gap-3 p-4">
              <button onClick={() => speak(w.term, user.target_lang)} className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300" aria-label={t('common.listen')}>
                <Volume2 className="size-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={cn('truncate font-extrabold', isTelugu(w.term) && 'te')}>{w.term}</p>
                  <Pill tone={STATE_TONE[w.state]}>{t(`review.states.${w.state}`)}</Pill>
                </div>
                <p className={cn('truncate text-sm text-slate-500', isTelugu(w.translation) && 'te')}>{w.translation}</p>
                <p className="mt-1 text-xs font-semibold text-slate-400">
                  {relativeTime(w.due_at, i18n.language)}
                  {w.accuracy != null && ` · ${Math.round(w.accuracy * 100)}%`}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

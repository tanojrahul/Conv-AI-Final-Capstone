import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpenCheck, PenLine, ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { KindIcon } from '@/components/icons'
import { ErrorBox, ProgressBar } from '@/components/ui'
import { get, post } from '@/lib/api'
import { qk, useActivity, useInvalidateProgress } from '@/lib/queries'
import type { CheatsheetPayload, Content, FlashcardPayload, Kind, LessonPayload, ListeningPayload, NextRec, QuizPayload, ReadingPayload, SubmitResult, WritingPayload } from '@/lib/types'
import { useAuth } from '@/store/auth'
import { FlashcardDeck } from './Flashcards'
import { Lesson } from './Lesson'
import { QuestionRunner } from './QuestionRunner'
import { Listening, Reading } from './ReadListen'
import { ResultScreen } from './ResultScreen'
import { Cheatsheet, Writing } from './WriteSheet'

const KINDS: Kind[] = ['lesson', 'flashcards', 'quiz', 'reading', 'writing', 'cheatsheet', 'listening']
const STEP_ICONS = [BookOpenCheck, PenLine, ShieldCheck]

function Generating() {
  const { t } = useTranslation()
  const steps = t('activity.generatingSteps', { returnObjects: true }) as string[]
  const [step, setStep] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 1400)
    return () => clearInterval(id)
  }, [steps.length])
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="relative mb-8 size-28">
        <motion.span className="absolute inset-0 rounded-[2rem] bg-gradient-to-br from-brand-500 via-violet-500 to-marigold-500" animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }} />
        <span className="absolute inset-1.5 grid place-items-center rounded-[1.7rem] bg-slate-50 dark:bg-ink-950">
          <motion.span animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 1.4, repeat: Infinity }} className="text-4xl">
            ✨
          </motion.span>
        </span>
      </div>
      <p className="te max-w-sm text-xl font-extrabold">{t('activity.generating')}</p>
      <div className="mt-6 space-y-2.5">
        {steps.map((s, i) => {
          const Icon = STEP_ICONS[i] ?? ShieldCheck
          return (
            <motion.div key={s} initial={{ opacity: 0, x: -10 }} animate={{ opacity: i <= step ? 1 : 0.35, x: 0 }} className="te flex items-center gap-3 text-sm font-bold">
              <Icon className={i <= step ? 'size-4 text-emerald-500' : 'size-4 text-slate-400'} />
              {s}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

export default function ActivityRoute() {
  const { milestoneId = '', kind = 'lesson' } = useParams()
  return <ActivityPage key={`${milestoneId}/${kind}`} />
}

function ActivityPage() {
  const { milestoneId = '', kind: rawKind = 'lesson' } = useParams()
  const kind = (KINDS.includes(rawKind as Kind) ? rawKind : 'lesson') as Kind
  const { t } = useTranslation()
  const nav = useNavigate()
  const qc = useQueryClient()
  const user = useAuth((s) => s.user)!
  const invalidate = useInvalidateProgress()
  const { data, isLoading, error, refetch } = useActivity(milestoneId, kind)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<SubmitResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const started = useRef(0)

  useEffect(() => {
    started.current = Date.now()
  }, [data?.id])

  const submit = async (answers: Record<string, unknown>) => {
    if (!data) return
    setBusy(true)
    setSubmitError(null)
    try {
      const r = await post<SubmitResult>(`/content/${data.id}/submit`, { answers, duration_ms: Date.now() - started.current })
      setProgress(1)
      setResult(r)
      invalidate()
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : t('common.somethingWrong'))
    } finally {
      setBusy(false)
    }
  }

  const retry = async () => {
    setResult(null)
    setProgress(0)
    started.current = Date.now()
    qc.setQueryData(qk.activity(milestoneId, kind), undefined)
    await qc.fetchQuery({ queryKey: qk.activity(milestoneId, kind), queryFn: () => get<Content>(`/milestones/${milestoneId}/activities/${kind}?fresh=true`) })
  }

  const cont = async () => {
    const next = await get<NextRec | null>('/me/next').catch(() => null)
    if (next && next.milestone_id === milestoneId && next.kind !== kind) nav(`/learn/${next.milestone_id}/${next.kind}`, { replace: true })
    else nav(`/milestone/${result?.unlocked_milestone ?? milestoneId}`, { replace: true })
  }

  const exit = () => {
    if (progress > 0 && progress < 1 && !window.confirm(t('activity.exitConfirm'))) return
    nav(`/milestone/${milestoneId}`)
  }

  const target = user.target_lang
  let body: React.ReactNode = null
  if (isLoading || (!data && !error)) body = <Generating />
  else if (error || !data) body = <ErrorBox message={error?.message ?? t('common.somethingWrong')} onRetry={() => void refetch()} retryLabel={t('common.retry')} />
  else if (result) body = <ResultScreen r={result} kind={kind} onContinue={() => void cont()} onRetry={() => void retry()} />
  else {
    const p = data.payload
    switch (kind) {
      case 'lesson':
        body = <Lesson p={p as LessonPayload} target={target} busy={busy} onDone={() => void submit({})} />
        break
      case 'cheatsheet':
        body = <Cheatsheet p={p as CheatsheetPayload} target={target} busy={busy} onDone={() => void submit({})} />
        break
      case 'flashcards': {
        const fp = p as FlashcardPayload
        body = <FlashcardDeck target={target} cards={fp.cards.map((c) => ({ ...c, key: c.front }))} onProgress={setProgress} onComplete={(g) => void submit(g)} />
        break
      }
      case 'quiz':
        body = (
          <>
            <h1 className="mb-6 text-2xl font-extrabold">{(p as QuizPayload).title}</h1>
            <QuestionRunner contentId={data.id} questions={(p as QuizPayload).questions} onProgress={setProgress} onComplete={(a) => void submit(a)} />
          </>
        )
        break
      case 'reading':
        body = <Reading p={p as ReadingPayload} contentId={data.id} target={target} onProgress={setProgress} onComplete={(a) => void submit(a)} />
        break
      case 'listening':
        body = <Listening p={p as ListeningPayload} contentId={data.id} target={target} onProgress={setProgress} onComplete={(a) => void submit(a)} />
        break
      case 'writing':
        body = <Writing p={p as WritingPayload} busy={busy} onSubmit={(text) => void submit({ text })} />
        break
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-ink-950">
      <header className="sticky top-0 z-20 bg-slate-50/90 backdrop-blur dark:bg-ink-950/90">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-4 px-5">
          <button onClick={exit} className="rounded-full p-2 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-white/5" aria-label={t('activity.exit')}>
            <X className="size-6" />
          </button>
          <ProgressBar value={result ? 1 : progress} tone={result ? 'green' : 'brand'} />
          <span className="flex shrink-0 items-center gap-1.5 text-sm font-extrabold text-slate-500">
            <KindIcon kind={kind} className="size-4" />
            <span className="hidden sm:inline">{t(`kinds.${kind}`)}</span>
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pt-4">
        <AnimatePresence mode="wait">
          <motion.div key={result ? 'result' : (data?.id ?? 'loading')} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {body}
          </motion.div>
        </AnimatePresence>
        {submitError && <p className="mt-4 text-center font-semibold text-rose-500">{submitError}</p>}
        {data?.judge_score != null && !result && <p className="mt-2 pb-28 text-center text-xs font-semibold text-slate-400">{t('activity.quality', { score: Math.round(data.judge_score * 100) })} · {data.model}</p>}
      </main>
    </div>
  )
}

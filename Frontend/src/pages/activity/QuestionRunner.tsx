import { AnimatePresence, motion } from 'motion/react'
import { CircleCheck, CircleX } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui'
import { post } from '@/lib/api'
import { sfx } from '@/lib/sfx'
import type { Question, QuestionResult } from '@/lib/types'
import { cn, isTelugu } from '@/lib/utils'

function Prompt({ q, filled }: { q: Question; filled: string | null }) {
  const te = isTelugu(q.prompt)
  if (q.type === 'fill_blank' && q.prompt.includes('___')) {
    const [a, ...rest] = q.prompt.split('___')
    return (
      <h2 className={cn('text-2xl font-extrabold leading-relaxed sm:text-3xl', te && 'te')}>
        {a}
        <span className={cn('mx-1 inline-block min-w-20 border-b-4 px-2 text-center transition', filled ? 'border-brand-500 text-brand-600 dark:text-brand-300' : 'border-slate-300 text-transparent')}>{filled ?? '____'}</span>
        {rest.join('___')}
      </h2>
    )
  }
  return <h2 className={cn('text-2xl font-extrabold leading-snug sm:text-3xl', te && 'te')}>{q.prompt}</h2>
}

/** Duolingo-style one-question-at-a-time runner with instant server-side checking. */
export function QuestionRunner({ contentId, questions, onComplete, onProgress }: { contentId: string; questions: Question[]; onComplete: (answers: Record<string, string>) => void; onProgress?: (p: number) => void }) {
  const { t } = useTranslation()
  const [idx, setIdx] = useState(0)
  const [value, setValue] = useState('')
  const [result, setResult] = useState<QuestionResult | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const q = questions[idx]

  const check = async () => {
    if (!value.trim()) return
    setBusy(true)
    try {
      const r = await post<QuestionResult>(`/content/${contentId}/check`, { question_id: q.id, answer: value })
      setResult(r)
      setAnswers((a) => ({ ...a, [q.id]: value }))
      if (r.correct) sfx.correct()
      else sfx.wrong()
    } finally {
      setBusy(false)
    }
  }

  const next = () => {
    const done = idx + 1 >= questions.length
    onProgress?.((idx + 1) / questions.length)
    if (done) {
      onComplete({ ...answers, [q.id]: value })
      return
    }
    setIdx(idx + 1)
    setValue('')
    setResult(null)
  }

  const options = q.type === 'true_false' && q.options.length === 0 ? ['True', 'False'] : q.options
  const label = (o: string) => (q.type === 'true_false' ? (o === 'True' ? t('activity.true') : o === 'False' ? t('activity.false') : o) : o)

  return (
    <div className="flex flex-col">
      <AnimatePresence mode="wait">
        <motion.div key={q.id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.2 }} className="pb-40">
          <p className="mb-3 text-sm font-bold text-slate-400">
            {idx + 1} / {questions.length}
          </p>
          <Prompt q={q} filled={q.type === 'fill_blank' ? value || null : null} />
          <div className="mt-8">
            {q.type === 'translate' ? (
              <textarea
                autoFocus
                value={value}
                disabled={!!result}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.shiftKey) return
                  e.preventDefault()
                  if (result) next()
                  else void check()
                }}
                placeholder={t('activity.typeAnswer')}
                rows={3}
                className="w-full resize-none rounded-3xl border-2 border-slate-200 bg-white p-4 text-lg font-semibold outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-ink-700 dark:bg-ink-900"
              />
            ) : (
              <div className={cn('grid gap-3', options.length > 2 ? 'sm:grid-cols-2' : 'grid-cols-2')}>
                {options.map((o, i) => {
                  const chosen = value === o
                  const isRight = result && o === result.expected
                  const isWrong = result && chosen && !result.correct
                  return (
                    <motion.button
                      key={o}
                      whileTap={{ scale: result ? 1 : 0.97 }}
                      disabled={!!result}
                      onClick={() => setValue(o)}
                      className={cn(
                        'flex items-center gap-3 rounded-2xl border-2 p-4 text-left text-lg font-bold transition',
                        !result && chosen && 'border-brand-500 bg-brand-50 shadow-[0_4px_0_0_var(--color-brand-500)] dark:bg-brand-500/10',
                        !result && !chosen && 'border-slate-200 bg-white shadow-[0_4px_0_0_var(--color-slate-200)] hover:bg-slate-50 dark:border-ink-700 dark:bg-ink-900 dark:shadow-[0_4px_0_0_var(--color-ink-700)]',
                        isRight && 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
                        isWrong && 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
                        result && !isRight && !isWrong && 'border-slate-200 opacity-50 dark:border-ink-700',
                      )}
                    >
                      <span className="grid size-7 shrink-0 place-items-center rounded-lg border-2 border-current text-xs opacity-60">{i + 1}</span>
                      <span className={cn(isTelugu(o) && 'te')}>{label(o)}</span>
                    </motion.button>
                  )
                })}
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      <div
        className={cn(
          'fixed inset-x-0 bottom-0 z-30 border-t-2 pb-[env(safe-area-inset-bottom)] transition-colors',
          !result && 'border-slate-200 bg-white dark:border-ink-800 dark:bg-ink-950',
          result?.correct && 'border-emerald-200 bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-950',
          result && !result.correct && 'border-rose-200 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-950',
        )}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center">
          {result && (
            <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="flex flex-1 items-start gap-3">
              {result.correct ? <CircleCheck className="size-9 shrink-0 text-emerald-500" /> : <CircleX className="size-9 shrink-0 text-rose-500" />}
              <div>
                <p className={cn('text-lg font-extrabold', result.correct ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300')}>{result.correct ? t('common.correct') : t('common.incorrect')}</p>
                {!result.correct && <p className={cn('font-bold text-rose-700 dark:text-rose-300', isTelugu(result.expected) && 'te')}>→ {result.expected}</p>}
                {result.explanation && <p className={cn('mt-0.5 text-sm text-slate-600 dark:text-slate-300', isTelugu(result.explanation) && 'te')}>{result.explanation}</p>}
              </div>
            </motion.div>
          )}
          <Button size="lg" variant={result ? (result.correct ? 'success' : 'danger') : 'primary'} className="w-full sm:ml-auto sm:w-48" disabled={!value.trim()} loading={busy} onClick={result ? next : check}>
            {result ? t('common.continue') : t('common.check')}
          </Button>
        </div>
      </div>
    </div>
  )
}

import { ArrowLeft, CircleCheck, CircleX } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { KindIcon } from '@/components/icons'
import { Card, ErrorBox, Pill, Skeleton } from '@/components/ui'
import { useAttempt } from '@/lib/queries'
import type { FlashcardPayload, LessonPayload, QuizPayload } from '@/lib/types'
import { cn, isTelugu } from '@/lib/utils'

export default function AttemptPage() {
  const { attemptId = '' } = useParams()
  const { t, i18n } = useTranslation()
  const { data, isLoading, error } = useAttempt(attemptId)
  if (isLoading) return <Skeleton className="h-96" />
  if (error || !data) return <ErrorBox message={error?.message ?? t('common.somethingWrong')} />

  const content = data.content as (QuizPayload & LessonPayload & FlashcardPayload) | null
  const results = new Map((data.feedback.results ?? []).map((r) => [r.id, r]))
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/history" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500">
        <ArrowLeft className="size-4" /> {t('history.title')}
      </Link>
      <Card className="flex items-center gap-4 p-6">
        <KindIcon kind={data.kind} boxed />
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold">{content?.title ?? t(`kinds.${data.kind}`)}</h1>
          <p className="text-sm text-slate-500">{new Date(data.created_at).toLocaleString(i18n.language)}</p>
        </div>
        {!['lesson', 'cheatsheet'].includes(data.kind) && <Pill tone={data.score >= 0.7 ? 'green' : 'gold'} className="text-base">{Math.round(data.score * 100)}%</Pill>}
      </Card>

      {content?.questions?.map((q) => {
        const r = results.get(q.id)
        return (
          <Card key={q.id} className="p-5">
            <div className="flex gap-3">
              {r?.correct ? <CircleCheck className="size-6 shrink-0 text-emerald-500" /> : <CircleX className="size-6 shrink-0 text-rose-500" />}
              <div className="min-w-0 flex-1">
                <p className={cn('font-bold', isTelugu(q.prompt) && 'te')}>{q.prompt}</p>
                <p className="mt-2 text-sm">
                  <span className="text-slate-500">{t('result.yourAnswer')}: </span>
                  <b className={cn(r?.correct ? 'text-emerald-600' : 'text-rose-600', isTelugu(r?.given) && 'te')}>{r?.given || '—'}</b>
                </p>
                {!r?.correct && (
                  <p className="text-sm">
                    <span className="text-slate-500">{t('result.correctAnswer')}: </span>
                    <b className={cn('text-emerald-600', isTelugu(q.answer) && 'te')}>{q.answer}</b>
                  </p>
                )}
                {q.explanation && <p className={cn('mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300', isTelugu(q.explanation) && 'te')}>{q.explanation}</p>}
              </div>
            </div>
          </Card>
        )
      })}

      {data.kind === 'writing' && (
        <Card className="space-y-4 p-6">
          <p className="whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 dark:bg-white/5">{String(data.answers.text ?? '')}</p>
          {data.feedback.corrected_text && (
            <div>
              <p className="mb-1 text-xs font-extrabold uppercase text-slate-400">{t('activity.corrected')}</p>
              <p className="rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-500/10">{data.feedback.corrected_text}</p>
            </div>
          )}
          {data.feedback.errors?.map((e, i) => (
            <p key={i} className={cn('text-sm', isTelugu(e.explanation) && 'te')}>
              <b className="text-rose-500">{e.original}</b> — {e.explanation}
            </p>
          ))}
        </Card>
      )}

      {data.kind === 'flashcards' && content?.cards && (
        <div className="grid gap-3 sm:grid-cols-2">
          {content.cards.map((c) => (
            <Card key={c.front} className="flex items-center justify-between p-4">
              <div>
                <p className={cn('font-extrabold', isTelugu(c.front) && 'te')}>{c.front}</p>
                <p className={cn('text-sm text-slate-500', isTelugu(c.back) && 'te')}>{c.back}</p>
              </div>
              {typeof data.answers[c.front] === 'string' && <Pill tone={['good', 'easy'].includes(String(data.answers[c.front])) ? 'green' : 'rose'}>{t(`activity.${String(data.answers[c.front])}`)}</Pill>}
            </Card>
          ))}
        </div>
      )}

      {data.kind === 'lesson' && content?.key_points && (
        <Card className="p-6">
          <ul className="space-y-2">
            {content.key_points.map((k, i) => (
              <li key={i} className={cn('font-semibold', isTelugu(k) && 'te')}>
                • {k}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

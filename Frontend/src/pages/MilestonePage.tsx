import { motion } from 'motion/react'
import { ArrowLeft, Check, ChevronRight, Volume2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { KindIcon, KIND_META, MilestoneGlyph } from '@/components/icons'
import { Card, ErrorBox, Pill, ProgressBar, Skeleton } from '@/components/ui'
import { useMilestone } from '@/lib/queries'
import { useSpeech } from '@/lib/speech'
import type { Kind } from '@/lib/types'
import { cn, isTelugu, pct } from '@/lib/utils'
import { useAuth } from '@/store/auth'

export default function MilestonePage() {
  const { id = '' } = useParams()
  const { t } = useTranslation()
  const user = useAuth((s) => s.user)!
  const { data: m, isLoading, error, refetch } = useMilestone(id)
  const { speak } = useSpeech()

  if (isLoading)
    return (
      <div className="space-y-5">
        <Skeleton className="h-40" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
    )
  if (error || !m) return <ErrorBox message={error?.message ?? t('common.somethingWrong')} onRetry={() => void refetch()} />

  const kinds: Kind[] = [...m.activity_types, 'cheatsheet']
  return (
    <div className="space-y-8">
      <Link to="/path" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
        <ArrowLeft className="size-4" /> {t('path.title')}
      </Link>

      <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-ink-900 via-brand-900 to-violet-900 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 size-56 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative flex flex-wrap items-start gap-5">
          <span className="grid size-16 place-items-center rounded-3xl bg-white/10 ring-1 ring-white/20">
            <MilestoneGlyph icon={m.icon} className="size-8" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-2">
              <Pill className="bg-white/15 text-white">{m.cefr_level}</Pill>
              <Pill className="bg-white/15 text-white">{m.unit}</Pill>
              {m.status === 'completed' && (
                <Pill className="bg-emerald-400/20 text-emerald-200">
                  <Check className="size-3" /> {t('common.completed')}
                </Pill>
              )}
            </div>
            <h1 className="mt-3 text-3xl font-extrabold">{m.title}</h1>
            <p className="te text-lg text-white/80">{m.title_native}</p>
            <p className="mt-2 max-w-xl text-white/70">{m.description}</p>
          </div>
        </div>
        <div className="relative mt-6 flex items-center gap-4">
          <ProgressBar value={m.progress} tone="gold" className="bg-white/10" />
          <span className="text-sm font-extrabold">{pct(m.progress)}</span>
        </div>
      </div>

      <section>
        <h2 className="mb-4 text-lg font-extrabold">{t('path.activities')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kinds.map((k, i) => {
            const done = m.completed_types.includes(k)
            const best = m.best_scores[k]
            return (
              <motion.div key={k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Link to={`/learn/${m.id}/${k}`} className="card group flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
                  <KindIcon kind={k} boxed />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-extrabold">
                      {t(`kinds.${k}`)}
                      {done && (
                        <span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-white">
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                      )}
                    </p>
                    <p className="te truncate text-sm text-slate-500">{t(`kindDesc.${k}`)}</p>
                    {best !== undefined && !['lesson', 'cheatsheet'].includes(k) && (
                      <p className={cn('mt-1 inline-block rounded-full px-2 text-xs font-bold', KIND_META[k].soft)}>
                        {t('path.best')} {pct(best)}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="size-5 text-slate-300 transition group-hover:translate-x-1 group-hover:text-brand-500" />
                </Link>
              </motion.div>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-extrabold">{t('path.rules')}</h2>
        <div className="space-y-4">
          {m.rules.map((r) => (
            <Card key={r.id} className="p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="te text-xl font-extrabold">{r.title_native}</h3>
                <span className="text-sm font-semibold text-slate-400">{r.title}</span>
              </div>
              <p className={cn('mt-3 text-slate-600 dark:text-slate-300', isTelugu(r.summary_native) && 'te')}>{r.summary_native}</p>
              <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {r.examples.map((e) => (
                  <button key={e.target} onClick={() => speak(e.target, user.target_lang)} className="group flex items-start gap-3 rounded-2xl bg-slate-50 p-3.5 text-left transition hover:bg-brand-50 dark:bg-white/5 dark:hover:bg-brand-500/10">
                    <Volume2 className="mt-0.5 size-4 shrink-0 text-brand-500" />
                    <span>
                      <span className={cn('block font-bold', isTelugu(e.target) && 'te')}>{e.target}</span>
                      <span className={cn('block text-sm text-slate-500', isTelugu(e.native) && 'te')}>{e.native}</span>
                      {e.transliteration && <span className="block text-xs italic text-slate-400">{e.transliteration}</span>}
                    </span>
                  </button>
                ))}
              </div>
              {r.common_errors.length > 0 && (
                <div className="mt-5">
                  <p className="mb-2 text-sm font-extrabold text-slate-500">{t('path.commonErrors')}</p>
                  <div className="space-y-2">
                    {r.common_errors.map((ce) => (
                      <div key={ce.wrong} className="rounded-2xl border border-slate-100 p-3.5 dark:border-white/5">
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold">
                          <span className={cn('text-rose-500 line-through decoration-2', isTelugu(ce.wrong) && 'te')}>{ce.wrong}</span>
                          <span className="text-slate-300">→</span>
                          <span className={cn('text-emerald-600 dark:text-emerald-400', isTelugu(ce.right) && 'te')}>{ce.right}</span>
                        </p>
                        <p className={cn('mt-1 text-sm text-slate-500', isTelugu(ce.why) && 'te')}>{ce.why}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}

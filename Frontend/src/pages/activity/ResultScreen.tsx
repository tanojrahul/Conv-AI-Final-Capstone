import { motion } from 'motion/react'
import { CircleCheck, CircleX, Flame, PartyPopper, RefreshCw, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BadgeGlyph, TIER_STYLE } from '@/components/icons'
import { Button, Card, ProgressRing } from '@/components/ui'
import { celebrate } from '@/lib/confetti'
import { sfx } from '@/lib/sfx'
import type { Kind, SubmitResult } from '@/lib/types'
import { cn, isTelugu, pct } from '@/lib/utils'

export function ResultScreen({ r, kind, onContinue, onRetry }: { r: SubmitResult; kind: Kind; onContinue: () => void; onRetry: () => void }) {
  const { t, i18n } = useTranslation()
  const [showReview, setShowReview] = useState(false)
  const graded = !['lesson', 'cheatsheet'].includes(kind)
  const title = !graded ? t('result.great') : r.score >= 0.9 ? t('result.great') : r.score >= 0.7 ? t('result.good') : r.score >= 0.5 ? t('result.ok') : t('result.low')

  useEffect(() => {
    sfx.complete()
    if (r.milestone_completed || r.new_badges.length) celebrate(true)
    else if (r.score >= 0.7) celebrate()
  }, [r])

  const fb = r.feedback
  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-32 text-center">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }} className="flex justify-center">
        {graded ? (
          <ProgressRing value={r.score} size={180} stroke={16} tone={r.score >= 0.7 ? 'green' : 'gold'}>
            <div>
              <p className="text-5xl font-black">{pct(r.score)}</p>
              <p className="text-xs font-bold uppercase text-slate-400">{t('result.score')}</p>
            </div>
          </ProgressRing>
        ) : (
          <span className="grid size-36 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-2xl shadow-emerald-500/30">
            <PartyPopper className="size-16" />
          </span>
        )}
      </motion.div>
      <h1 className="text-4xl font-black">{title}</h1>

      <div className="flex justify-center gap-3">
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="rounded-3xl border-2 border-marigold-300 bg-marigold-50 px-5 py-3 dark:bg-marigold-500/10">
          <p className="text-xs font-extrabold uppercase text-amber-600">{t('result.xpEarned')}</p>
          <p className="flex items-center justify-center gap-1 text-2xl font-black text-amber-600">
            <Zap className="size-5 fill-current" /> +{r.xp}
          </p>
        </motion.div>
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="rounded-3xl border-2 border-orange-300 bg-orange-50 px-5 py-3 dark:bg-orange-500/10">
          <p className="text-xs font-extrabold uppercase text-orange-600">{t('home.streak')}</p>
          <p className="flex items-center justify-center gap-1 text-2xl font-black text-orange-600">
            <Flame className="size-5 fill-orange-400" /> {r.streak}
          </p>
        </motion.div>
      </div>

      {r.milestone_completed && (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.4 }} className="rounded-3xl bg-gradient-to-r from-marigold-400 to-orange-500 p-5 text-white shadow-lg">
          <p className="text-xl font-black">🏆 {t('result.milestoneDone')}</p>
          {r.unlocked_milestone && <p className="te font-semibold text-white/90">{t('result.unlocked')}</p>}
        </motion.div>
      )}

      {r.new_badges.map((b, i) => (
        <motion.div key={b.id} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 + i * 0.1 }}>
          <Card className="flex items-center gap-4 p-4 text-left">
            <span className={cn('grid size-14 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg', TIER_STYLE[b.tier])}>
              <BadgeGlyph icon={b.icon} className="size-7" />
            </span>
            <div>
              <p className="text-xs font-extrabold uppercase text-brand-500">{t('result.newBadge')}</p>
              <p className="te text-lg font-extrabold">{i18n.language === 'te' ? b.name_te : b.name}</p>
              {b.description && <p className="text-sm text-slate-500">{b.description}</p>}
            </div>
          </Card>
        </motion.div>
      ))}

      {kind === 'writing' && fb.corrected_text && (
        <Card className="space-y-4 p-6 text-left">
          <h3 className="font-extrabold">{t('activity.feedback')}</h3>
          {fb.encouragement && <p className={cn('rounded-2xl bg-emerald-50 p-3 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300', isTelugu(fb.encouragement) && 'te')}>{fb.encouragement}</p>}
          <div>
            <p className="mb-1 text-xs font-extrabold uppercase text-slate-400">{t('activity.corrected')}</p>
            <p className={cn('rounded-2xl bg-slate-50 p-4 leading-relaxed dark:bg-white/5', isTelugu(fb.corrected_text) && 'te')}>{fb.corrected_text}</p>
          </div>
          {!!fb.errors?.length && (
            <div>
              <p className="mb-2 text-xs font-extrabold uppercase text-slate-400">{t('activity.errors')}</p>
              <ul className="space-y-2">
                {fb.errors.map((e, i) => (
                  <li key={i} className="rounded-2xl border-l-4 border-rose-400 bg-white p-3 shadow-sm dark:bg-ink-800">
                    <p className="font-bold">
                      <span className="text-rose-500 line-through">{e.original}</span>
                      {e.correction && <span className="ml-2 text-emerald-600">→ {e.correction}</span>}
                    </p>
                    <p className={cn('text-sm text-slate-500', isTelugu(e.explanation) && 'te')}>{e.explanation}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!!fb.strengths?.length && (
            <div>
              <p className="mb-1 text-xs font-extrabold uppercase text-slate-400">{t('activity.strengths')}</p>
              {fb.strengths.map((s, i) => (
                <p key={i} className={cn('text-sm', isTelugu(s) && 'te')}>
                  ✓ {s}
                </p>
              ))}
            </div>
          )}
        </Card>
      )}

      {r.results.length > 0 && (
        <div className="text-left">
          <Button variant="ghost" onClick={() => setShowReview(!showReview)} className="mx-auto flex">
            {t('result.review')}
          </Button>
          {showReview && (
            <div className="mt-3 space-y-2">
              {r.results.map((q) => (
                <div key={q.id} className={cn('flex gap-3 rounded-2xl p-3', q.correct ? 'bg-emerald-50 dark:bg-emerald-500/10' : 'bg-rose-50 dark:bg-rose-500/10')}>
                  {q.correct ? <CircleCheck className="size-5 shrink-0 text-emerald-500" /> : <CircleX className="size-5 shrink-0 text-rose-500" />}
                  <div className="text-sm">
                    <p>
                      <span className="text-slate-500">{t('result.yourAnswer')}:</span> <b className={cn(isTelugu(q.given) && 'te')}>{q.given || '—'}</b>
                    </p>
                    {!q.correct && (
                      <p>
                        <span className="text-slate-500">{t('result.correctAnswer')}:</span> <b className={cn('text-emerald-700 dark:text-emerald-300', isTelugu(q.expected) && 'te')}>{q.expected}</b>
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-ink-800 dark:bg-ink-950/90">
        <div className="mx-auto flex max-w-3xl gap-3 px-5 py-4">
          {graded && (
            <Button variant="outline" size="lg" onClick={onRetry}>
              <RefreshCw className="size-4" />
              <span className="hidden sm:inline">{t('result.tryAgain')}</span>
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={onContinue}>
            {t('result.continue')}
          </Button>
        </div>
      </div>
    </div>
  )
}

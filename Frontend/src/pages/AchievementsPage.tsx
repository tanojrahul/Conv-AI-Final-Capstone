import { motion } from 'motion/react'
import { Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BadgeGlyph, TIER_STYLE } from '@/components/icons'
import { PageHeader, ProgressBar, Skeleton } from '@/components/ui'
import { useBadges } from '@/lib/queries'
import { cn } from '@/lib/utils'

export default function AchievementsPage() {
  const { t, i18n } = useTranslation()
  const { data, isLoading } = useBadges()
  if (isLoading || !data)
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-48" />
        ))}
      </div>
    )
  const earned = data.filter((b) => b.earned).length
  const sorted = [...data].sort((a, b) => Number(b.earned) - Number(a.earned))
  return (
    <div>
      <PageHeader title={t('achievements.title')} sub={t('achievements.sub', { earned, total: data.length })} />
      <ProgressBar value={earned / data.length} tone="gold" className="mb-8" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {sorted.map((b, i) => (
          <motion.div key={b.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }} className={cn('card flex flex-col items-center p-5 text-center', !b.earned && 'opacity-60 grayscale')}>
            <div className="relative">
              <span className={cn('grid size-20 place-items-center rounded-[1.75rem] bg-gradient-to-br text-white shadow-lg', b.earned ? TIER_STYLE[b.tier] : 'from-slate-300 to-slate-400 dark:from-ink-700 dark:to-ink-800')}>
                <BadgeGlyph icon={b.icon} className="size-9" />
              </span>
              {!b.earned && (
                <span className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full bg-slate-700 text-white ring-4 ring-white dark:ring-ink-900">
                  <Lock className="size-3.5" />
                </span>
              )}
            </div>
            <p className="te mt-4 font-extrabold">{i18n.language === 'te' ? b.name_te : b.name}</p>
            <p className="mt-1 text-xs text-slate-500">{b.description}</p>
            <p className="mt-auto pt-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {b.earned && b.awarded_at ? t('achievements.earnedOn', { date: new Date(b.awarded_at).toLocaleDateString(i18n.language) }) : t(`badgesTier.${b.tier}`)}
            </p>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

import { motion } from 'motion/react'
import { Crown, Trophy } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar, Card, EmptyState, PageHeader, Segmented, Skeleton } from '@/components/ui'
import { useLeaderboard } from '@/lib/queries'
import type { LeaderEntry } from '@/lib/types'
import { cn } from '@/lib/utils'

const PODIUM = [
  { place: 2, h: 'h-28', ring: 'ring-slate-300', bg: 'from-slate-200 to-slate-400' },
  { place: 1, h: 'h-36', ring: 'ring-marigold-400', bg: 'from-marigold-300 to-orange-500' },
  { place: 3, h: 'h-24', ring: 'ring-orange-300', bg: 'from-orange-300 to-amber-700' },
]

function Podium({ top }: { top: LeaderEntry[] }) {
  return (
    <div className="mb-8 grid grid-cols-3 items-end gap-3">
      {PODIUM.map(({ place, h, ring, bg }, i) => {
        const e = top[place - 1]
        return (
          <motion.div key={place} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.1 }} className="flex flex-col items-center">
            {e ? (
              <>
                {place === 1 && <Crown className="mb-1 size-7 fill-marigold-400 text-marigold-500" />}
                <span className={cn('rounded-full ring-4', ring)}>
                  <Avatar name={e.name} seed={e.avatar_seed} size={place === 1 ? 64 : 52} />
                </span>
                <p className="mt-2 max-w-full truncate text-sm font-extrabold">{e.name}</p>
                <p className="text-xs font-bold text-slate-500">{e.xp} XP</p>
              </>
            ) : (
              <span className="size-14" />
            )}
            <div className={cn('mt-3 grid w-full place-items-center rounded-t-3xl bg-gradient-to-b text-3xl font-black text-white', h, bg)}>{place}</div>
          </motion.div>
        )
      })}
    </div>
  )
}

export default function LeaderboardPage() {
  const { t } = useTranslation()
  const [scope, setScope] = useState<'global' | 'pair'>('global')
  const [period, setPeriod] = useState<'week' | 'all'>('week')
  const { data, isLoading } = useLeaderboard(scope, period)

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('leaderboard.title')} />
      <div className="mb-6 flex flex-wrap gap-3">
        <Segmented value={scope} onChange={setScope} options={[{ value: 'global' as const, label: t('leaderboard.global') }, { value: 'pair' as const, label: t('leaderboard.pair') }]} />
        <Segmented value={period} onChange={setPeriod} options={[{ value: 'week' as const, label: t('leaderboard.week') }, { value: 'all' as const, label: t('leaderboard.all') }]} />
      </div>
      {isLoading ? (
        <Skeleton className="h-96" />
      ) : !data?.entries.length ? (
        <Card>
          <EmptyState icon={<Trophy className="size-7" />} title={t('leaderboard.empty')} />
        </Card>
      ) : (
        <>
          <Podium top={data.entries.slice(0, 3)} />
          {data.me && (
            <div className="mb-4 flex items-center gap-3 rounded-3xl bg-gradient-to-r from-brand-600 to-violet-600 p-4 text-white shadow-lg">
              <span className="text-sm font-bold text-white/80">{t('leaderboard.you')}</span>
              <span className="text-2xl font-black">#{data.me.rank}</span>
              <span className="ml-auto font-extrabold">{data.me.xp} XP</span>
            </div>
          )}
          <Card className="divide-y divide-slate-100 dark:divide-white/5">
            {data.entries.slice(3).map((e) => (
              <div key={e.user_id} className={cn('flex items-center gap-4 px-5 py-3', e.is_me && 'bg-brand-50 dark:bg-brand-500/10')}>
                <span className="w-7 text-center font-black text-slate-400">{e.rank}</span>
                <Avatar name={e.name} seed={e.avatar_seed} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{e.name}</p>
                  <p className="text-xs font-semibold text-slate-400">{e.pair}</p>
                </div>
                <span className="font-black">{e.xp} XP</span>
              </div>
            ))}
          </Card>
        </>
      )}
    </div>
  )
}

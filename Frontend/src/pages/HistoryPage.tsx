import { ChevronRight, History as HistoryIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { KindIcon } from '@/components/icons'
import { Card, EmptyState, PageHeader, Segmented, Skeleton } from '@/components/ui'
import { useHistory } from '@/lib/queries'
import type { Kind } from '@/lib/types'
import { cn, relativeTime } from '@/lib/utils'

const FILTERS: (Kind | 'all')[] = ['all', 'lesson', 'flashcards', 'quiz', 'reading', 'listening', 'writing']

export default function HistoryPage() {
  const { t, i18n } = useTranslation()
  const [kind, setKind] = useState<Kind | 'all'>('all')
  const { data, isLoading } = useHistory(kind === 'all' ? undefined : kind)

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('history.title')} sub={t('history.sub')} />
      <div className="mb-5 overflow-x-auto scrollbar-none">
        <Segmented value={kind} onChange={setKind} options={FILTERS.map((k) => ({ value: k, label: k === 'all' ? '∗' : t(`kinds.${k}`) }))} />
      </div>
      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : !data?.length ? (
        <Card>
          <EmptyState icon={<HistoryIcon className="size-7" />} title={t('history.empty')} />
        </Card>
      ) : (
        <div className="space-y-3">
          {data.map((h) => (
            <Link key={h.attempt_id} to={`/history/${h.attempt_id}`} className="card group flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
              <KindIcon kind={h.kind} boxed />
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold">{h.title}</p>
                <p className="truncate text-sm text-slate-500">
                  {t(`kinds.${h.kind}`)}
                  {h.milestone && ` · ${h.milestone.title}`} · {relativeTime(h.created_at, i18n.language)}
                </p>
              </div>
              {!['lesson', 'cheatsheet'].includes(h.kind) && <span className={cn('rounded-full px-2.5 py-1 text-sm font-black', h.score >= 0.7 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300')}>{Math.round(h.score * 100)}%</span>}
              <span className="text-sm font-bold text-amber-600">+{h.xp}</span>
              <ChevronRight className="size-5 text-slate-300 group-hover:text-brand-500" />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

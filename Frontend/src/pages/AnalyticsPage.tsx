import { motion } from 'motion/react'
import { BookOpen, Clock, Flag, Zap, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Heatmap } from '@/components/Heatmap'
import { KIND_META } from '@/components/icons'
import { Card, ErrorBox, PageHeader, ProgressBar, Skeleton } from '@/components/ui'
import { useAnalytics } from '@/lib/queries'
import type { Skill } from '@/lib/types'
import { cn, formatMinutes } from '@/lib/utils'

const SKILLS: Skill[] = ['vocabulary', 'grammar', 'reading', 'writing', 'listening', 'speaking']
const WORD_COLORS = { new: 'bg-slate-300', learning: 'bg-rose-400', review: 'bg-brand-500', mastered: 'bg-emerald-500' } as const

function Stat({ icon: Icon, label, value, sub, tone, i }: { icon: LucideIcon; label: string; value: string | number; sub?: string; tone: string; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
      <Card className="p-5">
        <span className={cn('grid size-10 place-items-center rounded-2xl', tone)}>
          <Icon className="size-5" />
        </span>
        <p className="mt-3 text-3xl font-black">{value}</p>
        <p className="te text-sm font-semibold text-slate-500">{label}</p>
        {sub && <p className="mt-1 text-xs font-bold text-slate-400">{sub}</p>}
      </Card>
    </motion.div>
  )
}

const tooltipStyle = { borderRadius: 16, border: 'none', boxShadow: '0 10px 30px -10px rgba(0,0,0,.25)', fontWeight: 700 }

export default function AnalyticsPage() {
  const { t } = useTranslation()
  const { data, isLoading, error, refetch } = useAnalytics()

  if (isLoading)
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
        <Skeleton className="h-48" />
      </div>
    )
  if (error || !data) return <ErrorBox message={error?.message ?? t('common.somethingWrong')} onRetry={() => void refetch()} />

  const tt = data.totals
  const radar = SKILLS.map((s) => ({ skill: t(`skills.${s}`), value: Math.round((data.skills[s] ?? 0) * 100) }))
  const totalWords = Object.values(data.words).reduce((a, b) => a + b, 0)
  const acc = data.accuracy.map((a) => ({ ...a, pct: Math.round(a.accuracy * 100), label: a.date.slice(5) }))

  return (
    <div className="space-y-6">
      <PageHeader title={t('analytics.title')} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat i={0} icon={Zap} label={t('analytics.totalXp')} value={tt.xp} sub={`${t('common.level')} ${tt.level}`} tone="bg-marigold-100 text-amber-600 dark:bg-marigold-500/15" />
        <Stat i={1} icon={Clock} label={t('analytics.timeSpent')} value={formatMinutes(tt.minutes)} tone="bg-sky-100 text-sky-600 dark:bg-sky-500/15" />
        <Stat i={2} icon={BookOpen} label={t('analytics.activities')} value={tt.activities} sub={`${tt.words_learned} ${t('home.wordsLearned')}`} tone="bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-500/15" />
        <Stat i={3} icon={Flag} label={t('analytics.milestones')} value={`${tt.milestones_completed}/${tt.milestones_total}`} tone="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15" />
      </div>

      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="te font-extrabold">{t('analytics.heatmap')}</h3>
          <span className="te text-sm font-semibold text-slate-500">
            🔥 {tt.streak} · {t('analytics.longest', { n: tt.longest_streak })}
          </span>
        </div>
        <Heatmap data={data.heatmap} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <h3 className="te mb-4 font-extrabold">{t('analytics.accuracy')}</h3>
          {acc.length ? (
            <div className="h-64">
              <ResponsiveContainer>
                <AreaChart data={acc} margin={{ left: -20, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="acc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-slate-200 dark:text-white/5" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fontWeight: 700 }} stroke="#94a3b8" tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fontWeight: 700 }} stroke="#94a3b8" tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, '']} />
                  <Area type="monotone" dataKey="pct" stroke="#6366f1" strokeWidth={3} fill="url(#acc)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="te py-16 text-center text-sm text-slate-500">{t('analytics.noData')}</p>
          )}
        </Card>
        <Card className="p-6 lg:col-span-2">
          <h3 className="te mb-2 font-extrabold">{t('analytics.skills')}</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <RadarChart data={radar} outerRadius="72%">
                <PolarGrid stroke="#cbd5e1" strokeOpacity={0.5} />
                <PolarAngleAxis dataKey="skill" tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }} />
                <Radar dataKey="value" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.35} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="te mb-4 font-extrabold">{t('analytics.words')}</h3>
          <div className="mb-4 flex h-4 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
            {(Object.keys(WORD_COLORS) as (keyof typeof WORD_COLORS)[]).map((k) => (
              <motion.div key={k} className={WORD_COLORS[k]} initial={{ width: 0 }} animate={{ width: totalWords ? `${(data.words[k] / totalWords) * 100}%` : 0 }} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(Object.keys(WORD_COLORS) as (keyof typeof WORD_COLORS)[]).map((k) => (
              <div key={k} className="flex items-center gap-2">
                <span className={cn('size-3 rounded-full', WORD_COLORS[k])} />
                <span className="te text-sm font-semibold text-slate-500">{t(`review.states.${k}`)}</span>
                <span className="ml-auto font-black">{data.words[k]}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-6">
          <h3 className="te mb-4 font-extrabold">{t('analytics.byType')}</h3>
          {data.activity_types.length ? (
            <div className="space-y-3">
              {data.activity_types.map((a) => (
                <div key={a.type} className="flex items-center gap-3">
                  <span className={cn('w-24 truncate rounded-full px-2 py-0.5 text-center text-xs font-bold', KIND_META[a.type]?.soft)}>{t(`kinds.${a.type}`)}</span>
                  <ProgressBar value={a.avg_score} className="h-2.5" />
                  <span className="w-16 text-right text-xs font-bold text-slate-500">
                    ×{a.count} · {Math.round(a.avg_score * 100)}%
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="te py-10 text-center text-sm text-slate-500">{t('analytics.noData')}</p>
          )}
          {data.activity_types.length > 0 && (
            <div className="mt-6 h-36">
              <ResponsiveContainer>
                <BarChart data={data.activity_types.map((a) => ({ name: t(`kinds.${a.type}`), minutes: a.minutes }))} margin={{ left: -24 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700 }} stroke="#94a3b8" tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} ${t('common.minutes')}`, '']} />
                  <Bar dataKey="minutes" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

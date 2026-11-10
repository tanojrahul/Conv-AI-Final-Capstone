import { motion } from 'motion/react'
import { ArrowRight, CalendarDays, Flame, Gamepad2, RotateCcw, Sparkles, Trophy } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { BadgeGlyph, KindIcon, KIND_META, MilestoneGlyph, TIER_STYLE } from '@/components/icons'
import { ButtonLink, Card, ErrorBox, Pill, ProgressBar, ProgressRing, Skeleton } from '@/components/ui'
import { useDashboard, usePlan } from '@/lib/queries'
import type { Skill } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useAuth } from '@/store/auth'

const SKILL_ORDER: Skill[] = ['vocabulary', 'grammar', 'reading', 'writing', 'listening', 'speaking']
const SKILL_COLOR: Record<Skill, string> = {
  vocabulary: 'from-fuchsia-500 to-pink-400',
  grammar: 'from-brand-500 to-violet-400',
  reading: 'from-sky-500 to-cyan-400',
  writing: 'from-orange-500 to-amber-400',
  listening: 'from-rose-500 to-red-400',
  speaking: 'from-emerald-500 to-teal-400',
}

function greetingKey() {
  const h = new Date().getHours()
  return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'
}

const fade = (i: number) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.05 } })

export default function Dashboard() {
  const { t, i18n } = useTranslation()
  const user = useAuth((s) => s.user)!
  const { data, isLoading, error, refetch } = useDashboard()
  const plan = usePlan()

  if (isLoading) return <DashboardSkeleton />
  if (error || !data) return <ErrorBox message={error?.message ?? t('common.somethingWrong')} onRetry={() => void refetch()} retryLabel={t('common.retry')} />

  const { stats, next, current_milestone: cm } = data
  const goalPct = Math.min(1, stats.today_xp / Math.max(1, stats.daily_goal_xp))

  return (
    <div className="space-y-6">
      <motion.div {...fade(0)}>
        <p className="te text-slate-500 dark:text-slate-400">{t(`home.greeting.${greetingKey()}`)},</p>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{user.display_name} 👋</h1>
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-3">
        {next && (
          <motion.div {...fade(1)} className="lg:col-span-2">
            <Link to={`/learn/${next.milestone_id}/${next.kind}`} className="group relative block overflow-hidden rounded-4xl bg-gradient-to-br from-brand-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-xl shadow-brand-600/25 sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-white/10 blur-2xl transition group-hover:scale-110" />
              <div className="pointer-events-none absolute -bottom-20 right-24 size-48 rounded-full bg-marigold-400/30 blur-3xl" />
              <div className="relative flex flex-wrap items-center gap-2">
                <Pill className="bg-white/15 text-white">
                  <Sparkles className="size-3.5" /> {t(`home.reasons.${next.reason}`)}
                </Pill>
                {cm && <Pill className="bg-white/15 text-white">{cm.cefr_level}</Pill>}
              </div>
              <p className="relative mt-5 text-sm font-semibold uppercase tracking-wider text-white/70">{t('home.upNext')}</p>
              <h2 className="relative mt-1 text-2xl font-extrabold sm:text-3xl">
                {t(`kinds.${next.kind}`)} · {next.milestone_title}
              </h2>
              {cm && <p className="te relative mt-1 text-white/80">{cm.title_native}</p>}
              <div className="relative mt-6 flex items-center justify-between gap-4">
                {cm && (
                  <div className="flex -space-x-2">
                    {cm.activity_types.map((k) => (
                      <span key={k} title={t(`kinds.${k}`)} className={cn('grid size-10 place-items-center rounded-full border-2 border-white/30', cm.completed_types.includes(k) ? 'bg-white text-brand-600' : 'bg-white/15 text-white')}>
                        <KindIcon kind={k} className="size-4" />
                      </span>
                    ))}
                  </div>
                )}
                <span className="inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-5 font-extrabold text-brand-700 shadow-[0_4px_0_0_rgba(0,0,0,.15)] transition group-hover:translate-x-1">
                  {t('home.startLesson')} <ArrowRight className="size-5" />
                </span>
              </div>
            </Link>
          </motion.div>
        )}

        <motion.div {...fade(2)}>
          <Card className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <ProgressRing value={goalPct} size={140} tone={goalPct >= 1 ? 'green' : 'gold'}>
              <div>
                <p className="text-3xl font-black">{stats.today_xp}</p>
                <p className="text-xs font-bold text-slate-400">/ {stats.daily_goal_xp} XP</p>
              </div>
            </ProgressRing>
            <p className="te font-extrabold">{goalPct >= 1 ? t('home.goalDone') : t('home.dailyGoal')}</p>
            <div className="flex items-center gap-2 rounded-full bg-orange-50 px-4 py-2 font-extrabold text-orange-600 dark:bg-orange-500/10 dark:text-orange-300">
              <Flame className={cn('size-5', stats.streak > 0 && 'fill-orange-400')} />
              {stats.streak > 0 ? `${stats.streak} ${t('home.streak')}` : <span className="te text-sm">{t('home.streakZero')}</span>}
            </div>
          </Card>
        </motion.div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <motion.div {...fade(3)}>
          <Card className="flex h-full flex-col p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-500/15 dark:text-fuchsia-300">
                <RotateCcw className="size-5" />
              </span>
              <div>
                <p className="text-2xl font-black">{stats.due_reviews}</p>
                <p className="te text-sm font-semibold text-slate-500">{stats.due_reviews ? t('home.reviewDue', { count: stats.due_reviews }) : t('home.reviewNone')}</p>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-500">
              <b className="text-slate-700 dark:text-slate-200">{stats.words_learned}</b> {t('home.wordsLearned')}
            </p>
            <ButtonLink to={stats.due_reviews ? '/review/session' : '/review'} variant={stats.due_reviews ? 'primary' : 'outline'} size="sm" className="mt-auto w-full">
              {t('home.reviewNow')}
            </ButtonLink>
          </Card>
        </motion.div>

        <motion.div {...fade(4)}>
          <Link to="/game" className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-marigold-400 to-orange-500 p-5 text-amber-950 shadow-lg shadow-orange-500/20">
            <Gamepad2 className="absolute -right-4 -top-4 size-28 rotate-12 text-white/25 transition group-hover:rotate-0" />
            <span className="grid size-11 place-items-center rounded-2xl bg-white/30">
              <Trophy className="size-5" />
            </span>
            <p className="te mt-3 text-lg font-extrabold">{t('home.playGame')}</p>
            <p className="te text-sm font-semibold text-amber-900/80">{t('home.gameDesc')}</p>
          </Link>
        </motion.div>

        {cm && (
          <motion.div {...fade(5)} className="sm:col-span-2 lg:col-span-1">
            <Link to={`/milestone/${cm.id}`} className="card flex h-full flex-col p-5 transition hover:-translate-y-0.5">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  <MilestoneGlyph icon={cm.icon} className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{cm.unit}</p>
                  <p className="truncate font-extrabold">{cm.title}</p>
                </div>
              </div>
              <ProgressBar className="mt-4" value={cm.completed_types.length / cm.activity_types.length} />
              <div className="mt-3 flex flex-wrap gap-1.5">
                {cm.activity_types.map((k) => (
                  <span key={k} className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold', cm.completed_types.includes(k) ? KIND_META[k].soft : 'bg-slate-100 text-slate-400 dark:bg-white/5')}>
                    <KindIcon kind={k} className="size-3" /> {t(`kinds.${k}`)}
                  </span>
                ))}
              </div>
            </Link>
          </motion.div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <motion.div {...fade(6)} className="lg:col-span-2">
          <Card className="h-full p-6">
            <h3 className="te mb-4 font-extrabold">{t('home.skills')}</h3>
            <div className="space-y-3.5">
              {SKILL_ORDER.map((s) => (
                <div key={s}>
                  <div className="mb-1 flex justify-between text-sm font-bold">
                    <span className="te">{t(`skills.${s}`)}</span>
                    <span className="text-slate-400">{Math.round((data.skills[s] ?? 0) * 100)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                    <motion.div className={cn('h-full rounded-full bg-gradient-to-r', SKILL_COLOR[s])} initial={{ width: 0 }} animate={{ width: `${(data.skills[s] ?? 0) * 100}%` }} transition={{ duration: 0.8 }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>

        <motion.div {...fade(7)} className="lg:col-span-3">
          <Card className="h-full p-6">
            <div className="mb-4 flex items-center gap-2">
              <CalendarDays className="size-5 text-brand-500" />
              <h3 className="te font-extrabold">{t('home.weekPlan')}</h3>
            </div>
            {plan.isLoading ? (
              <div className="space-y-2">
                <p className="te text-sm text-slate-500">{t('home.planLoading')}</p>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : plan.data ? (
              <>
                <p className="te mb-4 text-sm text-slate-600 dark:text-slate-300">{plan.data.summary}</p>
                <div className="grid grid-cols-7 gap-1.5">
                  {plan.data.days.map((d, i) => {
                    const today = (new Date().getDay() + 6) % 7 === i
                    return (
                      <div key={d.day} className={cn('rounded-2xl p-2 text-center', today ? 'bg-brand-600 text-white' : 'bg-slate-50 dark:bg-white/5')}>
                        <p className={cn('text-[11px] font-bold uppercase', today ? 'text-white/80' : 'text-slate-400')}>{d.day}</p>
                        <p className="mt-1 text-sm font-black">{d.minutes}′</p>
                        <p className={cn('te mt-0.5 truncate text-[10px] font-semibold', today ? 'text-white/80' : 'text-slate-500')}>{t(`skills.${d.focus}`, { defaultValue: d.focus })}</p>
                      </div>
                    )
                  })}
                </div>
                {plan.data.tips[0] && <p className="te mt-4 rounded-2xl bg-marigold-50 px-4 py-2.5 text-sm font-semibold text-amber-800 dark:bg-marigold-500/10 dark:text-marigold-200">💡 {plan.data.tips[0]}</p>}
              </>
            ) : null}
          </Card>
        </motion.div>
      </div>

      {data.recent_badges.length > 0 && (
        <motion.div {...fade(8)}>
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="te font-extrabold">{t('home.recentBadges')}</h3>
              <Link to="/achievements" className="text-sm font-bold text-brand-600 dark:text-brand-300">
                {t('common.seeAll')}
              </Link>
            </div>
            <div className="flex flex-wrap gap-4">
              {data.recent_badges.map((b) => (
                <div key={b.id} className="flex items-center gap-3">
                  <span className={cn('grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-md', TIER_STYLE[b.tier])}>
                    <BadgeGlyph icon={b.icon} className="size-6" />
                  </span>
                  <span className="te font-bold">{i18n.language === 'te' ? b.name_te : b.name}</span>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <div className="grid gap-5 lg:grid-cols-3">
        <Skeleton className="h-64 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </div>
  )
}

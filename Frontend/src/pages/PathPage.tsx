import { motion } from 'motion/react'
import { Check, Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { MilestoneGlyph } from '@/components/icons'
import { ErrorBox, PageHeader, Pill, Skeleton } from '@/components/ui'
import { useCurriculum } from '@/lib/queries'
import type { Milestone } from '@/lib/types'
import { cn } from '@/lib/utils'

const UNIT_GRADIENTS = ['from-brand-500 to-violet-500', 'from-emerald-500 to-teal-500', 'from-orange-500 to-rose-500', 'from-sky-500 to-indigo-500', 'from-fuchsia-500 to-purple-600']
const OFFSETS = [0, 56, 84, 56, 0, -56, -84, -56]

function Node({ m, current, index, onClick }: { m: Milestone; current: boolean; index: number; onClick: () => void }) {
  const { t } = useTranslation()
  const size = 84
  const r = 46
  const c = 2 * Math.PI * r
  const locked = m.status === 'locked'
  const done = m.status === 'completed'
  return (
    <div className="relative flex flex-col items-center" style={{ transform: `translateX(${OFFSETS[index % OFFSETS.length]}px)` }}>
      {current && (
        <motion.div initial={{ y: 6, opacity: 0 }} animate={{ y: [0, -6, 0], opacity: 1 }} transition={{ y: { repeat: Infinity, duration: 2 } }} className="absolute -top-11 z-10 whitespace-nowrap rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-brand-600 shadow-lg dark:bg-ink-800 dark:text-brand-300">
          {t('path.current')}
          <span className="absolute -bottom-1 left-1/2 size-2.5 -translate-x-1/2 rotate-45 bg-white dark:bg-ink-800" />
        </motion.div>
      )}
      <motion.button
        whileHover={{ scale: locked ? 1 : 1.06 }}
        whileTap={{ scale: 0.94 }}
        onClick={onClick}
        className="relative grid place-items-center"
        style={{ width: size + 16, height: size + 16 }}
        aria-label={m.title}
      >
        {!locked && !done && (
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r={r} strokeWidth="6" className="fill-none stroke-slate-200 dark:stroke-white/10" />
            <circle cx="50" cy="50" r={r} strokeWidth="6" strokeLinecap="round" className="fill-none stroke-brand-500" strokeDasharray={c} strokeDashoffset={c * (1 - m.progress)} />
          </svg>
        )}
        {current && <span className="absolute inset-3 animate-ping rounded-full bg-brand-400/30" />}
        <span
          className={cn(
            'relative grid place-items-center rounded-full text-white transition',
            done && 'bg-gradient-to-br from-marigold-300 to-orange-500 shadow-[0_6px_0_0_#c2410c]',
            !done && !locked && 'bg-gradient-to-br from-brand-500 to-violet-600 shadow-[0_6px_0_0_var(--color-brand-800)]',
            locked && 'bg-slate-200 text-slate-400 shadow-[0_6px_0_0_var(--color-slate-300)] dark:bg-ink-800 dark:text-slate-500 dark:shadow-[0_6px_0_0_var(--color-ink-700)]',
          )}
          style={{ width: size - 12, height: size - 12 }}
        >
          {done ? <Check className="size-8" strokeWidth={3} /> : locked ? <Lock className="size-7" /> : <MilestoneGlyph icon={m.icon} className="size-8" />}
        </span>
      </motion.button>
      <p className={cn('mt-2 max-w-40 text-center text-sm font-extrabold leading-tight', locked && 'text-slate-400')}>{m.title}</p>
      <p className="te max-w-40 text-center text-xs text-slate-500">{m.title_native}</p>
    </div>
  )
}

export default function PathPage() {
  const { t } = useTranslation()
  const nav = useNavigate()
  const { data, isLoading, error, refetch } = useCurriculum()
  const [toast, setToast] = useState<string | null>(null)
  const currentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (data?.current_id) currentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [data?.current_id])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(id)
  }, [toast])

  if (isLoading)
    return (
      <div className="mx-auto max-w-xl space-y-8">
        <Skeleton className="h-24" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="mx-auto size-24 rounded-full" />
        ))}
      </div>
    )
  if (error || !data) return <ErrorBox message={error?.message ?? t('common.somethingWrong')} onRetry={() => void refetch()} />

  const units: { name: string; level: string; items: Milestone[] }[] = []
  for (const m of data.milestones) {
    const last = units.at(-1)
    if (last && last.name === m.unit) last.items.push(m)
    else units.push({ name: m.unit, level: m.cefr_level, items: [m] })
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t('path.title')} sub={t('path.sub')} />
      <div className="space-y-10">
        {units.map((u, ui) => (
          <section key={u.name}>
            <div className={cn('sticky top-20 z-10 mb-10 flex items-center justify-between rounded-3xl bg-gradient-to-r p-5 text-white shadow-lg', UNIT_GRADIENTS[ui % UNIT_GRADIENTS.length])}>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-white/75">
                  {t('path.unit')} {ui + 1}
                </p>
                <h2 className="text-xl font-extrabold">{u.name}</h2>
              </div>
              <Pill className="bg-white/20 text-white">{[...new Set(u.items.map((m) => m.cefr_level))].join(' · ')}</Pill>
            </div>
            <div className="flex flex-col items-center gap-8">
              {u.items.map((m) => {
                const i = data.milestones.indexOf(m)
                const current = m.id === data.current_id
                return (
                  <div key={m.id} ref={current ? currentRef : undefined}>
                    <Node m={m} index={i} current={current} onClick={() => (m.status === 'locked' ? setToast(t('path.milestoneLocked')) : nav(`/milestone/${m.id}`))} />
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </div>
      {toast && (
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="te fixed inset-x-0 bottom-24 z-40 mx-auto w-fit max-w-[90vw] rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white shadow-xl lg:bottom-8">
          {toast}
        </motion.div>
      )}
    </div>
  )
}

import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

const LEVELS = ['bg-slate-100 dark:bg-white/5', 'bg-emerald-200 dark:bg-emerald-900', 'bg-emerald-300 dark:bg-emerald-700', 'bg-emerald-400 dark:bg-emerald-500', 'bg-emerald-600 dark:bg-emerald-400']

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** GitHub-style activity heatmap of the last `weeks` weeks. */
export function Heatmap({ data, weeks = 26 }: { data: Record<string, { xp: number; activities: number }>; weeks?: number }) {
  const { t, i18n } = useTranslation()
  const { cols, months } = useMemo(() => {
    const today = new Date()
    const end = new Date(today)
    end.setDate(end.getDate() + (6 - ((end.getDay() + 6) % 7)))
    const start = new Date(end)
    start.setDate(start.getDate() - weeks * 7 + 1)
    const cols: { date: string; xp: number; future: boolean }[][] = []
    const months: { col: number; label: string }[] = []
    const d = new Date(start)
    for (let w = 0; w < weeks; w++) {
      const col = []
      for (let i = 0; i < 7; i++) {
        const key = iso(d)
        if (d.getDate() === 1 || (w === 0 && i === 0)) months.push({ col: w, label: d.toLocaleDateString(i18n.language, { month: 'short' }) })
        col.push({ date: key, xp: data[key]?.xp ?? 0, future: d > today })
        d.setDate(d.getDate() + 1)
      }
      cols.push(col)
    }
    return { cols, months }
  }, [data, weeks, i18n.language])

  const level = (xp: number) => (xp <= 0 ? 0 : xp < 15 ? 1 : xp < 30 ? 2 : xp < 60 ? 3 : 4)

  return (
    <div className="overflow-x-auto scrollbar-none">
      <div className="inline-block">
        <div className="relative mb-1 h-4 text-[10px] font-bold text-slate-400">
          {months.map((m) => (
            <span key={`${m.col}-${m.label}`} className="absolute" style={{ left: m.col * 16 }}>
              {m.label}
            </span>
          ))}
        </div>
        <div className="flex gap-1">
          {cols.map((col, ci) => (
            <div key={ci} className="flex flex-col gap-1">
              {col.map((c) => (
                <span key={c.date} title={`${c.date}: ${c.xp} XP`} className={cn('size-3 rounded-[4px]', c.future ? 'opacity-0' : LEVELS[level(c.xp)])} />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-end gap-1 text-[10px] font-bold text-slate-400">
          {t('analytics.less')}
          {LEVELS.map((l) => (
            <span key={l} className={cn('size-3 rounded-[4px]', l)} />
          ))}
          {t('analytics.more')}
        </div>
      </div>
    </div>
  )
}

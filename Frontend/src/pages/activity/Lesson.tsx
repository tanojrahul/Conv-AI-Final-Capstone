import { motion } from 'motion/react'
import { AlertTriangle, Lightbulb, Target, Volume2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Card } from '@/components/ui'
import { useSpeech } from '@/lib/speech'
import type { Lang, LessonPayload } from '@/lib/types'
import { cn, isTelugu } from '@/lib/utils'
import { useUi } from '@/store/ui'

function Block({ title, icon, children, i }: { title: string; icon: ReactNode; children: ReactNode; i: number }) {
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.03 }}>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-400">
        {icon}
        {title}
      </h3>
      {children}
    </motion.section>
  )
}

export function Lesson({ p, target, onDone, busy }: { p: LessonPayload; target: Lang; onDone: () => void; busy: boolean }) {
  const { t } = useTranslation()
  const { speak } = useSpeech()
  const showTr = useUi((s) => s.showTransliteration)
  return (
    <div className="space-y-8 pb-32">
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">{p.title}</h1>
        <p className={cn('mt-3 flex items-start gap-2 rounded-2xl bg-brand-50 px-4 py-3 font-semibold text-brand-800 dark:bg-brand-500/10 dark:text-brand-200', isTelugu(p.objective) && 'te')}>
          <Target className="mt-1 size-4 shrink-0" />
          {p.objective}
        </p>
      </div>

      <Card className="p-6">
        {p.explanation.split(/\n\n+/).map((para, i) => (
          <p key={i} className={cn('text-[17px] leading-relaxed text-slate-700 dark:text-slate-200', i > 0 && 'mt-4', isTelugu(para) && 'te')}>
            {para}
          </p>
        ))}
      </Card>

      <Block title={t('activity.keyPoints')} icon={<Lightbulb className="size-4" />} i={1}>
        <ul className="grid gap-2.5">
          {p.key_points.map((k, i) => (
            <li key={i} className="flex gap-3 rounded-2xl bg-white p-4 font-semibold shadow-sm dark:bg-ink-900">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-marigold-400 text-xs font-black text-amber-950">{i + 1}</span>
              <span className={cn(isTelugu(k) && 'te')}>{k}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={t('activity.examples')} icon={<Volume2 className="size-4" />} i={2}>
        <div className="grid gap-3 sm:grid-cols-2">
          {p.examples.map((e, i) => (
            <button key={i} onClick={() => speak(e.target, target)} className="card group flex items-start gap-3 p-4 text-left transition hover:-translate-y-0.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-500/15 dark:text-brand-300">
                <Volume2 className="size-4" />
              </span>
              <span>
                <span className={cn('block text-lg font-bold', isTelugu(e.target) && 'te')}>{e.target}</span>
                <span className={cn('block text-slate-500', isTelugu(e.native) && 'te')}>{e.native}</span>
                {showTr && e.transliteration && <span className="block text-sm italic text-slate-400">{e.transliteration}</span>}
                {e.note && <span className="mt-1 block text-sm text-amber-600">{e.note}</span>}
              </span>
            </button>
          ))}
        </div>
      </Block>

      <Block title={t('activity.vocabulary')} icon={<span className="text-base">📚</span>} i={3}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {p.vocabulary.map((v) => (
            <button key={v.term} onClick={() => speak(v.term, target)} className="rounded-2xl border-2 border-slate-100 bg-white p-3.5 text-left transition hover:border-brand-300 dark:border-ink-800 dark:bg-ink-900">
              <span className={cn('block font-extrabold', isTelugu(v.term) && 'te')}>{v.term}</span>
              <span className={cn('block text-sm text-slate-500', isTelugu(v.translation) && 'te')}>{v.translation}</span>
              {showTr && v.transliteration && <span className="block text-xs italic text-slate-400">{v.transliteration}</span>}
            </button>
          ))}
        </div>
      </Block>

      {p.common_mistakes.length > 0 && (
        <Block title={t('activity.mistakes')} icon={<AlertTriangle className="size-4" />} i={4}>
          <div className="space-y-2.5">
            {p.common_mistakes.map((m, i) => (
              <div key={i} className="rounded-2xl border-l-4 border-rose-400 bg-white p-4 shadow-sm dark:bg-ink-900">
                <p className="flex flex-wrap gap-x-3 font-bold">
                  <span className={cn('text-rose-500 line-through', isTelugu(m.wrong) && 'te')}>{m.wrong}</span>
                  <span className={cn('text-emerald-600 dark:text-emerald-400', isTelugu(m.right) && 'te')}>✓ {m.right}</span>
                </p>
                <p className={cn('mt-1 text-sm text-slate-500', isTelugu(m.why) && 'te')}>{m.why}</p>
              </div>
            ))}
          </div>
        </Block>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-ink-800 dark:bg-ink-950/90">
        <div className="mx-auto flex max-w-3xl px-5 py-4">
          <Button size="lg" variant="success" className="w-full sm:ml-auto sm:w-auto" onClick={onDone} loading={busy}>
            {t('activity.markDone')} ✓
          </Button>
        </div>
      </div>
    </div>
  )
}

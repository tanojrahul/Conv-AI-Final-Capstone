import { Check, Lightbulb, Printer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Card } from '@/components/ui'
import { useSpeech } from '@/lib/speech'
import type { CheatsheetPayload, Lang, WritingPayload } from '@/lib/types'
import { cn, isTelugu } from '@/lib/utils'

export function Writing({ p, onSubmit, busy }: { p: WritingPayload; onSubmit: (text: string) => void; busy: boolean }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const words = useMemo(() => text.trim().split(/\s+/).filter(Boolean).length, [text])
  const lower = text.toLowerCase()
  const enough = words >= Math.min(p.min_words, 8)

  return (
    <div className="space-y-5 pb-32">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{p.title}</h1>
        <p className={cn('mt-3 text-lg font-bold', isTelugu(p.prompt) && 'te')}>{p.prompt}</p>
        <p className={cn('mt-1 text-slate-500', isTelugu(p.prompt_native) && 'te')}>{p.prompt_native}</p>
      </div>

      {p.target_words.length > 0 && (
        <div>
          <p className="te mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">{t('activity.useWords')}</p>
          <div className="flex flex-wrap gap-2">
            {p.target_words.map((w) => {
              const used = lower.includes(w.toLowerCase())
              return (
                <span key={w} className={cn('inline-flex items-center gap-1 rounded-full border-2 px-3 py-1 text-sm font-bold transition', used ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'border-slate-200 dark:border-ink-700', isTelugu(w) && 'te')}>
                  {used && <Check className="size-3.5" />}
                  {w}
                </span>
              )
            })}
          </div>
        </div>
      )}

      <div className="relative">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          maxLength={4000}
          placeholder={t('activity.typeAnswer')}
          className="w-full resize-y rounded-3xl border-2 border-slate-200 bg-white p-5 text-lg leading-relaxed outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-ink-700 dark:bg-ink-900"
        />
        <span className={cn('absolute bottom-4 right-5 rounded-full px-2.5 py-0.5 text-xs font-bold', words >= p.min_words ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500 dark:bg-white/5')}>
          {t('activity.wordCount', { n: words })} / {p.min_words}
        </span>
      </div>

      {p.hints.length > 0 && (
        <Card className="p-5">
          <p className="mb-2 flex items-center gap-2 text-sm font-extrabold text-amber-600">
            <Lightbulb className="size-4" /> {t('activity.hints')}
          </p>
          <ul className="space-y-1.5">
            {p.hints.map((h, i) => (
              <li key={i} className={cn('text-sm text-slate-600 dark:text-slate-300', isTelugu(h) && 'te')}>
                • {h}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-ink-800 dark:bg-ink-950/90">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-5 py-4">
          {!enough && <span className="te text-sm font-semibold text-slate-400">{t('activity.minWords', { n: p.min_words })}</span>}
          <Button size="lg" className="ml-auto" disabled={!enough} loading={busy} onClick={() => onSubmit(text)}>
            {t('activity.submitWriting')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function Cheatsheet({ p, target, onDone, busy }: { p: CheatsheetPayload; target: Lang; onDone: () => void; busy: boolean }) {
  const { t } = useTranslation()
  const { speak } = useSpeech()
  return (
    <div className="space-y-6 pb-32">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{p.title}</h1>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="size-4" />
        </Button>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {p.sections.map((s) => (
          <Card key={s.heading} className="p-5">
            <h2 className="mb-3 font-extrabold text-brand-600 dark:text-brand-300">{s.heading}</h2>
            <dl className="divide-y divide-slate-100 dark:divide-white/5">
              {s.items.map((it, i) => (
                <div key={i} className="flex cursor-pointer items-baseline justify-between gap-4 py-2.5" onClick={() => speak(it.target, target)}>
                  <dt className={cn('font-bold', isTelugu(it.target) && 'te')}>{it.target}</dt>
                  <dd className={cn('text-right text-sm text-slate-500', isTelugu(it.native) && 'te')}>
                    {it.native}
                    {it.note && <span className="block text-xs italic text-slate-400">{it.note}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden dark:border-ink-800 dark:bg-ink-950/90">
        <div className="mx-auto flex max-w-3xl px-5 py-4">
          <Button size="lg" variant="success" className="w-full sm:ml-auto sm:w-auto" onClick={onDone} loading={busy}>
            {t('common.done')} ✓
          </Button>
        </div>
      </div>
    </div>
  )
}

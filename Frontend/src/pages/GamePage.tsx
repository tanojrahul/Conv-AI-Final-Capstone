import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Clock, Crown, Gamepad2, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar, Button, Card, ErrorBox, PageHeader, Skeleton } from '@/components/ui'
import { post } from '@/lib/api'
import { celebrate } from '@/lib/confetti'
import { useDailyGame, useInvalidateProgress } from '@/lib/queries'
import { sfx } from '@/lib/sfx'
import type { GameResult, LeaderEntry } from '@/lib/types'
import { cn, isTelugu } from '@/lib/utils'
import { useAuth } from '@/store/auth'

function Board({ entries }: { entries: LeaderEntry[] }) {
  const { t } = useTranslation()
  if (!entries.length) return <p className="te py-6 text-center text-sm text-slate-500">{t('leaderboard.empty')}</p>
  return (
    <ol className="space-y-1.5">
      {entries.map((e) => (
        <li key={e.rank} className={cn('flex items-center gap-3 rounded-2xl px-3 py-2', e.is_me ? 'bg-brand-50 dark:bg-brand-500/10' : '')}>
          <span className={cn('w-6 text-center font-black', e.rank <= 3 ? 'text-marigold-500' : 'text-slate-400')}>{e.rank <= 3 ? <Crown className="mx-auto size-4 fill-current" /> : e.rank}</span>
          <Avatar name={e.name} seed={e.avatar_seed} size={32} />
          <span className="flex-1 truncate font-bold">{e.name}</span>
          <span className="font-black">{e.score}</span>
        </li>
      ))}
    </ol>
  )
}

export default function GamePage() {
  const { t } = useTranslation()
  const user = useAuth((s) => s.user)!
  const { data: game, isLoading, error, refetch } = useDailyGame()
  const qc = useQueryClient()
  const invalidate = useInvalidateProgress()
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro')
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [left, setLeft] = useState(60)
  const [result, setResult] = useState<GameResult | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const startedAt = useRef(0)
  const submitted = useRef(false)

  const finish = async (final: Record<string, string>) => {
    if (submitted.current) return
    submitted.current = true
    const r = await post<GameResult>('/game/daily/submit', { answers: final, time_ms: Date.now() - startedAt.current })
    setResult(r)
    setPhase('done')
    sfx.complete()
    if (r.correct >= 7) celebrate(true)
    invalidate()
    void qc.invalidateQueries({ queryKey: ['game'] })
  }

  useEffect(() => {
    if (phase !== 'play' || !game) return
    const id = setInterval(() => {
      const remaining = Math.max(0, game.time_limit_s - Math.floor((Date.now() - startedAt.current) / 1000))
      setLeft(remaining)
      if (remaining === 0) {
        clearInterval(id)
        void finish(answers)
      }
    }, 250)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, answers])

  if (isLoading) return <Skeleton className="h-96" />
  if (error || !game) return <ErrorBox message={error?.message ?? t('common.somethingWrong')} onRetry={() => void refetch()} />

  const pair = `${t(`langs.${user.native_lang}`)} → ${t(`langs.${user.target_lang}`)}`
  const item = game.items[idx]

  const pick = (o: string) => {
    sfx.flip()
    setFlash(o)
    const next = { ...answers, [item.id]: o }
    setAnswers(next)
    setTimeout(() => {
      setFlash(null)
      if (idx + 1 >= game.items.length) void finish(next)
      else setIdx(idx + 1)
    }, 180)
  }

  if (phase === 'play' && item)
    return (
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex items-center gap-4">
          <span className={cn('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-black', left <= 10 ? 'animate-pulse bg-rose-100 text-rose-600' : 'bg-slate-100 dark:bg-white/5')}>
            <Clock className="size-4" /> {left}s
          </span>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-marigold-400 to-orange-500" animate={{ width: `${(left / game.time_limit_s) * 100}%` }} />
          </div>
          <span className="text-sm font-black text-slate-400">
            {idx + 1}/{game.items.length}
          </span>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={item.id} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.05, opacity: 0 }} transition={{ duration: 0.15 }}>
            <Card className="mb-6 grid min-h-44 place-items-center bg-gradient-to-br from-marigold-400 to-orange-500 p-8 text-center text-amber-950">
              <div>
                <p className={cn('text-4xl font-black', isTelugu(item.prompt) && 'te')}>{item.prompt}</p>
                {item.transliteration && <p className="mt-1 italic text-amber-900/70">{item.transliteration}</p>}
              </div>
            </Card>
            <div className="grid grid-cols-2 gap-3">
              {item.options.map((o) => (
                <motion.button key={o} whileTap={{ scale: 0.95 }} onClick={() => pick(o)} disabled={!!flash} className={cn('min-h-20 rounded-2xl border-2 p-4 text-lg font-extrabold shadow-[0_4px_0_0_var(--color-slate-200)] transition dark:shadow-[0_4px_0_0_var(--color-ink-700)]', flash === o ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-200 bg-white dark:border-ink-700 dark:bg-ink-900', isTelugu(o) && 'te')}>
                  {o}
                </motion.button>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    )

  return (
    <div>
      <PageHeader title={t('game.title')} sub={t('game.sub', { pair })} />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          {phase === 'done' && result ? (
            <Card className="p-6 text-center sm:p-8">
              <p className="text-sm font-extrabold uppercase text-slate-400">{t('game.score')}</p>
              <motion.p initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="text-6xl font-black text-gradient">
                {result.score}
              </motion.p>
              <p className="mt-2 font-bold">
                {t('game.correct', { n: result.correct })} / {result.total} · <Zap className="inline size-4 fill-marigold-400 text-marigold-500" /> +{result.xp} XP
              </p>
              <div className="mt-6 grid grid-cols-2 gap-2 text-left sm:grid-cols-5">
                {result.results.map((r, i) => (
                  <div key={r.id} className={cn('rounded-xl p-2 text-xs font-bold', r.correct ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300')}>
                    <span className="block text-[10px] opacity-60">{game.items[i]?.prompt}</span>
                    <span className={cn(isTelugu(r.expected) && 'te')}>{r.expected}</span>
                  </div>
                ))}
              </div>
              <p className="te mt-6 text-sm text-slate-500">{t('game.comeBack')}</p>
            </Card>
          ) : (
            <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-marigold-400 via-orange-500 to-rose-500 p-8 text-white shadow-xl shadow-orange-500/30">
              <Gamepad2 className="absolute -bottom-6 -right-6 size-48 -rotate-12 text-white/15" />
              <p className="text-sm font-extrabold uppercase tracking-widest text-white/80">{game.day}</p>
              <h2 className="mt-2 text-4xl font-black">{game.title}</h2>
              <p className="te mt-2 max-w-sm text-white/90">{t('game.sub', { pair })}</p>
              {game.played ? (
                <div className="mt-8">
                  <p className="te text-lg font-extrabold">{t('game.played')}</p>
                  <p className="text-5xl font-black">{game.my_score}</p>
                  <p className="te mt-2 text-white/80">{t('game.comeBack')}</p>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="xl"
                  className="mt-8 border-white bg-white text-orange-600"
                  onClick={() => {
                    startedAt.current = Date.now()
                    setPhase('play')
                  }}
                >
                  {t('game.play')}
                </Button>
              )}
            </div>
          )}
        </div>
        <Card className="p-5 lg:col-span-2">
          <h3 className="te mb-3 font-extrabold">{t('game.todayTop')}</h3>
          <Board entries={result?.leaderboard ?? game.leaderboard} />
        </Card>
      </div>
    </div>
  )
}

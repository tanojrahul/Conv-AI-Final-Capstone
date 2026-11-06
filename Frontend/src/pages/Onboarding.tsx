import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Cloud, Cpu, ShieldCheck, Sparkles, Wand2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { LogoMark } from '@/components/Logo'
import { Button, ProgressBar, Toggle } from '@/components/ui'
import { get, patch, post, put } from '@/lib/api'
import { celebrate } from '@/lib/confetti'
import type { Level, PlacementAnswer, PlacementItem, User } from '@/lib/types'
import { cn, isTelugu } from '@/lib/utils'
import { useAuth } from '@/store/auth'

const GOALS = ['job', 'study', 'travel', 'daily', 'family', 'confidence'] as const
const INTERESTS = ['cricket', 'cinema', 'farming', 'technology', 'cooking', 'business', 'music', 'news'] as const
const DAILY = [20, 30, 50, 80] as const
const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1']
const MODES = [
  { id: 'cloud', icon: Cloud },
  { id: 'auto', icon: Wand2 },
  { id: 'device', icon: Cpu },
] as const
const CONSENTS = ['training_data', 'analytics', 'voice_recordings'] as const
const TOTAL = 8

function Tile({ active, onClick, children, className }: { active: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      type="button"
      onClick={onClick}
      className={cn(
        'relative rounded-3xl border-2 p-4 text-left transition',
        active ? 'border-brand-500 bg-brand-50 shadow-[0_4px_0_0_var(--color-brand-500)] dark:bg-brand-500/10' : 'border-slate-200 bg-white shadow-[0_4px_0_0_var(--color-slate-200)] hover:border-slate-300 dark:border-ink-700 dark:bg-ink-900 dark:shadow-[0_4px_0_0_var(--color-ink-700)]',
        className,
      )}
    >
      {active && (
        <span className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-brand-500 text-white">
          <Check className="size-4" />
        </span>
      )}
      {children}
    </motion.button>
  )
}

export default function Onboarding() {
  const { t } = useTranslation()
  const user = useAuth((s) => s.user)!
  const setUser = useAuth((s) => s.setUser)
  const nav = useNavigate()
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [goals, setGoals] = useState<string[]>([])
  const [interests, setInterests] = useState<string[]>([])
  const [daily, setDaily] = useState<number>(30)
  const [level, setLevel] = useState<Level>('A1')
  const [mode, setMode] = useState<'cloud' | 'auto' | 'device'>('cloud')
  const [consents, setConsents] = useState<Record<string, boolean>>({ training_data: false, analytics: false, voice_recordings: false })
  const [busy, setBusy] = useState(false)
  const [session, setSession] = useState<string | null>(null)
  const [item, setItem] = useState<PlacementItem | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [result, setResult] = useState<Extract<PlacementAnswer, { done: true }> | null>(null)
  const [error, setError] = useState<string | null>(null)

  const go = (n: number) => {
    setDir(n > step ? 1 : -1)
    setStep(n)
  }
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  const saveProfile = async () => {
    setBusy(true)
    setError(null)
    try {
      const u = await patch<User>('/me', { goals, interests, daily_goal_xp: daily, self_assessed_level: level, preferred_mode: mode })
      await put('/me/consents', { consents })
      setUser(u)
      go(7)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.somethingWrong'))
    } finally {
      setBusy(false)
    }
  }

  const startTest = async () => {
    setBusy(true)
    try {
      const r = await post<{ session_id: string; item: PlacementItem }>('/placement/start', { self_assessed_level: level })
      setSession(r.session_id)
      setItem(r.item)
      go(8)
    } finally {
      setBusy(false)
    }
  }

  const answer = async () => {
    if (!session || !item || !picked) return
    setBusy(true)
    try {
      const r = await post<PlacementAnswer>('/placement/answer', { session_id: session, item_id: item.id, choice: picked })
      setPicked(null)
      if (r.done) {
        setResult(r)
        setUser(await get<User>('/me'))
        celebrate(true)
        go(9)
      } else setItem(r.next)
    } finally {
      setBusy(false)
    }
  }

  const skip = async () => {
    setBusy(true)
    try {
      setUser(await post<User>('/me/skip-placement'))
      nav('/path', { replace: true })
    } finally {
      setBusy(false)
    }
  }

  const finish = () => nav('/path', { replace: true })

  const canNext = [true, goals.length > 0, true, true, true, true, true][step] ?? true
  const next = () => (step === 6 ? void saveProfile() : go(step + 1))

  const body: Record<number, ReactNode> = {
    0: (
      <div className="text-center">
        <motion.div animate={{ rotate: [0, -6, 6, 0] }} transition={{ duration: 2, repeat: Infinity, repeatDelay: 2 }} className="mx-auto mb-6 w-fit">
          <LogoMark className="size-24" />
        </motion.div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t('onboarding.welcomeTitle', { name: user.display_name })}</h1>
        <p className="mx-auto mt-3 max-w-md text-lg text-slate-500 dark:text-slate-400">{t('onboarding.welcomeSub')}</p>
      </div>
    ),
    1: (
      <Section title={t('onboarding.goalsTitle')} sub={t('onboarding.goalsSub')}>
        <div className="grid gap-3 sm:grid-cols-2">
          {GOALS.map((g) => (
            <Tile key={g} active={goals.includes(g)} onClick={() => toggle(goals, setGoals, g)}>
              <span className="te font-bold">{t(`onboarding.goals.${g}`)}</span>
            </Tile>
          ))}
        </div>
      </Section>
    ),
    2: (
      <Section title={t('onboarding.interestsTitle')} sub={t('onboarding.interestsSub')}>
        <div className="flex flex-wrap gap-2.5">
          {INTERESTS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => toggle(interests, setInterests, g)}
              className={cn('te rounded-full border-2 px-4 py-2 font-bold transition', interests.includes(g) ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-200 bg-white hover:border-slate-300 dark:border-ink-700 dark:bg-ink-900')}
            >
              {t(`onboarding.interests.${g}`)}
            </button>
          ))}
        </div>
      </Section>
    ),
    3: (
      <Section title={t('onboarding.goalTitle')} sub={t('onboarding.goalSub')}>
        <div className="grid gap-3">
          {DAILY.map((d) => (
            <Tile key={d} active={daily === d} onClick={() => setDaily(d)} className="flex items-center justify-between">
              <span className="te font-extrabold">{t(`onboarding.goalOptions.${d}`)}</span>
              <span className="mr-8 text-sm font-semibold text-slate-500">
                {d} XP · {t('onboarding.goalMinutes', { m: Math.round(d / 3) })}
              </span>
            </Tile>
          ))}
        </div>
      </Section>
    ),
    4: (
      <Section title={t('onboarding.levelTitle')} sub={t('onboarding.levelSub')}>
        <div className="grid gap-3">
          {LEVELS.map((l, i) => (
            <Tile key={l} active={level === l} onClick={() => setLevel(l)} className="flex items-center gap-4">
              <span className="flex h-8 items-end gap-0.5">
                {LEVELS.map((_, j) => (
                  <span key={j} className={cn('w-1.5 rounded-full', j <= i ? 'bg-brand-500' : 'bg-slate-200 dark:bg-ink-700')} style={{ height: 8 + j * 6 }} />
                ))}
              </span>
              <span>
                <span className="block text-xs font-extrabold text-brand-500">{l}</span>
                <span className="te font-bold">{t(`onboarding.levels.${l}`)}</span>
              </span>
            </Tile>
          ))}
        </div>
      </Section>
    ),
    5: (
      <Section title={t('onboarding.modeTitle')} sub={t('onboarding.modeSub')}>
        <div className="grid gap-3">
          {MODES.map(({ id, icon: Icon }) => (
            <Tile key={id} active={mode === id} onClick={() => setMode(id)} className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                <Icon className="size-5" />
              </span>
              <span className="pr-6">
                <span className="te block font-extrabold">{t(`onboarding.modes.${id}.title`)}</span>
                <span className="te block text-sm text-slate-500">{t(`onboarding.modes.${id}.desc`)}</span>
              </span>
            </Tile>
          ))}
        </div>
      </Section>
    ),
    6: (
      <Section title={t('onboarding.privacyTitle')} sub={t('onboarding.privacySub')} icon={<ShieldCheck className="size-7" />}>
        <div className="card divide-y divide-slate-100 dark:divide-white/5">
          {CONSENTS.map((k) => (
            <div key={k} className="flex items-center gap-4 p-4">
              <div className="flex-1">
                <p className="te font-bold">{t(`onboarding.consents.${k}.title`)}</p>
                <p className="te text-sm text-slate-500">{t(`onboarding.consents.${k}.desc`)}</p>
              </div>
              <Toggle on={consents[k]} onChange={(v) => setConsents({ ...consents, [k]: v })} />
            </div>
          ))}
        </div>
      </Section>
    ),
    7: (
      <div className="text-center">
        <div className="mx-auto mb-6 grid size-24 place-items-center rounded-[2rem] bg-gradient-to-br from-brand-500 to-marigold-500 text-white shadow-xl shadow-brand-500/30">
          <Sparkles className="size-12" />
        </div>
        <h1 className="te text-3xl font-extrabold">{t('onboarding.testTitle')}</h1>
        <p className="te mx-auto mt-3 max-w-md text-lg text-slate-500">{t('onboarding.testSub')}</p>
        <div className="mx-auto mt-8 flex max-w-sm flex-col gap-3">
          <Button size="xl" onClick={startTest} loading={busy}>
            {t('onboarding.startTest')}
          </Button>
          <Button variant="ghost" onClick={skip} disabled={busy}>
            {t('onboarding.skipTest')}
          </Button>
        </div>
      </div>
    ),
    8: item && (
      <div>
        <div className="mb-6 flex items-center justify-between text-sm font-bold text-slate-500">
          <span>{t('onboarding.question', { n: item.index })}</span>
          <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">{item.level}</span>
        </div>
        <h2 className={cn('mb-8 text-2xl font-extrabold sm:text-3xl', isTelugu(item.prompt) && 'te')}>{item.prompt}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {item.options.map((o) => (
            <Tile key={o} active={picked === o} onClick={() => setPicked(o)}>
              <span className={cn('text-lg font-bold', isTelugu(o) && 'te')}>{o}</span>
            </Tile>
          ))}
        </div>
      </div>
    ),
    9: result && (
      <div className="text-center">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 12 }} className="mx-auto mb-6 grid size-32 place-items-center rounded-full bg-gradient-to-br from-marigold-300 to-orange-500 text-5xl font-black text-white shadow-2xl shadow-orange-500/40">
          {result.level}
        </motion.div>
        <h1 className="te text-3xl font-extrabold">{t('onboarding.resultTitle', { level: result.level })}</h1>
        <p className="te mx-auto mt-3 max-w-md text-lg text-slate-500">{result.beginner ? t('onboarding.resultBeginner') : t('onboarding.resultSub', { correct: result.correct, total: result.total })}</p>
        <Button size="xl" className="mt-8" onClick={finish}>
          {t('onboarding.goToPath')} <ArrowRight className="size-5" />
        </Button>
      </div>
    ),
  }

  const showFooter = step <= 6 || step === 8
  return (
    <div className="bg-hero flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-2xl items-center gap-4 px-5 pt-6">
        {step > 0 && step <= 7 ? (
          <button onClick={() => go(step - 1)} className="rounded-full p-2 text-slate-500 hover:bg-white dark:hover:bg-white/5" aria-label={t('common.back')}>
            <ArrowLeft className="size-5" />
          </button>
        ) : (
          <span className="size-9" />
        )}
        <ProgressBar value={step === 8 && item ? 0.88 + (item.index / item.max_items) * 0.12 : Math.min(step, TOTAL) / TOTAL} />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-10">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div key={step === 8 ? `q-${item?.id}` : step} initial={{ x: 40 * dir, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40 * dir, opacity: 0 }} transition={{ duration: 0.25 }}>
            {body[step]}
          </motion.div>
        </AnimatePresence>
        {error && <p className="mt-4 text-center font-semibold text-rose-500">{error}</p>}
      </main>
      {showFooter && (
        <footer className="border-t border-slate-200/70 bg-white/70 backdrop-blur dark:border-white/5 dark:bg-ink-950/70">
          <div className="mx-auto flex max-w-2xl justify-end px-5 py-4">
            {step === 8 ? (
              <Button size="lg" className="w-full sm:w-auto" disabled={!picked} loading={busy} onClick={answer}>
                {t('common.check')}
              </Button>
            ) : (
              <Button size="lg" className="w-full sm:w-auto" disabled={!canNext} loading={busy} onClick={next}>
                {t('common.continue')} <ArrowRight className="size-5" />
              </Button>
            )}
          </div>
        </footer>
      )}
    </div>
  )
}

function Section({ title, sub, icon, children }: { title: string; sub: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div>
      {icon && <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15">{icon}</div>}
      <h1 className="te text-2xl font-extrabold sm:text-3xl">{title}</h1>
      <p className="te mb-6 mt-2 text-slate-500 dark:text-slate-400">{sub}</p>
      {children}
    </div>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, Lock, Mail, User as UserIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { LogoMark } from '@/components/Logo'
import { Button, Input, Segmented } from '@/components/ui'
import { post } from '@/lib/api'
import type { Lang, TokenOut } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useAuth } from '@/store/auth'

const FLOATING = [
  { a: 'నమస్కారం', b: 'Hello', cls: 'left-[8%] top-[18%]' },
  { a: 'I am a student.', b: 'నేను విద్యార్థిని.', cls: 'right-[6%] top-[34%]' },
  { a: 'ధన్యవాదాలు', b: 'Thank you', cls: 'right-[22%] top-[7%]' },
]

export default function AuthPage() {
  const { t, i18n } = useTranslation()
  const [mode, setMode] = useState<'login' | 'register'>('register')
  const [pair, setPair] = useState<[Lang, Lang]>(['te', 'en'])
  const [form, setForm] = useState({ email: '', password: '', name: '' })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const setSession = useAuth((s) => s.setSession)
  const nav = useNavigate()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res =
        mode === 'login'
          ? await post<TokenOut>('/auth/login', { email: form.email, password: form.password })
          : await post<TokenOut>('/auth/register', {
              email: form.email,
              password: form.password,
              display_name: form.name,
              native_lang: pair[0],
              target_lang: pair[1],
              ui_lang: pair[0],
            })
      setSession(res.access_token, res.user)
      void i18n.changeLanguage(res.user.ui_lang)
      nav(res.user.onboarded ? '/' : '/onboarding', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.somethingWrong'))
    } finally {
      setLoading(false)
    }
  }

  const features = t('auth.features', { returnObjects: true }) as string[]

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-violet-700 to-fuchsia-700 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 opacity-30 [background:radial-gradient(40rem_20rem_at_80%_10%,#f59e0b,transparent_60%),radial-gradient(30rem_20rem_at_0%_100%,#22d3ee,transparent_60%)]" />
        <div className="relative flex items-center gap-3">
          <LogoMark className="size-11" />
          <span className="text-2xl font-extrabold">{t('app.name')}</span>
        </div>
        <div className="relative mt-auto max-w-xl">
          <h1 className="te text-4xl font-extrabold leading-tight xl:text-5xl">{t('auth.heroTitle')}</h1>
          <p className="mt-4 text-lg text-white/80">{t('auth.heroSub')}</p>
          <ul className="mt-8 space-y-3">
            {features.map((f) => (
              <li key={f} className="flex items-center gap-3 font-semibold">
                <span className="grid size-7 place-items-center rounded-full bg-white/15">
                  <Check className="size-4" />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>
        {FLOATING.map((f, i) => (
          <motion.div
            key={f.a}
            className={cn('absolute rounded-2xl border border-white/20 bg-white/10 px-4 py-3 shadow-2xl backdrop-blur-md', f.cls)}
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 5 + i, repeat: Infinity, ease: 'easeInOut', delay: i * 0.6 }}
          >
            <p className="te text-lg font-bold">{f.a}</p>
            <p className="te text-sm text-white/70">{f.b}</p>
          </motion.div>
        ))}
      </section>

      <section className="bg-hero flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark className="size-11" />
            <div>
              <p className="text-xl font-extrabold">{t('app.name')}</p>
              <p className="text-sm text-slate-500">{t('app.tagline')}</p>
            </div>
          </div>
          <div className="mb-6 flex items-center justify-between">
            <Segmented
              value={mode}
              onChange={(m) => {
                setMode(m)
                setError(null)
              }}
              options={[
                { value: 'register', label: t('auth.register') },
                { value: 'login', label: t('auth.login') },
              ]}
            />
            <button className="te rounded-full px-3 py-1.5 text-sm font-bold text-slate-500 hover:bg-white dark:hover:bg-white/5" onClick={() => void i18n.changeLanguage(i18n.language === 'te' ? 'en' : 'te')}>
              {i18n.language === 'te' ? 'English' : 'తెలుగు'}
            </button>
          </div>

          <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8">
            <AnimatePresence initial={false}>
              {mode === 'register' && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-4 overflow-hidden">
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        ['te', 'en'],
                        ['en', 'te'],
                      ] as [Lang, Lang][]
                    ).map(([a, b]) => {
                      const active = pair[0] === a
                      return (
                        <button
                          type="button"
                          key={a}
                          onClick={() => setPair([a, b])}
                          className={cn('rounded-2xl border-2 p-3 text-left transition', active ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-slate-200 hover:border-slate-300 dark:border-ink-700')}
                        >
                          <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-400">{t('auth.iSpeak')}</span>
                          <span className="te block font-extrabold">{t(`langs.${a}`)}</span>
                          <span className="mt-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">{t('auth.iLearn')}</span>
                          <span className="te block font-extrabold text-brand-600 dark:text-brand-300">{t(`langs.${b}`)}</span>
                        </button>
                      )
                    })}
                  </div>
                  <Input name="name" required={mode === 'register'} maxLength={80} label={t('auth.name')} icon={<UserIcon className="size-4" />} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
                </motion.div>
              )}
            </AnimatePresence>
            <Input name="email" type="email" required label={t('auth.email')} icon={<Mail className="size-4" />} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
            <Input
              name="password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              label={t('auth.password')}
              hint={mode === 'register' ? t('auth.passwordHint') : undefined}
              icon={<Lock className="size-4" />}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {mode === 'login' ? t('auth.login') : t('auth.register')}
              <ArrowRight className="size-5" />
            </Button>
          </form>
        </div>
      </section>
    </div>
  )
}

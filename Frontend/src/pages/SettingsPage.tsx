import { Cloud, Cpu, Download, Trash2, Wand2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Avatar, Button, Card, Input, PageHeader, Segmented, Toggle } from '@/components/ui'
import { del, get } from '@/lib/api'
import { useConsents, useSetConsents, useUpdateProfile } from '@/lib/queries'
import type { Lang } from '@/lib/types'
import { useAuth } from '@/store/auth'
import { useUi } from '@/store/ui'

const CONSENTS = ['training_data', 'analytics', 'voice_recordings'] as const

function Row({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="te font-bold">{title}</p>
        {desc && <p className="te text-sm text-slate-500">{desc}</p>}
      </div>
      {children}
    </div>
  )
}

export default function SettingsPage() {
  const { t, i18n } = useTranslation()
  const nav = useNavigate()
  const user = useAuth((s) => s.user)!
  const logout = useAuth((s) => s.logout)
  const ui = useUi()
  const update = useUpdateProfile()
  const consents = useConsents()
  const setConsents = useSetConsents()
  const [name, setName] = useState(user.display_name)
  const [goal, setGoal] = useState(user.daily_goal_xp)
  const [saved, setSaved] = useState(false)

  const save = () =>
    update.mutate(
      { display_name: name, daily_goal_xp: goal },
      {
        onSuccess: () => {
          setSaved(true)
          setTimeout(() => setSaved(false), 1800)
        },
      },
    )

  const setLang = (l: Lang) => {
    void i18n.changeLanguage(l)
    update.mutate({ ui_lang: l })
  }

  const exportData = async () => {
    const data = await get<unknown>('/me/export')
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'bhasha-ai-my-data.json' })
    a.click()
    URL.revokeObjectURL(url)
  }

  const deleteAccount = async () => {
    if (!window.confirm(t('settings.deleteConfirm'))) return
    await del('/me')
    logout()
    nav('/auth', { replace: true })
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title={t('settings.title')} />

      <Card className="p-6">
        <div className="mb-5 flex items-center gap-4">
          <Avatar name={user.display_name} seed={user.avatar_seed} size={64} />
          <div>
            <p className="text-xl font-extrabold">{user.display_name}</p>
            <p className="text-sm text-slate-500">{user.email}</p>
            <p className="te text-sm font-semibold text-brand-600 dark:text-brand-300">
              {t(`langs.${user.native_lang}`)} → {t(`langs.${user.target_lang}`)} · {user.cefr_level}
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('settings.displayName')} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <Input label={t('settings.dailyGoal')} type="number" min={10} max={500} step={5} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
        </div>
        <div className="mt-4 flex items-center justify-end gap-3">
          {saved && <span className="te text-sm font-bold text-emerald-600">✓ {t('settings.saved')}</span>}
          <Button onClick={save} loading={update.isPending} disabled={!name.trim() || goal < 10 || goal > 500}>
            {t('common.save')}
          </Button>
        </div>
      </Card>

      <Card className="divide-y divide-slate-100 dark:divide-white/5">
        <Row title={t('settings.appLanguage')}>
          <Segmented value={(i18n.language as Lang) ?? 'en'} onChange={setLang} options={[{ value: 'te' as Lang, label: <span className="te">తెలుగు</span> }, { value: 'en' as Lang, label: 'English' }]} />
        </Row>
        <Row title={t('settings.aiMode')} desc={t(`onboarding.modes.${user.preferred_mode}.desc`)}>
          <Segmented
            value={user.preferred_mode}
            onChange={(m) => update.mutate({ preferred_mode: m })}
            options={[
              { value: 'cloud' as const, label: <Cloud className="size-4" /> },
              { value: 'auto' as const, label: <Wand2 className="size-4" /> },
              { value: 'device' as const, label: <Cpu className="size-4" /> },
            ]}
          />
        </Row>
      </Card>

      <Card className="divide-y divide-slate-100 dark:divide-white/5">
        <p className="px-5 pt-4 text-xs font-extrabold uppercase tracking-wider text-slate-400">{t('settings.appearance')}</p>
        <Row title={t('settings.dark')}>
          <Toggle on={ui.theme === 'dark'} onChange={ui.toggleTheme} label={t('settings.dark')} />
        </Row>
        <Row title={t('settings.transliteration')}>
          <Toggle on={ui.showTransliteration} onChange={ui.setShowTransliteration} label={t('settings.transliteration')} />
        </Row>
        <Row title={t('settings.speechRate')}>
          <input type="range" min={0.5} max={1.3} step={0.1} value={ui.speechRate} onChange={(e) => ui.setSpeechRate(Number(e.target.value))} className="w-40 accent-brand-600" />
        </Row>
      </Card>

      <Card className="divide-y divide-slate-100 dark:divide-white/5">
        <p className="px-5 pt-4 text-xs font-extrabold uppercase tracking-wider text-slate-400">{t('settings.privacy')}</p>
        {CONSENTS.map((k) => (
          <Row key={k} title={t(`onboarding.consents.${k}.title`)} desc={t(`onboarding.consents.${k}.desc`)}>
            <Toggle on={!!consents.data?.[k]?.granted} onChange={(v) => setConsents.mutate({ [k]: v })} label={t(`onboarding.consents.${k}.title`)} />
          </Row>
        ))}
        <div className="flex flex-wrap gap-3 px-5 py-4">
          <Button variant="outline" size="sm" onClick={() => void exportData()}>
            <Download className="size-4" /> {t('settings.export')}
          </Button>
          <Button variant="danger" size="sm" onClick={() => void deleteAccount()}>
            <Trash2 className="size-4" /> {t('settings.delete')}
          </Button>
        </div>
      </Card>

      <p className="te pb-6 text-center text-sm text-slate-400">{t('settings.about')}</p>
    </div>
  )
}

import { motion } from 'motion/react'
import {
  Award,
  ChartColumn,
  Flame,
  Gamepad2,
  History,
  House,
  Languages,
  LogOut,
  Map,
  Menu,
  MessageCircle,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  Trophy,
  WifiOff,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Avatar, Modal } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { startPrefetchWatcher } from '@/lib/prefetch'
import { useStats, useUpdateProfile } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { useAuth } from '@/store/auth'
import { useUi } from '@/store/ui'

interface NavItem {
  to: string
  key: string
  icon: LucideIcon
}

const PRIMARY: NavItem[] = [
  { to: '/', key: 'home', icon: House },
  { to: '/path', key: 'path', icon: Map },
  { to: '/review', key: 'review', icon: RotateCcw },
  { to: '/game', key: 'game', icon: Gamepad2 },
  { to: '/leaderboard', key: 'leaderboard', icon: Trophy },
  { to: '/community', key: 'community', icon: MessageCircle },
]
const SECONDARY: NavItem[] = [
  { to: '/achievements', key: 'achievements', icon: Award },
  { to: '/analytics', key: 'analytics', icon: ChartColumn },
  { to: '/history', key: 'history', icon: History },
  { to: '/settings', key: 'settings', icon: Settings },
]
const MOBILE: NavItem[] = [PRIMARY[0], PRIMARY[1], PRIMARY[2], PRIMARY[4]]

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

function SideLink({ item }: { item: NavItem }) {
  const { t } = useTranslation()
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[15px] font-bold transition',
          isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="side-active" className="absolute left-0 top-2 bottom-2 w-1 rounded-full bg-brand-500" />}
          <item.icon className="size-5" strokeWidth={isActive ? 2.5 : 2} />
          {t(`nav.${item.key}`)}
        </>
      )}
    </NavLink>
  )
}

export function AppShell() {
  const { t, i18n } = useTranslation()
  const user = useAuth((s) => s.user)
  const logout = useAuth((s) => s.logout)
  const { theme, toggleTheme } = useUi()
  const { data: stats } = useStats()
  const update = useUpdateProfile()
  const online = useOnline()
  const [moreOpen, setMoreOpen] = useState(false)
  const loc = useLocation()

  useEffect(() => startPrefetchWatcher(), [])
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [loc.pathname])

  const switchLang = () => {
    const next = i18n.language === 'te' ? 'en' : 'te'
    void i18n.changeLanguage(next)
    update.mutate({ ui_lang: next })
  }

  const streakActive = (stats?.today_xp ?? 0) > 0

  return (
    <div className="min-h-dvh lg:pl-72">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-slate-200/70 bg-white/80 px-4 py-6 backdrop-blur-xl dark:border-white/5 dark:bg-ink-950/80 lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {PRIMARY.map((i) => (
            <SideLink key={i.to} item={i} />
          ))}
          <div className="my-3 h-px bg-slate-200/70 dark:bg-white/5" />
          {SECONDARY.map((i) => (
            <SideLink key={i.to} item={i} />
          ))}
        </nav>
        {user && (
          <div className="flex items-center gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-white/5">
            <Avatar name={user.display_name} seed={user.avatar_seed} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{user.display_name}</p>
              <p className="text-xs font-semibold text-slate-500">
                {t(`langs.${user.native_lang}`)} → {t(`langs.${user.target_lang}`)} · {user.cefr_level ?? '—'}
              </p>
            </div>
            <button onClick={logout} className="rounded-xl p-2 text-slate-400 hover:bg-white hover:text-rose-500 dark:hover:bg-ink-800" aria-label={t('nav.logout')}>
              <LogOut className="size-4" />
            </button>
          </div>
        )}
      </aside>

      <header className="sticky top-0 z-20 border-b border-slate-200/60 bg-slate-50/80 backdrop-blur-xl dark:border-white/5 dark:bg-ink-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <div className="lg:hidden">
            <Logo compact />
          </div>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <span title={t('home.streak')} className={cn('flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-extrabold', streakActive ? 'bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300' : 'bg-slate-100 text-slate-400 dark:bg-white/5')}>
              <Flame className={cn('size-4', streakActive && 'fill-orange-400')} />
              {stats?.streak ?? 0}
            </span>
            <span title="XP" className="flex items-center gap-1 rounded-full bg-marigold-100 px-3 py-1.5 text-sm font-extrabold text-amber-700 dark:bg-marigold-500/15 dark:text-marigold-300">
              <Zap className="size-4 fill-marigold-400 text-marigold-500" />
              {stats?.xp ?? 0}
            </span>
            <button onClick={switchLang} className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5" aria-label="Switch language">
              <Languages className="size-4" />
              <span className="te hidden sm:inline">{i18n.language === 'te' ? 'EN' : 'తె'}</span>
            </button>
            <button onClick={toggleTheme} className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
          </div>
        </div>
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-amber-100 py-1.5 text-xs font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
            <WifiOff className="size-3.5" /> {t('common.offline')}
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
        <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <Outlet />
        </motion.div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl dark:border-white/5 dark:bg-ink-950/90 lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {MOBILE.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => cn('flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-bold', isActive ? 'text-brand-600 dark:text-brand-300' : 'text-slate-400')}>
              {({ isActive }) => (
                <>
                  <span className={cn('grid h-8 w-12 place-items-center rounded-full transition', isActive && 'bg-brand-100 dark:bg-brand-500/15')}>
                    <item.icon className="size-5" strokeWidth={isActive ? 2.5 : 2} />
                  </span>
                  <span className="truncate">{t(`nav.${item.key}`)}</span>
                </>
              )}
            </NavLink>
          ))}
          <button onClick={() => setMoreOpen(true)} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-bold text-slate-400">
            <span className="grid h-8 w-12 place-items-center">
              <Menu className="size-5" />
            </span>
            {t('nav.more')}
          </button>
        </div>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)}>
        <div className="grid grid-cols-3 gap-3 pt-4">
          {[PRIMARY[3], PRIMARY[5], ...SECONDARY].map((item) => (
            <NavLink key={item.to} to={item.to} onClick={() => setMoreOpen(false)} className="flex flex-col items-center gap-2 rounded-2xl bg-slate-50 p-4 text-center text-xs font-bold dark:bg-white/5">
              <item.icon className="size-6 text-brand-500" />
              {t(`nav.${item.key}`)}
            </NavLink>
          ))}
          <button onClick={logout} className="flex flex-col items-center gap-2 rounded-2xl bg-rose-50 p-4 text-xs font-bold text-rose-600 dark:bg-rose-500/10">
            <LogOut className="size-6" />
            {t('nav.logout')}
          </button>
        </div>
      </Modal>
    </div>
  )
}

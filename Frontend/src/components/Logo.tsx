import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn('size-9', className)} aria-hidden>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="130" fill="url(#logo-g)" />
      <path d="M150 170h130a62 62 0 0 1 0 124H150z" fill="none" stroke="#fff" strokeWidth="38" strokeLinejoin="round" />
      <path d="M150 294h150a62 62 0 0 1 0 124H150z" fill="none" stroke="#fff" strokeWidth="38" strokeLinejoin="round" opacity=".85" />
      <circle cx="372" cy="150" r="32" fill="#fff" />
    </svg>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <LogoMark />
      {!compact && (
        <span className="leading-tight">
          <span className="block text-lg font-extrabold tracking-tight">{t('app.name')}</span>
          <span className="block text-[11px] font-semibold text-slate-500">{t('app.tagline')}</span>
        </span>
      )}
      {compact && <span className="text-lg font-extrabold tracking-tight">{t('app.name')}</span>}
    </Link>
  )
}

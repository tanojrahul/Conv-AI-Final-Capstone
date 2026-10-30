import { AnimatePresence, motion } from 'motion/react'
import { LoaderCircle, X } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { avatarGradient, cn } from '@/lib/utils'

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'success' | 'danger' | 'gold'
type Size = 'sm' | 'md' | 'lg' | 'xl'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white shadow-[0_4px_0_0_var(--color-brand-800)] hover:bg-brand-500 active:translate-y-[3px] active:shadow-[0_1px_0_0_var(--color-brand-800)]',
  secondary: 'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-200 dark:hover:bg-brand-500/25',
  ghost: 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5',
  outline: 'border-2 border-slate-200 bg-white text-slate-700 shadow-[0_3px_0_0_var(--color-slate-200)] hover:border-brand-300 active:translate-y-[2px] active:shadow-none dark:border-ink-700 dark:bg-ink-900 dark:text-slate-200 dark:shadow-[0_3px_0_0_var(--color-ink-700)]',
  success: 'bg-emerald-500 text-white shadow-[0_4px_0_0_#047857] hover:bg-emerald-400 active:translate-y-[3px] active:shadow-[0_1px_0_0_#047857]',
  danger: 'bg-rose-500 text-white shadow-[0_4px_0_0_#be123c] hover:bg-rose-400 active:translate-y-[3px] active:shadow-[0_1px_0_0_#be123c]',
  gold: 'bg-marigold-400 text-amber-950 shadow-[0_4px_0_0_var(--color-marigold-600)] hover:bg-marigold-300 active:translate-y-[3px] active:shadow-[0_1px_0_0_var(--color-marigold-600)]',
}
const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-xl gap-1.5',
  md: 'h-11 px-5 text-[15px] rounded-2xl gap-2',
  lg: 'h-13 px-6 text-base rounded-2xl gap-2',
  xl: 'h-15 px-8 text-lg rounded-3xl gap-2.5',
}

function buttonClass(variant: Variant, size: Size, className?: string) {
  return cn(
    'inline-flex select-none items-center justify-center font-bold tracking-tight transition-all duration-150 disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    className,
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }, ref) {
  return (
    <button ref={ref} className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </button>
  )
})

export function ButtonLink({ variant = 'primary', size = 'md', className, ...rest }: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('card', className)} {...rest}>
      {children}
    </div>
  )
}

export function Pill({ className, children, tone = 'slate' }: { className?: string; children: ReactNode; tone?: 'slate' | 'brand' | 'gold' | 'green' | 'rose' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300',
    brand: 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200',
    gold: 'bg-marigold-100 text-amber-800 dark:bg-marigold-500/15 dark:text-marigold-200',
    green: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    rose: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  }
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold', tones[tone], className)}>{children}</span>
}

export function ProgressBar({ value, className, tone = 'brand' }: { value: number; className?: string; tone?: 'brand' | 'gold' | 'green' }) {
  const tones = { brand: 'from-brand-500 to-violet-500', gold: 'from-marigold-400 to-orange-400', green: 'from-emerald-400 to-teal-400' }
  return (
    <div className={cn('h-3 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10', className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        className={cn('relative h-full rounded-full bg-gradient-to-r', tones[tone])}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      >
        <span className="absolute inset-x-2 top-[3px] h-[3px] rounded-full bg-white/40" />
      </motion.div>
    </div>
  )
}

export function ProgressRing({ value, size = 120, stroke = 12, children, tone = 'brand' }: { value: number; size?: number; stroke?: number; children?: ReactNode; tone?: 'brand' | 'gold' | 'green' }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const colors = { brand: ['#6366f1', '#a855f7'], gold: ['#fbbf24', '#f97316'], green: ['#34d399', '#14b8a6'] }[tone]
  const id = `ring-${tone}`
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors[0]} />
            <stop offset="1" stopColor={colors[1]} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-slate-200 dark:stroke-white/10" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          stroke={`url(#${id})`}
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(1, value))) }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cn('size-6 animate-spin text-brand-500', className)} />
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; icon?: ReactNode }>(function Input({ label, hint, icon, className, id, ...rest }, ref) {
  const inputId = id ?? rest.name
  return (
    <label className="block" htmlFor={inputId}>
      {label && <span className="mb-1.5 block text-sm font-semibold text-slate-600 dark:text-slate-300">{label}</span>}
      <span className="relative block">
        {icon && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'h-12 w-full rounded-2xl border-2 border-slate-200 bg-white px-4 text-[15px] font-medium outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-ink-700 dark:bg-ink-900',
            icon && 'pl-11',
            className,
          )}
          {...rest}
        />
      </span>
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
})

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-2xl bg-slate-100 p-1 dark:bg-white/5', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('relative rounded-xl px-3.5 py-1.5 text-sm font-bold transition', value === o.value ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400')}
        >
          {value === o.value && <motion.span layoutId={`seg-${options.map((x) => x.value).join()}`} className="absolute inset-0 rounded-xl bg-white shadow-sm dark:bg-ink-700" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Avatar({ name, seed, size = 40, className }: { name: string; seed: string; size?: number; className?: string }) {
  const initials = name.trim().split(/\s+/).map((p) => [...p][0]).slice(0, 2).join('').toUpperCase()
  return (
    <span className={cn('inline-grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-extrabold text-white ring-2 ring-white dark:ring-ink-900', avatarGradient(seed), className)} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials || '?'}
    </span>
  )
}

export function EmptyState({ icon, title, sub, action }: { icon: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-3xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">{icon}</div>
      <h3 className="text-lg font-extrabold">{title}</h3>
      {sub && <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{sub}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />
}

export function PageHeader({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

export function Modal({ open, onClose, children, className }: { open: boolean; onClose: () => void; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-end bg-slate-950/50 p-0 backdrop-blur-sm sm:place-items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            className={cn('relative w-full max-w-lg rounded-t-4xl bg-white p-6 shadow-2xl dark:bg-ink-900 sm:rounded-4xl', className)}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5" onClick={onClose} aria-label="Close">
              <X className="size-5" />
            </button>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn('relative h-7 w-12 shrink-0 rounded-full transition', on ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-ink-700')}>
      <motion.span layout className={cn('absolute top-1 size-5 rounded-full bg-white shadow', on ? 'right-1' : 'left-1')} />
    </button>
  )
}

export function ErrorBox({ message, onRetry, retryLabel }: { message: string; onRetry?: () => void; retryLabel?: string }) {
  return (
    <Card className="flex flex-col items-center gap-3 p-8 text-center">
      <p className="font-semibold text-rose-600 dark:text-rose-400">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {retryLabel ?? 'Retry'}
        </Button>
      )}
    </Card>
  )
}

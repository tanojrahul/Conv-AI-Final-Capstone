import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const TELUGU_RE = /[\u0C00-\u0C7F]/

export function isTelugu(text: string | undefined | null): boolean {
  return !!text && TELUGU_RE.test(text)
}

export function pct(n: number): string {
  return `${Math.round(n * 100)}%`
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${Math.round(min)}m`
  return `${Math.floor(min / 60)}h ${Math.round(min % 60)}m`
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31557600],
  ['month', 2629800],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
]

export function relativeTime(iso: string, locale: string): string {
  const diff = (Date.parse(iso) - Date.now()) / 1000
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const [unit, secs] = UNITS.find(([, s]) => Math.abs(diff) >= s) ?? UNITS[UNITS.length - 1]
  return rtf.format(Math.round(diff / secs), unit)
}

const AVATAR_GRADIENTS = [
  'from-rose-400 to-orange-300',
  'from-violet-500 to-fuchsia-400',
  'from-sky-500 to-cyan-300',
  'from-emerald-500 to-lime-300',
  'from-amber-500 to-yellow-300',
  'from-indigo-500 to-blue-400',
  'from-pink-500 to-rose-300',
  'from-teal-500 to-emerald-300',
]

export function avatarGradient(seed: string): string {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length]
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

import {
  BookOpen,
  Calendar,
  ChartColumn,
  CircleHelp,
  Cloud,
  Cpu,
  FileText,
  Flag,
  Flame,
  Footprints,
  Gamepad2,
  GitBranch,
  Hand,
  Headphones,
  Heart,
  House,
  Layers,
  Library,
  ListChecks,
  Map,
  MessageSquare,
  Pen,
  PenLine,
  Scale,
  ShoppingCart,
  Star,
  Sun,
  Target,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Kind } from '@/lib/types'
import { cn } from '@/lib/utils'

export const KIND_META: Record<Kind, { icon: LucideIcon; gradient: string; soft: string }> = {
  lesson: { icon: BookOpen, gradient: 'from-brand-500 to-violet-500', soft: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300' },
  flashcards: { icon: Layers, gradient: 'from-fuchsia-500 to-pink-500', soft: 'bg-fuchsia-50 text-fuchsia-600 dark:bg-fuchsia-500/10 dark:text-fuchsia-300' },
  quiz: { icon: ListChecks, gradient: 'from-emerald-500 to-teal-500', soft: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' },
  reading: { icon: FileText, gradient: 'from-sky-500 to-cyan-500', soft: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300' },
  writing: { icon: PenLine, gradient: 'from-orange-500 to-amber-500', soft: 'bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-300' },
  listening: { icon: Headphones, gradient: 'from-rose-500 to-red-500', soft: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' },
  cheatsheet: { icon: Library, gradient: 'from-slate-500 to-slate-700', soft: 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300' },
}

const MILESTONE_ICONS: Record<string, LucideIcon> = {
  hand: Hand, users: Users, home: House, sun: Sun, help: CircleHelp, map: Map, cloud: Cloud, cart: ShoppingCart, book: BookOpen,
  calendar: Calendar, star: Star, heart: Heart, scale: Scale, branch: GitBranch, cpu: Cpu, message: MessageSquare, pen: Pen,
}

const BADGE_ICONS: Record<string, LucideIcon> = {
  footprints: Footprints, flame: Flame, library: Library, target: Target, flag: Flag, map: Map, trophy: Trophy, gamepad: Gamepad2,
  messages: MessageSquare, star: Star, chart: ChartColumn,
}

export function KindIcon({ kind, className, boxed = false }: { kind: Kind; className?: string; boxed?: boolean }) {
  const { icon: Icon, gradient } = KIND_META[kind]
  if (!boxed) return <Icon className={className} />
  return (
    <span className={cn('grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg shadow-black/5', gradient, className)}>
      <Icon className="size-5" />
    </span>
  )
}

export function MilestoneGlyph({ icon, className }: { icon: string; className?: string }) {
  const Icon = MILESTONE_ICONS[icon] ?? BookOpen
  return <Icon className={className} />
}

export function BadgeGlyph({ icon, className }: { icon: string; className?: string }) {
  const Icon = BADGE_ICONS[icon] ?? Trophy
  return <Icon className={className} />
}

export const TIER_STYLE = {
  bronze: 'from-orange-300 via-amber-500 to-orange-700',
  silver: 'from-slate-200 via-slate-400 to-slate-600',
  gold: 'from-yellow-200 via-amber-400 to-yellow-600',
} as const

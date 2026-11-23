import { AnimatePresence, motion } from 'motion/react'
import { Volume2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui'
import { sfx } from '@/lib/sfx'
import { useSpeech } from '@/lib/speech'
import type { Lang } from '@/lib/types'
import { cn, isTelugu } from '@/lib/utils'
import { useUi } from '@/store/ui'

export interface Card3D {
  key: string
  front: string
  back: string
  transliteration?: string
  example?: string
}

type Grade = 'again' | 'hard' | 'good' | 'easy'
const GRADES: { g: Grade; cls: string }[] = [
  { g: 'again', cls: 'bg-rose-500 shadow-[0_4px_0_0_#be123c]' },
  { g: 'hard', cls: 'bg-orange-500 shadow-[0_4px_0_0_#c2410c]' },
  { g: 'good', cls: 'bg-emerald-500 shadow-[0_4px_0_0_#047857]' },
  { g: 'easy', cls: 'bg-sky-500 shadow-[0_4px_0_0_#0369a1]' },
]

/** Flip-card deck. Used for milestone flashcards and spaced-repetition review. */
export function FlashcardDeck({ cards, target, onGrade, onComplete, onProgress }: { cards: Card3D[]; target: Lang; onGrade?: (card: Card3D, g: Grade) => void; onComplete: (grades: Record<string, Grade>) => void; onProgress?: (p: number) => void }) {
  const { t } = useTranslation()
  const { speak } = useSpeech()
  const showTr = useUi((s) => s.showTransliteration)
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [grades, setGrades] = useState<Record<string, Grade>>({})
  const card = cards[idx]

  const flip = () => {
    sfx.flip()
    setFlipped((f) => !f)
    if (!flipped) speak(card.front, target)
  }

  const grade = (g: Grade) => {
    const next = { ...grades, [card.key]: g }
    setGrades(next)
    onGrade?.(card, g)
    onProgress?.((idx + 1) / cards.length)
    if (idx + 1 >= cards.length) {
      onComplete(next)
      return
    }
    setFlipped(false)
    setIdx(idx + 1)
  }

  return (
    <div className="flex flex-col items-center pb-36">
      <p className="mb-4 text-sm font-bold text-slate-400">
        {idx + 1} / {cards.length} · {t('activity.tapToFlip')}
      </p>
      <AnimatePresence mode="wait">
        <motion.div key={card.key} initial={{ opacity: 0, y: 30, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, x: -120, rotate: -8 }} transition={{ duration: 0.25 }} className="w-full max-w-md [perspective:1200px]">
          <motion.button onClick={flip} animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: 0.5, type: 'spring', stiffness: 120, damping: 16 }} className="relative h-80 w-full [transform-style:preserve-3d]" aria-label="Flip card">
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-4xl bg-gradient-to-br from-brand-500 via-violet-500 to-fuchsia-500 p-8 text-white shadow-2xl shadow-brand-500/30 [backface-visibility:hidden]">
              <span className={cn('text-center text-4xl font-black', isTelugu(card.front) && 'te')}>{card.front}</span>
              {showTr && card.transliteration && isTelugu(card.front) && <span className="mt-2 text-lg italic text-white/80">{card.transliteration}</span>}
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation()
                  speak(card.front, target)
                }}
                className="mt-6 grid size-12 place-items-center rounded-full bg-white/20 transition hover:bg-white/30"
              >
                <Volume2 className="size-5" />
              </span>
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-4xl border-2 border-slate-100 bg-white p-8 shadow-2xl [backface-visibility:hidden] [transform:rotateY(180deg)] dark:border-ink-700 dark:bg-ink-900">
              <span className={cn('text-center text-3xl font-black text-brand-600 dark:text-brand-300', isTelugu(card.back) && 'te')}>{card.back}</span>
              {showTr && card.transliteration && !isTelugu(card.front) && <span className="mt-2 italic text-slate-400">{card.transliteration}</span>}
              {card.example && <span className={cn('mt-5 text-center text-slate-500', isTelugu(card.example) && 'te')}>“{card.example}”</span>}
            </div>
          </motion.button>
        </motion.div>
      </AnimatePresence>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-ink-800 dark:bg-ink-950/90">
        <div className="mx-auto max-w-3xl px-5 py-4">
          {flipped ? (
            <div className="grid grid-cols-4 gap-2">
              {GRADES.map(({ g, cls }) => (
                <motion.button key={g} whileTap={{ y: 3 }} onClick={() => grade(g)} className={cn('h-13 rounded-2xl text-sm font-extrabold text-white', cls)}>
                  {t(`activity.${g}`)}
                </motion.button>
              ))}
            </div>
          ) : (
            <Button size="lg" variant="outline" className="w-full" onClick={flip}>
              {t('common.show')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

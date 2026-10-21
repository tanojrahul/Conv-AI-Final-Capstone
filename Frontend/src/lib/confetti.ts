import confetti from 'canvas-confetti'

export function celebrate(big = false) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const colors = ['#6366f1', '#f59e0b', '#ec4899', '#10b981']
  confetti({ particleCount: big ? 160 : 80, spread: big ? 100 : 70, origin: { y: 0.7 }, colors })
  if (big) {
    setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0 }, colors }), 250)
    setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1 }, colors }), 400)
  }
}

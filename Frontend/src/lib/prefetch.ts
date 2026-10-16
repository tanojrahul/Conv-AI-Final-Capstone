import { post } from './api'

interface BatteryManager extends EventTarget {
  charging: boolean
  level: number
}

const KEY = 'bhasha-last-prefetch'
const MIN_GAP_MS = 6 * 60 * 60 * 1000

/** Ask the server to pre-generate upcoming lessons while the phone is charging (typically overnight) and on Wi-Fi-like connections. */
export async function maybePrefetch(): Promise<void> {
  const last = Number(localStorage.getItem(KEY) || 0)
  if (Date.now() - last < MIN_GAP_MS || !navigator.onLine) return
  const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManager>; connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return
  const battery = nav.getBattery ? await nav.getBattery().catch(() => null) : null
  const idle = document.visibilityState === 'hidden'
  if ((battery && battery.charging) || (!battery && idle)) {
    localStorage.setItem(KEY, String(Date.now()))
    await post('/me/prefetch').catch(() => undefined)
  }
}

export function startPrefetchWatcher(): () => void {
  const run = () => void maybePrefetch()
  document.addEventListener('visibilitychange', run)
  const id = window.setInterval(run, 30 * 60 * 1000)
  run()
  return () => {
    document.removeEventListener('visibilitychange', run)
    window.clearInterval(id)
  }
}

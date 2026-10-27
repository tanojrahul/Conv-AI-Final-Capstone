import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Theme = 'light' | 'dark'

interface UiState {
  theme: Theme
  showTransliteration: boolean
  speechRate: number
  toggleTheme: () => void
  setShowTransliteration: (v: boolean) => void
  setSpeechRate: (v: number) => void
}

const systemDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches

export const useUi = create<UiState>()(
  persist(
    (set, get) => ({
      theme: systemDark ? 'dark' : 'light',
      showTransliteration: true,
      speechRate: 0.9,
      toggleTheme: () => {
        const theme = get().theme === 'dark' ? 'light' : 'dark'
        document.documentElement.classList.toggle('dark', theme === 'dark')
        set({ theme })
      },
      setShowTransliteration: (showTransliteration) => set({ showTransliteration }),
      setSpeechRate: (speechRate) => set({ speechRate }),
    }),
    { name: 'bhasha-ui' },
  ),
)

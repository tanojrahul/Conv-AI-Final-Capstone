import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/lib/types'

interface AuthState {
  token: string | null
  user: User | null
  setSession: (token: string, user: User) => void
  setUser: (user: User) => void
  logout: () => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      logout: () => {
        set({ token: null, user: null })
        // Cached lessons belong to the signed-in learner; don't leave them for the next person on a shared phone.
        if ('caches' in window) void caches.delete('learning-api')
      },
    }),
    { name: 'bhasha-auth' },
  ),
)

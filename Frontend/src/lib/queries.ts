import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { get, patch, put } from './api'
import type {
  Analytics,
  AttemptDetail,
  Badge,
  Channel,
  ChatMessage,
  Consents,
  Content,
  Curriculum,
  DailyGame,
  Dashboard,
  HistoryItem,
  Kind,
  Leaderboard,
  MilestoneDetail,
  Stats,
  StudyPlan,
  User,
  WordState,
} from './types'
import { useAuth } from '@/store/auth'

export const qk = {
  dashboard: ['dashboard'] as const,
  stats: ['stats'] as const,
  curriculum: ['curriculum'] as const,
  milestone: (id: string) => ['milestone', id] as const,
  activity: (m: string, k: Kind) => ['activity', m, k] as const,
  due: ['due'] as const,
  words: (state?: string, q?: string) => ['words', state, q] as const,
}

export const useDashboard = () => useQuery({ queryKey: qk.dashboard, queryFn: () => get<Dashboard>('/me/dashboard') })
export const useStats = () => useQuery({ queryKey: qk.stats, queryFn: () => get<Stats>('/me/stats') })
export const useCurriculum = () => useQuery({ queryKey: qk.curriculum, queryFn: () => get<Curriculum>('/curriculum') })
export const useMilestone = (id: string) => useQuery({ queryKey: qk.milestone(id), queryFn: () => get<MilestoneDetail>(`/milestones/${id}`) })
export const usePlan = () => useQuery({ queryKey: ['plan'], queryFn: () => get<StudyPlan>('/me/plan'), staleTime: 1000 * 60 * 60 })
export const useAnalytics = () => useQuery({ queryKey: ['analytics'], queryFn: () => get<Analytics>('/me/analytics') })
export const useBadges = () => useQuery({ queryKey: ['badges'], queryFn: () => get<Badge[]>('/badges') })
export const useHistory = (kind?: Kind) => useQuery({ queryKey: ['history', kind], queryFn: () => get<HistoryItem[]>(`/history?limit=100${kind ? `&kind=${kind}` : ''}`) })
export const useAttempt = (id: string) => useQuery({ queryKey: ['attempt', id], queryFn: () => get<AttemptDetail>(`/attempts/${id}`) })
export const useLeaderboard = (scope: string, period: string) => useQuery({ queryKey: ['leaderboard', scope, period], queryFn: () => get<Leaderboard>(`/leaderboard?scope=${scope}&period=${period}`) })
export const useDailyGame = () => useQuery({ queryKey: ['game'], queryFn: () => get<DailyGame>('/game/daily') })
export const useDue = () => useQuery({ queryKey: qk.due, queryFn: () => get<{ total_due: number; cards: WordState[] }>('/review/due?limit=30') })
export const useWords = (state?: string, q?: string) =>
  useQuery({ queryKey: qk.words(state, q), queryFn: () => get<WordState[]>(`/words?${new URLSearchParams({ ...(state ? { state } : {}), ...(q ? { q } : {}) })}`) })
export const useChannels = () => useQuery({ queryKey: ['channels'], queryFn: () => get<Channel[]>('/community/channels'), refetchInterval: 30_000 })
export const useMessages = (channel: string) => useQuery({ queryKey: ['messages', channel], queryFn: () => get<ChatMessage[]>(`/community/channels/${channel}/messages`) })
export const useConsents = () => useQuery({ queryKey: ['consents'], queryFn: () => get<Consents>('/me/consents') })

export function useActivity(milestoneId: string, kind: Kind) {
  return useQuery({
    queryKey: qk.activity(milestoneId, kind),
    queryFn: () => get<Content>(`/milestones/${milestoneId}/activities/${kind}`),
    staleTime: Infinity,
    retry: 1,
  })
}

export function useUpdateProfile() {
  const setUser = useAuth((s) => s.setUser)
  return useMutation({
    mutationFn: (body: Partial<User>) => patch<User>('/me', body),
    onSuccess: (u) => setUser(u),
  })
}

export function useSetConsents() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (consents: Record<string, boolean>) => put<Consents>('/me/consents', { consents }),
    onSuccess: (data) => qc.setQueryData(['consents'], data),
  })
}

export function useInvalidateProgress() {
  const qc = useQueryClient()
  return () => {
    for (const key of [qk.dashboard, qk.stats, qk.curriculum, qk.due, ['analytics'], ['badges'], ['history'], ['leaderboard'], ['milestone']]) {
      void qc.invalidateQueries({ queryKey: key })
    }
  }
}

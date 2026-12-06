import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router'
import { AppShell } from '@/components/AppShell'
import { Spinner } from '@/components/ui'
import { useAuth } from '@/store/auth'

const AuthPage = lazy(() => import('@/pages/AuthPage'))
const Onboarding = lazy(() => import('@/pages/Onboarding'))
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const PathPage = lazy(() => import('@/pages/PathPage'))
const MilestonePage = lazy(() => import('@/pages/MilestonePage'))
const ActivityPage = lazy(() => import('@/pages/activity/ActivityPage'))
const ReviewPage = lazy(() => import('@/pages/ReviewPage'))
const GamePage = lazy(() => import('@/pages/GamePage'))
const LeaderboardPage = lazy(() => import('@/pages/LeaderboardPage'))
const AchievementsPage = lazy(() => import('@/pages/AchievementsPage'))
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage'))
const HistoryPage = lazy(() => import('@/pages/HistoryPage'))
const AttemptPage = lazy(() => import('@/pages/AttemptPage'))
const CommunityPage = lazy(() => import('@/pages/CommunityPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))

function Page({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-[50vh] place-items-center">
          <Spinner className="size-8" />
        </div>
      }
    >
      {children}
    </Suspense>
  )
}

function RequireAuth() {
  const { token, user } = useAuth()
  const loc = useLocation()
  if (!token || !user) return <Navigate to="/auth" replace state={{ from: loc.pathname }} />
  if (!user.onboarded && loc.pathname !== '/onboarding') return <Navigate to="/onboarding" replace />
  return <Outlet />
}

function GuestOnly() {
  const token = useAuth((s) => s.token)
  return token ? <Navigate to="/" replace /> : <Outlet />
}

const p = (el: ReactNode) => <Page>{el}</Page>

export const router = createBrowserRouter([
  { element: <GuestOnly />, children: [{ path: '/auth', element: p(<AuthPage />) }] },
  {
    element: <RequireAuth />,
    children: [
      { path: '/onboarding', element: p(<Onboarding />) },
      { path: '/learn/:milestoneId/:kind', element: p(<ActivityPage />) },
      { path: '/review/session', element: p(<ReviewPage session />) },
      {
        element: <AppShell />,
        children: [
          { index: true, element: p(<Dashboard />) },
          { path: '/path', element: p(<PathPage />) },
          { path: '/milestone/:id', element: p(<MilestonePage />) },
          { path: '/review', element: p(<ReviewPage />) },
          { path: '/game', element: p(<GamePage />) },
          { path: '/leaderboard', element: p(<LeaderboardPage />) },
          { path: '/achievements', element: p(<AchievementsPage />) },
          { path: '/analytics', element: p(<AnalyticsPage />) },
          { path: '/history', element: p(<HistoryPage />) },
          { path: '/history/:attemptId', element: p(<AttemptPage />) },
          { path: '/community', element: p(<CommunityPage />) },
          { path: '/settings', element: p(<SettingsPage />) },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

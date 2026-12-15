import { MotionConfig } from 'motion/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router'
import { AppShell, applyStoredTheme } from '@/components/app-shell'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppToaster } from '@/components/ui/toaster'
import { useUser } from '@/lib/auth'
import { I18nProvider, storedLang } from '@/lib/i18n'
import { useAppSettings } from '@/lib/queries'
import ApprovePage from '@/pages/approve'
import CalendarPage from '@/pages/calendar'
import DashboardPage from '@/pages/dashboard'
import DowntimePage from '@/pages/downtime'
import DowntimeFormPage from '@/pages/downtime-form'
import GroupsPage from '@/pages/groups'
import LoginPage from '@/pages/login'
import SettingsPage from '@/pages/settings'
import UsersPage from '@/pages/users'
import './index.css'

applyStoredTheme()

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } })

/** The user's language, else the app default, else what this browser last picked. */
function LanguageRoot({ children }: { children: ReactNode }) {
  const user = useUser()
  const { data: app } = useAppSettings(!!user)
  const lang = user?.language || storedLang() || app?.default_language || null
  return <I18nProvider lang={lang}>{children}</I18nProvider>
}

function RequireAuth() {
  const user = useUser()
  const { pathname } = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}

function RequireAdmin() {
  const user = useUser()
  return user?.role === 'admin' ? <Outlet /> : <Navigate to="/" replace />
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/approve/:token', element: <ApprovePage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/calendar', element: <CalendarPage /> },
      { path: '/downtimes/:id', element: <DowntimePage /> },
      { path: '/settings', element: <SettingsPage /> },
      {
        element: <RequireAdmin />,
        children: [
          { path: '/downtimes/new', element: <DowntimeFormPage /> },
          { path: '/downtimes/:id/edit', element: <DowntimeFormPage /> },
          { path: '/groups', element: <GroupsPage /> },
          { path: '/users', element: <UsersPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <LanguageRoot>
          <TooltipProvider>
            <RouterProvider router={router} />
            <AppToaster />
          </TooltipProvider>
        </LanguageRoot>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)

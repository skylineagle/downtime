import { MotionConfig } from 'motion/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { Fragment, lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router'
import { AppShell, applyStoredTheme } from '@/components/app-shell'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppToaster } from '@/components/ui/toaster'
import { sendInternHome } from '@/eggs/intern/call-intern'
import { closeEgg } from '@/eggs/stage/stage-store'
import { onAccountChange, useUser } from '@/lib/auth'
import { I18nProvider, storedLang } from '@/lib/i18n'
import { pb } from '@/lib/pb'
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

const BreakRoomPage = lazy(() => import('@/eggs/break-room/break-room'))

// networkMode 'always': without it a query started offline waits silently and looks like an empty answer.
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1, networkMode: 'always' } } })

// Nothing loaded for one account may be shown to the next. This runs before React
// re-renders; requests still in flight finish into queries that no page reads any more.
onAccountChange(() => {
  queryClient.clear()
  toast.dismiss()
  closeEgg()
  sendInternHome()
  void pb.realtime.unsubscribe().catch(() => {})
})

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
    // key: a page left open while another tab switches accounts starts over.
    <Fragment key={user.id}>
      <AppShell>
        <Outlet />
      </AppShell>
    </Fragment>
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
      { path: '/downtimes/new', element: <DowntimeFormPage /> },
      { path: '/downtimes/:id', element: <DowntimePage /> },
      { path: '/downtimes/:id/edit', element: <DowntimeFormPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/break-room', element: <Suspense fallback={null}><BreakRoomPage /></Suspense> },
      {
        element: <RequireAdmin />,
        children: [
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

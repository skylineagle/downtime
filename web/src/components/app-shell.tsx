import { Activity, Languages, LogOut, Moon, Plus, Settings } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { Chip, UserAvatar } from '@/components/bits'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { Button } from '@/components/ui/button'
import { isAdmin, logout, updateMe, useUser } from '@/lib/auth'
import { useI18n, type MessageKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const THEME_KEY = 'downtime.theme'

export function applyStoredTheme() {
  let dark = false
  try {
    const v = localStorage.getItem(THEME_KEY)
    dark = v ? v === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    /* ignore */
  }
  document.documentElement.classList.toggle('dark', dark)
}

function toggleTheme() {
  const dark = !document.documentElement.classList.contains('dark')
  document.documentElement.classList.toggle('dark', dark)
  try {
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light')
  } catch {
    /* ignore */
  }
}

export function Logo({ className }: { className?: string }) {
  const { t } = useI18n()
  return (
    <span className={cn('flex items-center gap-2 font-bold', className)}>
      <span className="grid size-8 place-items-center rounded-xl bg-lilac text-plum">
        <Activity className="size-[18px]" />
      </span>
      {t('app')}
    </span>
  )
}

/** Switch language: saved on the user (also used for their emails) when signed in. */
export function LanguageButton({ className }: { className?: string }) {
  const { t, lang, setLang } = useI18n()
  const user = useUser()
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn('rounded-full', className)}
      onClick={() => {
        const next = lang === 'he' ? 'en' : 'he'
        setLang(next)
        if (user) updateMe({ language: next }).catch(() => {})
      }}
    >
      <Languages /> {t('nav.language')}
    </Button>
  )
}

const NAV: { to: string; key: MessageKey; admin?: boolean }[] = [
  { to: '/', key: 'nav.downtimes' },
  { to: '/calendar', key: 'nav.calendar' },
  { to: '/groups', key: 'nav.groups', admin: true },
  { to: '/users', key: 'nav.users', admin: true },
]

export function AppShell({ children }: { children: ReactNode }) {
  const user = useUser()
  const { t } = useI18n()
  const admin = isAdmin(user)
  const loc = useLocation()
  const navigate = useNavigate()
  const { lang, setLang } = useI18n()
  const switchLang = () => {
    const next = lang === 'he' ? 'en' : 'he'
    setLang(next)
    updateMe({ language: next }).catch(() => {})
  }
  const [, force] = useState(0)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Link to="/">
            <Logo />
          </Link>
          <nav className="ms-3 flex items-center gap-1 overflow-x-auto">
            {NAV.filter((n) => !n.admin || admin).map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} className="relative rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap">
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 rounded-full bg-accent"
                        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      />
                    )}
                    <span className={cn('relative', isActive ? 'text-accent-foreground' : 'text-muted-foreground hover:text-foreground')}>
                      {t(n.key)}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2">
            {user?.role === 'viewer' && (
              <Chip className="hidden bg-sky-100 text-sky-900 sm:inline-flex dark:bg-sky-400/15 dark:text-sky-200">
                {t('role.viewerBadge')}
              </Chip>
            )}
            {admin && (
              <Button asChild className="rounded-full">
                <Link to="/downtimes/new" aria-label={t('nav.plan')}>
                  <Plus /> <span className="hidden sm:inline">{t('nav.plan')}</span>
                </Link>
              </Button>
            )}
            <LanguageButton className="hidden md:inline-flex" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={t('nav.settings')}>
                  <UserAvatar name={user?.name} className="size-9" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>
                  <p className="truncate">{user?.name}</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">{user?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate('/settings')}>
                  <Settings /> {t('nav.settings')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={(e) => {
                    e.preventDefault()
                    toggleTheme()
                    force((x) => x + 1)
                  }}
                >
                  <Moon /> {t('nav.theme')}
                </DropdownMenuItem>
                <DropdownMenuItem className="md:hidden" onSelect={switchLang}>
                  <Languages /> {t('nav.language')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => logout()}>
                  <LogOut /> {t('nav.logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  )
}

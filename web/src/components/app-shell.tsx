import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { initials, Menu } from '@/components/bits'
import { isAdmin, logout, updateMe, useUser } from '@/lib/auth'
import { useI18n, type MessageKey } from '@/lib/i18n'
import './app-shell.css'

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

export function Logo({ className = 'word' }: { className?: string }) {
  const { t } = useI18n()
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45em' }}>
      <LogoMark />
      {t('app')}
    </span>
  )
}

/** Pause-window mark: a window frame holding a pause, second bar in the accent. */
export function LogoMark({ size = '1.25em' }: { size?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" style={{ flex: 'none' }}>
      <rect x="7" y="8" width="18" height="16" rx="3.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <rect x="12" y="12" width="2.6" height="8" rx="1" fill="currentColor" />
      <rect x="17.4" y="12" width="2.6" height="8" rx="1" fill="var(--acc, #b4441f)" />
    </svg>
  )
}

/** Switch language: saved on the user (also used for their emails) when signed in. */
export function useSwitchLang() {
  const { lang, setLang } = useI18n()
  const user = useUser()
  return () => {
    const next = lang === 'he' ? 'en' : 'he'
    setLang(next)
    if (user) updateMe({ language: next }).catch(() => {})
  }
}

export function LanguageButton({ className = 'link sm' }: { className?: string }) {
  const { lang } = useI18n()
  const sw = useSwitchLang()
  return (
    <button type="button" className={className} onClick={sw} lang={lang === 'he' ? 'en' : 'he'}>
      {lang === 'he' ? 'English' : 'עברית'}
    </button>
  )
}

const icons = {
  plan: 'M12 5v14M5 12h14',
  settings: 'M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6m6 4v6',
  theme: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  language: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M2 12h20M12 2q-8 10 0 20 8-10 0-20',
  logout: 'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
}

function ShellIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  )
}

/**
 * Marks the sticky bar once the page has scrolled under it, so its backdrop and
 * hairline show only when there is something to separate. Set on the element
 * directly: a scroll never re-renders the shell.
 */
function useStuck() {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let stuck: boolean | undefined
    const update = () => {
      const now = window.scrollY > 2
      if (now === stuck) return
      stuck = now
      el.toggleAttribute('data-stuck', now)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return ref
}

const NAV: { to: string; key: MessageKey; admin?: boolean }[] = [
  { to: '/', key: 'nav.downtimes' },
  { to: '/calendar', key: 'nav.calendar' },
  { to: '/groups', key: 'nav.groups', admin: true },
  { to: '/users', key: 'nav.users', admin: true },
  { to: '/settings', key: 'nav.settings' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const user = useUser()
  const { t, lang } = useI18n()
  const admin = isAdmin(user)
  const loc = useLocation()
  const navigate = useNavigate()
  const switchLang = useSwitchLang()
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  const barRef = useStuck()
  const onDowntime = loc.pathname.startsWith('/downtimes')

  return (
    <div className="app-shell">
      <header ref={barRef} className="shell-bar">
        <div className="shell-in">
          <Link to="/" className="shell-brand"><Logo className="shell-logo" /></Link>
          <nav className="switchboard" aria-label={t('app')}>
            {NAV.filter((n) => !n.admin || admin).map(({ to, key }) => {
              const current = loc.pathname === to || (to === '/' ? onDowntime : loc.pathname.startsWith(to + '/'))
              return (
                <Link key={to} to={to} aria-current={current ? 'page' : undefined}>
                  {t(key)}
                </Link>
              )
            })}
          </nav>
          <div className="shell-account">
            {user?.role === 'viewer' && <span className="shell-viewer">{t('role.viewerBadge')}</span>}
            {admin && (
              <Link to="/downtimes/new" className="shell-plan" aria-label={t('nav.plan')}>
                <ShellIcon name="plan" />
                <span>{t('nav.plan')}</span>
              </Link>
            )}
            <Menu
              header={<>{user?.name}<small><bdi dir="ltr">{user?.email}</bdi> · {user ? t(`role.${user.role}`) : ''}</small></>}
              trigger={
                <button type="button" className="avatar" aria-label={user?.name || t('nav.settings')}>
                  {initials(user?.name)}
                </button>
              }
              items={[
                { label: <><ShellIcon name="settings" />{t('nav.settings')}</>, onSelect: () => navigate('/settings') },
                { label: <><ShellIcon name="theme" />{dark ? t('x.lightMode') : t('x.darkMode')}</>, onSelect: () => { toggleTheme(); setDark(!dark) } },
                { label: <><ShellIcon name="language" />{lang === 'he' ? 'English' : 'עברית'}</>, onSelect: switchLang },
                { label: <><ShellIcon name="logout" />{t('nav.logout')}</>, onSelect: () => logout(), sep: true },
              ]}
            />
          </div>
        </div>
      </header>
      <main key={loc.pathname} className="frame view enter">{children}</main>
    </div>
  )
}

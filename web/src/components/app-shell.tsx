import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { initials, Menu } from '@/components/bits'
import { isAdmin, logout, updateMe, useUser } from '@/lib/auth'
import { useI18n, type MessageKey } from '@/lib/i18n'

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
  const onDowntime = loc.pathname.startsWith('/downtimes')

  return (
    <div className="frame">
      <header className="top">
        <Link to="/" className="word">{t('app')}</Link>
        <nav className="mainnav" aria-label={t('nav.downtimes')}>
          {NAV.filter((n) => !n.admin || admin).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}
              className={({ isActive }) => `nav ${isActive || (n.to === '/' && onDowntime) ? 'on' : ''}`}>
              {t(n.key)}
            </NavLink>
          ))}
        </nav>
        <div className="right">
          {user?.role === 'viewer' && <span className="badge">{t('role.viewerBadge')}</span>}
          {admin && (
            <Link to="/downtimes/new" className="btn primary plan" aria-label={t('nav.plan')}>
              <span className="plus" aria-hidden="true">+</span>
              <span className="pl">{t('nav.plan')}</span>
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
              { label: t('nav.settings'), onSelect: () => navigate('/settings') },
              { label: dark ? t('x.lightMode') : t('x.darkMode'), onSelect: () => { toggleTheme(); setDark(!dark) } },
              { label: lang === 'he' ? 'English' : 'עברית', onSelect: switchLang },
              { label: t('nav.logout'), onSelect: () => logout(), sep: true },
            ]}
          />
        </div>
      </header>
      <main key={loc.pathname} className="view enter">{children}</main>
    </div>
  )
}

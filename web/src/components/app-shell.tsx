import { textButton } from '@/components/ui/control-styles'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Menu } from '@/components/bits'
import { SlidingIndicator } from '@/components/ui/sliding-indicator'
import { ProfilePhoto } from '@/components/profile-photo'
import { throwConfetti } from '@/eggs/confetti/confetti'
import { useFinds } from '@/eggs/egg-queries'
import { EggStage } from '@/eggs/stage/egg-stage'
import { openEgg } from '@/eggs/stage/stage-store'
import { listenForCode } from '@/eggs/triggers/konami'
import { useCharge } from '@/eggs/triggers/use-charge'
import { usePresses } from '@/eggs/triggers/use-presses'
import { useDiscover } from '@/eggs/use-discover'
import { useCanCreate } from '@/hooks/use-can-create'
import { isAdmin, logout, updateMe, useUser } from '@/lib/auth'
import { crossFade } from '@/lib/cross-fade'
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

export function Logo({ className }: { className?: string }) {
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
    crossFade(() => setLang(next))
    if (user) updateMe({ language: next }).catch(() => {})
  }
}

export function LanguageButton({ className = `${textButton} sm` }: { className?: string }) {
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
  breakRoom: 'M7 12h4M9 10v4M15 11h.01M17.5 13.5h.01M6.5 6h11a4.5 4.5 0 0 1 4.3 5.6l-1.2 4.6a2.4 2.4 0 0 1-4.2 1L14.5 15h-5l-1.9 2.2a2.4 2.4 0 0 1-4.2-1l-1.2-4.6A4.5 4.5 0 0 1 6.5 6Z',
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
  const { canCreate } = useCanCreate()
  const loc = useLocation()
  const navigate = useNavigate()
  const switchLang = useSwitchLang()
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  const barRef = useStuck()
  const logoRef = useRef<HTMLAnchorElement>(null)
  const discover = useDiscover()
  const { data: finds = [] } = useFinds()
  const hasFound = finds.some((find) => find.user === user?.id)
  const celebrate = (power?: number) => {
    const mark = logoRef.current?.querySelector('svg')
    if (!mark) return
    throwConfetti(mark, power)
    void discover('confetti')
  }
  const pressLogo = usePresses({ count: 2, within: 400, onReached: celebrate })
  const chargeLogo = useCharge(celebrate)
  const flickLight = usePresses({ count: 4, within: 12_000, onReached: () => openEgg('blackout') })
  const codeRef = useCallback((element: HTMLElement | null) => (element ? listenForCode(() => openEgg('nines')) : undefined), [])
  const onDowntime = loc.pathname.startsWith('/downtimes')

  return (
    <div ref={codeRef} className="app-shell [&>main]:pt-10
      [@media(max-width:61.25em)]:[&>main]:[padding-block:1.875rem_calc(6.875rem_+_env(safe-area-inset-bottom))]
      overflow-x-clip
      [@media(max-width:61.25em)]:[&>main:has(.wiz-page)]:[padding-block:0.875rem_calc(0.875rem_+_env(safe-area-inset-bottom))]
      [@media(min-height:31.25em)]:[&:has(.wiz-page)]:h-[100dvh] [@media(min-height:31.25em)]:[&:has(.wiz-page)]:flex
      [@media(min-height:31.25em)]:[&:has(.wiz-page)]:flex-col
      [@media(min-height:31.25em)]:[&:has(.wiz-page)>header]:flex-none
      [@media(min-height:31.25em)]:[&>main:has(.wiz-page)]:flex-1
      [@media(min-height:31.25em)]:[&>main:has(.wiz-page)]:min-h-0
      [@media(min-height:31.25em)]:[&>main:has(.wiz-page)]:w-full
      [@media(min-height:31.25em)]:[&>main:has(.wiz-page)]:flex
      [@media(min-height:31.25em)]:[&>main:has(.wiz-page)]:flex-col
      [@media(min-width:61.3125em)]:[&>main:has(.wiz-page)]:[padding-block:clamp(0.75rem,_3.5vh,_2.5rem)_1.5rem]">
      <header ref={barRef} className="shell-bar sticky top-0 z-[20] [&::before]:content-[''] [&::before]:absolute [&::before]:inset-0
        [&::before]:pointer-events-none [&::before]:[background:color-mix(in_srgb,_var(--bg)_86%,_transparent)]
        [&::before]:[-webkit-backdrop-filter:blur(0.875rem)_saturate(1.4)]
        [&::before]:[backdrop-filter:blur(0.875rem)_saturate(1.4)]
        [&::before]:[box-shadow:0_1px_0_var(--line),_0_0.5rem_1.25rem_-1.125rem_#1812084d] [&::before]:opacity-[0]
        [.dark_&::before]:[box-shadow:0_1px_0_var(--line),_0_0.5rem_1.25rem_-1rem_#000c]
        [&[data-stuck]::before]:opacity-[1]
        [@media(prefers-reduced-motion:no-preference)]:[&_a]:[transition:background-color_150ms,_color_150ms,_box-shadow_150ms,_transform_120ms_var(--ease-enter)]
        [&_a:active]:[transform:scale(0.97)]
        [@media(prefers-reduced-motion:no-preference)]:[&::before]:[transition:opacity_200ms_var(--ease-enter)]
        [@media(max-width:61.25em)]:relative [@media(max-width:61.25em)]:[&::before]:hidden">
        <div className="shell-in relative grid grid-cols-[1fr_auto_1fr] items-center gap-[0.9375rem] [max-width:var(--shell-w)] m-auto
          py-0 px-9 [height:var(--shell-h)] [@media(max-width:61.25em)]:flex [@media(max-width:61.25em)]:justify-between
          [@media(max-width:61.25em)]:[padding:0.875rem_1.125rem_0] [@media(max-width:61.25em)]:h-auto
          [@media(max-width:61.25em)]:gap-2">
          <Link ref={logoRef} to="/" onClick={pressLogo} {...chargeLogo} className="shell-brand select-none [-webkit-touch-callout:none] [justify-self:start] text-[1.25rem] font-[650] tracking-[-0.015em] leading-[1] [@media(max-width:61.25em)]:text-[1.125rem]"><Logo className="shell-logo [&_svg]:w-8 [&_svg]:h-8 [&_svg]:[margin-inline:-0.375rem_-0.25em]" /></Link>
          <nav className="switchboard relative isolate flex p-1 bg-(--soft) rounded-(--pill) [&_a]:flex [&_a]:items-center [&_a]:whitespace-nowrap
            [&_a]:justify-center [&_a]:min-h-9.5 [&_a]:px-[1.0625rem] [&_a]:text-(--mute) [&_a]:font-[500]
            [&_a]:rounded-(--pill) [&_a:hover]:text-(--ink) [&_a:not([aria-current]):hover]:bg-(--hover)
            [&_a[aria-current]]:text-(--ink) [&_a[aria-current]]:font-[650]
            [&_a]:flex-col [&_a::after]:content-[attr(data-label)] [&_a::after]:h-0 [&_a::after]:overflow-hidden
            [&_a::after]:invisible [&_a::after]:font-[650] [@media(max-width:61.25em)]:fixed
            [@media(max-width:61.25em)]:[inset-inline:0]
            [@media(max-width:61.25em)]:[bottom:calc(0.875rem_+_env(safe-area-inset-bottom))]
            [@media(max-width:61.25em)]:m-auto [@media(max-width:61.25em)]:[width:min(94%,_31.25rem)]
            [@media(max-width:61.25em)]:border [@media(max-width:61.25em)]:border-(--line2)
            [@media(max-width:61.25em)]:[box-shadow:0_0.1875rem_0.875rem_#0001] [@media(max-width:61.25em)]:[&_a]:flex-1
            [@media(max-width:61.25em)]:[&_a]:min-h-8.5 [@media(max-width:61.25em)]:[&_a]:px-[0.25rem]
            [@media(max-width:61.25em)]:[&_a]:text-[0.875rem] [@media(max-width:22.8125em)]:[&_a]:text-[0.8125rem]
            [@media(max-width:22.8125em)]:[&_a]:[padding-inline:2px]
            [@media(max-width:61.25em)]:[.app-shell:has(.wiz-page)_&]:hidden" aria-label={t('app')}>
            {NAV.filter((n) => !n.admin || admin).map(({ to, key }) => {
              const current = loc.pathname === to || (to === '/' ? onDowntime : loc.pathname.startsWith(to + '/'))
              return (
                <Link key={to} to={to} data-label={t(key)} aria-current={current ? 'page' : undefined}>
                  {t(key)}
                </Link>
              )
            })}
            <SlidingIndicator active={loc.pathname} className="bg-(--panel) rounded-(--pill) [box-shadow:0_1px_0.25rem_#18120818]" />
          </nav>
          <div className="shell-account flex items-center whitespace-nowrap [justify-self:end] gap-5 [@media(max-width:61.25em)]:gap-2.5">
            {user?.role === 'viewer' && <span className="shell-viewer py-1 px-[0.5625rem] rounded-[0.375rem] bg-(--soft) text-(--mute) text-[0.9375rem]
              [@media(max-width:61.25em)]:text-[0.75rem] [@media(max-width:22.8125em)]:whitespace-normal">{t('role.viewerBadge')}</span>}
            {canCreate && (
              <Link to="/downtimes/new" className="shell-plan flex items-center whitespace-nowrap gap-2 justify-center h-[2.4375rem] px-[1rem] rounded-(--r)
                bg-(--btn) text-(--btn-ink) font-[600] hover:bg-(--ink2) [@media(max-width:61.25em)]:w-9
                [@media(max-width:61.25em)]:h-9 [@media(max-width:61.25em)]:p-0 [@media(max-width:61.25em)]:[&_span]:hidden" aria-label={t(admin ? 'nav.plan' : 'nav.request')}>
                <ShellIcon name="plan" />
                <span>{t(admin ? 'nav.plan' : 'nav.request')}</span>
              </Link>
            )}
            <Menu
              header={<>{user?.name}<small><bdi dir="ltr">{user?.email}</bdi> · {user ? t(`role.${user.role}`) : ''}</small></>}
              trigger={
                <button type="button" className="avatar w-8.5 h-8.5 rounded-[50%] bg-(--soft) border border-(--line) text-[0.8125rem] font-[600] text-(--ink2)
                  grid place-items-center hover:border-(--mute) [.shell-account_&]:w-9 [.shell-account_&]:h-9
                  [.shell-account_&]:text-[0.875rem] [.shell-account_&]:font-[650] [.shell-account_&]:text-(--ink)
                  [.shell-account_&[aria-expanded=true]]:bg-(--hover) active:[transform:scale(0.94)]
                  [@media(prefers-reduced-motion:no-preference)]:[.shell-bar_&]:[transition:background-color_150ms,_color_150ms,_border-color_150ms,_transform_120ms_var(--ease-enter)]" aria-label={user?.name || t('nav.settings')}>
                  <ProfilePhoto user={user} />
                </button>
              }
              items={[
                { label: <><ShellIcon name="settings" />{t('nav.settings')}</>, onSelect: () => navigate('/settings') },
                { label: <><ShellIcon name="theme" />{dark ? t('x.lightMode') : t('x.darkMode')}</>, onSelect: () => { crossFade(() => { toggleTheme(); setDark(!dark) }); flickLight() } },
                ...(hasFound ? [{ label: <><ShellIcon name="breakRoom" />{t('egg.breakRoom')}</>, onSelect: () => navigate('/break-room') }] : []),
                { label: <><ShellIcon name="language" />{lang === 'he' ? 'English' : 'עברית'}</>, onSelect: switchLang },
                { label: <><ShellIcon name="logout" />{t('nav.logout')}</>, onSelect: () => logout(), sep: true },
              ]}
            />
          </div>
        </div>
      </header>
      <main key={loc.pathname} className="frame max-w-[55rem] my-0 mx-auto [padding:0_2rem_7.5rem]
        [@media(max-width:47.5em)]:[padding:0_1.125rem_6.875rem]
        [@media(min-width:61.25em)]:[&:has(.home-two)]:[max-width:calc(var(--shell-w)_-_0.5rem)]
        [&:has(.detail-page)]:[max-width:calc(var(--shell-w)_-_0.5rem)] [&:has(.detail-page)]:pt-3
        [&:has(.detail-page)]:pb-10 [@media(max-width:61.25em)]:[&:has(.detail-page)]:pt-2
        [@media(max-width:61.25em)]:[&:has(.detail-page)]:[padding-bottom:calc(6rem_+_env(safe-area-inset-bottom))]
        [&:has(.wiz-page)]:max-w-[65rem] view enter [animation:dt-enter_var(--t-page)_var(--ease-enter)]">{children}</main>
      <EggStage />
    </div>
  )
}

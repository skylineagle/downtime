import { fieldGroup } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { shake } from '@/lib/shake'
import { ClientResponseError } from 'pocketbase'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { LanguageButton, Logo } from '@/components/app-shell'
import { login, useUser } from '@/lib/auth'
import { errorText } from '@/lib/errors'
import { useI18n } from '@/lib/i18n'
import { pb, type User } from '@/lib/pb'

export default function LoginPage() {
  const user = useUser()
  const navigate = useNavigate()
  const { state } = useLocation()
  // Only resume links to an individual downtime, never an arbitrary redirect.
  const resume = typeof state?.from === 'string' && /^\/downtimes\/[a-z0-9]{15}$/.test(state.from) ? state.from : null
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  // While signing in, submit() picks the destination (it may be the welcome page).
  if (user && !busy) return <Navigate to={resume ?? '/'} replace />

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    setBusy(true)
    setErr('')
    try {
      await login(String(f.get('username')), String(f.get('password')))
      const u = pb.authStore.record as User | null
      navigate(resume ?? (u && !u.password_set && u.source !== 'ad' ? '/settings?welcome=1' : '/'), { replace: true })
    } catch (e) {
      const status = e instanceof ClientResponseError ? e.status : 0
      setErr(status === 400 ? t('login.failed') : status === 429 ? t('login.tooMany') : errorText(e, t('common.error')))
      shake(form)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="solo [&_h1]:[font:var(--h1)] [&_h1]:tracking-[var(--h1ls)] [&_h1]:text-balance [&_h1]:wrap-anywhere
      min-h-[100dvh] grid place-items-center py-12 px-6 [&_h1]:[margin:0.375rem_0_1.25rem]
      [&_.lead]:[margin:-0.5rem_0_0.5rem] [@media(max-width:47.5em)]:[&_h1]:text-[1.5625rem] login">
      <main className="solo-in [animation:dt-enter_0.3s_var(--ease-enter)] [width:min(28.75rem,_100%)] wrap-anywhere">
        <p><Logo className="wordmark [font:650_1.25rem/1_var(--sans)] tracking-[-0.015em] mb-10 [&_svg]:w-8 [&_svg]:h-8 [&_svg]:[margin-inline:-0.375rem_-0.25em]" /></p>
        <h1>{t('login.signIn')}</h1>
        <form className="mt-6" onSubmit={submit}>
          {err && <p className="err [animation:dt-enter_var(--t-page)_var(--ease-enter)] text-(--danger) mb-4 py-2.5 px-3.5 [background:color-mix(in_srgb,_var(--danger)_8%,_transparent)] rounded-(--r) text-[0.9375rem]" role="alert">{err}</p>}
          <div className={fieldGroup}>
            <label htmlFor="login-user">{t('login.username')}</label>
            <Input id="login-user" name="username" autoComplete="username" dir="ltr" required />
          </div>
          <div className={fieldGroup}>
            <label htmlFor="login-pass">{t('login.password')}</label>
            <Input id="login-pass" name="password" type="password" autoComplete="current-password" dir="ltr" required />
          </div>
          <Button variant="default" size="wide" busy={busy}>{t('login.signIn')}</Button>
        </form>
        <p className="mt-8 text-center"><LanguageButton /></p>
      </main>
    </div>
  )
}

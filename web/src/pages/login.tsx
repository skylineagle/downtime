import { ClientResponseError } from 'pocketbase'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { LanguageButton } from '@/components/app-shell'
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
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setErr('')
    try {
      await login(String(f.get('username')), String(f.get('password')))
      const u = pb.authStore.record as User | null
      navigate(resume ?? (u && !u.password_set && u.source !== 'ad' ? '/settings?welcome=1' : '/'), { replace: true })
    } catch (e) {
      const status = e instanceof ClientResponseError ? e.status : 0
      setErr(status === 400 ? t('login.failed') : status === 429 ? t('login.tooMany') : errorText(e, t('common.error')))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="solo login">
      <main className="solo-in">
        <p className="wordmark">{t('app')}</p>
        <h1>{t('login.signIn')}</h1>
        <form className="lform" onSubmit={submit}>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="f">
            <label htmlFor="login-user">{t('login.username')}</label>
            <input id="login-user" name="username" autoComplete="username" placeholder={t('login.usernameHint')} dir="ltr" required />
          </div>
          <div className="f">
            <label htmlFor="login-pass">{t('login.password')}</label>
            <input id="login-pass" name="password" type="password" autoComplete="current-password" dir="ltr" required />
          </div>
          <button className="btn primary wide" disabled={busy}>{t('login.signIn')}</button>
        </form>
        <p className="langsw"><LanguageButton /></p>
      </main>
    </div>
  )
}

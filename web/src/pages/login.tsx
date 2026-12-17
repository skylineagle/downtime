import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { LanguageButton } from '@/components/app-shell'
import { loginWithAD, useUser } from '@/lib/auth'
import { errorText } from '@/lib/errors'
import { useI18n } from '@/lib/i18n'
import { pb, type User } from '@/lib/pb'

type Method = 'ad' | 'code' | 'password'

export default function LoginPage() {
  const user = useUser()
  const navigate = useNavigate()
  const { state } = useLocation()
  // Only resume links to an individual downtime, never an arbitrary redirect.
  const resume = typeof state?.from === 'string' && /^\/downtimes\/[a-z0-9]{15}$/.test(state.from) ? state.from : null
  const { t } = useI18n()
  const { data: methods, isError, refetch } = useQuery({
    queryKey: ['auth-methods'],
    queryFn: () => pb.send<{ ad: boolean }>('/api/auth/methods-extra', {}),
  })
  const [picked, setPicked] = useState<Method | null>(null)
  const method: Method = picked ?? (methods?.ad ? 'ad' : 'code')

  if (user) return <Navigate to={resume ?? '/'} replace />

  const afterLogin = () => {
    const u = pb.authStore.record as User | null
    navigate(resume ?? (u && !u.password_set && u.source !== 'ad' ? '/settings?welcome=1' : '/'), { replace: true })
  }
  const tabs: Method[] = methods?.ad ? ['ad', 'code', 'password'] : ['code', 'password']

  return (
    <div className="solo login">
      <main className="solo-in">
        <p className="wordmark">{t('app')}</p>
        <h1>{t('login.signIn')}</h1>
        {isError && !methods && <button type="button" className="btn" onClick={() => void refetch()}>{t('login.retry')}</button>}
        {!isError && !methods && <p className="muted" role="status">{t('common.loading')}</p>}
        {methods && (
          <>
            <div className="seg full" role="tablist" aria-label={t('login.signIn')}>
              {tabs.map((k) => (
                <button key={k} type="button" role="tab" id={`tab-${k}`} aria-controls="login-panel" aria-selected={method === k}
                  className={method === k ? 'on' : ''} onClick={() => setPicked(k)}>
                  {t(`login.tab.${k}`)}
                </button>
              ))}
            </div>
            <div id="login-panel" role="tabpanel" aria-labelledby={`tab-${method}`}>
              {method === 'ad' && <AdForm onDone={afterLogin} />}
              {method === 'code' && <CodeForm onDone={afterLogin} />}
              {method === 'password' && <PasswordForm onDone={afterLogin} />}
            </div>
          </>
        )}
        <p className="langsw"><LanguageButton /></p>
      </main>
    </div>
  )
}

/** Runs a sign-in step and keeps its error inline, above the fields. */
function useStep() {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const step = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setErr('')
    try {
      await fn()
    } catch (e) {
      setErr(errorText(e, t('common.error')))
    } finally {
      setBusy(false)
    }
  }
  return { busy, err, step }
}

function LForm({ onSubmit, err, children }: { onSubmit: (e: FormEvent<HTMLFormElement>) => void; err: string; children: ReactNode }) {
  return (
    <form className="lform" onSubmit={onSubmit}>
      {err && <p className="err" role="alert">{err}</p>}
      {children}
    </form>
  )
}

function AdForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const { busy, err, step } = useStep()
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void step(async () => {
      await loginWithAD(String(f.get('username')), String(f.get('password')))
      onDone()
    })
  }
  return (
    <LForm onSubmit={submit} err={err}>
      <div className="f">
        <label htmlFor="ad-user">{t('login.username')}</label>
        <input id="ad-user" name="username" autoComplete="username" placeholder={t('login.usernameHint')} dir="ltr" required />
      </div>
      <div className="f">
        <label htmlFor="ad-pass">{t('login.winPassword')}</label>
        <input id="ad-pass" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      </div>
      <button className="btn primary wide" disabled={busy}>{t('login.signIn')}</button>
    </LForm>
  )
}

function CodeForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [otpId, setOtpId] = useState<string | null>(null)
  const { busy, err, step } = useStep()

  const requestCode = (e: FormEvent) => {
    e.preventDefault()
    void step(async () => {
      const res = await pb.collection('users').requestOTP(email.trim())
      setOtpId(res.otpId)
    })
  }
  const verify = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('code')).trim()
    void step(async () => {
      await pb.collection('users').authWithOTP(otpId!, code)
      onDone()
    })
  }

  if (!otpId)
    return (
      <LForm onSubmit={requestCode} err={err}>
        <div className="f">
          <label htmlFor="otp-email">{t('login.email')}</label>
          <input id="otp-email" type="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <button className="btn primary wide" disabled={busy}>{t('login.sendCode')}</button>
      </LForm>
    )

  return (
    <LForm onSubmit={verify} err={err}>
      <p className="note">{t('login.codeSent')} <bdi dir="ltr">{email}</bdi></p>
      <div className="f">
        <label htmlFor="otp-code">{t('login.code')}</label>
        <input id="otp-code" name="code" className="code num" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
          placeholder="••••••" dir="ltr" autoFocus required />
      </div>
      <button className="btn primary wide" disabled={busy}>{t('login.verify')}</button>
      <button type="button" className="link back-l" onClick={() => setOtpId(null)}>
        <span className="flip">←</span> {t('x.otherEmail')}
      </button>
    </LForm>
  )
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const { busy, err, step } = useStep()
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void step(async () => {
      await pb.collection('users').authWithPassword(String(f.get('email')), String(f.get('password')))
      onDone()
    })
  }
  return (
    <LForm onSubmit={submit} err={err}>
      <div className="f">
        <label htmlFor="pw-email">{t('login.email')}</label>
        <input id="pw-email" name="email" type="email" autoComplete="email" dir="ltr" required />
      </div>
      <div className="f">
        <label htmlFor="pw-pass">{t('login.password')}</label>
        <input id="pw-pass" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      </div>
      <button className="btn primary wide" disabled={busy}>{t('login.signIn')}</button>
    </LForm>
  )
}

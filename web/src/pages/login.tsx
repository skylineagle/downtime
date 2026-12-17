import { useAction } from '@/lib/queries'
import { useQuery } from '@tanstack/react-query'
import { BriefcaseBusiness, Mail, KeyRound, Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { LanguageButton, Logo } from '@/components/app-shell'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { loginWithAD, useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { pb, type User } from '@/lib/pb'

export default function LoginPage() {
  const user = useUser()
  const navigate = useNavigate()
  const { state } = useLocation()
  // Only resume links to an individual downtime, never an arbitrary redirect.
  const resume = typeof state?.from === 'string' && /^\/downtimes\/[a-z0-9]{15}$/.test(state.from) ? state.from : null
  const { t, dir } = useI18n()
  const { data: methods, isError, refetch } = useQuery({
    queryKey: ['auth-methods'],
    queryFn: () => pb.send<{ ad: boolean }>('/api/auth/methods-extra', {}),
  })

  if (user) return <Navigate to={resume ?? '/'} replace />

  const afterLogin = () => {
    const u = pb.authStore.record as User | null
    navigate(resume ?? (u && !u.password_set && u.source !== 'ad' ? '/settings?welcome=1' : '/'), { replace: true })
  }

  return (
    <main className="signin grid min-h-dvh bg-card lg:grid-cols-2">
      <div className="relative m-3 mb-0 overflow-hidden rounded-[2rem] bg-[#6748a2] lg:m-4 lg:me-0">
        <img src="/twilight.svg" alt="" className="absolute inset-0 size-full object-cover object-[50%_53%]" />
      </div>
      <div className="flex flex-col px-5 pb-5 sm:px-10 lg:px-14">
        <header className="flex items-center justify-between py-5 lg:py-10">
          <Logo className="text-lg" />
          <LanguageButton className="min-h-11" />
        </header>
        <div className="mx-auto my-auto w-full max-w-[23rem] lg:pb-20">
          <h1 className="mb-6 text-3xl font-extrabold tracking-tight sm:text-4xl">{t('login.signIn')}</h1>
          {isError && !methods && <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>{t('login.retry')}</Button>}
          {!isError && !methods && <Loader2 className="mx-auto animate-spin" aria-label={t('common.loading')} />}
          {methods && (
            <Tabs dir={dir} defaultValue={methods.ad ? 'ad' : 'code'}>
              <TabsList aria-label={t('login.signIn')} className="mb-2 w-full rounded-2xl p-1 group-data-horizontal/tabs:h-auto [&>button]:h-auto [&>button]:min-h-16 [&>button]:flex-col [&>button]:rounded-xl [&>button]:text-xs [&>button]:font-semibold [&>button]:whitespace-normal [&>button[data-state=active]]:bg-foreground [&>button[data-state=active]]:text-background">
                {methods.ad && <TabsTrigger value="ad"><BriefcaseBusiness aria-hidden />{t('login.tab.ad')}</TabsTrigger>}
                <TabsTrigger value="code"><Mail aria-hidden />{t('login.tab.code')}</TabsTrigger>
                <TabsTrigger value="password"><KeyRound aria-hidden />{t('login.tab.password')}</TabsTrigger>
              </TabsList>
              {methods.ad && (
                <TabsContent value="ad">
                  <AdForm onDone={afterLogin} />
                </TabsContent>
              )}
              <TabsContent value="code">
                <CodeForm onDone={afterLogin} />
              </TabsContent>
              <TabsContent value="password">
                <PasswordForm onDone={afterLogin} />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </main>
  )
}

function AdForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const { run, busy } = useAction()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    await run('run', async () => {
      await loginWithAD(String(f.get('username')), String(f.get('password')))
      onDone()
    })
  }
  return (
    <form onSubmit={submit} className="space-y-4 p-1">
      <div className="space-y-2">
        <Label htmlFor="ad-user">{t('login.username')}</Label>
        <Input id="ad-user" name="username" autoComplete="username" placeholder={t('login.usernameHint')} dir="ltr" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ad-pass">{t('login.winPassword')}</Label>
        <Input id="ad-pass" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      </div>
      <Button className="w-full rounded-full" disabled={!!busy}>
        {busy && <Loader2 className="animate-spin" />} {t('login.signIn')}
      </Button>
    </form>
  )
}

function CodeForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [otpId, setOtpId] = useState<string | null>(null)
  const { run, busy } = useAction()

  async function requestCode(e: FormEvent) {
    e.preventDefault()
    await run('run', async () => {
      const res = await pb.collection('users').requestOTP(email.trim())
      setOtpId(res.otpId)
    }, { loading: t('common.loading'), success: t('login.codeSent') })
  }

  async function verify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const code = String(new FormData(e.currentTarget).get('code')).trim()
    await run('run', async () => {
      await pb.collection('users').authWithOTP(otpId!, code)
      onDone()
    })
  }

  if (!otpId)
    return (
      <form onSubmit={requestCode} className="space-y-4 p-1">
        <div className="space-y-2">
          <Label htmlFor="otp-email">{t('login.email')}</Label>
          <Input id="otp-email" type="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <Button className="w-full rounded-full" disabled={!!busy}>
          {busy && <Loader2 className="animate-spin" />} {t('login.sendCode')}
        </Button>
      </form>
    )

  return (
    <form onSubmit={verify} className="space-y-4 p-1">
      <div className="space-y-2">
        <Label htmlFor="otp-code">{t('login.code')}</Label>
        <p className="text-xs text-muted-foreground" dir="ltr">{email}</p>
        <Input id="otp-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" className="text-center text-lg tracking-[0.5em]" autoFocus required />
      </div>
      <Button className="w-full rounded-full" disabled={!!busy}>
        {busy && <Loader2 className="animate-spin" />} {t('login.verify')}
      </Button>
      <Button type="button" variant="ghost" className="w-full" onClick={() => setOtpId(null)}>
        {t('common.back')}
      </Button>
    </form>
  )
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const { run, busy } = useAction()
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    await run('run', async () => {
      await pb.collection('users').authWithPassword(String(f.get('email')), String(f.get('password')))
      onDone()
    })
  }
  return (
    <form onSubmit={submit} className="space-y-4 p-1">
      <div className="space-y-2">
        <Label htmlFor="pw-email">{t('login.email')}</Label>
        <Input id="pw-email" name="email" type="email" autoComplete="email" dir="ltr" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="pw-pass">{t('login.password')}</Label>
        <Input id="pw-pass" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      </div>
      <Button className="w-full rounded-full" disabled={!!busy}>
        {busy && <Loader2 className="animate-spin" />} {t('login.signIn')}
      </Button>
    </form>
  )
}

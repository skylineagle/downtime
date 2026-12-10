import { useAction } from '@/lib/queries'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { LanguageButton, Logo } from '@/components/app-shell'
import { Tabs, TabsContent, TabsContents, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { loginWithAD, useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { pb, type User } from '@/lib/pb'

export default function LoginPage() {
  const user = useUser()
  const navigate = useNavigate()
  const { t } = useI18n()
  const { data: methods } = useQuery({
    queryKey: ['auth-methods'],
    queryFn: () => pb.send<{ ad: boolean }>('/api/auth/methods-extra', {}),
  })

  if (user) return <Navigate to="/" replace />

  const afterLogin = () => {
    const u = pb.authStore.record as User | null
    navigate(u && !u.password_set && u.source !== 'ad' ? '/settings?welcome=1' : '/', { replace: true })
  }

  return (
    <div className="grid min-h-svh place-items-center px-4 py-10">
      <div className="fixed end-4 top-4">
        <LanguageButton />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Logo className="mb-5 justify-center text-lg" />
          <h1 className="text-2xl font-bold">{t('login.welcome')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('login.subtitle')}</p>
        </div>
        <div className="rounded-3xl border bg-card p-6">
          {methods && (
            <Tabs defaultValue={methods.ad ? 'ad' : 'code'}>
              <TabsList className="mb-4 w-full">
                {methods.ad && <TabsTrigger value="ad">{t('login.tab.ad')}</TabsTrigger>}
                <TabsTrigger value="code">{t('login.tab.code')}</TabsTrigger>
                <TabsTrigger value="password">{t('login.tab.password')}</TabsTrigger>
              </TabsList>
              <TabsContents>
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
              </TabsContents>
            </Tabs>
          )}
        </div>
      </div>
    </div>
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
      toast.success(t('login.codeSent'))
    })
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
        <p className="text-center text-xs text-muted-foreground">{t('login.firstTime')}</p>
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

import { useAction } from '@/lib/queries'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Bell, Globe, KeyRound, Loader2, Mail, Plus, Settings2, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { ClientResponseError } from 'pocketbase'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from '@yusufceng1z/ding-react'
import { errorText, PageHeader, SectionCard } from '@/components/bits'
import { Switch } from '@/components/animate-ui/components/radix/switch'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { isAdmin, setPassword, updateMe, useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { pb, SETTINGS_ID, type AppSettings, type Lang, type Severity } from '@/lib/pb'
import { useAppSettings, useSeverities } from '@/lib/queries'
import { cn } from '@/lib/utils'

const PRESETS = [10080, 2880, 1440, 480, 180, 60, 30, 10]

export default function SettingsPage() {
  const user = useUser()
  const [params] = useSearchParams()
  const { t } = useI18n()
  const welcome = params.get('welcome') === '1'
  const sections = [
    { id: 'password', icon: KeyRound, title: t(user?.password_set ? 'set.passwordChange' : 'set.password'), content: <PasswordCard highlight={welcome} /> },
    { id: 'language', icon: Globe, title: t('set.language'), content: <LanguageCard /> },
    { id: 'reminders', icon: Bell, title: t('set.reminderNav'), content: <RemindersCard /> },
    ...(user && isAdmin(user) ? [
      { id: 'defaults', icon: Settings2, title: t('set.appDefaults'), content: <AppDefaultsCard /> },
      { id: 'email', icon: Mail, title: t('set.smtpTitle'), content: <SmtpTestCard email={user.email} /> },
      { id: 'severity', icon: SlidersHorizontal, title: t('set.severities'), content: <SeveritiesCard /> },
    ] : []),
  ]
  const [active, setActive] = useState('password')
  useEffect(() => {
    const panels = Array.from(document.querySelectorAll<HTMLElement>('[data-settings-panel]'))
    function update() {
      const current = panels.filter(panel => panel.getBoundingClientRect().top <= 170).pop()
      setActive(current?.id ?? 'password')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [sections.length])
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={welcome ? t('set.welcome', { name: user?.name?.split(' ')[0] ?? '' }) : t('set.title')}
        subtitle={welcome ? t('set.welcomeText') : undefined}
      />
      <div className="grid items-start gap-5 md:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label={t('set.title')} className="sticky top-16 z-10 flex min-w-0 gap-1 overflow-x-auto bg-background py-2 md:top-24 md:flex-col">
          {sections.map(({ id, icon: Icon, title }) => (
            <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}
              className="flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted aria-current:bg-primary/10 aria-current:text-primary md:whitespace-normal">
              <Icon className="size-4 shrink-0" />{title}
            </a>
          ))}
        </nav>
        <div className="min-w-0 space-y-5">
          {sections.map(({ id, content }) => (
            <div key={id} id={id} data-settings-panel className="scroll-mt-36 md:scroll-mt-24">{content}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PasswordCard({ highlight }: { highlight: boolean }) {
  const user = useUser()
  const { t } = useI18n()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const { run, busy } = useAction()
  const save = async () => {
    if (pw.length < 8) return toast.warning(t('set.pwShort'))
    if (pw !== pw2) return toast.warning(t('set.pwMismatch'))
    await run('run', async () => {
      await setPassword(pw)
      setPw('')
      setPw2('')
      toast.success(t('set.pwSaved'))
    })
  }
  return (
    <SectionCard className={cn(highlight && 'ring-2 ring-ring')} title={<span className="flex items-center gap-2"><KeyRound className="size-4" />{user?.password_set ? t('set.passwordChange') : t('set.password')}</span>}>
      <p className="-mt-1 mb-4 text-sm text-muted-foreground">{t('set.passwordText')}</p>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="pw1">{t('set.newPassword')}</Label>
          <Input id="pw1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} dir="ltr" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw2">{t('set.repeat')}</Label>
          <Input id="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} dir="ltr" />
        </div>
        <Button onClick={save} disabled={!!busy || !pw}>
          {busy && <Loader2 className="animate-spin" />} {t('common.save')}
        </Button>
      </div>
    </SectionCard>
  )
}

function LanguageCard() {
  const { t, lang, setLang } = useI18n()
  const choose = (l: Lang) => {
    setLang(l)
    updateMe({ language: l }).catch(() => {})
  }
  return (
    <SectionCard title={<span className="flex items-center gap-2"><Globe className="size-4" />{t('set.language')}</span>}>
      <div className="flex w-fit rounded-full bg-muted p-1 text-sm font-semibold">
        {(['en', 'he'] as const).map((l) => (
          <button key={l} onClick={() => choose(l)} className="relative rounded-full px-4 py-1.5">
            {lang === l && <motion.span layoutId="lang-pill" className="absolute inset-0 rounded-full bg-card shadow-sm" />}
            <span className="relative">{l === 'en' ? 'English' : 'עברית'}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t('set.languageText')}</p>
    </SectionCard>
  )
}

function RemindersCard() {
  const { data: app, isPending } = useAppSettings()
  if (isPending) return null
  return <RemindersForm defaults={app?.default_reminders ?? [1440, 180, 30]} />
}

function RemindersForm({ defaults }: { defaults: number[] }) {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const personal = Array.isArray(user?.reminder_offsets) ? user!.reminder_offsets : null
  const [list, setList] = useState<number[]>(personal ?? defaults)
  const [dirty, setDirty] = useState(false)
  const [usingDefaults, setUsingDefaults] = useState(personal === null)
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState<'1' | '60' | '1440'>('60')
  const [prefs, setPrefs] = useState({ start_finish: true, changes: true, approve_only: false, ...(user?.email_prefs ?? {}) })
  const { run, busy } = useAction()

  const toggle = (m: number) => {
    setList((l) => (l.includes(m) ? l.filter((x) => x !== m) : [...l, m].sort((a, b) => b - a)))
    setDirty(true)
    setUsingDefaults(false)
  }
  const addCustom = () => {
    const n = Math.round(Number(amount) * Number(unit))
    if (!n || n < 1) return
    if (!list.includes(n)) setList((l) => [...l, n].sort((a, b) => b - a))
    setAmount('')
    setDirty(true)
    setUsingDefaults(false)
  }
  const save = async () => {
    await run('run', async () => {
      await updateMe({ reminder_offsets: usingDefaults ? null : list, email_prefs: prefs })
      setDirty(false)
      toast.success(t('common.saved'))
    })
  }
  const chips = [...new Set([...PRESETS, ...list])].sort((a, b) => b - a)

  return (
    <SectionCard title={<span className="flex items-center gap-2"><Bell className="size-4" />{t('set.reminders')}</span>}>
      <p className="-mt-1 mb-4 text-sm text-muted-foreground">
        {t('set.remindersText')} {usingDefaults && t('set.usingDefaults')}
      </p>
      <div className="flex flex-wrap gap-2">
        {chips.map((m) => {
          const on = list.includes(m)
          return (
            <motion.button
              key={m}
              layout
              whileTap={{ scale: 0.94 }}
              onClick={() => toggle(m)}
              className={cn('rounded-full border px-4 py-2 text-sm font-medium transition-colors', on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground')}
            >
              {f.lead(m)}
            </motion.button>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Input className="w-24" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="45" />
        <Select value={unit} onValueChange={(v) => setUnit(v as typeof unit)}>
          <SelectTrigger className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">{t('set.unit.minutes')}</SelectItem>
            <SelectItem value="60">{t('set.unit.hours')}</SelectItem>
            <SelectItem value="1440">{t('set.unit.days')}</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={addCustom}>
          <Plus /> {t('set.custom')}
        </Button>
        <div className="ms-auto flex gap-1">
          {!usingDefaults && (
            <Button variant="ghost" size="sm" onClick={() => { setUsingDefaults(true); setList(defaults); setDirty(true) }}>
              {t('set.resetDefaults')}
            </Button>
          )}
          {list.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => { setList([]); setUsingDefaults(false); setDirty(true) }}>
              <X /> {t('set.noReminders')}
            </Button>
          )}
        </div>
      </div>
      <div className="mt-5 space-y-3 border-t pt-4 text-sm">
        {(
          [
            ['start_finish', 'set.prefStartFinish'],
            ['changes', 'set.prefChanges'],
            ['approve_only', 'set.prefApproveOnly'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="flex cursor-pointer items-center justify-between gap-4">
            <span>{t(label)}</span>
            <Switch checked={!!prefs[k]} onCheckedChange={(v) => { setPrefs((p) => ({ ...p, [k]: v })); setDirty(true) }} />
          </label>
        ))}
      </div>
      <div className="mt-5">
        <Button onClick={save} disabled={!!busy || !dirty}>
          {busy && <Loader2 className="animate-spin" />} {t('set.saveReminders')}
        </Button>
      </div>
    </SectionCard>
  )
}

function AppDefaultsCard() {
  const { data } = useAppSettings()
  if (!data) return null
  // key: reseed the form when the saved settings change
  return <AppDefaultsForm key={JSON.stringify([data.default_reminders, data.default_language, data.email_language, data.app_url, data.sender_name])} data={data} />
}

function AppDefaultsForm({ data }: { data: AppSettings }) {
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const [form, setForm] = useState({ reminders: data.default_reminders ?? [], lang: data.default_language as Lang, emailLang: data.email_language || 'he', url: data.app_url, sender: data.sender_name })
  const { run, busy } = useAction()
  const toggle = (m: number) =>
    setForm((s) => ({ ...s, reminders: s.reminders.includes(m) ? s.reminders.filter((x) => x !== m) : [...s.reminders, m].sort((a, b) => b - a) }))
  const save = async () => {
    await run('run', async () => {
      await pb.collection('app_settings').update(SETTINGS_ID, {
        default_reminders: form.reminders, default_language: form.lang, email_language: form.emailLang, app_url: form.url, sender_name: form.sender,
      })
      qc.invalidateQueries({ queryKey: ['app_settings'] })
      toast.success(t('common.saved'))
    })
  }
  return (
    <SectionCard title={<span className="flex items-center gap-2"><Settings2 className="size-4" />{t('set.appDefaults')} <span className="text-xs font-normal text-muted-foreground">{t('set.admins')}</span></span>}>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label>{t('set.defaultReminders')}</Label>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((m) => (
              <button key={m} onClick={() => toggle(m)} className={cn('rounded-full border px-3 py-1 text-xs font-semibold transition-colors', form.reminders.includes(m) ? 'border-primary bg-primary text-primary-foreground' : 'text-muted-foreground')}>
                {f.lead(m)}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['lang', 'emailLang'] as const).map(field => (
            <div className="space-y-2" key={field}>
              <Label htmlFor={field}>{t(field === 'lang' ? 'set.defaultLanguage' : 'set.emailLanguage')}</Label>
              <Select value={form[field]} onValueChange={(v) => setForm((s) => ({ ...s, [field]: v as Lang }))}>
                <SelectTrigger id={field} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="he">עברית</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ))}
          <div className="space-y-2">
            <Label htmlFor="sender">{t('set.senderName')}</Label>
            <Input id="sender" value={form.sender} onChange={(e) => setForm((s) => ({ ...s, sender: e.target.value }))} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="appurl">{t('set.appUrl')}</Label>
            <Input id="appurl" dir="ltr" value={form.url} onChange={(e) => setForm((s) => ({ ...s, url: e.target.value }))} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {t('set.tzNote')} {t('set.serverNote')}
        </p>
        <Button onClick={save} disabled={!!busy}>
          {busy && <Loader2 className="animate-spin" />} {t('common.save')}
        </Button>
      </div>
    </SectionCard>
  )
}

function SmtpTestCard({ email }: { email: string }) {
  const { t } = useI18n()
  const [status, setStatus] = useState<'pending' | 'sent' | 'disabled' | 'failed'>()
  const send = async () => {
    setStatus('pending')
    try {
      await pb.send('/api/settings/smtp-test', { method: 'POST' })
      setStatus('sent')
    } catch (error) {
      setStatus(error instanceof ClientResponseError && error.response?.code === 'smtp_disabled' ? 'disabled' : 'failed')
    }
  }
  return (
    <SectionCard title={<span className="flex items-center gap-2"><Mail className="size-4" />{t('set.smtpTitle')}</span>}>
      <p className="-mt-1 mb-4 text-sm text-muted-foreground">
        {t('set.smtpText')} <bdi>{email}</bdi>
      </p>
      <Button variant="outline" onClick={send} disabled={status === 'pending'}>
        {status === 'pending' && <Loader2 className="animate-spin" />} {t('set.smtpButton')}
      </Button>
      <div role="status" className="text-sm text-muted-foreground">
        {status && <p className="mt-3">{t(`set.smtp.${status}`)}</p>}
      </div>
    </SectionCard>
  )
}

function SeveritiesCard() {
  const { t } = useI18n()
  const qc = useQueryClient()
  const { data = [] } = useSeverities()
  const refresh = () => qc.invalidateQueries({ queryKey: ['severities'] })

  const patch = async (s: Severity, data: Partial<Severity>) => {
    try {
      await pb.collection('severities').update(s.id, data)
      refresh()
    } catch (e) {
      toast.error(errorText(e, t('common.error')))
    }
  }
  // Swap order with a neighbour (list is sorted by order, highest first).
  const move = async (i: number, dir: -1 | 1) => {
    const a = data[i]
    const b = data[i + dir]
    if (!a || !b) return
    await Promise.all([pb.collection('severities').update(a.id, { order: b.order }), pb.collection('severities').update(b.id, { order: a.order })])
    refresh()
  }
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const add = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setSaving(true)
    try {
      await pb.collection('severities').create({
        name_en: String(fields.get('name_en')).trim(),
        name_he: String(fields.get('name_he')).trim(),
        color: fields.get('color'),
        order: Math.min(...data.map((s) => s.order), 100) - 10,
      })
      setAdding(false)
      await refresh()
    } catch (e) {
      toast.error(errorText(e, t('common.error')))
    } finally {
      setSaving(false)
    }
  }
  const remove = async (s: Severity) => {
    try {
      await pb.collection('severities').delete(s.id)
      refresh()
    } catch {
      toast.error(t('set.sevInUse'))
    }
  }

  return (
    <SectionCard title={<span className="flex items-center gap-2"><SlidersHorizontal className="size-4" />{t('set.severities')} <span className="text-xs font-normal text-muted-foreground">{t('set.admins')}</span></span>}>
      <p className="-mt-1 mb-3 text-xs text-muted-foreground">{t('set.sevOrder')}</p>
      <div className="mb-1 hidden grid-cols-[auto_44px_1fr_1fr_auto] gap-2 px-1 text-xs font-semibold text-muted-foreground sm:grid">
        <span className="w-14" />
        <span>{t('set.sevColor')}</span>
        <span>{t('set.sevNameEn')}</span>
        <span>{t('set.sevNameHe')}</span>
        <span className="w-9" />
      </div>
      <div className="space-y-2">
        <AnimatePresence initial={false}>
          {data.map((s, i) => (
            <motion.div key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_44px_1fr_1fr_auto] items-center gap-2">
              <span className="flex w-14">
                <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="↑">
                  <ArrowUp />
                </Button>
                <Button variant="ghost" size="icon-sm" disabled={i === data.length - 1} onClick={() => move(i, 1)} aria-label="↓">
                  <ArrowDown />
                </Button>
              </span>
              <input aria-label={t('set.sevColor')} type="color" defaultValue={s.color} onBlur={(e) => e.target.value !== s.color && patch(s, { color: e.target.value })} className="h-11 w-11 cursor-pointer rounded-xl border border-input shadow-xs bg-card p-1" />
              <Input aria-label={t('set.sevNameEn')} placeholder={t('set.sevNameEn')} maxLength={60} className="max-sm:col-span-full max-sm:order-last" defaultValue={s.name_en} dir="ltr" onBlur={(e) => e.target.value.trim() && e.target.value !== s.name_en && patch(s, { name_en: e.target.value.trim() })} />
              <Input aria-label={t('set.sevNameHe')} placeholder={t('set.sevNameHe')} maxLength={60} className="max-sm:col-span-full max-sm:order-last" defaultValue={s.name_he} dir="rtl" onBlur={(e) => e.target.value !== s.name_he && patch(s, { name_he: e.target.value.trim() })} />
              <Button variant="ghost" size="icon" onClick={() => remove(s)} aria-label={t('common.delete')}>
                <Trash2 />
              </Button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {adding ? (
        <form onSubmit={add} className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-[auto_1fr_1fr]">
          <label className="grid gap-2 text-sm">{t('set.sevColor')}
            <input name="color" type="color" defaultValue="#78716c" className="size-11 cursor-pointer rounded-xl border bg-card p-1" />
          </label>
          <label className="grid gap-2 text-sm">{t('set.sevNameEn')}
            <Input autoFocus required pattern=".*\S.*" maxLength={60} name="name_en" dir="ltr" />
          </label>
          <label className="grid gap-2 text-sm">{t('set.sevNameHe')}
            <Input maxLength={60} name="name_he" dir="rtl" />
          </label>
          <div className="flex justify-end gap-2 sm:col-span-full">
            <Button type="button" variant="ghost" disabled={saving} onClick={() => setAdding(false)}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={saving}>{t('common.save')}</Button>
          </div>
        </form>
      ) : (
        <Button variant="outline" className="mt-3 rounded-full" onClick={() => setAdding(true)}>
          <Plus /> {t('set.addLevel')}
        </Button>
      )}
    </SectionCard>
  )
}

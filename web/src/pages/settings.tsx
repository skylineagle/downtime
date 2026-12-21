import { textButton, iconButton, segmentedControl, segmentedIndicator, fieldGroup, pageHeading, buttonRow } from '@/components/ui/control-styles'
import { Input, Select } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field-error'
import { SlidingIndicator } from '@/components/ui/sliding-indicator'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { ClientResponseError } from 'pocketbase'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { errorText } from '@/components/bits'
import { Chip } from '@/components/chip'
import { ChipList } from '@/components/chip-list'
import { isAdmin, setPassword, updateMe, useUser } from '@/lib/auth'
import { useFormat, useI18n, type MessageKey } from '@/lib/i18n'
import { crossFade } from '@/lib/cross-fade'
import { easeEnter } from '@/lib/motion'
import { shake } from '@/lib/shake'
import { firstName } from '@/lib/names'
import { pb, SETTINGS_ID, type AppSettings, type Lang, type Severity } from '@/lib/pb'
import { useAction, useAppSettings, useSeverities } from '@/lib/queries'

const PRESETS = [10080, 2880, 1440, 480, 180, 60, 30, 10]
type Tab = 'reminders' | 'language' | 'password' | 'defaults' | 'smtp' | 'severity'

export default function SettingsPage() {
  const user = useUser()
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const welcome = params.get('welcome') === '1'
  const admin = !!user && isAdmin(user)
  const tabs: [Tab, MessageKey][] = [
    ['reminders', 'set.reminderNav'], ['language', 'set.language'], ['password', 'set.password'],
    ...(admin ? [['defaults', 'set.appDefaults'], ['smtp', 'set.smtpTitle'], ['severity', 'set.severities']] as [Tab, MessageKey][] : []),
  ]
  const asked = params.get('tab') as Tab | null
  const tab: Tab = tabs.some(([k]) => k === asked) ? asked! : welcome ? 'password' : 'reminders'
  const go = (k: Tab) => setParams((p) => { p.set('tab', k); return p }, { replace: true })

  return (
    <div className="page settings">
      <header className={pageHeading}>
        <h1>{welcome ? t('set.welcome', { name: firstName(user?.name) }) : t('set.title')}</h1>
        {welcome && <p className="muted text-(--mute)">{t('set.welcomeText')}</p>}
      </header>
      <div className="setgrid grid grid-cols-[11.25rem_1fr] gap-12 [@media(max-width:43.75em)]:grid-cols-[1fr] [@media(max-width:43.75em)]:gap-5">
        <nav className="subnav relative isolate flex flex-col gap-[2px] [&_button]:text-start [&_button]:py-[0.4375rem] [&_button]:px-3
          [&_button]:rounded-(--r) [&_button]:text-(--mute) [&_button]:text-[0.9375rem] [&_button:hover]:text-(--ink)
          [&_button]:[transition:color_0.15s,transform_0.12s_var(--ease-enter)] [&_button:active]:[transform:scale(0.98)]
          [&_button.on]:text-(--ink) [&_button.on]:font-[500]
          [@media(max-width:43.75em)]:flex-row [@media(max-width:43.75em)]:overflow-x-auto
          [@media(max-width:43.75em)]:[scrollbar-width:none] [@media(max-width:43.75em)]:[margin-inline:-1.125rem]
          [@media(max-width:43.75em)]:px-[0.875rem] [@media(max-width:43.75em)]:[border-bottom:1px_solid_var(--line)]
          [@media(max-width:43.75em)]:[&_button]:whitespace-nowrap [@media(max-width:43.75em)]:[&_button]:rounded-[0]
          [@media(max-width:43.75em)]:[&_button]:[border-bottom:2px_solid_transparent]
          [@media(max-width:43.75em)]:[&_button]:py-2 [@media(max-width:43.75em)]:[&_button]:px-2.5" aria-label={t('set.title')}>
          {tabs.map(([k, l]) => (
            <button key={k} type="button" className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{t(l)}</button>
          ))}
          <SlidingIndicator active={tab} className="bg-(--soft) rounded-(--r) [@media(max-width:43.75em)]:bg-transparent
            [@media(max-width:43.75em)]:rounded-none [@media(max-width:43.75em)]:[border-bottom:2px_solid_var(--ink)]" />
        </nav>
        <section key={tab} className="setbody [animation:dt-fade_0.18s_ease-out] max-w-[32.5rem] min-w-0 [&_h2]:[font:var(--h2)] [&_h2]:mb-1 [&>.muted]:mb-5.5">
          {tab === 'reminders' && <Reminders />}
          {tab === 'language' && <Language />}
          {tab === 'password' && <Password />}
          {tab === 'defaults' && <Defaults />}
          {tab === 'smtp' && <Smtp email={user?.email ?? ''} />}
          {tab === 'severity' && <Severities />}
        </section>
      </div>
    </div>
  )
}

function Password() {
  const user = useUser()
  const { t } = useI18n()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const { run, busy } = useAction()
  const fail = (message: string, field: string) => {
    setErr(message)
    shake(document.getElementById(field))
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) return fail(t('set.pwShort'), 'pw1')
    if (pw !== pw2) return fail(t('set.pwMismatch'), 'pw2')
    setErr('')
    void run('pw', async () => {
      await setPassword(pw)
      setPw('')
      setPw2('')
    }, t('set.pwSaved'))
  }
  return (
    <form onSubmit={save} noValidate>
      <h2>{t(user?.password_set ? 'set.passwordChange' : 'set.password')}</h2>
      <p className="muted text-(--mute)">{t('set.passwordText')}</p>
      <div className={`${fieldGroup} ${err ? 'bad' : ''}`}>
        <label htmlFor="pw1">{t('set.newPassword')}</label>
        <Input id="pw1" type="password" autoComplete="new-password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!err || undefined} />
      </div>
      <div className={`${fieldGroup} ${err ? 'bad' : ''}`}>
        <label htmlFor="pw2">{t('set.repeat')}</label>
        <Input id="pw2" type="password" autoComplete="new-password" dir="ltr" value={pw2} onChange={(e) => setPw2(e.target.value)} aria-invalid={!!err || undefined} aria-describedby={err ? 'pwerr' : undefined} />
      </div>
      {err && <FieldError id="pwerr">{err}</FieldError>}
      <Button variant="default" busy={!!busy} disabled={!pw}>{t('common.save')}</Button>
    </form>
  )
}

function Language() {
  const { t, lang, setLang } = useI18n()
  const choose = (l: Lang) => {
    crossFade(() => setLang(l))
    updateMe({ language: l }).catch(() => {})
  }
  return (
    <>
      <h2>{t('set.language')}</h2>
      <p className="muted text-(--mute)">{t('set.languageText')}</p>
      <div className={`${segmentedControl} big [.seg&_button]:py-2 [.seg&_button]:px-5 [.seg&_button]:text-[0.96875rem]`} role="group" aria-label={t('set.language')}>
        {(['en', 'he'] as const).map((l) => (
          <button key={l} type="button" lang={l} aria-pressed={lang === l} className={lang === l ? 'on' : ''} onClick={() => choose(l)}>
            {l === 'en' ? 'English' : 'עברית'}
          </button>
        ))}
        <SlidingIndicator active={lang} className={segmentedIndicator} />
      </div>
    </>
  )
}

function Reminders() {
  const { data: app, isPending } = useAppSettings()
  if (isPending) return null
  return <RemindersForm defaults={app?.default_reminders ?? [1440, 180, 30]} />
}

/** A list of reminder offsets (minutes) with add and remove. */
function OffsetChips({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const { t } = useI18n()
  const f = useFormat()
  const [adding, setAdding] = useState(false)
  const [amount, setAmount] = useState('30')
  const [unit, setUnit] = useState<'1' | '60' | '1440'>('1')
  const add = () => {
    const n = Math.round(Number(amount) * Number(unit))
    if (n >= 1 && !value.includes(n)) onChange([...value, n].sort((a, b) => b - a))
    setAdding(false)
  }
  const unused = PRESETS.filter((m) => !value.includes(m))
  return (
    <>
      <ChipList trailing={!value.length && <span className="muted text-(--mute)">{t('set.noReminders')}</span>}>
        {value.map((m) => (
          <Chip key={m} removeLabel={`${t('common.remove')} ${f.lead(m)}`} onRemove={() => onChange(value.filter((x) => x !== m))}>
            {f.lead(m)}
          </Chip>
        ))}
      </ChipList>
      {adding ? (
        <div className="remadd [animation:dt-enter_var(--t-page)_var(--ease-enter)] flex gap-2 items-center mt-3 flex-wrap [&_input]:w-[6em] [&_select]:w-auto">
          <Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="#" autoFocus
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
          <Select value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} aria-label={t('set.unit.minutes')}>
            <option value="1">{t('set.unit.minutes')}</option>
            <option value="60">{t('set.unit.hours')}</option>
            <option value="1440">{t('set.unit.days')}</option>
          </Select>
          <span className="muted text-(--mute)">{t('x.before')}</span>
          <Button type="button" onClick={add}>{t('common.add')}</Button>
          <Button type="button" variant="ghost" onClick={() => setAdding(false)}>{t('common.cancel')}</Button>
        </div>
      ) : (
        <p className={`${buttonRow} tight [.btns&]:mt-3`}>
          <Button type="button" size="sm" onClick={() => setAdding(true)}>+ {t('x.addReminder')}</Button>
          {unused.slice(0, 3).map((m) => (
            <button key={m} type="button" className="pill inline-flex items-center gap-1.5 border border-(--line2) rounded-(--pill) py-1 px-3 text-[0.875rem]
              bg-(--panel) min-h-8 [transition:background_0.15s,_border-color_0.15s,_color_0.15s,_transform_0.12s_var(--ease-enter)] active:[transform:scale(0.97)] hover:border-(--mute)
              [&.on]:bg-(--ink) [&.on]:text-(--bg) [&.on]:border-(--ink)" onClick={() => onChange([...value, m].sort((a, b) => b - a))}>+ {f.lead(m)}</button>
          ))}
        </p>
      )}
    </>
  )
}

function RemindersForm({ defaults }: { defaults: number[] }) {
  const user = useUser()
  const { t } = useI18n()
  const personal = Array.isArray(user?.reminder_offsets) ? user!.reminder_offsets : null
  const [list, setList] = useState<number[]>(personal ?? defaults)
  const [usingDefaults, setUsingDefaults] = useState(personal === null)
  const [prefs, setPrefs] = useState({ start_finish: true, changes: true, approve_only: false, ...(user?.email_prefs ?? {}) })
  const { run, busy } = useAction()
  const save = () => run('rem', () => updateMe({ reminder_offsets: usingDefaults ? null : list, email_prefs: prefs }), t('common.saved'))
  return (
    <>
      <h2>{t('set.reminders')}</h2>
      <p className="muted text-(--mute)">{t('set.remindersText')}</p>
      <OffsetChips value={list} onChange={(v) => { setList(v); setUsingDefaults(false) }} />
      <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0">
        {usingDefaults ? t('set.usingDefaults') : (
          <button type="button" className={`${textButton} sm`} onClick={() => { setList(defaults); setUsingDefaults(true) }}>{t('set.resetDefaults')}</button>
        )}
      </p>
      <h3 className="sub-h [font:600_0.9375rem/1.4_var(--sans)] [margin:1.75rem_0_0.25rem]">{t('x.emailsAbout')}</h3>
      <div className="checks grid gap-3 [margin:0.75rem_0_1.5rem]">
        {([['start_finish', 'set.prefStartFinish'], ['changes', 'set.prefChanges'], ['approve_only', 'set.prefApproveOnly']] as const).map(([k, label]) => (
          <label key={k} className="check flex gap-2.5 items-start cursor-pointer [&_input]:mt-[0.3125rem] [&_input]:flex-none">
            <Input type="checkbox" checked={!!prefs[k]} onChange={(e) => setPrefs((p) => ({ ...p, [k]: e.target.checked }))} />
            <span>{t(label)}</span>
          </label>
        ))}
      </div>
      <Button type="button" variant="default" busy={!!busy} onClick={save}>{t('set.saveReminders')}</Button>
    </>
  )
}

function Defaults() {
  const { data } = useAppSettings()
  if (!data) return null
  // key: reseed the form when the saved settings change
  return <DefaultsForm key={JSON.stringify([data.default_reminders, data.default_language, data.email_language, data.app_url, data.sender_name, data.user_requests])} data={data} />
}

function DefaultsForm({ data }: { data: AppSettings }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [form, setForm] = useState({ reminders: data.default_reminders ?? [], lang: data.default_language as Lang, emailLang: data.email_language || 'he', url: data.app_url, sender: data.sender_name, userRequests: data.user_requests })
  const { run, busy } = useAction()
  const save = (e: FormEvent) => {
    e.preventDefault()
    void run('def', async () => {
      await pb.collection('app_settings').update(SETTINGS_ID, {
        default_reminders: form.reminders, default_language: form.lang, email_language: form.emailLang, app_url: form.url, sender_name: form.sender, user_requests: form.userRequests,
      })
      await qc.invalidateQueries({ queryKey: ['app_settings'] })
    }, t('common.saved'))
  }
  return (
    <form onSubmit={save}>
      <h2>{t('set.appDefaults')} <small className="muted text-(--mute)">{t('set.admins')}</small></h2>
      <label className="check mt-4 mb-6 flex gap-2.5 items-start cursor-pointer [&_input]:mt-[0.3125rem] [&_input]:flex-none">
        <Input type="checkbox" checked={form.userRequests} aria-describedby="user-requests-hint" onChange={(e) => setForm((s) => ({ ...s, userRequests: e.target.checked }))} />
        <span>
          {t('set.userRequests')}
          <small id="user-requests-hint" className="block text-[0.875rem] text-(--mute)">{t('set.userRequestsHint')}</small>
        </span>
      </label>
      <div className={fieldGroup}>
        <span>{t('set.defaultReminders')}</span>
        <OffsetChips value={form.reminders} onChange={(v) => setForm((s) => ({ ...s, reminders: v }))} />
      </div>
      {(['emailLang', 'lang'] as const).map((field) => (
        <div className={fieldGroup} key={field}>
          <label htmlFor={field}>{t(field === 'lang' ? 'set.defaultLanguage' : 'set.emailLanguage')}</label>
          <Select id={field} value={form[field]} onChange={(e) => setForm((s) => ({ ...s, [field]: e.target.value as Lang }))}>
            <option value="en">English</option>
            <option value="he">עברית</option>
          </Select>
        </div>
      ))}
      <div className={fieldGroup}>
        <label htmlFor="appurl">{t('set.appUrl')}</label>
        <Input id="appurl" dir="ltr" value={form.url} onChange={(e) => setForm((s) => ({ ...s, url: e.target.value }))} />
      </div>
      <div className={fieldGroup}>
        <label htmlFor="sender">{t('set.senderName')}</label>
        <Input id="sender" value={form.sender} onChange={(e) => setForm((s) => ({ ...s, sender: e.target.value }))} />
      </div>
      <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0">{t('set.tzNote')} {t('set.serverNote')}</p>
      <p className={buttonRow}><Button variant="default" busy={!!busy}>{t('common.save')}</Button></p>
    </form>
  )
}

function Smtp({ email }: { email: string }) {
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
    <>
      <h2>{t('set.smtpTitle')}</h2>
      <p className="muted text-(--mute)">{t('set.smtpText')} <b dir="ltr">{email}</b></p>
      <Button type="button" onClick={send} busy={status === 'pending'}>{t('set.smtpButton')}</Button>
      <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0" role="status">{status && <span key={status} className="inline-block [animation:dt-enter_var(--t-page)_var(--ease-enter)]">{t(`set.smtp.${status}`)}</span>}</p>
    </>
  )
}

function Severities() {
  const { t } = useI18n()
  const qc = useQueryClient()
  const { data = [] } = useSeverities()
  const [msg, setMsg] = useState('')
  const refresh = () => qc.invalidateQueries({ queryKey: ['severities'] })
  const attempt = async (fn: () => Promise<unknown>, fail?: string) => {
    setMsg('')
    try {
      await fn()
      await refresh()
      return true
    } catch (e) {
      const m = fail ?? errorText(e, t('common.error'))
      setMsg(m)
      toast.error(m)
      return false
    }
  }
  const patch = async (s: Severity, body: Partial<Severity>) => {
    if (await attempt(() => pb.collection('severities').update(s.id, body))) toast.success(t('common.saved'))
  }
  // Swap order with a neighbour (list is sorted most severe first).
  const move = (i: number, dir: -1 | 1) => {
    const a = data[i]
    const b = data[i + dir]
    if (a && b) void attempt(() => Promise.all([pb.collection('severities').update(a.id, { order: b.order }), pb.collection('severities').update(b.id, { order: a.order })]))
  }
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setSaving(true)
    await attempt(() => pb.collection('severities').create({
      name_en: String(f.get('name_en')).trim(), name_he: String(f.get('name_he')).trim(), color: f.get('color'),
      order: Math.min(...data.map((s) => s.order), 100) - 10,
    }))
    setSaving(false)
    setAdding(false)
  }
  const order = data.map((s) => s.id).join()
  const remove = (s: Severity) => attempt(() => pb.collection('severities').delete(s.id), t('set.sevInUse'))

  return (
    <>
      <h2>{t('set.severities')} <small className="muted text-(--mute)">{t('set.admins')}</small></h2>
      <p className="muted text-(--mute)">{t('set.sevOrder')}</p>
      <ol className="sevs relative [border-top:1px_solid_var(--line)] [&>li]:grid [&>li]:grid-cols-[auto_auto_1fr_1fr_auto] [&>li]:gap-2
        [&>li]:items-center [&>li]:py-2 [&>li]:px-0 [&>li]:[border-bottom:1px_solid_var(--line)]
        [@media(max-width:43.75em)]:[&>li]:grid-cols-[auto_auto_1fr_auto]
        [@media(max-width:43.75em)]:[&>li_input[dir=rtl]]:[grid-column:3]">
        <AnimatePresence initial={false} mode="popLayout">
        {data.map((s, i) => (
          <motion.li key={s.id} layout="position" layoutDependency={order} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.14 } }} transition={{ duration: 0.25, ease: easeEnter }}>
            <span className="flex">
              <button type="button" className={iconButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`↑ ${s.name_en}`}>↑</button>
              <button type="button" className={iconButton} disabled={i === data.length - 1} onClick={() => move(i, 1)} aria-label={`↓ ${s.name_en}`}>↓</button>
            </span>
            <label className="swatch w-8.5 h-8.5 rounded-(--r) bg-(--c) relative overflow-hidden cursor-pointer border border-(--line) [transition:background_0.2s,transform_0.12s_var(--ease-enter)] active:[transform:scale(0.94)]
              flex-none [&_input]:opacity-[0] [&_input]:absolute [&_input]:inset-0 [&_input]:cursor-pointer [&_input]:w-full
              [&_input]:h-full" style={{ '--c': s.color } as React.CSSProperties}>
              <span className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{t('set.sevColor')}</span>
              <Input type="color" defaultValue={s.color} onBlur={(e) => e.target.value !== s.color && patch(s, { color: e.target.value })} />
            </label>
            <Input aria-label={t('set.sevNameEn')} placeholder={t('set.sevNameEn')} maxLength={60} defaultValue={s.name_en} dir="ltr"
              onBlur={(e) => e.target.value.trim() && e.target.value !== s.name_en && patch(s, { name_en: e.target.value.trim() })} />
            <Input aria-label={t('set.sevNameHe')} placeholder={t('set.sevNameHe')} maxLength={60} defaultValue={s.name_he} dir="rtl"
              onBlur={(e) => e.target.value !== s.name_he && patch(s, { name_he: e.target.value.trim() })} />
            <button type="button" className={`${iconButton} sev-del [@media(max-width:43.75em)]:[.sevs>li_&]:[grid-row:1] [@media(max-width:43.75em)]:[.sevs>li_&]:[grid-column:4]`} onClick={() => remove(s)} aria-label={`${t('common.delete')} ${s.name_en}`}>×</button>
          </motion.li>
        ))}
        </AnimatePresence>
      </ol>
      <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0" role="status">{msg && <span key={msg} className="inline-block [animation:dt-enter_var(--t-page)_var(--ease-enter)]">{msg}</span>}</p>
      {adding ? (
        <form className="sevs-add [animation:dt-enter_var(--t-page)_var(--ease-enter)] grid grid-cols-[auto_1fr_1fr] gap-2 items-center py-3 px-0 [&_.btns]:[grid-column:1_/_-1] [&_.btns]:m-0" onSubmit={add}>
          <label className="swatch w-8.5 h-8.5 rounded-(--r) bg-(--c) relative overflow-hidden cursor-pointer border border-(--line)
            flex-none [&_input]:opacity-[0] [&_input]:absolute [&_input]:inset-0 [&_input]:cursor-pointer [&_input]:w-full
            [&_input]:h-full" style={{ '--c': '#78716c' } as React.CSSProperties}>
            <span className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{t('set.sevColor')}</span>
            <Input type="color" name="color" defaultValue="#78716c"
              onChange={(e) => e.currentTarget.parentElement!.style.setProperty('--c', e.target.value)} />
          </label>
          <Input name="name_en" aria-label={t('set.sevNameEn')} placeholder={t('set.sevNameEn')} dir="ltr" maxLength={60} required pattern=".*\S.*" autoFocus />
          <Input name="name_he" aria-label={t('set.sevNameHe')} placeholder={t('set.sevNameHe')} dir="rtl" maxLength={60} />
          <span className={`${buttonRow} tight [.btns&]:mt-3`}>
            <Button variant="default" size="sm" busy={saving}>{t('common.save')}</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>{t('common.cancel')}</Button>
          </span>
        </form>
      ) : (
        <motion.p layout="position" layoutDependency={order} transition={{ duration: 0.25, ease: easeEnter }} className={buttonRow}>
          <Button type="button" size="sm" onClick={() => setAdding(true)}>+ {t('set.addLevel')}</Button>
        </motion.p>
      )}
    </>
  )
}

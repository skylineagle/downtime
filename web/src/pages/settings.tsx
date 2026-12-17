import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { ClientResponseError } from 'pocketbase'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { errorText } from '@/components/bits'
import { isAdmin, setPassword, updateMe, useUser } from '@/lib/auth'
import { useFormat, useI18n, type MessageKey } from '@/lib/i18n'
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
      <header className="pagehead">
        <h1>{welcome ? t('set.welcome', { name: user?.name?.split(' ')[0] ?? '' }) : t('set.title')}</h1>
        {welcome && <p className="muted">{t('set.welcomeText')}</p>}
      </header>
      <div className="setgrid">
        <nav className="subnav" aria-label={t('set.title')}>
          {tabs.map(([k, l]) => (
            <button key={k} type="button" className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>{t(l)}</button>
          ))}
        </nav>
        <section className="setbody">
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
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) return setErr(t('set.pwShort'))
    if (pw !== pw2) return setErr(t('set.pwMismatch'))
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
      <p className="muted">{t('set.passwordText')}</p>
      <div className={`f ${err ? 'bad' : ''}`}>
        <label htmlFor="pw1">{t('set.newPassword')}</label>
        <input id="pw1" type="password" autoComplete="new-password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!err || undefined} />
      </div>
      <div className={`f ${err ? 'bad' : ''}`}>
        <label htmlFor="pw2">{t('set.repeat')}</label>
        <input id="pw2" type="password" autoComplete="new-password" dir="ltr" value={pw2} onChange={(e) => setPw2(e.target.value)} aria-invalid={!!err || undefined} aria-describedby={err ? 'pwerr' : undefined} />
      </div>
      {err && <p className="ferr" id="pwerr" role="alert">{err}</p>}
      <button className="btn primary" disabled={!!busy || !pw}>{t('common.save')}</button>
    </form>
  )
}

function Language() {
  const { t, lang, setLang } = useI18n()
  const choose = (l: Lang) => {
    setLang(l)
    updateMe({ language: l }).catch(() => {})
  }
  return (
    <>
      <h2>{t('set.language')}</h2>
      <p className="muted">{t('set.languageText')}</p>
      <div className="seg big" role="group" aria-label={t('set.language')}>
        {(['en', 'he'] as const).map((l) => (
          <button key={l} type="button" lang={l} aria-pressed={lang === l} className={lang === l ? 'on' : ''} onClick={() => choose(l)}>
            {l === 'en' ? 'English' : 'עברית'}
          </button>
        ))}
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
      <ul className="chips rems">
        {value.length ? value.map((m) => (
          <li key={m} className="chip">
            {f.lead(m)}
            <button type="button" className="x" aria-label={`${t('common.remove')} ${f.lead(m)}`} onClick={() => onChange(value.filter((x) => x !== m))}>×</button>
          </li>
        )) : <li className="muted">{t('set.noReminders')}</li>}
      </ul>
      {adding ? (
        <div className="remadd">
          <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="#" autoFocus
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
          <select value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} aria-label={t('set.unit.minutes')}>
            <option value="1">{t('set.unit.minutes')}</option>
            <option value="60">{t('set.unit.hours')}</option>
            <option value="1440">{t('set.unit.days')}</option>
          </select>
          <span className="muted">{t('x.before')}</span>
          <button type="button" className="btn" onClick={add}>{t('common.add')}</button>
          <button type="button" className="btn ghost" onClick={() => setAdding(false)}>{t('common.cancel')}</button>
        </div>
      ) : (
        <p className="btns tight">
          <button type="button" className="btn sm" onClick={() => setAdding(true)}>+ {t('x.addReminder')}</button>
          {unused.slice(0, 3).map((m) => (
            <button key={m} type="button" className="pill" onClick={() => onChange([...value, m].sort((a, b) => b - a))}>+ {f.lead(m)}</button>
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
      <p className="muted">{t('set.remindersText')}</p>
      <OffsetChips value={list} onChange={(v) => { setList(v); setUsingDefaults(false) }} />
      <p className="hint">
        {usingDefaults ? t('set.usingDefaults') : (
          <button type="button" className="link sm" onClick={() => { setList(defaults); setUsingDefaults(true) }}>{t('set.resetDefaults')}</button>
        )}
      </p>
      <h3 className="sub-h">{t('x.emailsAbout')}</h3>
      <div className="checks">
        {([['start_finish', 'set.prefStartFinish'], ['changes', 'set.prefChanges'], ['approve_only', 'set.prefApproveOnly']] as const).map(([k, label]) => (
          <label key={k} className="check">
            <input type="checkbox" checked={!!prefs[k]} onChange={(e) => setPrefs((p) => ({ ...p, [k]: e.target.checked }))} />
            <span>{t(label)}</span>
          </label>
        ))}
      </div>
      <button type="button" className="btn primary" disabled={!!busy} onClick={save}>{t('set.saveReminders')}</button>
    </>
  )
}

function Defaults() {
  const { data } = useAppSettings()
  if (!data) return null
  // key: reseed the form when the saved settings change
  return <DefaultsForm key={JSON.stringify([data.default_reminders, data.default_language, data.email_language, data.app_url, data.sender_name])} data={data} />
}

function DefaultsForm({ data }: { data: AppSettings }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [form, setForm] = useState({ reminders: data.default_reminders ?? [], lang: data.default_language as Lang, emailLang: data.email_language || 'he', url: data.app_url, sender: data.sender_name })
  const { run, busy } = useAction()
  const save = (e: FormEvent) => {
    e.preventDefault()
    void run('def', async () => {
      await pb.collection('app_settings').update(SETTINGS_ID, {
        default_reminders: form.reminders, default_language: form.lang, email_language: form.emailLang, app_url: form.url, sender_name: form.sender,
      })
      await qc.invalidateQueries({ queryKey: ['app_settings'] })
    }, t('common.saved'))
  }
  return (
    <form onSubmit={save}>
      <h2>{t('set.appDefaults')} <small className="muted">{t('set.admins')}</small></h2>
      <div className="f">
        <span>{t('set.defaultReminders')}</span>
        <OffsetChips value={form.reminders} onChange={(v) => setForm((s) => ({ ...s, reminders: v }))} />
      </div>
      {(['emailLang', 'lang'] as const).map((field) => (
        <div className="f" key={field}>
          <label htmlFor={field}>{t(field === 'lang' ? 'set.defaultLanguage' : 'set.emailLanguage')}</label>
          <select id={field} value={form[field]} onChange={(e) => setForm((s) => ({ ...s, [field]: e.target.value as Lang }))}>
            <option value="en">English</option>
            <option value="he">עברית</option>
          </select>
        </div>
      ))}
      <div className="f">
        <label htmlFor="appurl">{t('set.appUrl')}</label>
        <input id="appurl" dir="ltr" value={form.url} onChange={(e) => setForm((s) => ({ ...s, url: e.target.value }))} />
      </div>
      <div className="f">
        <label htmlFor="sender">{t('set.senderName')}</label>
        <input id="sender" value={form.sender} onChange={(e) => setForm((s) => ({ ...s, sender: e.target.value }))} />
      </div>
      <p className="hint">{t('set.tzNote')} {t('set.serverNote')}</p>
      <p className="btns"><button className="btn primary" disabled={!!busy}>{t('common.save')}</button></p>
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
      <p className="muted">{t('set.smtpText')} <b dir="ltr">{email}</b></p>
      <button type="button" className="btn" onClick={send} disabled={status === 'pending'}>{t('set.smtpButton')}</button>
      <p className="hint" role="status">{status && t(`set.smtp.${status}`)}</p>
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
    } catch (e) {
      const m = fail ?? errorText(e, t('common.error'))
      setMsg(m)
      toast.error(m)
    }
  }
  const patch = (s: Severity, body: Partial<Severity>) => attempt(() => pb.collection('severities').update(s.id, body))
  // Swap order with a neighbour (list is sorted most severe first).
  const move = (i: number, dir: -1 | 1) => {
    const a = data[i]
    const b = data[i + dir]
    if (a && b) void attempt(() => Promise.all([pb.collection('severities').update(a.id, { order: b.order }), pb.collection('severities').update(b.id, { order: a.order })]))
  }
  const [adding, setAdding] = useState(false)
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    await attempt(() => pb.collection('severities').create({
      name_en: String(f.get('name_en')).trim(), name_he: String(f.get('name_he')).trim(), color: f.get('color'),
      order: Math.min(...data.map((s) => s.order), 100) - 10,
    }))
    setAdding(false)
  }
  const remove = (s: Severity) => attempt(() => pb.collection('severities').delete(s.id), t('set.sevInUse'))

  return (
    <>
      <h2>{t('set.severities')} <small className="muted">{t('set.admins')}</small></h2>
      <p className="muted">{t('set.sevOrder')}</p>
      <ol className="sevs">
        {data.map((s, i) => (
          <li key={s.id}>
            <span className="ord">
              <button type="button" className="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`↑ ${s.name_en}`}>↑</button>
              <button type="button" className="icon" disabled={i === data.length - 1} onClick={() => move(i, 1)} aria-label={`↓ ${s.name_en}`}>↓</button>
            </span>
            <label className="swatch" style={{ '--c': s.color } as React.CSSProperties}>
              <span className="sr">{t('set.sevColor')}</span>
              <input type="color" defaultValue={s.color} onBlur={(e) => e.target.value !== s.color && patch(s, { color: e.target.value })} />
            </label>
            <input aria-label={t('set.sevNameEn')} placeholder={t('set.sevNameEn')} maxLength={60} defaultValue={s.name_en} dir="ltr"
              onBlur={(e) => e.target.value.trim() && e.target.value !== s.name_en && patch(s, { name_en: e.target.value.trim() })} />
            <input aria-label={t('set.sevNameHe')} placeholder={t('set.sevNameHe')} maxLength={60} defaultValue={s.name_he} dir="rtl"
              onBlur={(e) => e.target.value !== s.name_he && patch(s, { name_he: e.target.value.trim() })} />
            <button type="button" className="icon sev-del" onClick={() => remove(s)} aria-label={`${t('common.delete')} ${s.name_en}`}>×</button>
          </li>
        ))}
      </ol>
      <p className="hint" role="status">{msg}</p>
      {adding ? (
        <form className="sevs-add" onSubmit={add}>
          <label className="swatch" style={{ '--c': '#78716c' } as React.CSSProperties}>
            <span className="sr">{t('set.sevColor')}</span>
            <input type="color" name="color" defaultValue="#78716c"
              onChange={(e) => e.currentTarget.parentElement!.style.setProperty('--c', e.target.value)} />
          </label>
          <input name="name_en" aria-label={t('set.sevNameEn')} placeholder={t('set.sevNameEn')} dir="ltr" maxLength={60} required pattern=".*\S.*" autoFocus />
          <input name="name_he" aria-label={t('set.sevNameHe')} placeholder={t('set.sevNameHe')} dir="rtl" maxLength={60} />
          <span className="btns tight">
            <button className="btn primary sm">{t('common.save')}</button>
            <button type="button" className="btn ghost sm" onClick={() => setAdding(false)}>{t('common.cancel')}</button>
          </span>
        </form>
      ) : (
        <p className="btns"><button type="button" className="btn sm" onClick={() => setAdding(true)}>+ {t('set.addLevel')}</button></p>
      )}
    </>
  )
}

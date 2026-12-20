import { textButton, fieldGroup, noticeStyles, buttonRow } from '@/components/ui/control-styles'
import { Textarea } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientResponseError } from 'pocketbase'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { LanguageButton, Logo } from '@/components/app-shell'
import { DrawnCheck } from '@/components/ui/drawn-check'
import { BigList, LoadError, MoreText, Quote, SevDot, Skel } from '@/components/bits'
import { I18nProvider, storedLang, useFormat, useI18n } from '@/lib/i18n'
import { firstName } from '@/lib/names'
import { useNow } from '@/hooks/use-now'
import { pb, type Lang, type Status } from '@/lib/pb'
import { useAction } from '@/lib/queries'

interface ApprovalView {
  state: 'pending' | 'approved' | 'rejected' | ''
  kind: 'approve' | 'inform'
  reason: string
  person: string
  by: string
  language: Lang
  downtime: {
    name: string; start: string; end: string; status: Status; purpose: string; meaning: string
    rollback_minutes: number; contact: { name: string; email: string } | null
  }
  affected: { target: string; severity: string; severity_en: string; severity_he: string; color: string; note: string }[]
}

/** Public page behind the emailed link. Shown in the approver's language. */
export default function ApprovePage() {
  const { token = '' } = useParams()
  const q = useQuery({
    queryKey: ['approve', token],
    retry: false,
    queryFn: () => pb.send<ApprovalView>(`/api/approve/${token}`, {}),
  })
  return (
    <I18nProvider lang={storedLang() ? null : q.data?.language}>
      <ApproveInner token={token} q={q} />
    </I18nProvider>
  )
}

function ApproveInner({ token, q }: { token: string; q: ReturnType<typeof useQuery<ApprovalView>> }) {
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const setView = (v: ApprovalView) => qc.setQueryData(['approve', token], v)
  const { run, busy } = useAction()
  const [reason, setReason] = useState('')
  const [changing, setChanging] = useState(false)
  const v = q.data
  const now = useNow(v?.downtime.end)

  const decide = (decision: 'approved' | 'rejected') => run(decision, async () => {
    setView(await pb.send<ApprovalView>(`/api/approve/${token}`, { method: 'POST', body: { decision } }))
    setChanging(false)
  })
  const sendReason = () => run('reason', async () => {
    setView(await pb.send<ApprovalView>(`/api/approve/${token}/reason`, { method: 'POST', body: { reason } }))
  })

  let body
  if (q.isPending) body = <Skel h={280} />
  else if (!v && !(q.error instanceof ClientResponseError && [400, 404].includes(q.error.status))) body = <LoadError q={q} />
  else if (q.isError || !v) body = <><h1>{t('x.linkTitle')}</h1><p className="muted text-(--mute) lead">{t('ap.invalid')}</p></>
  else {
    const closed = ['finished', 'cancelled'].includes(v.downtime.status)
    const ended = !!v.downtime.end && new Date(v.downtime.end).getTime() <= now && v.downtime.status !== 'started'
    const first = firstName(v.person)
    const facts = <Facts v={v} />
    if (closed)
      body = <><h1>{t('x.nothingToDo')}</h1><p className="muted text-(--mute) lead">{t('ap.closed', { status: f.status(v.downtime.status) })}</p>{facts}</>
    else if (ended && v.kind !== 'inform')
      body = <><h1>{t('x.nothingToDo')}</h1><p className="muted text-(--mute) lead">{t('ap.ended')}</p>{facts}</>
    else if (v.kind === 'inform')
      body = <><p className="muted text-(--mute)">{t('ap.hi', { name: first })}</p><h1>{t('x.fyi')}</h1><p className="muted text-(--mute) lead">{t('ap.informOnly')}</p>{facts}</>
    else if (v.state === 'pending' || v.state === '' || changing)
      body = <>
        <p className="muted text-(--mute)">{t('ap.hi', { name: first })} {v.by && t('ap.askedBy', { name: v.by })}</p>
        <h1>{t('ap.question')}</h1>
        {facts}
        <div className={`${buttonRow} big-btns [&_.btn]:min-h-11.5 [&_.btn]:px-[1.75rem] [&_.btn]:text-[1rem] sticky
          [.approve_.btns&]:sticky [.approve_.btns&]:bottom-0 [.approve_.btns&]:z-[2] [.approve_.btns&]:bg-(--bg)
          [.approve_.btns&]:[padding-block:0.75rem] [.approve_.btns&]:[margin-block:0]`}>
          <Button type="button" variant="default" busy={busy === 'approved'} disabled={!!busy} onClick={() => decide('approved')}>{t('act.approve')}</Button>
          <Button type="button" busy={busy === 'rejected'} disabled={!!busy} onClick={() => decide('rejected')}>{t('act.decline')}</Button>
          {changing && <Button type="button" variant="ghost" onClick={() => setChanging(false)}>{t('common.cancel')}</Button>}
        </div>
        <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0">{t('ap.noLogin')}</p>
      </>
    else if (v.state === 'approved')
      body = <>
        <p className="okmark w-10 h-10 rounded-[50%] bg-(--ink) text-(--bg) grid place-items-center mb-2 [animation:dt-pop_0.3s_var(--ease-enter)]
          [&_path]:[animation-delay:0.12s]" aria-hidden="true"><DrawnCheck size="1.25rem" /></p>
        <h1>{t('ap.thanks')}</h1><p className="muted text-(--mute) lead">{t('ap.thanksText')}</p>
        {facts}
        <button type="button" className={textButton} onClick={() => setChanging(true)}>{t('ap.changeMind')}</button>
      </>
    else
      body = <>
        <h1>{t('ap.declined')}</h1><p className="muted text-(--mute) lead">{t('ap.declinedText')}</p>
        {v.reason ? (
          <div className={noticeStyles}>{t('ap.reasonSaved')}<Quote>{v.reason}</Quote></div>
        ) : (
          <form className={`${fieldGroup} apr [margin:0.5rem_0_0] [&_div]:mt-1`} onSubmit={(e) => { e.preventDefault(); if (reason.trim()) void sendReason() }}>
            <label htmlFor="apr">{t('ap.reasonLabel')} <small>{t('ap.reasonHint')}</small></label>
            <Textarea id="apr" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('ap.reasonPh')} />
            <div><Button busy={busy === 'reason'} disabled={!reason.trim()}>{t('ap.reasonSend')}</Button></div>
          </form>
        )}
        {facts}
        <button type="button" className={textButton} onClick={() => setChanging(true)}>{t('ap.changeMind')}</button>
      </>
  }

  const screen = !v ? 'empty' : changing ? 'changing' : `${v.state}-${v.reason ? 'explained' : ''}`

  return (
    <div className="solo [&_h1]:[font:var(--h1)] [&_h1]:tracking-[var(--h1ls)] [&_h1]:text-balance [&_h1]:wrap-anywhere
      min-h-[100dvh] grid place-items-center py-12 px-6 [&_h1]:[margin:0.375rem_0_1.25rem]
      [&_.lead]:[margin:-0.5rem_0_0.5rem] [@media(max-width:47.5em)]:[&_h1]:text-[1.5625rem] approve">
      <main className="solo-in [width:min(28.75rem,_100%)] wrap-anywhere" aria-live="polite">
        <p><Logo className="wordmark [font:650_1.25rem/1_var(--sans)] tracking-[-0.015em] mb-10 [&_svg]:w-8 [&_svg]:h-8 [&_svg]:[margin-inline:-0.375rem_-0.25em]" /></p>
        <div key={screen} className="[animation:dt-enter_0.24s_var(--ease-enter)]">{body}</div>
        <p className="foot mt-10 pt-5 [border-top:1px_solid_var(--line)] hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0">
          {t('ap.signIn')} <Link to="/login" className={textButton}>{t('login.signIn')}</Link>
          <span className="sep text-(--line2) mx-[0.375rem]" aria-hidden="true"> · </span><LanguageButton />
        </p>
      </main>
    </div>
  )
}

function Facts({ v }: { v: ApprovalView }) {
  const { t, lang } = useI18n()
  const f = useFormat()
  const d = v.downtime
  const mins = Math.round((+new Date(d.end) - +new Date(d.start)) / 60000)
  return (
    <dl className="apfacts [margin:1.5rem_0] [border-top:1px_solid_var(--line)] [&>div]:grid [&>div]:grid-cols-[7.5em_1fr]
      [&>div]:gap-3 [&>div]:py-2.5 [&>div]:px-0 [&>div]:[border-bottom:1px_solid_var(--line)] [&>div]:text-[0.9375rem]
      [&_dt]:text-(--mute) [&_dd]:min-w-0 [&_dd]:whitespace-pre-wrap [&_b]:font-[600]
      [@media(max-width:43.75em)]:[&>div]:grid-cols-[1fr] [@media(max-width:43.75em)]:[&>div]:gap-0">
      <div><dt>{t('x.what')}</dt><dd><b>{d.name}</b></dd></div>
      {d.start && (
        <div><dt>{t('x.when')}</dt><dd>
          {f.longDay(d.start)} · <bdi className="num" dir="ltr">{f.hm(d.start)}–{f.hm(d.end)}</bdi> · {f.duration(mins)}
        </dd></div>
      )}
      {v.affected.length > 0 && (
        <div><dt>{t('detail.whatsAffected')}</dt><dd>
          <BigList items={v.affected} label={t('detail.servicesSearch')}
            searchText={(a) => [a.target, a.severity_en, a.severity_he, a.note].join(' ')}>
            {(visible) => visible.map((a, i) => (
              <span key={a.target + i} className="block">
                <SevDot color={a.color} /> <bdi>{a.target}</bdi> <small className="muted text-(--mute)">{(lang === 'he' && a.severity_he) || a.severity_en || a.severity}</small>
                {a.note && <small className="block muted text-(--mute)">{a.note}</small>}
              </span>
            ))}
          </BigList>
        </dd></div>
      )}
      {d.purpose && <div><dt>{t('detail.purpose')}</dt><dd><MoreText text={d.purpose} /></dd></div>}
      {d.meaning && <div><dt>{t('detail.meaning')}</dt><dd><MoreText text={d.meaning} /></dd></div>}
      {d.rollback_minutes > 0 && <div><dt>{t('form.rollback')}</dt><dd>{f.duration(d.rollback_minutes)}</dd></div>}
      {d.contact && (
        <div><dt>{t('detail.contact')}</dt><dd>
          {d.contact.name} · <a className={textButton} href={`mailto:${d.contact.email}`} dir="ltr">{d.contact.email}</a>
        </dd></div>
      )}
    </dl>
  )
}

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientResponseError } from 'pocketbase'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { LanguageButton, Logo } from '@/components/app-shell'
import { BigList, LoadError, MoreText, SevDot, Skel } from '@/components/bits'
import { I18nProvider, storedLang, useFormat, useI18n } from '@/lib/i18n'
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
  else if (q.isError || !v) body = <><h1>{t('x.linkTitle')}</h1><p className="muted lead">{t('ap.invalid')}</p></>
  else {
    const closed = ['finished', 'cancelled'].includes(v.downtime.status)
    const ended = !!v.downtime.end && new Date(v.downtime.end).getTime() <= now && v.downtime.status !== 'started'
    const first = v.person.split(' ')[0]
    const facts = <Facts v={v} />
    if (closed)
      body = <><h1>{t('x.nothingToDo')}</h1><p className="muted lead">{t('ap.closed', { status: f.status(v.downtime.status) })}</p>{facts}</>
    else if (ended && v.kind !== 'inform')
      body = <><h1>{t('x.nothingToDo')}</h1><p className="muted lead">{t('ap.ended')}</p>{facts}</>
    else if (v.kind === 'inform')
      body = <><p className="muted">{t('ap.hi', { name: first })}</p><h1>{t('x.fyi')}</h1><p className="muted lead">{t('ap.informOnly')}</p>{facts}</>
    else if (v.state === 'pending' || v.state === '' || changing)
      body = <>
        <p className="muted">{t('ap.hi', { name: first })} {v.by && t('ap.askedBy', { name: v.by })}</p>
        <h1>{t('ap.question')}</h1>
        {facts}
        <div className="btns big-btns sticky">
          <button type="button" className="btn primary" disabled={!!busy} onClick={() => decide('approved')}>{t('act.approve')}</button>
          <button type="button" className="btn" disabled={!!busy} onClick={() => decide('rejected')}>{t('act.decline')}</button>
          {changing && <button type="button" className="btn ghost" onClick={() => setChanging(false)}>{t('common.cancel')}</button>}
        </div>
        <p className="hint">{t('ap.noLogin')}</p>
      </>
    else if (v.state === 'approved')
      body = <>
        <p className="okmark" aria-hidden="true">✓</p>
        <h1>{t('ap.thanks')}</h1><p className="muted lead">{t('ap.thanksText')}</p>
        {facts}
        <button type="button" className="link" onClick={() => setChanging(true)}>{t('ap.changeMind')}</button>
      </>
    else
      body = <>
        <h1>{t('ap.declined')}</h1><p className="muted lead">{t('ap.declinedText')}</p>
        {v.reason ? (
          <p className="note">{t('ap.reasonSaved')} <span className="muted">“{v.reason}”</span></p>
        ) : (
          <form className="f apr" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) void sendReason() }}>
            <label htmlFor="apr">{t('ap.reasonLabel')} <small>{t('ap.reasonHint')}</small></label>
            <textarea id="apr" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('ap.reasonPh')} />
            <div><button className="btn" disabled={busy === 'reason' || !reason.trim()}>{t('ap.reasonSend')}</button></div>
          </form>
        )}
        {facts}
        <button type="button" className="link" onClick={() => setChanging(true)}>{t('ap.changeMind')}</button>
      </>
  }

  return (
    <div className="solo approve">
      <main className="solo-in" aria-live="polite">
        <p><Logo className="wordmark" /></p>
        {body}
        <p className="foot hint">
          {t('ap.signIn')} <Link to="/login" className="link">{t('login.signIn')}</Link>
          <span className="sep" aria-hidden="true"> · </span><LanguageButton />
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
    <dl className="apfacts">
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
                <SevDot color={a.color} /> <bdi>{a.target}</bdi> <small className="muted">{(lang === 'he' && a.severity_he) || a.severity_en || a.severity}</small>
                {a.note && <small className="block muted">{a.note}</small>}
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
          {d.contact.name} · <a className="link" href={`mailto:${d.contact.email}`} dir="ltr">{d.contact.email}</a>
        </dd></div>
      )}
    </dl>
  )
}

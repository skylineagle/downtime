import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Av, BigList, MoreText, Menu, Num, SevDot, Skel, StatusPill, type MenuItem } from '@/components/bits'
import { ActionSheets, type SheetKind } from '@/components/downtime-actions'
import { isAdmin, useUser } from '@/lib/auth'
import { celebrate } from '@/lib/celebrate'
import { useFormat, useI18n, type MessageKey } from '@/lib/i18n'
import { affected, approvers, participants, pb, type Activity, type Downtime, type Participant } from '@/lib/pb'
import { addReason, decide, fetchOverlaps, resend, resolve, undoDecision, useAction, useActivity, useDowntime } from '@/lib/queries'

export default function DowntimePage() {
  const { id } = useParams()
  const { data: d, isLoading, error } = useDowntime(id)
  const { t } = useI18n()
  if (isLoading) return <div className="detail-page grid gap-4"><Skel h={24} className="w-40" /><Skel h={140} /><Skel h={300} /></div>
  if (error || !d) {
    return (
      <div className="page">
        <Link to="/" className="back"><span className="flip">←</span> {t('detail.back')}</Link>
        <p className="empty">{t('x.gone')}</p>
      </div>
    )
  }
  return <Detail key={d.id} d={d} />
}

const LIVE = ['pending', 'attention', 'approved']

function Detail({ d }: { d: Downtime }) {
  const user = useUser()
  const admin = isAdmin(user)
  const { t } = useI18n()
  const f = useFormat()
  const [sheet, setSheet] = useState<SheetKind | null>(null)
  const [person, setPerson] = useState<Participant | null>(null)
  const { data: activity = [] } = useActivity(d.id)
  const aps = approvers(d)
  const ok = aps.filter((p) => p.state === 'approved').length
  const minutes = d.start && d.end ? (new Date(d.end).getTime() - new Date(d.start).getTime()) / 60000 : 0
  const systems = affected(d)
  const tags = d.expand?.tags ?? []
  const contact = d.expand?.contact ?? d.expand?.creator
  const cancelled = d.status === 'cancelled' ? activity.find((a) => a.type === 'cancelled') : undefined
  const open = (k: SheetKind, p: Participant | null = null) => {
    setPerson(p)
    setSheet(k)
  }

  const targetIds = systems.map((a) => a.target)
  const { data: overlaps = [] } = useQuery({
    queryKey: ['overlaps', d.id, d.start, d.end, targetIds.join(',')],
    enabled: !!d.start && targetIds.length > 0 && !['cancelled', 'finished'].includes(d.status),
    queryFn: () => fetchOverlaps(targetIds, d.start, d.end, d.id),
  })

  return (
    <div className="page detail-page">
      <article className="detail">
        <Link to="/" className="back"><span className="flip">←</span> {t('detail.back')}</Link>
        <header className="d-head">
          <StatusPill d={d} full />
          <h1 className="d-title"><bdi>{d.name}</bdi></h1>
          <p className="d-when">
            {d.start
              ? <>{f.longDay(d.start)} · <Num>{f.hm(d.start)}–{f.hm(d.end)}</Num>{minutes > 0 && <> · {f.duration(minutes)}</>}</>
              : t('common.tbd')}
          </p>
          <p className="d-by muted">
            {d.expand?.creator && t('detail.plannedBy', { name: d.expand.creator.name })}
            {aps.length > 0 && d.status !== 'draft' && <> · {t('dash.approvedCount', { ok, of: aps.length })}</>}
          </p>
          {admin && <AdminBar d={d} onSheet={open} />}
        </header>

        {d.status === 'draft' && <p className="note">{t('detail.draftNote')}</p>}
        {d.status === 'postponed' && <p className="note">{t('x.postponedNote')}</p>}
        {d.override && ['approved', 'started'].includes(d.status) && <p className="note">{t('detail.overridden')}</p>}
        {cancelled && (
          <p className="note">
            {t('ev.cancelled', { actor: cancelled.expand?.actor?.name ?? t('ev.system') })}{cancelled.text ? ` — ${cancelled.text}` : ''}
          </p>
        )}
        {admin && d.status === 'attention' && <AttentionPanel d={d} onSheet={open} />}
        <MyDecision d={d} />

        {(d.purpose?.trim() || d.meaning?.trim()) && (
          <section className="prose-d">
            {d.purpose?.trim() && <><h2 className="sec-h">{t('detail.purpose')}</h2><MoreText text={d.purpose} /></>}
            {d.meaning?.trim() && <><h2 className="sec-h">{t('detail.meaning')}</h2><MoreText text={d.meaning} /></>}
          </section>
        )}

        <dl className="facts">
          {contact && (
            <div>
              <dt>{t('detail.contact')}</dt>
              <dd>
                <bdi>{contact.name}</bdi>
                {contact.email && <span className="muted"> · </span>}
                {contact.email && <a className="link sm" href={`mailto:${contact.email}?subject=${encodeURIComponent(d.name)}`} dir="ltr">{contact.email}</a>}
              </dd>
            </div>
          )}
          <div>
            <dt>{t('form.rollback')}</dt>
            <dd>
              {d.rollback_minutes
                ? <>{t('detail.rollback', { len: f.duration(d.rollback_minutes) })}{d.end && <> · {t('detail.rollbackBy', { time: '' })}<Num>{f.hm(new Date(new Date(d.end).getTime() - d.rollback_minutes * 60000))}</Num></>}</>
                : t('form.rollbackNone')}
            </dd>
          </div>
          {tags.length > 0 && (
            <div>
              <dt>{t('form.tags')}</dt>
              <dd className="flex flex-wrap gap-1.5">{tags.map((tg) => <span key={tg.id} className="tag"><bdi>{tg.name}</bdi></span>)}</dd>
            </div>
          )}
        </dl>

        {systems.length > 0 && (
          <section aria-labelledby="sys-h">
            <h2 className="sec-h" id="sys-h">{t('detail.whatsAffected')}</h2>
            {overlaps.map((o) => (
              <Link key={o.id + o.target} to={`/downtimes/${o.id}`} className="ovl">
                {t('detail.overlap', { target: systems.find((a) => a.target === o.target)?.expand?.target?.name ?? '', name: o.name, when: f.day(o.start) })}
              </Link>
            ))}
            <BigList items={systems} label={t('detail.servicesSearch')}
              searchText={(a) => [a.expand?.target?.name, a.note, a.expand?.severity?.name_en, a.expand?.severity?.name_he].join(' ')}>
              {(visible) => (
                <ul className="systems">
                  {visible.map((a) => (
                    <li key={a.id}>
                      <SevDot color={a.expand?.severity?.color} />
                      <span className="min-w-0">
                        <b><bdi>{a.expand?.target?.name}</bdi></b>{' '}
                        <small>{f.severity(a.expand?.severity)}{a.note ? ` · ${a.note}` : ''}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </BigList>
          </section>
        )}

        <Approvals d={d} onRecord={(p) => open('record', p)} />
        <Informed d={d} />
        {d.status === 'finished' && <Handoff d={d} activity={activity} />}
        <ActivityFeed d={d} activity={activity} />
      </article>
      <ActionSheets d={d} open={sheet} person={person} onClose={() => setSheet(null)} />
    </div>
  )
}

/* ------------------------------------------------------------------ admin actions */

function AdminBar({ d, onSheet }: { d: Downtime; onSheet: (k: SheetKind) => void }) {
  const { t, tn } = useI18n()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { run, busy } = useAction()
  const s = d.status
  const live = LIVE.includes(s)
  const waiting = approvers(d).filter((p) => p.state === 'pending').length

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    qc.invalidateQueries({ queryKey: ['activity'] })
  }
  const publish = async () => {
    const ok = await run('publish', () => pb.collection('downtimes').update(d.id, { status: 'pending' }))
    if (ok) {
      celebrate('plan', t('stamp.plan'), d.name)
      refresh()
    }
  }
  const send = async (ids?: string[]) => {
    await run('send', async () => {
      const r = await resend(d.id, ids)
      toast.success(tn('act.remindSent', r.sent))
      refresh()
    })
  }
  const edit = () => navigate(`/downtimes/${d.id}/edit`)
  const dup = () => navigate(`/downtimes/new?copy=${d.id}`)

  const vis: { label: string; on: () => void; primary?: boolean }[] = []
  if (s === 'draft') vis.push({ label: t('act.publish'), on: publish, primary: true }, { label: t('common.edit'), on: edit })
  if (s === 'postponed') vis.push({ label: t('x.pickDate'), on: () => onSheet('reschedule'), primary: true }, { label: t('common.edit'), on: edit })
  if (live || s === 'started') vis.push({ label: t('common.edit'), on: edit })
  if (s === 'pending' && waiting) vis.push({ label: t('act.remindAll'), on: () => send() })
  if (['finished', 'cancelled'].includes(s)) vis.push({ label: t('act.duplicate'), on: dup })

  const more: MenuItem[] = []
  if (live && waiting) more.push({ label: t('act.record'), onSelect: () => onSheet('record') })
  if (live) {
    more.push(
      { label: t('act.sendAgain'), onSelect: () => send(participants(d).map((p) => p.id)) },
      { label: t('act.reschedule'), onSelect: () => onSheet('reschedule') },
      { label: t('act.postpone'), onSelect: () => onSheet('postpone') },
      { label: t('act.swap'), onSelect: () => onSheet('swap') },
    )
  }
  if (!['finished', 'cancelled'].includes(s)) more.push({ label: t('act.duplicate'), onSelect: dup })
  const danger: MenuItem[] = []
  if (live || s === 'postponed' || s === 'draft') danger.push({ label: t('act.cancelDowntime'), onSelect: () => onSheet('cancel'), danger: true })
  if (s !== 'started') danger.push({ label: t('act.delete'), onSelect: () => onSheet('delete'), danger: true })
  if (more.length && danger.length) danger[0] = { ...danger[0], sep: true }

  return (
    <div className="adminbar">
      {vis.map((b) => (
        <button key={b.label} type="button" className={`btn ${b.primary ? 'primary' : ''}`} onClick={b.on} disabled={!!busy}>{b.label}</button>
      ))}
      {more.length + danger.length > 0 && (
        <Menu align="start" items={[...more, ...danger]}
          trigger={<button type="button" className="btn ghost">{t('act.more')} <span aria-hidden="true">▾</span></button>} />
      )}
    </div>
  )
}

function AttentionPanel({ d, onSheet }: { d: Downtime; onSheet: (k: SheetKind) => void }) {
  const { t, tn } = useI18n()
  const qc = useQueryClient()
  const { run, busy } = useAction()
  const aps = approvers(d)
  const rej = aps.find((p) => p.state === 'rejected')
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    qc.invalidateQueries({ queryKey: ['activity'] })
  }
  const goAhead = async () => {
    if (!(await run('go', () => resolve(d.id, 'proceed')))) return
    refresh()
    // Can be taken back until the start time; the server refuses after that.
    toast.success(t('x.goingAhead'), {
      action: {
        label: t('x.undo'),
        onClick: () => void run('undo-go', () => resolve(d.id, 'undo_proceed'), t('x.goAheadUndone')).then((ok) => ok && refresh()),
      },
    })
  }
  const remind = () => run('remind', async () => {
    const r = await resend(d.id)
    toast.success(tn('act.remindSent', r.sent))
    refresh()
  })
  const choice = (label: string, desc: string, on: () => void, danger = false) => (
    <button type="button" className={`choice ${danger ? 'danger' : ''}`} onClick={on} disabled={!!busy}>
      <b>{label.replace('…', '')}</b><small>{desc}</small>
    </button>
  )
  if (d.attention_reason === 'unapproved') {
    return (
      <section className="panel attn" aria-labelledby="attn-h">
        <h2 id="attn-h">{t('detail.attentionUnapproved')}</h2>
        <p className="attn-why">{t('dash.unapprovedText', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })}</p>
        <div className="choices">
          {choice(t('act.startAnyway'), t('x.d.startAnyway'), goAhead)}
          {choice(t('act.reschedule'), t('x.d.reschedule'), () => onSheet('reschedule'))}
          {choice(t('act.remindAll'), t('x.d.remind'), remind)}
          {choice(t('act.cancelDowntime'), t('x.d.cancel'), () => onSheet('cancel'), true)}
        </div>
      </section>
    )
  }
  return (
    <section className="panel attn" aria-labelledby="attn-h">
      <h2 id="attn-h">{t('detail.attentionDeclined')}</h2>
      {rej?.reason && <p className="attn-why"><bdi>{rej.expand?.user?.name}</bdi>: <q>{rej.reason}</q></p>}
      <div className="choices">
        {choice(t('act.goAhead'), t('x.d.goAhead'), goAhead)}
        {choice(t('act.reschedule'), t('x.d.reschedule'), () => onSheet('reschedule'))}
        {choice(t('act.swap'), t('x.d.swap', { name: rej?.expand?.user?.name ?? '' }), () => onSheet('swap'))}
        {choice(t('act.cancelDowntime'), t('x.d.cancel'), () => onSheet('cancel'), true)}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ my decision */

function MyDecision({ d }: { d: Downtime }) {
  const user = useUser()
  const { t } = useI18n()
  const qc = useQueryClient()
  const { run, busy } = useAction()
  const [changing, setChanging] = useState(false)
  const [reason, setReason] = useState('')
  const me = participants(d).find((p) => p.user === user?.id && p.kind === 'approve')
  if (!me || user?.role === 'viewer' || !LIVE.includes(d.status)) return null
  const by = d.expand?.creator?.name ?? ''

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    qc.invalidateQueries({ queryKey: ['activity'] })
  }
  const go = async (decision: 'approved' | 'rejected') => {
    if (!(await run(decision, () => decide(me.id, decision)))) return
    setChanging(false)
    refresh()
    if (decision === 'rejected') requestAnimationFrame(() => document.getElementById('my-reason')?.focus())
    toast.success(t(decision === 'approved' ? 'act.approved' : 'act.declined'), {
      action: { label: t('x.undo'), onClick: () => void undo() },
    })
  }
  const undo = async () => {
    if (await run('undo', () => undoDecision(me.id), t('x.undone'))) refresh()
  }
  const sendReason = async (e: FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) return
    if (await run('reason', () => addReason(me.id, reason.trim()), t('ap.reasonSaved'))) refresh()
  }

  if (me.state === 'pending' || !me.state || changing) {
    return (
      <section className="panel decide" aria-labelledby="decide-h">
        <h2 id="decide-h">{t('detail.canGoAhead')}</h2>
        {by && <p className="muted">{t('dash.requestedBy', { name: by })}</p>}
        <div className="btns">
          <button type="button" className="btn primary" disabled={!!busy} onClick={() => go('approved')}>{t('act.approve')}</button>
          <button type="button" className="btn" disabled={!!busy} onClick={() => go('rejected')}>{t('act.decline')}</button>
          {changing && <button type="button" className="btn ghost" onClick={() => setChanging(false)}>{t('common.cancel')}</button>}
        </div>
      </section>
    )
  }
  const declined = me.state === 'rejected'
  return (
    <section className="panel decide done">
      <p>
        <span className={declined ? 'neg' : ''}>
          {!declined && '✓ '}{t('detail.yourDecision', { answer: t(declined ? 'pstate.rejected' : 'pstate.approved') })}
        </span>{' '}
        <button type="button" className="link" onClick={() => setChanging(true)}>{t('detail.changeAnswer')}</button>
      </p>
      {declined && !me.reason && (
        <form className="reason" onSubmit={sendReason}>
          <input id="my-reason" value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder={t('x.whyPh', { name: by.split(' ')[0] })} aria-label={t('ap.reasonLabel')} />
          <button className="btn" disabled={busy === 'reason' || !reason.trim()}>{t('ap.reasonSend')}</button>
        </form>
      )}
      {me.reason && <q className="myq">{me.reason}</q>}
    </section>
  )
}

/* ------------------------------------------------------------------ people */

function PersonRow({ p, d, onRecord }: { p: Participant; d: Downtime; onRecord?: (p: Participant) => void }) {
  const user = useUser()
  const admin = isAdmin(user)
  const { t, tn } = useI18n()
  const f = useFormat()
  const { run, busy } = useAction()
  const qc = useQueryClient()
  const u = p.expand?.user
  const state = p.state || 'pending'
  const live = LIVE.includes(d.status)
  let line: ReactNode[] = []
  if (state !== 'pending') {
    const via = p.via === 'manual' ? t('pvia.manual', { name: p.expand?.recorded_by?.name ?? '' }) : p.via ? t(`pvia.${p.via}` as MessageKey) : ''
    line = [via, p.decided_at && f.relative(p.decided_at)]
  } else if (d.status !== 'draft') {
    line = [p.last_emailed ? t('p.emailed', { rel: f.relative(p.last_emailed) }) : t('x.notEmailed')]
  } else {
    line = [t('x.notEmailed')]
  }
  if (!u?.last_seen && state === 'pending') line.push(<span className="warn">{t('p.neverSignedIn')}</span>)
  line = line.filter(Boolean)
  const canAct = admin && live && state === 'pending' && p.user !== user?.id
  // A recorded answer can be taken back by an admin while the window is still open.
  const canUndo = admin && live && state !== 'pending' && p.via === 'manual'
  const undoRecorded = async () => {
    if (await run('undo', () => undoDecision(p.id), t('x.undone'))) {
      qc.invalidateQueries({ queryKey: ['downtimes'] })
      qc.invalidateQueries({ queryKey: ['activity'] })
    }
  }
  const again = () => run('again', async () => {
    const r = await resend(d.id, [p.id])
    toast.success(tn('act.remindSent', r.sent))
    qc.invalidateQueries({ queryKey: ['downtimes'] })
  })
  return (
    <li className="person">
      <Av name={u?.name} />
      <span className="pm">
        <b><bdi>{u?.name || u?.email}</bdi>{p.user === user?.id && <> <small>({t('common.you')})</small></>}</b>
        {line.length > 0 && <small>{line.map((x, i) => <span key={i}>{i > 0 && ' · '}{x}</span>)}</small>}
        {state === 'rejected' && p.reason && <q>{p.reason}</q>}
      </span>
      <span className={`pst ps-${state}`}>{t(`pstate.${state}` as MessageKey)}</span>
      {canAct ? (
        <span className="p-acts">
          <button type="button" className="link sm" onClick={() => onRecord?.(p)}>{t('act.record')}</button>
          <button type="button" className="link sm" disabled={!!busy} onClick={again}>{t('act.sendAgain')}</button>
        </span>
      ) : canUndo ? (
        <span className="p-acts">
          <button type="button" className="link sm" disabled={!!busy} onClick={undoRecorded}>{t('x.undoRecorded')}</button>
        </span>
      ) : <span />}
    </li>
  )
}

/** Approvers, people who came from a group fold into one expandable row. */
function Approvals({ d, onRecord }: { d: Downtime; onRecord: (p: Participant) => void }) {
  const { t } = useI18n()
  const priority = (p: Participant) => (p.state === 'rejected' ? 0 : p.state === 'approved' ? 2 : 1)
  const aps = approvers(d).sort((a, b) => priority(a) - priority(b))
  const ok = aps.filter((p) => p.state === 'approved').length
  const groups = new Map<string, Participant[]>()
  const items: ({ kind: 'p'; p: Participant } | { kind: 'g'; name: string })[] = []
  for (const p of aps) {
    if (p.group_name) {
      if (!groups.has(p.group_name)) items.push({ kind: 'g', name: p.group_name })
      groups.set(p.group_name, [...(groups.get(p.group_name) ?? []), p])
    } else items.push({ kind: 'p', p })
  }
  return (
    !aps.length ? null : <section aria-labelledby="ap-h">
      <h2 className="sec-h" id="ap-h">{t('detail.approvals')} <span className="count">{ok}/{aps.length}</span></h2>
      {(
        <>
          <BigList items={items} size={12} label={t('detail.approversSearch')} searchText={(it) => it.kind === 'p'
            ? [it.p.expand?.user?.name, it.p.expand?.user?.email].join(' ')
            : [it.name, ...groups.get(it.name)!.flatMap((m) => [m.expand?.user?.name, m.expand?.user?.email])].join(' ')}>
          {(visible) => <ul className="people">
            {visible.map((it) => {
              if (it.kind === 'p') return <PersonRow key={it.p.id} p={it.p} d={d} onRecord={onRecord} />
              const ms = groups.get(it.name)!
              return (
                <li key={`g-${it.name}`} className="grp-row">
                  <details>
                    <summary>
                      <span><bdi>{t('detail.groupExpand', { group: it.name, n: ms.length })}</bdi></span>{' '}
                      <small>{t('x.groupProgress', { ok: ms.filter((x) => x.state === 'approved').length, of: ms.length })}</small>
                    </summary>
                    <ul className="people">{ms.map((p) => <PersonRow key={p.id} p={p} d={d} onRecord={onRecord} />)}</ul>
                  </details>
                </li>
              )
            })}
          </ul>}
          </BigList>
        </>
      )}
    </section>
  )
}

function Informed({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const inf = participants(d).filter((p) => p.kind === 'inform')
  const groups = new Map<string, Participant[]>()
  const single: Participant[] = []
  for (const p of inf) {
    if (p.group_name) groups.set(p.group_name, [...(groups.get(p.group_name) ?? []), p])
    else single.push(p)
  }
  const chips = [
    ...[...groups.entries()].map(([g, ms]) => ({ key: `g-${g}`, label: t('pp.group', { name: g, n: ms.length }), title: ms.map((m) => m.expand?.user?.name).join(', '),
      search: [g, ...ms.flatMap((m) => [m.expand?.user?.name, m.expand?.user?.email])].join(' ') })),
    ...single.map((p) => ({ key: p.id, label: p.expand?.user?.name || p.expand?.user?.email || '', title: p.expand?.user?.email,
      search: [p.expand?.user?.name, p.expand?.user?.email].join(' ') })),
  ]
  if (!chips.length) return null
  return (
    <section aria-labelledby="inf-h">
      <h2 className="sec-h" id="inf-h">{t('detail.informed')}</h2>
      {(
        <>
          <BigList items={chips} size={24} label={t('detail.peopleSearch')} searchText={(c) => c.search}>
            {(visible) => <ul className="chips">{visible.map((c) => <li key={c.key} className="chip" title={c.title}><bdi>{c.label}</bdi></li>)}</ul>}
          </BigList>
        </>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ handoff + activity */

function Handoff({ d, activity }: { d: Downtime; activity: Activity[] }) {
  const user = useUser()
  const { t } = useI18n()
  const qc = useQueryClient()
  const { run, busy } = useAction()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const saved = activity.find((a) => a.type === 'handoff')
  const edit = () => {
    setText(saved?.text ?? '')
    setOpen(true)
  }
  const save = async () => {
    const ok = await run('handoff', () => pb.send(`/api/downtimes/${d.id}/handoff`, { method: 'POST', body: { text: text.trim() } }),
      saved ? t('handoff.updated') : undefined)
    if (ok) {
      if (!saved) celebrate('handoff', t('stamp.handoff'), d.name)
      setOpen(false)
      qc.invalidateQueries({ queryKey: ['activity', d.id] })
    }
  }
  return (
    <section className="handoff" aria-labelledby="ho-h">
      <h2 className="sec-h" id="ho-h">{t('handoff.title')}</h2>
      {open ? (
        <div className="mt-3 grid gap-2.5">
          <label htmlFor="handoff" className="sr">{t('handoff.title')}</label>
          <textarea id="handoff" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          <div className="flex gap-2">
            <button type="button" className="btn" disabled={!!busy || !text.trim()} onClick={save}>{t('handoff.save')}</button>
            {saved && <button type="button" className="btn ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</button>}
          </div>
        </div>
      ) : (
        <>
          {saved ? <p>{saved.text}</p> : <p className="muted">{t('handoff.hint')}</p>}
          {isAdmin(user) && (saved
            ? <button type="button" className="link mt-2.5" onClick={edit}>{t('handoff.edit')}</button>
            : <button type="button" className="link mt-2.5" onClick={() => setOpen(true)}>{t('x.addHandoff')}</button>)}
        </>
      )}
    </section>
  )
}

function ActivityFeed({ d, activity }: { d: Downtime; activity: Activity[] }) {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const [limit, setLimit] = useState(10)
  const [text, setText] = useState('')
  const { run, busy } = useAction()

  const post = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || !user) return
    const ok = await run('post', () => pb.collection('activity').create({ downtime: d.id, type: 'comment', actor: user.id, text: text.trim() }))
    if (ok) {
      setText('')
      qc.invalidateQueries({ queryKey: ['activity', d.id] })
    }
  }

  const describe = (a: Activity) => {
    const actor = a.expand?.actor?.name ?? t('ev.system')
    const subject = a.expand?.subject?.name ?? ''
    const data = (a.data ?? {}) as Record<string, unknown>
    const when = (x: unknown[]) => `${f.day(String(x[0]))} ${f.hm(String(x[0]))}`
    if (a.type === 'comment') return <b>{actor}</b>
    if (a.type === 'edited' && Array.isArray(data.to)) return t('ev.editedTime', { actor, when: when(data.to) })
    if (a.type === 'rescheduled' && Array.isArray(data.to)) return t('ev.rescheduled', { actor, when: when(data.to) })
    if (a.type === 'recorded') return t('ev.recorded', { actor, subject, answer: t(data.decision === 'approved' ? 'pstate.approved' : 'pstate.rejected') })
    if (a.type === 'undone') {
      const answer = t(data.decision === 'approved' ? 'pstate.approved' : 'pstate.rejected')
      return a.actor === a.subject ? t('ev.undone', { subject, answer }) : t('ev.undoneBy', { actor, subject, answer })
    }
    if (a.type === 'recorded_how') return t('ev.recorded_how', { how: t(`how.${String(data.how || 'other')}` as MessageKey) })
    return t(`ev.${a.type}` as MessageKey, { actor, subject })
  }

  return (
    <section aria-labelledby="act-h">
      <h2 className="sec-h" id="act-h">{t('detail.activity')}</h2>
      {user?.role !== 'viewer' || participants(d).some((p) => p.user === user?.id) ? (
        <form className="comment" onSubmit={post}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('detail.commentPh')} aria-label={t('detail.commentPh')} />
          <button className="btn" disabled={busy === 'post' || !text.trim()}>{t('detail.post')}</button>
        </form>
      ) : null}
      <ol className="feed">
        {activity.slice(0, limit).map((a) => (
          <li key={a.id}>
            <span className="a-t">
              {describe(a)}
              {a.type !== 'handoff' && a.text && <small>{a.type === 'comment' ? a.text : `“${a.text}”`}</small>}
            </span>
            <time dateTime={a.created}>{f.day(a.created)} <Num>{f.hm(a.created)}</Num></time>
          </li>
        ))}
      </ol>
      {limit < activity.length && <button type="button" className="link sm more-link" onClick={() => setLimit(limit + 10)}>{t('detail.older')}</button>}
    </section>
  )
}

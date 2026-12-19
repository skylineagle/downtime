import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientResponseError } from 'pocketbase'
import { toast } from '@yusufceng1z/ding-react'
import { Fragment, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Av, LoadError, Menu, Num, Scroller, SevDot, Skel, useStatusText, type MenuItem } from '@/components/bits'
import { Icon, type IconName } from '@/components/icons'
import { GroupedPeople, InformedChips, Prose, SystemsList } from '@/components/downtime-view'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ActionSheets, useAttentionChoices, type SheetKind } from '@/components/downtime-actions'
import { useNow } from '@/hooks/use-now'
import { isAdmin, useUser } from '@/lib/auth'
import { celebrate } from '@/lib/celebrate'
import { useFormat, useI18n, type MessageKey } from '@/lib/i18n'
import { affected, approvers, participants, pb, windowEnded, type Activity, type Downtime, type Participant, type Status } from '@/lib/pb'
import { addReason, decide, fetchOverlaps, resend, undoDecision, useAction, useActivity, useDowntime } from '@/lib/queries'
import './downtime.css'

export default function DowntimePage() {
  const { id } = useParams()
  const q = useDowntime(id)
  const { data: d, isPending, error } = q
  const { t } = useI18n()
  if (isPending) return <div className="detail-page grid gap-4"><Skel h={24} className="w-40" /><Skel h={140} /><Skel h={300} /></div>
  // Deleted, or no longer visible to this person. Any other failure says nothing about the record.
  const gone = error instanceof ClientResponseError && error.status === 404
  if (gone || !d) {
    return (
      <div className="page">
        <Link to="/" className="back"><span className="flip">←</span> {t('detail.back')}</Link>
        {gone ? <p className="empty">{t('x.gone')}</p> : <LoadError q={q} />}
      </div>
    )
  }
  return <Detail key={d.id} d={d} failed={<LoadError q={q} />} />
}

const LIVE = ['pending', 'attention', 'approved']

function Detail({ d, failed }: { d: Downtime; failed: ReactNode }) {
  const user = useUser()
  const admin = isAdmin(user)
  const { t } = useI18n()
  const f = useFormat()
  const [sheet, setSheet] = useState<SheetKind | null>(null)
  const [person, setPerson] = useState<Participant | null>(null)
  const { data: activity = [] } = useActivity(d.id)
  const aps = approvers(d)
  const systems = affected(d)
  const cancelled = d.status === 'cancelled' ? activity.find((a) => a.type === 'cancelled') : undefined
  const open = (k: SheetKind, p: Participant | null = null) => {
    setPerson(p)
    setSheet(k)
  }

  const targetIds = systems.map((a) => a.target)
  const overlapCheck = useQuery({
    queryKey: ['overlaps', d.id, d.start, d.end, targetIds.join(',')],
    enabled: !!d.start && targetIds.length > 0 && !['cancelled', 'finished', 'postponed'].includes(d.status),
    queryFn: () => fetchOverlaps(targetIds, d.start, d.end, d.id),
  })
  const overlaps = overlapCheck.data ?? []

  return (
    <div className="page detail-page">
      <article className="detail">
        <div className="d-bar">
          <Link to="/" className="back"><span className="flip">←</span> {t('detail.back')}</Link>
          <div className="d-head-acts">
            <MyDecision d={d} />
            {admin && <AdminBar d={d} onSheet={open} />}
          </div>
        </div>
        {failed}

        {/* In reading order. On a wide screen the approvals move beside the rest, level with the name. */}
        <div className="d-grid">
          <div className="d-story">
            <header className="d-head">
              <h1 className="d-title"><bdi>{d.name}</bdi></h1>
              <div className="d-key">
                <div className="d-when" role="group" aria-label={t('x.when')}>
                  {/* A postponed downtime's old times no longer mean anything. */}
                  {d.start && d.status !== 'postponed' ? <Window start={d.start} end={d.end} rollback={d.rollback_minutes ?? 0} />
                    : <NoDate postponed={d.status === 'postponed'} onPick={admin && d.status === 'postponed' ? () => open('reschedule') : undefined} />}
                </div>
                <div className="d-side">
                  <BigStatus d={d} />
                  <ContactAndTags d={d} />
                </div>
              </div>
            </header>

            {d.status === 'draft' && <p className="note">{t('detail.draftNote')}</p>}
            {d.override && ['approved', 'started'].includes(d.status) && <p className="note">{t(aps.some((p) => p.state === 'rejected') ? 'detail.overridden' : 'attn.overriddenMissing')}</p>}
            {cancelled && (
              <p className="note">
                {t(cancelled.data?.quiet ? 'ev.cancelledQuiet' : 'ev.cancelled', { actor: cancelled.expand?.actor?.name ?? t('ev.system') })}{cancelled.text ? ` — ${cancelled.text}` : ''}
              </p>
            )}
            {admin && d.status === 'attention' && <AttentionPanel d={d} onSheet={open} />}

            <Prose purpose={d.purpose} meaning={d.meaning} clamp="line-clamp-6" />
          </div>

          <div className="d-people">
            <Approvals d={d} onRecord={(p) => open('record', p)} />
            <Informed d={d} />
          </div>

          <div className="d-more">
            {systems.length > 0 && (
              <section className="d-sys">
                <Fold title={t('detail.whatsAffected')} count={systems.length} preview={<SystemNames systems={systems} />}>
                  <SystemsList size={20} rows={systems.map((a) => ({
                    key: a.id, name: a.expand?.target?.name ?? '', color: a.expand?.severity?.color, severity: f.severity(a.expand?.severity), note: a.note,
                    search: [a.expand?.target?.name, a.note, a.expand?.severity?.name_en, a.expand?.severity?.name_he].join(' '),
                  }))} />
                </Fold>
                {/* Clashes stay in sight while the list is folded. */}
                <LoadError q={overlapCheck} text={t('load.overlaps')} />
                {overlaps.map((o) => (
                  <Link key={o.id + o.target} to={`/downtimes/${o.id}`} className="ovl">
                    <Icon name="warn" />{t('detail.overlap', { target: systems.find((a) => a.target === o.target)?.expand?.target?.name ?? '', name: o.name, when: f.day(o.start) })}
                  </Link>
                ))}
              </section>
            )}
            <ActivityFeed d={d} activity={activity} />
          </div>
        </div>
      </article>
      <ActionSheets d={d} open={sheet} person={person} onClose={() => setSheet(null)} />
    </div>
  )
}

/* ------------------------------------------------------------------ the top */

const STATUS_ICON: Record<Status, IconName> = {
  draft: 'edit', pending: 'clock', approved: 'approve', attention: 'warn', started: 'go', finished: 'flag', postponed: 'calendar', cancelled: 'decline',
}

/** A section that opens on request: its heading and count, and a short preview while it is closed. */
function Fold({ title, count, preview, children }: { title: string; count: number; preview?: ReactNode; children: ReactNode }) {
  return (
    <details className="fold">
      <summary>
        <h2 className="sec-h">{title} <span className="count">{count}</span></h2>
        <Icon name="chevron" />
        {preview}
      </summary>
      <div className="fold-in">{children}</div>
    </details>
  )
}

const NAMES = 5

/** The affected systems in one line: each name with the colour of its severity. */
function SystemNames({ systems }: { systems: ReturnType<typeof affected> }) {
  return (
    <span className="sys-names">
      {systems.slice(0, NAMES).map((a) => <span key={a.id}><SevDot color={a.expand?.severity?.color} /><bdi>{a.expand?.target?.name}</bdi></span>)}
      {systems.length > NAMES && <span dir="ltr">+{systems.length - NAMES}</span>}
    </span>
  )
}

/** The status, with the one fact that goes with it. */
function BigStatus({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const f = useFormat()
  const why = useStatusText()
  const aps = approvers(d)
  const more = d.status === 'pending' && aps.length ? t('detail.ofCount', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })
    : d.status === 'attention' ? why(d)
    : d.status === 'started' && d.end && new Date(d.end).getTime() > Date.now() ? t('dash.endsRel', { rel: f.relative(d.end) })
    : ''
  return (
    <p className={`big-st is-${d.status}`} data-status={d.status}>
      <Icon name={STATUS_ICON[d.status]} /><b>{f.status(d.status)}</b>{more && <>{' '}<span>{more}</span></>}
    </p>
  )
}

/** Who to ask, then the tags, on one line. The words for each are for screen readers only. */
function ContactAndTags({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const contact = d.expand?.contact ?? d.expand?.creator
  const tags = d.expand?.tags ?? []
  if (!contact && !tags.length) return null
  return (
    <dl className="d-facts">
      {contact && (
        <div className="d-contact">
          <dt className="sr">{t('detail.contact')}</dt>
          <dd>
            <Av name={contact.name} />
            {contact.email ? (
              <a href={`mailto:${contact.email}?subject=${encodeURIComponent(d.name)}`} title={contact.email}>
                <bdi>{contact.name}</bdi><Icon name="mail" /><span className="sr" dir="ltr">{contact.email}</span>
              </a>
            ) : <bdi>{contact.name}</bdi>}
          </dd>
        </div>
      )}
      {tags.length > 0 && (
        <div className="d-tags">
          <dt className="sr">{t('form.tags')}</dt>
          {tags.map((tg) => <dd key={tg.id} ><bdi>{tg.name}</bdi></dd>)}
        </div>
      )}
    </dl>
  )
}

/** [Sat 19] ── 8h ──> [Sun 20], each with its time below; how soon it is and the rollback time sit in between. */
function Window({ start, end, rollback }: { start: string; end: string; rollback: number }) {
  const { t } = useI18n()
  const f = useFormat()
  const stop = new Date(end).getTime()
  return (
    <span className="win">
      <CalendarPage at={start} label={t('form.starts')} />
      <span className="win-mid">
        <small>{f.soon(start)}</small>
        {end && <>
          <i className="win-line" />
          <b>{f.duration((stop - new Date(start).getTime()) / 60000)}</b>
          {rollback > 0 && (
            <small className="win-back" title={t('detail.rollbackBy', { time: f.hm(new Date(stop - rollback * 60000)) })}>
              {t('detail.rollbackTime', { time: f.duration(rollback) })}
            </small>
          )}
        </>}
      </span>
      {end && <CalendarPage at={end} label={t('form.ends')} />}
    </span>
  )
}

/** An empty calendar page. For someone who can set the date, all of it opens the form. */
function NoDate({ postponed, onPick }: { postponed: boolean; onPick?: () => void }) {
  const { t } = useI18n()
  const page = <span className="cal-page" aria-hidden="true"><i /><b>?</b></span>
  const note = t(postponed ? 'x.postponedNote' : 'common.tbd')
  if (!onPick) return <p className="no-date">{page}{note}</p>
  return (
    <button type="button" className="no-date" onClick={onPick}>
      {page}<span>{note} <span className="link">{t('x.pickDate')}</span></span>
    </button>
  )
}

function CalendarPage({ at, label }: { at: string; label: string }) {
  const f = useFormat()
  const { weekday, day, month } = f.page(at)
  return (
    <span className="win-end">
      <span className="sr">{label} </span>
      <span className="cal-page"><i>{weekday}</i> <b>{day}</b> <small>{month}</small></span>{' '}
      <Num>{f.hm(at)}</Num>
    </span>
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
  const now = useNow(d.end)
  const waiting = windowEnded(d, now) ? 0 : approvers(d).filter((p) => p.state === 'pending').length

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

  const vis: { icon: IconName; label: string; on: () => void; primary?: boolean }[] = []
  if (s === 'draft') vis.push({ icon: 'send', label: t('act.publish'), on: publish, primary: true }, { icon: 'edit', label: t('common.edit'), on: edit })
  if (s === 'postponed') vis.push({ icon: 'calendar', label: t('x.pickDate'), on: () => onSheet('reschedule'), primary: true }, { icon: 'edit', label: t('common.edit'), on: edit })
  if (live || s === 'started') vis.push({ icon: 'edit', label: t('common.edit'), on: edit })
  if (s === 'pending' && waiting) vis.push({ icon: 'remind', label: t('act.remindAll'), on: () => send() })
  if (['finished', 'cancelled'].includes(s)) vis.push({ icon: 'copy', label: t('act.duplicate'), on: dup })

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
        <button key={b.label} type="button" className={`btn ${b.primary ? 'primary' : ''}`} onClick={b.on} disabled={!!busy}><Icon name={b.icon} />{b.label}</button>
      ))}
      {more.length + danger.length > 0 && (
        <Menu align="start" items={[...more, ...danger]}
          trigger={<button type="button" className="btn ghost">{t('act.more')} <span aria-hidden="true">▾</span></button>} />
      )}
    </div>
  )
}

/** Someone's own words: a bar beside them says it is a quote, so there are no quotation marks. */
function Quote({ children, by }: { children: string; by?: string }) {
  return <q className="quote">{by && <small><bdi>{by}</bdi></small>}<bdi>{children}</bdi></q>
}

/** What went wrong in large words, the reason given, then one suggested way on and the others as links. */
function AttentionPanel({ d, onSheet }: { d: Downtime; onSheet: (k: SheetKind) => void }) {
  const { t } = useI18n()
  const { choices, busy, ended, rejected } = useAttentionChoices(d, onSheet)
  const aps = approvers(d)
  const no = aps.filter((p) => p.state === 'rejected')
  const title = ended
    ? rejected ? t('attn.endedDeclined') : t('attn.ended', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })
    : d.attention_reason === 'unapproved' || !no.length ? t('detail.attentionUnapproved')
    : t('dash.declinedBy', { who: no.map((p) => `\u2068${p.expand?.user?.name || p.expand?.user?.email || ''}\u2069`).join(', ') })
  const main = choices.find((c) => c.key === 'reschedule')
  const ordered = [...(main ? [main] : []), ...choices.filter((c) => c !== main)]
  return (
    <section className="attn" aria-labelledby="attn-h">
      <h2 id="attn-h"><Icon name="warn" /><span>{title}</span></h2>
      {!ended && no.filter((p) => p.reason).map((p) => <Quote key={p.id} by={no.length > 1 ? p.expand?.user?.name : undefined}>{p.reason!}</Quote>)}
      <div className="choices">
        {ordered.map((c) => (
          <Tooltip key={c.key}>
            <TooltipTrigger asChild>
              <button type="button" className={`choice ${c === main ? 'btn' : `link ${c.key === 'cancel' ? 'danger' : ''}`}`} onClick={c.on} disabled={busy}>
                {c === main && <Icon name={c.key} />}{c.label}
              </button>
            </TooltipTrigger>
            <TooltipContent sideOffset={6}>{c.desc}</TooltipContent>
          </Tooltip>
        ))}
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
  const now = useNow(d.end)
  if (!me || windowEnded(d, now) || user?.role === 'viewer' || !LIVE.includes(d.status)) return null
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
      <section className="decide" aria-labelledby="decide-h">
        <h2 id="decide-h" className="sr">{t('detail.canGoAhead')}</h2>
        <div className="btns">
          <button type="button" className="btn primary" disabled={!!busy} onClick={() => go('approved')}><Icon name="approve" />{t('act.approve')}</button>
          <button type="button" className="btn" disabled={!!busy} onClick={() => go('rejected')}><Icon name="decline" />{t('act.decline')}</button>
          {changing && <button type="button" className="btn ghost" onClick={() => setChanging(false)}>{t('common.cancel')}</button>}
        </div>
      </section>
    )
  }
  const declined = me.state === 'rejected'
  return (
    <section className="decide done">
      <p>
        <span className={declined ? 'neg' : 'pos'}>
          <Icon name={declined ? 'decline' : 'approve'} />{t('detail.yourDecision', { answer: t(declined ? 'pstate.rejected' : 'pstate.approved') })}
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
      {me.reason && <Quote>{me.reason}</Quote>}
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
  const now = useNow(d.end)
  const live = LIVE.includes(d.status) && !windowEnded(d, now)
  let line: ReactNode[] = []
  if (state !== 'pending') {
    const via = p.via === 'manual' ? t('pvia.manual', { name: `\u2068${p.expand?.recorded_by?.name ?? ''}\u2069` }) : p.via ? t(`pvia.${p.via}` as MessageKey) : ''
    const mark = p.via === 'manual' ? null : p.via === 'email' ? 'mail' : p.via === 'app' ? 'app' : null
    const at = p.decided_at && f.relative(p.decided_at)
    // "by email" / "in the app" is an icon with the words behind it; who recorded an answer is spelled out.
    line = mark ? [<span key="via" className="p-via" title={via}><Icon name={mark} /><span className="sr">{via} </span>{at}</span>] : [via, at]
  } else if (d.status !== 'draft') {
    line = [p.last_emailed ? t('p.emailed', { rel: f.relative(p.last_emailed) }) : t('x.notEmailed')]
  } else {
    line = [t('x.notEmailed')]
  }
  if (!u?.last_seen && state === 'pending') line.push(<span className="warn">{t('p.neverSignedIn')}</span>)
  line = [<span key="state" className="p-st">{t(`pstate.${state}` as MessageKey)}</span>, ...line.filter(Boolean)]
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
    <li className={`person ps-row-${state}`}>
      <Av name={u?.name} />
      <span className="pm">
        <b><bdi>{u?.name || u?.email}</bdi>{p.user === user?.id && <> <small>({t('common.you')})</small></>}</b>
        <small>{line.map((x, i) => <Fragment key={i}><span className="p-bit">{x}{i < line.length - 1 && ' ·'}</span>{' '}</Fragment>)}</small>
        {state === 'rejected' && p.reason && <Quote>{p.reason}</Quote>}
      </span>
      {(canAct || canUndo) && (
        <span className="p-acts">
          {canAct && <MiniAct icon="edit" label={t('act.record')} onClick={() => onRecord?.(p)} />}
          {canAct && <MiniAct icon="mail" label={t('act.sendAgain')} disabled={!!busy} onClick={again} />}
          {canUndo && <MiniAct icon="undo" label={t('x.undoRecorded')} disabled={!!busy} onClick={undoRecorded} />}
        </span>
      )}
      <span className={`pst ps-${state}`}><Icon name={state === 'approved' ? 'approve' : state === 'rejected' ? 'decline' : 'clock'} /></span>
    </li>
  )
}

/** A small icon button named by its tooltip; on touch screens the name is printed beside it. */
function MiniAct({ icon, label, disabled, onClick }: { icon: IconName; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="p-act" aria-label={label} disabled={disabled} onClick={onClick}>
          <Icon name={icon} /><span aria-hidden="true">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent sideOffset={4}>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Approvers, people who came from a group fold into one expandable row. */
function Approvals({ d, onRecord }: { d: Downtime; onRecord: (p: Participant) => void }) {
  const { t } = useI18n()
  const priority = (p: Participant) => (p.state === 'rejected' ? 0 : p.state === 'approved' ? 2 : 1)
  const aps = approvers(d).sort((a, b) => priority(a) - priority(b))
  const ok = aps.filter((p) => p.state === 'approved').length
  if (!aps.length) return null
  return (
    <section className="d-sec" aria-labelledby="ap-h">
      <h2 className="sec-h" id="ap-h">{t('detail.approvals')} <span className="count">{ok}/{aps.length}</span></h2>
      <ApprovalBar ok={ok} no={aps.filter((p) => p.state === 'rejected').length} total={aps.length} />
      <Scroller labelledBy="ap-h"><GroupedPeople size={20} openUpTo={6} people={aps} keyOf={(p) => p.id} groupOf={(p) => p.group_name || undefined}
        searchOf={(p) => [p.expand?.user?.name, p.expand?.user?.email].join(' ')}
        renderPerson={(p) => <PersonRow p={p} d={d} onRecord={onRecord} />}
        groupNote={(ms) => t('x.groupProgress', { ok: ms.filter((x) => x.state === 'approved').length, of: ms.length })} /></Scroller>
    </section>
  )
}

/** The count above it, drawn: approved, declined, still waiting. One block per person while they fit. */
function ApprovalBar({ ok, no, total }: { ok: number; no: number; total: number }) {
  const parts = total <= 16
    ? Array.from({ length: total }, (_, i) => ({ tone: i < ok ? 'ok' : i < ok + no ? 'no' : '', n: 1 }))
    : [{ tone: 'ok', n: ok }, { tone: 'no', n: no }, { tone: '', n: total - ok - no }].filter((x) => x.n)
  return <div className="ap-bar" aria-hidden="true">{parts.map((x, i) => <i key={i} className={x.tone} style={{ flexGrow: x.n }} />)}</div>
}

function Informed({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const inf = participants(d).filter((p) => p.kind === 'inform')
  if (!inf.length) return null
  return (
    <section className="d-informed">
      <Fold title={t('detail.informed')} count={inf.length}>
        <InformedChips size={24} namesUpTo={6} people={inf.map((p) => ({ key: p.id, name: p.expand?.user?.name ?? '', email: p.expand?.user?.email, group: p.group_name || undefined }))} />
      </Fold>
    </section>
  )
}

/* ------------------------------------------------------------------ activity */

const EVENT_ICONS: Record<string, IconName> = {
  comment: 'comment', created: 'plus', drafted: 'edit', published: 'send', edited: 'edit', approved: 'approve', approved_all: 'approve',
  declined: 'decline', decline_reason: 'comment', recorded: 'edit', recorded_how: 'comment', reminded: 'remind', postponed: 'reschedule',
  rescheduled: 'reschedule', cancelled: 'cancel', attention: 'warn', override: 'go', override_undone: 'undo', undone: 'undo',
  started: 'go', finished: 'approve', participant_added: 'person', participant_removed: 'minus',
}
const EVENT_TONES: Record<string, string> = { approved: 'ok', approved_all: 'ok', finished: 'ok', declined: 'no', cancelled: 'no', attention: 'warn' }
const FEED = 40

function ActivityFeed({ d, activity }: { d: Downtime; activity: Activity[] }) {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const [limit, setLimit] = useState(FEED)
  const [text, setText] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const { run, busy } = useAction()

  const post = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return field.current?.focus()
    if (!user) return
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
    if (a.type === 'cancelled' && data.quiet) return t('ev.cancelledQuiet', { actor })
    if (a.type === 'undone') {
      const answer = t(data.decision === 'approved' ? 'pstate.approved' : 'pstate.rejected')
      return a.actor === a.subject ? t('ev.undone', { subject, answer }) : t('ev.undoneBy', { actor, subject, answer })
    }
    if (a.type === 'recorded_how') return t('ev.recorded_how', { how: t(`how.${String(data.how || 'other')}` as MessageKey) })
    return t(`ev.${a.type}` as MessageKey, { actor, subject })
  }

  // Planning adds people one by one; several in a row by the same person read as one event.
  const rows: { a: Activity; added: string[] }[] = []
  for (const a of activity) {
    const last = rows.at(-1)
    const name = a.type === 'participant_added' ? a.expand?.subject?.name ?? '' : ''
    if (name && last?.added.length && last.a.actor === a.actor && f.day(last.a.created) === f.day(a.created)) last.added.push(name)
    else rows.push({ a, added: name ? [name] : [] })
  }

  const days: { day: string; items: typeof rows }[] = []
  for (const e of rows.slice(0, limit)) {
    const day = f.day(e.a.created)
    if (days.at(-1)?.day === day) days.at(-1)!.items.push(e)
    else days.push({ day, items: [e] })
  }

  return (
    <section className="d-activity" aria-labelledby="act-h">
        <h2 className="sec-h" id="act-h">{t('detail.activity')} {activity.length > 0 && <span className="count">{activity.length}</span>}</h2>
        {user?.role !== 'viewer' || participants(d).some((p) => p.user === user?.id) ? (
          <form className="comment" onSubmit={post}>
            <input ref={field} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('detail.commentPh')} aria-label={t('detail.commentPh')} />
            <button className="btn primary" disabled={busy === 'post'}><Icon name="send" />{t('detail.post')}</button>
          </form>
        ) : null}
        <div className="feed">
          {days.map(({ day, items }) => (
            <section key={items[0].a.id} aria-label={day}>
              <h3>{day}</h3>
              <ol>
                {items.map(({ a, added }) => (
                  <li key={a.id} className={EVENT_TONES[a.type]}>
                    <Icon name={EVENT_ICONS[a.type] ?? 'edit'} />
                    <span className="a-t">
                      {added.length > 1 ? t('ev.addedMany', { actor: a.expand?.actor?.name ?? t('ev.system'), n: added.length }) : describe(a)}
                      {added.length > 1 && <small>{added.map((n) => `\u2068${n}\u2069`).join(', ')}</small>}
                      {a.text && (a.type === 'comment' ? <small dir="auto">{a.text}</small> : <Quote>{a.text}</Quote>)}
                    </span>
                    <time dateTime={a.created}><Num>{f.hm(a.created)}</Num></time>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {limit < rows.length && <button type="button" className="link sm more-link" onClick={() => setLimit(limit + FEED)}>{t('detail.older')}</button>}
        </div>
    </section>
  )
}

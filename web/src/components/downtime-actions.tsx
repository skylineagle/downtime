import { segmentedControl, segmentedIndicator, fieldGroup, noticeStyles, buttonRow } from '@/components/ui/control-styles'
import { Input, Select } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field-error'
import { SlidingIndicator } from '@/components/ui/sliding-indicator'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Sheet } from '@/components/bits'
import { Icon } from '@/components/icons'
import { DateTimeField, type TimeDraft } from '@/components/date-time'
import { ensureUsers, PeopleList } from '@/components/pickers'
import { SendBackSheet } from '@/components/send-back-sheet'
import { useNow } from '@/hooks/use-now'
import { useRefreshDowntimes } from '@/hooks/use-refresh-downtimes'
import { useFormat, useI18n } from '@/lib/i18n'
import { approvers, participants, pb, windowEnded, type Downtime, type Participant } from '@/lib/pb'
import { cancelDowntime, recordAnswer, resend, reschedule, resolve, undoDecision, useAction } from '@/lib/queries'
import { shake } from '@/lib/shake'
import { undoToast } from '@/lib/undo-toast'

export type SheetKind = 'record' | 'reschedule' | 'postpone' | 'swap' | 'cancel' | 'delete' | 'late' | 'sendBack'

export interface Choice {
  key: 'go' | 'reschedule' | 'remind' | 'swap' | 'cancel'
  label: string
  desc: string
  on: () => void
}

/** What an admin can do about a held downtime. Used by the downtime page and the cards on home. */
export function useAttentionChoices(d: Downtime, onSheet: (k: SheetKind) => void) {
  const { t, tn } = useI18n()
  const refresh = useRefreshDowntimes()
  const { run, busy } = useAction()
  const now = useNow(d.start, d.end)
  const aps = approvers(d)
  const rejected = aps.find((p) => p.state === 'rejected')
  const began = !!d.start && new Date(d.start).getTime() <= now
  const ended = windowEnded(d, now)

  const goAhead = async () => {
    // Inside the window it starts within a minute and can't be taken back.
    if (new Date(d.start).getTime() <= Date.now()) return onSheet('late')
    if (!(await run('go', () => resolve(d.id, 'proceed')))) return
    refresh()
    // Can be taken back until the start time; the server refuses after that.
    undoToast(t('x.goingAhead'), {
      label: t('x.undo'),
      onUndo: () => void run('undo-go', () => resolve(d.id, 'undo_proceed'), t('x.goAheadUndone')).then((ok) => ok && refresh()),
    })
  }
  const remind = () => void run('remind', async () => {
    const r = await resend(d.id)
    toast.success(tn('act.remindSent', r.sent))
    refresh()
  })

  const late = d.attention_reason === 'unapproved'
  const go: Choice = {
    key: 'go', label: t(late || began ? 'act.startAnyway' : 'act.goAhead'), desc: t(late ? 'x.d.startAnyway' : 'x.d.goAhead'), on: () => void goAhead(),
  }
  const move: Choice = { key: 'reschedule', label: t('act.reschedule'), desc: t('x.d.reschedule'), on: () => onSheet('reschedule') }
  const ask: Choice = late
    ? { key: 'remind', label: t('act.remindAll'), desc: t('x.d.remind'), on: remind }
    : { key: 'swap', label: t('act.swap'), desc: t('x.d.swap', { name: rejected?.expand?.user?.name ?? '' }), on: () => onSheet('swap') }
  const cancel: Choice = { key: 'cancel', label: t('act.cancelDowntime'), desc: t('x.d.cancel'), on: () => onSheet('cancel') }
  const choices = (ended ? [move, cancel] : [go, move, ask, cancel]).map((c) => ({ ...c, label: c.label.replace('…', '') }))
  return { choices, busy, ended, rejected }
}

interface SheetProps { d: Downtime; open: boolean; onClose: () => void }

/**
 * One place that renders whichever action sheet is open. The last one stays mounted while it
 * animates out; opening again starts a fresh one.
 */
export function ActionSheets({ d, open, person, onClose }: { d: Downtime; open: SheetKind | null; person?: Participant | null; onClose: () => void }) {
  const [last, setLast] = useState({ kind: open, person, open: !!open, n: 0 })
  if (!!open !== last.open || (open && open !== last.kind))
    setLast(open ? { kind: open, person, open: true, n: last.n + 1 } : { ...last, open: false })
  const key = last.n
  const rest = { d, open: last.open, onClose }
  switch (last.kind) {
    case 'record': return <RecordSheet key={key} {...rest} person={last.person ?? null} />
    case 'reschedule':
    case 'postpone': return <RescheduleSheet key={key} {...rest} mode={last.kind} />
    case 'swap': return <SwapSheet key={key} {...rest} />
    case 'cancel': return <CancelSheet key={key} {...rest} />
    case 'late': return <LateStartSheet key={key} {...rest} />
    case 'sendBack': return <SendBackSheet key={key} {...rest} />
    case 'delete': return <DeleteSheet key={key} {...rest} />
    default: return null
  }
}

const close = (onClose: () => void) => (v: boolean) => !v && onClose()

/* ------------------------------------------------------------------ record an answer */

function RecordSheet({ d, open, person, onClose }: SheetProps & { person: Participant | null }) {
  const { t } = useI18n()
  const refresh = useRefreshDowntimes()
  const { run, busy } = useAction()
  const waiting = approvers(d).filter((p) => p.state === 'pending')
  const [who, setWho] = useState(person?.id ?? waiting[0]?.id ?? '')
  const [how, setHow] = useState<'phone' | 'in_person' | 'other'>('phone')
  const [note, setNote] = useState('')
  const p = approvers(d).find((x) => x.id === who)
  const submit = async (decision: 'approved' | 'rejected') => {
    if (!p) return
    if (await run(decision, () => recordAnswer(p.id, decision, how, note.trim()))) {
      refresh()
      onClose()
      undoToast(t('x.recorded'), {
        label: t('x.undo'),
        onUndo: () => void undoDecision(p.id).then(() => { refresh(); toast.success(t('x.undone')) }, () => toast.error(t('common.error'))),
      })
    }
  }
  return (
    <Sheet open={open} onOpenChange={close(onClose)} title={t('rec.title', { name: p?.expand?.user?.name ?? '' })}>
      <p className="muted text-(--mute)">{t('rec.text')}</p>
      {!person && waiting.length > 1 && (
        <label className={fieldGroup}>
          <span>{t('x.whoAnswered')}</span>
          <Select value={who} onChange={(e) => setWho(e.target.value)}>
            {waiting.map((w) => <option key={w.id} value={w.id}>{w.expand?.user?.name}</option>)}
          </Select>
        </label>
      )}
      <div className={fieldGroup}>
        <span id="rec-how">{t('rec.how')}</span>
        <div className={segmentedControl} role="radiogroup" aria-labelledby="rec-how">
          {(['phone', 'in_person', 'other'] as const).map((h) => (
            <button key={h} type="button" role="radio" aria-checked={how === h} aria-pressed={how === h} onClick={() => setHow(h)}>{t(`how.${h}`)}</button>
          ))}
          <SlidingIndicator active={how} className={segmentedIndicator} />
        </div>
      </div>
      <label className={fieldGroup}>
        <span>{t('rec.note')} <small>{t('common.optional')}</small></span>
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('rec.notePh')} />
      </label>
      <div className={buttonRow}>
        <Button type="button" variant="default" busy={busy === 'approved'} disabled={!!busy || !p} onClick={() => submit('approved')}>{t('rec.yes')}</Button>
        <Button type="button" busy={busy === 'rejected'} disabled={!!busy || !p} onClick={() => submit('rejected')}>{t('rec.no')}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ reschedule / postpone */

function RescheduleSheet({ d, open, mode, onClose }: SheetProps & { mode: 'reschedule' | 'postpone' }) {
  const { t } = useI18n()
  const f = useFormat()
  const refresh = useRefreshDowntimes()
  const { run, busy } = useAction()
  const lengthMin = d.start && d.end ? Math.round((new Date(d.end).getTime() - new Date(d.start).getTime()) / 60000) : 120
  const [start, setStart] = useState(() => {
    if (d.start) {
      // Same time a week later, or the first such week still ahead.
      const s = new Date(d.start)
      do s.setDate(s.getDate() + 7)
      while (s.getTime() <= Date.now())
      return s
    }
    const s = new Date()
    s.setDate(s.getDate() + 7)
    s.setHours(22, 0, 0, 0)
    return s
  })
  const [end, setEnd] = useState(() => new Date(start.getTime() + lengthMin * 60000))
  const [reason, setReason] = useState('')
  const postpone = mode === 'postpone'
  const [draft, setDraft] = useState<TimeDraft | null>(null)
  const [endDraft, setEndDraft] = useState<TimeDraft | null>(null)
  const newLength = Math.round((end.getTime() - start.getTime()) / 60000)
  const backwards = !draft && !endDraft && newLength <= 0
  // Moving the start takes the end along, so the length only changes when the end is edited.
  const moveStart = (s: Date) => {
    setEnd(new Date(s.getTime() + (newLength > 0 ? newLength : lengthMin) * 60000))
    setEndDraft(null)
    setStart(s)
  }
  const submit = async () => {
    if (!postpone && (draft || endDraft || backwards)) {
      const field = document.querySelector<HTMLElement>('.sheet [aria-invalid]')
      field?.focus()
      return shake(field)
    }
    const ok = await run('go', () => reschedule(d.id, postpone ? { tbd: true, reason } : { start: start.toISOString(), end: end.toISOString(), reason }),
      t(postpone ? 'x.postponed' : 'x.rescheduled'))
    if (ok) {
      refresh()
      onClose()
    }
  }
  return (
    <Sheet open={open} onOpenChange={close(onClose)} title={t(postpone ? 'rs.titlePostpone' : 'rs.titleReschedule', { name: d.name })}>
      <p className="muted text-(--mute)">{t('rs.text')}</p>
      {postpone ? (
        <p className={noticeStyles}>{t('rs.tbd')}</p>
      ) : (
        <>
          <div className={fieldGroup}>
            <label htmlFor="rs-start">{t('x.newStart')}</label>
            <DateTimeField id="rs-start" label={t('x.newStart')} value={start} onChange={moveStart} draft={draft} onDraft={setDraft} describedBy={draft ? 'rs-err' : undefined} />
            {draft && <FieldError id="rs-err">{t('form.badTime')}</FieldError>}
          </div>
          <div className={fieldGroup}>
            <label htmlFor="rs-end">{t('x.newEnd')}</label>
            <DateTimeField id="rs-end" label={t('x.newEnd')} value={end} onChange={setEnd} draft={endDraft} onDraft={setEndDraft} invalid={backwards}
              describedBy={endDraft || backwards ? 'rs-end-err' : 'rs-len'} />
            {endDraft || backwards
              ? <FieldError id="rs-end-err">{t(endDraft ? 'form.badTime' : 'form.needTimes')}</FieldError>
              : !draft && (
                <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0" id="rs-len" aria-live="polite">
                  {d.start && newLength !== lengthMin
                    ? t('x.lengthWas', { len: f.duration(newLength), was: f.duration(lengthMin) })
                    : t('form.length', { len: f.duration(newLength) })}
                </p>
              )}
          </div>
        </>
      )}
      <label className={fieldGroup}>
        <span>{t('rs.reason')} <small>{t('common.optional')}</small></span>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('rs.reasonPh')} />
      </label>
      <div className={buttonRow}>
        <Button type="button" variant="default" busy={!!busy} onClick={submit}>{t('rs.submit')}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ swap an approver */

function SwapSheet({ d, open, onClose }: SheetProps) {
  const { t } = useI18n()
  const refresh = useRefreshDowntimes()
  const { run, busy } = useAction()
  const ps = approvers(d)
  const [from, setFrom] = useState(() => (ps.find((p) => p.state === 'rejected') ?? ps.find((p) => p.state === 'pending') ?? ps[0])?.id ?? '')
  const fromP = ps.find((p) => p.id === from)
  const taken = new Set(participants(d).filter((p) => p.kind === 'approve').map((p) => p.expand?.user?.email ?? ''))

  const swap = async (to: { email: string; name: string; userId?: string; emailOnly?: boolean }) => {
    if (!fromP || busy) return
    const ok = await run('swap', async () => {
      const ids = await ensureUsers([to])
      const uid = ids.get(to.email)!
      // An informed person becoming an approver: drop the inform row first.
      const existing = participants(d).find((p) => p.user === uid)
      if (existing) await pb.collection('downtime_participants').delete(existing.id)
      await pb.collection('downtime_participants').create({ downtime: d.id, user: uid, kind: 'approve' })
      await pb.collection('downtime_participants').delete(fromP.id)
    }, t('x.swapped', { name: to.name }))
    if (ok) {
      refresh()
      onClose()
    }
  }
  return (
    <Sheet open={open} onOpenChange={close(onClose)} title={t('swap.title')}>
      {fromP && <p className="muted text-(--mute)">{t('swap.text', { name: fromP.expand?.user?.name ?? '' })}</p>}
      {ps.length > 1 && (
        <fieldset className={fieldGroup}>
          <legend className="mb-1.5 font-medium">{t('x.swapWho')}</legend>
          <div className="grid gap-2">
            {ps.map((p) => (
              <label key={p.id} className="radio flex gap-2.5 items-center py-2 px-3 border border-(--line2) rounded-(--r) cursor-pointer [transition:border-color_0.15s,background_0.15s] hover:border-(--mute) active:bg-(--soft) [&:has(input:checked)]:border-(--ink)">
                <Input type="radio" name="swap-from" checked={from === p.id} onChange={() => setFrom(p.id)} />
                <span className="min-w-0 flex-1"><bdi>{p.expand?.user?.name}</bdi></span>
                <small>{t(`pstate.${p.state || 'pending'}`)}</small>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className={fieldGroup} style={{ marginBottom: 0 }}>
        <span>{t('swap.pick')}</span>
        <PeopleList taken={taken} withGroups={false} autoFocus={ps.length <= 1}
          onPick={(people) => people[0] && swap(people[0])} />
      </div>
      <div className={buttonRow}>
        <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
      </div>
    </Sheet>
  )
}

/* ------------------------------------------------------------------ cancel / delete */

function CancelSheet({ d, open, onClose }: SheetProps) {
  const { t } = useI18n()
  const refresh = useRefreshDowntimes()
  const { run, busy } = useAction()
  const [reason, setReason] = useState('')
  const [err, setErr] = useState(false)
  const draft = d.status === 'draft' // nobody was told about it, so there is nobody to email
  const title = t('act.cancelDowntime').replace('…', '')
  const submit = async (email: boolean) => {
    if (email && !reason.trim()) {
      setErr(true)
      const field = document.getElementById('cx-reason')
      field?.focus()
      shake(field)
      return
    }
    if (await run(email ? 'email' : 'quiet', () => cancelDowntime(d.id, reason.trim(), email), t(email ? 'x.cancelled' : 'x.cancelledQuiet'))) {
      refresh()
      onClose()
    }
  }
  return (
    <Sheet open={open} onOpenChange={close(onClose)} title={title}>
      <p>{t('act.confirmCancel', { name: d.name })}</p>
      <label className={`${fieldGroup} ${err ? 'bad' : ''}`}>
        <span>{t(draft ? 'cx.reason' : 'act.cancelReason')}{draft && <> <small>{t('common.optional')}</small></>}</span>
        <Input id="cx-reason" value={reason} onChange={(e) => { setReason(e.target.value); setErr(false) }}
          aria-invalid={err || undefined} aria-describedby={err ? 'cx-err' : undefined} />
      </label>
      {err && <FieldError id="cx-err">{t('x.reasonNeeded')}</FieldError>}
      <div className={`${buttonRow} ${draft ? '' : 'cx-btns grid grid-cols-[repeat(auto-fit,_minmax(11.875rem,_1fr))] [&_.ghost]:[grid-column:1_/_-1]'}`}>
        {draft ? (
          <Button type="button" variant="destructive" busy={!!busy} onClick={() => void submit(false)}>{title}</Button>
        ) : (
          <>
            <Button type="button" variant="destructive" busy={busy === 'email'} disabled={!!busy} onClick={() => void submit(true)}><Icon name="mail" />{t('cx.withEmail')}</Button>
            <Button type="button" busy={busy === 'quiet'} disabled={!!busy} aria-describedby="cx-quiet" onClick={() => void submit(false)}><Icon name="mailOff" />{t('cx.noEmail')}</Button>
          </>
        )}
        <Button type="button" variant="ghost" onClick={onClose}>{t('x.keepIt')}</Button>
      </div>
      {!draft && <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0 cx-quiet [.sheet_&]:[margin:0.5rem_0_0] [.sheet_&]:text-center" id="cx-quiet">{t('cx.quietHint')}</p>}
    </Sheet>
  )
}

/** Starting inside the window can't be taken back, so it asks first. */
function LateStartSheet({ d, open, onClose }: SheetProps) {
  const { t } = useI18n()
  const f = useFormat()
  const now = useNow(d.end, new Date(Date.now() + 60_000).toISOString())
  const refresh = useRefreshDowntimes()
  const { run, busy } = useAction()
  const left = Math.ceil((new Date(d.end).getTime() - now) / 60000)
  const submit = async () => {
    const ok = await run('late', () => resolve(d.id, 'proceed'), t('x.goingAhead'))
    refresh()
    if (ok) onClose()
  }
  if (left <= 0) {
    return (
      <Sheet open={open} onOpenChange={close(onClose)} title={t('attn.endedShort')}>
        <div className={buttonRow}><Button type="button" onClick={onClose}>{t('common.close')}</Button></div>
      </Sheet>
    )
  }
  return (
    <Sheet open={open} onOpenChange={close(onClose)} title={t('attn.lateTitle', { left: f.duration(left) })}>
      <p>{t('attn.lateText')}</p>
      <div className={buttonRow}>
        <Button type="button" variant="default" busy={!!busy} onClick={submit}>{t('attn.lateGo')}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
      </div>
    </Sheet>
  )
}

function DeleteSheet({ d, open, onClose }: SheetProps) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { run, busy } = useAction()
  const submit = async () => {
    const ok = await run('delete', () => pb.collection('downtimes').delete(d.id), t('x.deleted'))
    if (ok) {
      onClose()
      navigate('/')
      qc.invalidateQueries({ queryKey: ['downtimes'] })
    }
  }
  return (
    <Sheet open={open} onOpenChange={close(onClose)} title={t('act.delete')}>
      <p>{t('act.confirmDelete', { name: d.name })}</p>
      <div className={buttonRow}>
        <Button type="button" variant="destructive" busy={!!busy} onClick={submit}>{t('common.delete')}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
      </div>
    </Sheet>
  )
}

/** Toast after a successful write, used by plain actions. */
export const done = (msg: string) => toast.success(msg)

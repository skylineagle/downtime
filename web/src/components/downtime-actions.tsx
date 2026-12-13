import { useQueryClient } from '@tanstack/react-query'
import { useAction } from '@/lib/queries'
import { Loader2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from '@yusufceng1z/ding-react'
import { UserAvatar } from '@/components/bits'
import { DateTimeField } from '@/components/date-time'
import { PeopleSearch, ensureUsers, type PickedPerson } from '@/components/pickers'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/animate-ui/components/radix/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useFormat, useI18n } from '@/lib/i18n'
import { pb, participants, type Downtime, type Participant } from '@/lib/pb'
import { recordAnswer, reschedule, resolve } from '@/lib/queries'
import { cn } from '@/lib/utils'

function useRefresh() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    qc.invalidateQueries({ queryKey: ['activity'] })
  }
}

function useBusy() {
  const { run: act, pending } = useAction()
  return { busy: pending, run: (fn: () => Promise<unknown>, ok?: string) => act('run', fn, ok) }
}

/* ------------------------------------------------------------------ reschedule / postpone */

export function RescheduleDialog({ d, mode, open, onOpenChange }: { d: Downtime; mode: 'postpone' | 'reschedule'; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useI18n()
  const f = useFormat()
  const refresh = useRefresh()
  const { busy, run } = useBusy()
  const lengthMin = d.start && d.end ? (new Date(d.end).getTime() - new Date(d.start).getTime()) / 60000 : 120
  const [start, setStart] = useState<Date | null>(() => {
    const s = d.start ? new Date(d.start) : new Date()
    s.setDate(s.getDate() + 7)
    return s
  })
  const [end, setEnd] = useState<Date | null>(() => (start ? new Date(start.getTime() + lengthMin * 60000) : null))
  const [tbd, setTbd] = useState(false)
  const [reason, setReason] = useState('')

  const submit = async () => {
    if (!tbd && (!start || !end || end <= start)) return toast.error(t('form.needTimes'))
    const ok = await run(() =>
      reschedule(d.id, tbd ? { tbd: true, reason } : { start: start!.toISOString(), end: end!.toISOString(), reason }),
    )
    if (ok) {
      refresh()
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t(mode === 'postpone' ? 'rs.titlePostpone' : 'rs.titleReschedule', { name: d.name })}</DialogTitle>
          <DialogDescription>{t('rs.text')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="radio" checked={!tbd} onChange={() => setTbd(false)} className="accent-primary" /> {t('rs.newDate')}
          </label>
          <div className={cn('space-y-2 ps-6', tbd && 'pointer-events-none opacity-40')}>
            <DateTimeField
              value={start}
              onChange={(s) => {
                setStart(s)
                setEnd(new Date(s.getTime() + lengthMin * 60000))
              }}
            />
            <DateTimeField value={end} onChange={setEnd} />
            {start && end && end > start && <p className="text-xs text-muted-foreground">{t('form.length', { len: f.duration((end.getTime() - start.getTime()) / 60000) })}</p>}
          </div>
          {mode === 'postpone' && (
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="radio" checked={tbd} onChange={() => setTbd(true)} className="accent-primary" /> {t('rs.tbd')}
            </label>
          )}
          <div className="space-y-2">
            <Label htmlFor="rs-reason">{t('rs.reason')}</Label>
            <Input id="rs-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('rs.reasonPh')} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.back')}
          </Button>
          <Button onClick={submit} disabled={!!busy}>
            {busy && <Loader2 className="animate-spin" />} {t('rs.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ swap an approver */

export function SwapDialog({ d, open, onOpenChange }: { d: Downtime; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useI18n()
  const refresh = useRefresh()
  const { busy, run } = useBusy()
  const ps = participants(d).filter((p) => p.kind === 'approve')
  const [from, setFrom] = useState<string>(() => (ps.find((p) => p.state === 'rejected') ?? ps[0])?.id ?? '')
  const [to, setTo] = useState<PickedPerson | null>(null)
  const taken = new Set(participants(d).map((p) => p.expand?.user?.email ?? ''))
  const fromP = ps.find((p) => p.id === from)

  const submit = async () => {
    if (!fromP || !to) return
    const ok = await run(async () => {
      const ids = await ensureUsers([to])
      const uid = ids.get(to.email)!
      // An informed person becoming an approver: drop the inform row first.
      const existing = participants(d).find((p) => p.user === uid)
      if (existing) await pb.collection('downtime_participants').delete(existing.id)
      await pb.collection('downtime_participants').create({ downtime: d.id, user: uid, kind: 'approve' })
      await pb.collection('downtime_participants').delete(fromP.id)
    })
    if (ok) {
      refresh()
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('swap.title')}</DialogTitle>
          {fromP && <DialogDescription>{t('swap.text', { name: fromP.expand?.user?.name ?? '' })}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-2">
          {ps.map((p) => (
            <label key={p.id} className={cn('flex cursor-pointer items-center gap-3 rounded-2xl border p-2', from === p.id && 'border-primary bg-accent/50')}>
              <input type="radio" checked={from === p.id} onChange={() => setFrom(p.id)} className="accent-primary" />
              <UserAvatar name={p.expand?.user?.name} className="size-7" />
              <span className="flex-1 text-sm font-medium">{p.expand?.user?.name}</span>
              <span className="text-xs text-muted-foreground">{t(`pstate.${p.state || 'pending'}`)}</span>
            </label>
          ))}
        </div>
        <div className="space-y-2">
          <Label>{t('swap.pick')}</Label>
          <div className="flex flex-wrap items-center gap-2">
            {to && (
              <span className="flex items-center gap-2 rounded-full bg-muted py-1 ps-1 pe-3 text-sm">
                <UserAvatar name={to.name} className="size-6" /> {to.name}
              </span>
            )}
            <PeopleSearch label={t('common.add')} taken={taken} withGroups={false} allowEmail onPick={(p) => setTo(p[0] ?? null)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.back')}
          </Button>
          <Button onClick={submit} disabled={!!busy || !to || !fromP}>
            {busy && <Loader2 className="animate-spin" />} {t('swap.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ cancel */

export function CancelDialog({ d, open, onOpenChange }: { d: Downtime; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useI18n()
  const refresh = useRefresh()
  const { busy, run } = useBusy()
  const [reason, setReason] = useState('')
  const submit = async () => {
    if (await run(() => resolve(d.id, 'cancel', reason))) {
      refresh()
      onOpenChange(false)
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('act.cancelDowntime').replace('…', '')}</DialogTitle>
          <DialogDescription>{t('act.confirmCancel', { name: d.name })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="cx-reason">{t('act.cancelReason')}</Label>
          <Input id="cx-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.back')}
          </Button>
          <Button variant="destructive" onClick={submit} disabled={!!busy}>
            {busy && <Loader2 className="animate-spin" />} {t('act.cancelDowntime').replace('…', '')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ record a phone answer */

export function RecordDialog({ p, open, onOpenChange }: { p: Participant | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useI18n()
  const refresh = useRefresh()
  const { busy, run } = useBusy()
  const [how, setHow] = useState('phone')
  const [note, setNote] = useState('')
  const submit = async (decision: 'approved' | 'rejected') => {
    if (!p) return
    if (await run(() => recordAnswer(p.id, decision, how, note))) {
      refresh()
      onOpenChange(false)
      setNote('')
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('rec.title', { name: p?.expand?.user?.name ?? '' })}</DialogTitle>
          <DialogDescription>{t('rec.text')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label>{t('rec.how')}</Label>
          <div className="flex flex-wrap gap-4 text-sm">
            {(['phone', 'in_person', 'other'] as const).map((h) => (
              <label key={h} className="flex items-center gap-1.5">
                <input type="radio" name="how" checked={how === h} onChange={() => setHow(h)} className="accent-primary" /> {t(`how.${h}`)}
              </label>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rec-note">
            {t('rec.note')} <span className="font-normal text-muted-foreground">{t('common.optional')}</span>
          </Label>
          <Input id="rec-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('rec.notePh')} />
        </div>
        <DialogFooter className="sm:justify-stretch">
          <Button variant="outline" className="flex-1" onClick={() => submit('rejected')} disabled={!!busy}>
            {t('rec.no')}
          </Button>
          <Button className="flex-1" onClick={() => submit('approved')} disabled={!!busy}>
            {t('rec.yes')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------------ "needs attention" action row */

export function AttentionActions({ d, size = 'sm', extra }: { d: Downtime; size?: 'sm' | 'default'; extra?: ReactNode }) {
  const { t } = useI18n()
  const refresh = useRefresh()
  const { busy, run } = useBusy()
  const [dlg, setDlg] = useState<null | 'reschedule' | 'swap' | 'cancel'>(null)
  const unapproved = d.attention_reason === 'unapproved'
  return (
    <div className="flex flex-wrap gap-2">
      <Button size={size} variant="outline" className="rounded-full" disabled={!!busy} onClick={async () => (await run(() => resolve(d.id, 'proceed'))) && refresh()}>
        {busy && <Loader2 className="animate-spin" />}
        {unapproved ? t('act.startAnyway') : t('act.goAhead')}
      </Button>
      <Button size={size} variant="outline" className="rounded-full" onClick={() => setDlg('reschedule')}>
        {t('act.reschedule')}
      </Button>
      {!unapproved && (
        <Button size={size} variant="outline" className="rounded-full" onClick={() => setDlg('swap')}>
          {t('act.swap')}
        </Button>
      )}
      <Button size={size} variant="ghost" className="rounded-full text-muted-foreground" onClick={() => setDlg('cancel')}>
        {t('act.cancelDowntime')}
      </Button>
      {extra}
      {dlg === 'reschedule' && <RescheduleDialog d={d} mode="reschedule" open onOpenChange={(v) => !v && setDlg(null)} />}
      {dlg === 'swap' && <SwapDialog d={d} open onOpenChange={(v) => !v && setDlg(null)} />}
      {dlg === 'cancel' && <CancelDialog d={d} open onOpenChange={(v) => !v && setDlg(null)} />}
    </div>
  )
}

import { useRef, useState, type FC } from 'react'
import { Sheet } from '@/components/bits'
import { SchedulePicker } from '@/components/schedule-picker'
import { Button } from '@/components/ui/button'
import { buttonRow, fieldGroup, noticeStyles } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import { useNow } from '@/hooks/use-now'
import { useRefreshDowntimes } from '@/hooks/use-refresh-downtimes'
import { useSchedule, type ScheduleWindow } from '@/hooks/use-schedule'
import { useFormat, useI18n } from '@/lib/i18n'
import type { Downtime } from '@/lib/pb'
import { reschedule, useAction } from '@/lib/queries'
import { minutesBetween } from '@/lib/schedule'
import { shake } from '@/lib/shake'

export interface RescheduleSheetProps {
  d: Downtime
  open: boolean
  mode: 'reschedule' | 'postpone'
  onClose: () => void
}

const DEFAULT_LENGTH = 120

const originalLength = ({ start, end }: Downtime) => start && end ? minutesBetween(new Date(start), new Date(end)) : null

/** The same time a week later, or the first such week still ahead. Without a date, a week from now at 22:00. */
function proposedWindow(downtime: Downtime): ScheduleWindow {
  const start = downtime.start ? new Date(downtime.start) : new Date()
  do start.setDate(start.getDate() + 7)
  while (start.getTime() <= Date.now())
  if (!downtime.start) start.setHours(22, 0, 0, 0)
  return { start, end: new Date(start.getTime() + (originalLength(downtime) ?? DEFAULT_LENGTH) * 60000) }
}

export const RescheduleSheet: FC<RescheduleSheetProps> = ({ d, open, mode, onClose }) => {
  const { t } = useI18n()
  const f = useFormat()
  const refresh = useRefreshDowntimes()
  const { run, busy } = useAction()
  const [proposed] = useState(() => proposedWindow(d))
  const schedule = useSchedule(proposed)
  const { start, end, minutes } = schedule
  const startPassed = useNow(start?.toISOString()) >= (start?.getTime() ?? Infinity)
  const pickerRef = useRef<HTMLDivElement>(null)
  const [reason, setReason] = useState('')
  const postpone = mode === 'postpone'
  const was = originalLength(d)
  const hasTypedAnswer = !!schedule.question && !!schedule.typed.trim()

  const showUnsettledSchedule = () => {
    if (hasTypedAnswer) schedule.goForward()
    else schedule.refuse()
    requestAnimationFrame(() => {
      const field = pickerRef.current?.querySelector<HTMLElement>('[aria-invalid]')
      if (!field) return pickerRef.current?.scrollIntoView({ block: 'nearest' })
      field.focus()
      shake(field)
    })
  }

  const save = async (change: Parameters<typeof reschedule>[1]) => {
    if (await run('go', () => reschedule(d.id, change), t(postpone ? 'x.postponed' : 'x.rescheduled'))) {
      refresh()
      onClose()
    }
  }

  const submit = () => {
    if (postpone) return void save({ tbd: true, reason })
    if (hasTypedAnswer || !start || !end) return showUnsettledSchedule()
    void save({ start: start.toISOString(), end: end.toISOString(), reason })
  }

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} title={t(postpone ? 'rs.titlePostpone' : 'rs.titleReschedule', { name: d.name })}>
      <p className="muted text-(--mute)">{t('rs.text')}</p>
      {postpone ? (
        <p className={noticeStyles}>{t('rs.tbd')}</p>
      ) : (
        <div ref={pickerRef} className="mb-4">
          <SchedulePicker schedule={schedule} passed={startPassed} error="" excluded={[d.id]} />
          {was !== null && minutes !== null && minutes !== was && (
            <p className="text-(--mute) text-[0.875rem] mt-3 mb-0" aria-live="polite">{t('x.lengthWas', { len: f.duration(minutes), was: f.duration(was) })}</p>
          )}
        </div>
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

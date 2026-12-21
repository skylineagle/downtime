import { addDays, isSameDay, startOfDay } from 'date-fns'
import type { FC } from 'react'
import { LoadError } from '@/components/bits'
import { FieldError } from '@/components/ui/field-error'
import { useFormat, useI18n } from '@/lib/i18n'
import { usePlannedWindows, type PlannedWindow } from '@/lib/queries'

export interface ScheduleNotesProps {
  start: Date
  end: Date
  passed: boolean
  error: string
  excluded: (string | undefined)[]
}

const SHOWN = 3

export const ScheduleNotes: FC<ScheduleNotesProps> = ({ start, end, passed, error, excluded }) => {
  const { t } = useI18n()
  const f = useFormat()
  const planned = usePlannedWindows(startOfDay(start), addDays(startOfDay(end), 1))
  const others = (planned.data ?? []).filter((window) => !excluded.includes(window.id))
  const isDuring = (window: PlannedWindow) => new Date(window.start) < end && new Date(window.end) > start
  const during = others.filter(isDuring)
  const thatDay = others.filter((window) => !isDuring(window) && new Date(window.start) < addDays(startOfDay(start), 1))
  const notes = [...during, ...thatDay]
  const when = (window: PlannedWindow) => isSameDay(window.start, start) && isSameDay(window.end, start)
    ? `${f.hm(window.start)}–${f.hm(window.end)}` : f.range(window.start, window.end)
  return (
    <div className="schedule-notes grid gap-1 mt-5 first:mt-0 text-[0.9375rem] text-(--ink2) num [&_p]:m-0 [&_p]:wrap-anywhere" aria-live="polite">
      {error && <FieldError id="schedule-error">{error}</FieldError>}
      {passed && !error && <p className="text-(--acc)">{t('form.startPassed')}</p>}
      <LoadError q={planned} text={t('load.planned')} />
      {notes.slice(0, SHOWN).map((window) => (
        <p key={window.id}>{t(isDuring(window) ? 'form.sameTime' : 'form.sameDay', { name: `“${window.name}”`, when: when(window) })}</p>
      ))}
      {notes.length > SHOWN && <p className="text-(--mute)">{t('form.moreThatDay', { n: notes.length - SHOWN })}</p>}
    </div>
  )
}

import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import { useRef, useState, type FC, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { iconButton } from '@/components/ui/control-styles'
import { useFormat, useI18n } from '@/lib/i18n'
import { usePlannedWindows } from '@/lib/queries'

export interface MonthPickerProps {
  selected: Date | null
  startAt?: Date | null
  isDisabled?: (day: Date) => boolean
  onPick: (day: Date) => void
}

const arrowButton = `${iconButton} [@media(min-width:47.5em)_and_(max-height:50em)]:h-7!`
const dayButton = `relative w-9 h-9 [@media(min-width:47.5em)_and_(min-height:50.01em)]:h-8 [@media(min-width:47.5em)_and_(max-height:50em)]:h-7 rounded-(--r) tabular-nums hover:[&:not(:disabled)]:bg-(--soft) disabled:text-(--line2) disabled:cursor-default
  focus-visible:[outline-offset:-2px] data-past:text-(--mute) data-today:text-(--acc) data-today:font-[700]
  aria-pressed:bg-(--ink)! aria-pressed:text-(--bg)! data-busy:after:content-[''] data-busy:after:absolute data-busy:after:bottom-0.5
  data-busy:after:inset-x-0 data-busy:after:mx-auto data-busy:after:size-1 data-busy:after:rounded-full data-busy:after:bg-(--acc)`

export const MonthPicker: FC<MonthPickerProps> = ({ selected, startAt, isDisabled, onPick }) => {
  const { t, tn, dir } = useI18n()
  const f = useFormat()
  const grid = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState(() => startOfDay(selected ?? startAt ?? new Date()))
  const [today] = useState(() => startOfDay(new Date()))
  const monthStart = startOfMonth(focused)
  const weekStartsOn = dir === 'rtl' ? 0 : 1
  const days = eachDayOfInterval({ start: startOfWeek(monthStart, { weekStartsOn }), end: endOfWeek(endOfMonth(monthStart), { weekStartsOn }) })
  const { data: planned = [] } = usePlannedWindows(monthStart, startOfMonth(addMonths(monthStart, 1)))
  const plannedOn = (day: Date) => planned.filter((window) => new Date(window.start) < addDays(day, 1) && new Date(window.end) > day).length

  const moveFocus = (event: KeyboardEvent) => {
    const forward = dir === 'rtl' ? -1 : 1
    const step = { ArrowRight: forward, ArrowLeft: -forward, ArrowDown: 7, ArrowUp: -7 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = addDays(focused, step)
    if (isDisabled?.(next)) return
    flushSync(() => setFocused(next))
    grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  }

  return (
    <div className="w-63">
      <div className="flex items-center justify-between font-[600] ps-2.5 pb-1">
        <span aria-live="polite">{f.date(monthStart, 'LLLL yyyy')}</span>
        <span>
          <button type="button" className={arrowButton} onClick={() => setFocused(addMonths(monthStart, -1))} aria-label={t('cal.prevMonth')}><span aria-hidden="true">‹</span></button>
          <button type="button" className={arrowButton} onClick={() => setFocused(addMonths(monthStart, 1))} aria-label={t('cal.nextMonth')}><span aria-hidden="true">›</span></button>
        </span>
      </div>
      <div ref={grid} className="grid grid-cols-[repeat(7,2.25rem)] justify-center text-center" onKeyDown={moveFocus}>
        {days.slice(0, 7).map((day) => <small key={day.getTime()} aria-hidden="true">{f.date(day, 'EEEEE')}</small>)}
        {days.map((day) => {
          if (!isSameMonth(day, monthStart)) return <span key={day.getTime()} />
          const busy = plannedOn(day)
          return (
            <button key={day.getTime()} type="button" className={dayButton} disabled={isDisabled?.(day)} tabIndex={isSameDay(day, focused) ? 0 : -1}
              aria-pressed={!!selected && isSameDay(day, selected)} aria-label={[f.longDay(day), busy && tn('cal.count', busy)].filter(Boolean).join(', ')}
              data-date={f.date(day, 'yyyy-MM-dd')} data-past={day < today || undefined} data-today={isSameDay(day, today) || undefined}
              data-busy={busy > 0 || undefined} onClick={() => onPick(day)}>
              {day.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}

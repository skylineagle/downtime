import type { FC } from 'react'
import { calendarDay } from '@/components/ui/control-styles'
import { useFormat } from '@/lib/i18n'

export interface CalendarDayProps {
  at: Date | string | null
}

const emptyDay = `[border-style:dashed] [&>i]:[background:none]! [&>i]:[border-bottom:1px_dashed_var(--line2)]! [&>b]:text-(--mute)`

export const CalendarDay: FC<CalendarDayProps> = ({ at }) => {
  const f = useFormat()
  if (!at) return <span className={`${calendarDay} ${emptyDay}`} aria-hidden="true"><i>&nbsp;</i><b>?</b><small>&nbsp;</small></span>
  const { weekday, day, month } = f.page(at)
  return <span className={calendarDay}><i>{weekday}</i> <b>{day}</b> <small>{month}</small></span>
}

import { addDays, addMonths, getDaysInMonth, isSameDay, startOfMonth } from 'date-fns'
import { useFormat, useI18n } from '@/lib/i18n'
import { useDowntimes } from '@/lib/queries'
import type { Box, CalendarDay, CalendarMonth } from './brick'

const IGNORED = ['draft', 'cancelled', 'postponed']
const DECEMBER = 11

function cellOf(date: string): Box | undefined {
  const box = document.querySelector(`.fc-month [data-date="${date}"]`)?.getBoundingClientRect()
  return box && { x: box.x, y: box.y, width: box.width, height: box.height }
}

export function useCalendarMonths() {
  const { dir } = useI18n()
  const format = useFormat()
  const { data = [], isPending } = useDowntimes()
  const firstWeekday = dir === 'rtl' ? 0 : 1

  if (isPending) return undefined

  return (offset: number): CalendarMonth => {
    const start = addMonths(startOfMonth(new Date()), offset)
    const planned = data.filter((downtime) => downtime.start && !IGNORED.includes(downtime.status))
    const days = Array.from({ length: getDaysInMonth(start) }, (_, index): CalendarDay => {
      const date = addDays(start, index)
      const next = addDays(date, 1)
      return {
        number: index + 1,
        today: isSameDay(date, new Date()),
        downtimes: planned.filter((downtime) => new Date(downtime.start) < next && new Date(downtime.end) > date).map(({ name }) => name),
        origin: cellOf(format.date(date, 'yyyy-MM-dd')),
      }
    })
    return { label: format.date(start, 'LLLL yyyy'), frozen: start.getMonth() === DECEMBER, leading: (start.getDay() - firstWeekday + 7) % 7, days }
  }
}

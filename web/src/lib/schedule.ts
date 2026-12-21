import { set } from 'date-fns'

const DAY = 1440
const LONGEST = 365 * DAY

/** "3h", "90m", "1h 30m" or "2d" in minutes; anything else is null. */
export function parseLength(text: string): number | null {
  const match = text.trim().toLowerCase().match(/^(?:(\d+)\s*d)?\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/)
  if (!match?.[0]) return null
  const minutes = Number(match[1] ?? 0) * DAY + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0)
  return minutes <= LONGEST ? minutes : null
}

/** "2230", "22:30", "22.30" or "9:05" as minutes after midnight; anything else is null. */
export function parseClock(text: string): number | null {
  const match = text.trim().match(/^(\d{1,2})[:.]?(\d{2})$/)
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export const clockOf = (date: Date) => date.getHours() * 60 + date.getMinutes()

export const atClock = (day: Date, clock: number) =>
  set(day, { hours: Math.floor(clock / 60), minutes: clock % 60, seconds: 0, milliseconds: 0 })

export const minutesBetween = (start: Date, end: Date) => Math.round((end.getTime() - start.getTime()) / 60000)

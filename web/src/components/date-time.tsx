import { useEffect, useState } from 'react'
import { Num } from '@/components/bits'
import { useI18n } from '@/lib/i18n'

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** "2230", "22:30", "22.30", "9:05" → [h, m]; anything else → null. */
export function parseTime(v: string): [number, number] | null {
  const m = v.trim().match(/^(\d{1,2})[:.]?(\d{2})$/)
  if (!m || +m[1] > 23 || +m[2] > 59) return null
  return [+m[1], +m[2]]
}

/**
 * Date + a typed 24-hour time, with −15 / +15 minute nudges.
 * The time is plain text (HH:MM), so it never shows AM/PM.
 */
export function DateTimeField({ id, label, value, onChange, invalid, describedBy }: {
  id: string
  label: string
  value: Date
  onChange: (d: Date) => void
  invalid?: boolean
  describedBy?: string
}) {
  const { t } = useI18n()
  const [time, setTime] = useState(hhmm(value))
  const [bad, setBad] = useState(false)
  useEffect(() => {
    setTime(hhmm(value))
    setBad(false)
  }, [value])

  const commitTime = () => {
    const p = parseTime(time)
    if (!p) {
      setBad(true)
      return
    }
    const d = new Date(value)
    d.setHours(p[0], p[1], 0, 0)
    setBad(false)
    if (+d !== +value) onChange(d)
    else setTime(hhmm(value))
  }
  const setDay = (v: string) => {
    const [y, m, day] = v.split('-').map(Number)
    if (!y) return
    const d = new Date(value)
    d.setFullYear(y, m - 1, day)
    onChange(d)
  }
  const nudge = (min: number) => onChange(new Date(value.getTime() + min * 60000))

  return (
    <div className="nudge">
      <button type="button" className="icon" onClick={() => nudge(-15)} aria-label={t('form.earlier', { label })}><Num>−15</Num></button>
      <input id={id} type="date" className="dpart" value={isoDay(value)} onChange={(e) => setDay(e.target.value)}
        aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy} required />
      <input type="text" className={`tpart num ${bad ? 'bad' : ''}`} dir="ltr" inputMode="numeric" maxLength={5} value={time}
        aria-label={`${label} HH:MM`} aria-invalid={invalid || bad || undefined} aria-describedby={describedBy}
        onChange={(e) => setTime(e.target.value)} onBlur={commitTime}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitTime() } }} />
      <button type="button" className="icon" onClick={() => nudge(15)} aria-label={t('form.later', { label })}><Num>+15</Num></button>
    </div>
  )
}

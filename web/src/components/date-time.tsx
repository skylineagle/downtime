import { iconButton } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import { useState } from 'react'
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

/** "2026-12-19" → [y, m, d]. Empty, or a year still being typed ("0020-…") → null. */
export function parseDay(v: string): [number, number, number] | null {
  const m = v.match(/^([2-9]\d{3})-(\d{2})-(\d{2})$/)
  return m && [+m[1], +m[2], +m[3]]
}

export interface TimeDraft { day: string; time: string }

/**
 * Date + a typed 24-hour time, with −15 / +15 minute nudges.
 * The time is plain text (HH:MM), so it never shows AM/PM.
 *
 * Text that isn't a date and time is kept as typed and handed to the parent as `draft`.
 * `value` is then out of date: the parent must not save while a draft is set.
 */
export function DateTimeField({ id, label, value, onChange, draft, onDraft, invalid, describedBy }: {
  id: string
  label: string
  value: Date
  onChange: (d: Date) => void
  draft: TimeDraft | null
  onDraft: (d: TimeDraft | null) => void
  invalid?: boolean
  describedBy?: string
}) {
  const { t } = useI18n()
  const [text, setText] = useState<TimeDraft>(draft ?? { day: isoDay(value), time: hhmm(value) })
  const [seen, setSeen] = useState(value)
  if (seen !== value) {
    setSeen(value)
    setText({ day: isoDay(value), time: hhmm(value) })
  }

  const set = (d: Date) => {
    onDraft(null)
    onChange(d)
  }
  const commit = (next: TimeDraft) => {
    const day = parseDay(next.day)
    const time = parseTime(next.time)
    if (!day || !time) return onDraft(next)
    const d = new Date(day[0], day[1] - 1, day[2], time[0], time[1])
    // An untouched field keeps its seconds, so leaving it is not an edit.
    if (next.day === isoDay(value) && hhmm(d) === hhmm(value)) {
      setText({ day: next.day, time: hhmm(value) })
      onDraft(null)
    } else set(d)
  }
  const setDay = (day: string) => {
    const next = { ...text, day }
    setText(next)
    // Picking a day applies at once; a half-typed one waits for blur.
    if (parseDay(day)) commit(next)
  }
  const nudge = (min: number) => set(new Date(value.getTime() + min * 60000))
  const badDay = !!draft && !parseDay(draft.day)
  const badTime = !!draft && !parseTime(draft.time)

  return (
    <div className="nudge flex gap-1 items-stretch [&_input]:min-w-0 [&_.icon]:text-[0.8125rem] [&_.icon]:min-w-11 [&_.icon]:h-auto
      [&_.icon]:border [&_.icon]:border-(--line2) [&_.icon]:text-(--ink2)
      [@container(max-width:20rem)]:[&_.icon]:hidden">
      <button type="button" className={iconButton} onClick={() => nudge(-15)} aria-label={t('form.earlier', { label })}><Num>−15</Num></button>
      <Input id={id} type="date" className={`dpart [.nudge_&]:[flex:1_1_auto] [&.bad]:border-(--danger) ${badDay ? 'bad' : ''}`} value={text.day} onChange={(e) => setDay(e.target.value)} onBlur={() => commit(text)}
        aria-label={label} aria-invalid={invalid || badDay || undefined} aria-describedby={describedBy} required />
      <Input type="text" className={`tpart [.nudge_&]:[flex:0_0_4.8em] [.nudge_&]:text-center [.nudge_&]:px-[0.375rem] [&.bad]:border-(--danger) num ${badTime ? 'bad' : ''}`} dir="ltr" inputMode="numeric" maxLength={5} value={text.time}
        aria-label={`${label} HH:MM`} aria-invalid={invalid || badTime || undefined} aria-describedby={describedBy}
        onChange={(e) => setText({ ...text, time: e.target.value })} onBlur={() => commit(text)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(text) } }} />
      <button type="button" className={iconButton} onClick={() => nudge(15)} aria-label={t('form.later', { label })}><Num>+15</Num></button>
    </div>
  )
}

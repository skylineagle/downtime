import { fieldSurface } from '@/components/ui/field-styles'
import { CalendarDays, Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/animate-ui/components/radix/popover'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { useFormat, useI18n } from '@/lib/i18n'

const pad = (n: number) => String(n).padStart(2, '0')

/** Date (picker) + time (HH:mm) for one local Date value. */
export function DateTimeField({ value, onChange, id, label, invalid, empty, onClear }: {
  value: Date | null
  onChange: (d: Date) => void
  id?: string
  label?: string
  invalid?: boolean
  empty?: boolean
  onClear?: () => void
}) {
  const { t, locale, dir } = useI18n()
  const f = useFormat()
  const [open, setOpen] = useState(false)
  const time = value ? `${pad(value.getHours())}:${pad(value.getMinutes())}` : ''

  const setDay = (day: Date | undefined) => {
    if (!day) return
    const d = new Date(day)
    d.setHours(value?.getHours() ?? 20, value?.getMinutes() ?? 0, 0, 0)
    onChange(d)
    setOpen(false)
  }
  const setTime = (v: string) => {
    if (!v) return onClear?.()
    const [h, m] = v.split(':').map(Number)
    if (Number.isNaN(h) || Number.isNaN(m)) return
    const d = new Date(value ?? new Date())
    d.setHours(h, m, 0, 0)
    onChange(d)
  }

  return (
    <div className={label ? "grid gap-2" : "flex gap-2"}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button id={label ? undefined : id} type="button" variant="outline" className={`${fieldSurface} h-11 min-w-0 flex-1 justify-start font-normal`}>
            <CalendarDays className="opacity-60" />
            {value ? f.date(value, 'EEE d MMM yyyy') : <span className="text-muted-foreground">{t('dp.pick')}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar mode="single" selected={value ?? undefined} onSelect={setDay} locale={locale} dir={dir} weekStartsOn={0} autoFocus />
        </PopoverContent>
      </Popover>
      <div className={label ? 'flex items-center gap-2' : 'w-28'}>
        {label && <Button type="button" variant="outline" size="icon" aria-label={t('form.earlier', { label })} disabled={!value || empty}
          onClick={() => value && onChange(new Date(value.getTime() - 15 * 60000))}><Minus /></Button>}
        <Input type="time" id={label ? id : undefined} aria-label={label} aria-invalid={invalid} aria-describedby={invalid ? 'time-error' : undefined}
          className={label ? 'flex-1 bg-card text-center font-semibold tabular-nums md:text-base' : ''}
          value={empty ? '' : time} onChange={(e) => setTime(e.target.value)} dir="ltr" />
        {label && <Button type="button" variant="outline" size="icon" aria-label={t('form.later', { label })} disabled={!value || empty}
          onClick={() => value && onChange(new Date(value.getTime() + 15 * 60000))}><Plus /></Button>}
      </div>
    </div>
  )
}

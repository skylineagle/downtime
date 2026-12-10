import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/animate-ui/components/radix/popover'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { useFormat, useI18n } from '@/lib/i18n'

const pad = (n: number) => String(n).padStart(2, '0')

/** Date (picker) + time (HH:mm) for one local Date value. */
export function DateTimeField({ value, onChange, id }: { value: Date | null; onChange: (d: Date) => void; id?: string }) {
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
    const [h, m] = v.split(':').map(Number)
    if (Number.isNaN(h) || Number.isNaN(m)) return
    const d = new Date(value ?? new Date())
    d.setHours(h, m, 0, 0)
    onChange(d)
  }

  return (
    <div className="flex gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button id={id} type="button" variant="outline" className="flex-1 justify-start font-normal">
            <CalendarDays className="opacity-60" />
            {value ? f.date(value, 'EEE d MMM yyyy') : <span className="text-muted-foreground">{t('dp.pick')}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar mode="single" selected={value ?? undefined} onSelect={setDay} locale={locale} dir={dir} weekStartsOn={0} autoFocus />
        </PopoverContent>
      </Popover>
      <Input type="time" className="w-28" value={time} onChange={(e) => setTime(e.target.value)} dir="ltr" />
    </div>
  )
}

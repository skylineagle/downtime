import { Select } from '@/components/ui/input'
import { sentencePicker } from '@/components/ui/control-styles'
import type { FC } from 'react'
import { PickerChevron } from '@/components/picker-chevron'
import { useI18n } from '@/lib/i18n'

export interface DurationPickerProps {
  id: string
  label: string
  minutes: number
  onChange: (minutes: number) => void
  invalid?: boolean
  describedBy?: string
}

const HOURS = Array.from({ length: 73 }, (_, hour) => hour)
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5)
const including = (options: number[], value: number) => [...new Set([...options, value])].sort((a, b) => a - b)

export const DurationPicker: FC<DurationPickerProps> = ({ id, label, minutes, onChange, invalid, describedBy }) => {
  const { t } = useI18n()
  const hour = Math.floor(minutes / 60)
  const minute = minutes % 60
  const validation = { 'aria-invalid': invalid, 'aria-describedby': describedBy }
  return (
    <span className="duration-picker">
      <span className={sentencePicker}>
        <Select id={id} aria-label={t('form.hoursOf', { label })} value={hour} {...validation}
          onChange={(event) => onChange(Number(event.target.value) * 60 + minute)}>
          {including(HOURS, hour).map((n) => <option key={n} value={n}>{t('dur.h', { n })}</option>)}
        </Select>
        <PickerChevron />
      </span>{' '}
      <span className={sentencePicker}>
        <Select id={`${id}-minutes`} aria-label={t('form.minutesOf', { label })} value={minute} {...validation}
          onChange={(event) => onChange(hour * 60 + Number(event.target.value))}>
          {including(MINUTES, minute).map((n) => <option key={n} value={n}>{t('dur.m', { n })}</option>)}
        </Select>
        <PickerChevron />
      </span>
    </span>
  )
}

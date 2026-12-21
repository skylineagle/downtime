import type { FC } from 'react'
import { Av } from '@/components/bits'
import { fieldGroup } from '@/components/ui/control-styles'
import { FieldError } from '@/components/ui/field-error'
import { Select } from '@/components/ui/input'
import { useI18n } from '@/lib/i18n'
import type { User } from '@/lib/pb'

export type ReviewerPickerProps = {
  admins: User[]
  value: string
  onChange: (id: string) => void
  invalid?: boolean
}

export const ReviewerPicker: FC<ReviewerPickerProps> = ({ admins, value, onChange, invalid = false }) => {
  const { t } = useI18n()
  const chosen = admins.find((admin) => admin.id === value)
  return (
    <div className={`${fieldGroup} mb-0!`}>
      <label htmlFor="reviewer">{t('req.pick')}</label>
      <div className="relative max-w-90">
        {chosen && <Av name={chosen.name} className="pointer-events-none absolute start-1.5 top-1/2 size-7 -translate-y-1/2 text-[0.6875rem]" />}
        <Select id="reviewer" className={chosen ? 'ps-11' : ''} value={value} onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid || undefined} aria-describedby={invalid ? 'reviewer-error' : 'reviewer-hint'}>
          <option value="" disabled>{t('req.pickPh')}</option>
          {admins.map((admin) => <option key={admin.id} value={admin.id}>{[admin.name, admin.department].filter(Boolean).join(' · ')}</option>)}
        </Select>
      </div>
      {invalid ? <FieldError id="reviewer-error">{t('req.needReviewer')}</FieldError>
        : <p id="reviewer-hint" className="text-[0.875rem] text-(--mute)">{t('req.pickHint')}</p>}
    </div>
  )
}

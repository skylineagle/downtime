import type { FC } from 'react'
import { segmentedControl, segmentedIndicator } from '@/components/ui/control-styles'
import { SlidingIndicator } from '@/components/ui/sliding-indicator'
import { useI18n } from '@/lib/i18n'

export interface EndModeSwitchProps {
  endsOnDate: boolean
  onChange: (endsOnDate: boolean) => void
}

export const EndModeSwitch: FC<EndModeSwitchProps> = ({ endsOnDate, onChange }) => {
  const { t } = useI18n()
  return (
    <div className={`${segmentedControl} mb-3.5`} role="group" aria-label={t('form.askEnd')}>
      {[false, true].map((mode) => (
        <button key={String(mode)} type="button" aria-pressed={mode === endsOnDate} onClick={() => mode !== endsOnDate && onChange(mode)}>
          {t(mode ? 'form.endOnDate' : 'form.endAfter')}
        </button>
      ))}
      <SlidingIndicator active={String(endsOnDate)} className={segmentedIndicator} />
    </div>
  )
}

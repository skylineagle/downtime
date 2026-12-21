import { subMinutes } from 'date-fns'
import type { FC } from 'react'
import { ChoicePopover } from '@/components/choice-popover'
import { choiceChip } from '@/components/ui/control-styles'
import { useFormat, useI18n } from '@/lib/i18n'
import { parseLength } from '@/lib/schedule'

export interface RollbackPickerProps {
  end: Date
  minutes: number
  rollback: number
  onChange: (rollback: number) => void
}

const USUAL = [0, 15, 30, 45, 60]
const LONGER = [90, 120, 180, 240]

export const RollbackPicker: FC<RollbackPickerProps> = ({ end, minutes, rollback, onChange }) => {
  const { t } = useI18n()
  const f = useFormat()
  const usual = USUAL.filter((option) => option < minutes || option === 0)
  const isOther = !usual.includes(rollback)
  const startBy = (length: number) => f.hm(subMinutes(end, length))
  const parse = (text: string) => parseLength(/^\d+$/.test(text.trim()) ? `${text.trim()}m` : text)
  return (
    <div className="rollback grid gap-2 text-[0.9375rem]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span id="rollback-label" className="font-[500]">{t('form.rollback')}</span>
        <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="rollback-label">
          {usual.map((option) => (
            <button key={option} type="button" className={choiceChip} aria-pressed={option === rollback} onClick={() => onChange(option)}>
              {option ? f.duration(option) : t('common.none')}
            </button>
          ))}
          <ChoicePopover id="rollback" label={t('form.rollback')} className={choiceChip} pressed={isOther} selected={rollback}
            choices={LONGER.filter((option) => option < minutes).map((option) => ({ value: option, label: f.duration(option), detail: startBy(option) }))}
            placeholder={t('form.typeLength')} typingError={t('form.badLength')} parse={parse} onPick={onChange}>
            {isOther ? f.duration(rollback) : t('form.rollbackOther')}
          </ChoicePopover>
        </div>
        {rollback > 0 && rollback <= minutes && <span className="num text-(--mute)">{t('form.rollbackBy', { time: startBy(rollback) })}</span>}
      </div>
      {rollback > minutes && <p className="m-0 text-(--acc)" role="status">{t('form.rollbackTooLong')}</p>}
    </div>
  )
}

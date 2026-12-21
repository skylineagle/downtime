import type { FC } from 'react'
import { choiceChip } from '@/components/ui/control-styles'
import { FieldError } from '@/components/ui/field-error'
import { Input } from '@/components/ui/input'

export interface AnswerChip {
  value: number
  label: string
  detail?: string
}

export interface AnswerChipsProps {
  label: string
  chips: AnswerChip[]
  selected: number | null
  onPick: (value: number) => void
  typed: string
  onType: (text: string) => void
  onSubmitTyped: () => void
  placeholder: string
  error: string
}

export const AnswerChips: FC<AnswerChipsProps> = ({ label, chips, selected, onPick, typed, onType, onSubmitTyped, placeholder, error }) => (
  <>
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {chips.map((chip) => (
        <button key={chip.value} type="button" className={choiceChip} aria-pressed={chip.value === selected} onClick={() => onPick(chip.value)}>
          <bdi className="num">{chip.label}</bdi>{chip.detail && <small className="ms-1.5 [[aria-pressed=true]>&]:text-inherit">{chip.detail}</small>}
        </button>
      ))}
    </div>
    <Input id="schedule-typed" className={`mt-3 max-w-52 ${error ? 'border-(--danger)' : ''}`} value={typed} placeholder={placeholder} aria-label={label} autoComplete="off"
      aria-invalid={!!error || undefined} aria-describedby={error ? 'typed-error' : undefined} onChange={(event) => onType(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return
        event.preventDefault()
        onSubmitTyped()
      }} />
    {error && <FieldError id="typed-error" className="mt-1.5 mb-0">{error}</FieldError>}
  </>
)

import { sentencePicker } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import type { ComponentProps, FC } from 'react'
import { PickerChevron } from '@/components/picker-chevron'

export interface SentencePickerProps extends ComponentProps<'input'> {
  type: 'date' | 'time'
  text: string
}

export const SentencePicker: FC<SentencePickerProps> = ({ text, ...input }) => (
  <span className={`${sentencePicker} ${text ? '' : 'is-empty'}`}>
    <span className="sentence-picker-text [grid-area:1_/_1] pointer-events-none [.sentence-picker:focus-within_&]:opacity-[0] num" aria-hidden="true">{text}</span>
    <Input {...input} onClick={(event) => event.currentTarget.showPicker()} />
    <PickerChevron />
  </span>
)

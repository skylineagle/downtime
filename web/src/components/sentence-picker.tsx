import type { ComponentProps, FC } from 'react'
import { PickerChevron } from '@/components/picker-chevron'

export interface SentencePickerProps extends ComponentProps<'input'> {
  type: 'date' | 'time'
  text: string
}

export const SentencePicker: FC<SentencePickerProps> = ({ text, ...input }) => (
  <span className={`sentence-picker ${text ? '' : 'is-empty'}`}>
    <span className="sentence-picker-text num" aria-hidden="true">{text}</span>
    <input {...input} onClick={(event) => event.currentTarget.showPicker()} />
    <PickerChevron />
  </span>
)

import type { ComponentProps, FC } from 'react'

export interface SentencePickerProps extends ComponentProps<'input'> {
  type: 'date' | 'time'
  text: string
}

export const SentencePicker: FC<SentencePickerProps> = ({ text, ...input }) => (
  <span className={`sentence-picker ${text ? '' : 'is-empty'}`}>
    <span className="sentence-picker-text num" aria-hidden="true">{text}</span>
    <input {...input} onClick={(event) => event.currentTarget.showPicker()} />
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 4.25 6 8l4-3.75" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
)

import type { FC } from 'react'

export interface VerdictProps {
  approved: boolean
}

export const Verdict: FC<VerdictProps> = ({ approved }) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {approved
      ? <><circle cx="12" cy="12" r="11" fill="#5fc28d" /><path d="m7 12.5 3.5 3.5 6.5-7.5" stroke="#08080b" strokeWidth="2.6" /></>
      : <circle cx="12" cy="12" r="9.5" stroke="#e58a63" strokeWidth="2.6" strokeDasharray="4 5" />}
  </svg>
)

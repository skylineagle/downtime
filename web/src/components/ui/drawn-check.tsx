import type { FC } from 'react'

export interface DrawnCheckProps {
  size?: string
}

export const DrawnCheck: FC<DrawnCheckProps> = ({ size = '12px' }) => (
  <svg viewBox="0 0 12 12" style={{ width: size, height: size }} aria-hidden="true">
    <path className="[animation:dt-draw_0.28s_var(--ease-enter)_backwards]" pathLength={1} strokeDasharray="1" d="M2.5 6.2 5 8.5l4.5-5"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

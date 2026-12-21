import type { FC } from 'react'

export interface KeyCapProps {
  label: string
}

export const KeyCap: FC<KeyCapProps> = ({ label }) => (
  <kbd className="inline-grid place-items-center min-w-7 h-7 px-2 rounded-[0.375rem] border border-(--line2) [border-bottom-width:2px] bg-(--bg) [font:600_0.8125rem/1_var(--sans)] text-(--ink2)" dir="ltr">
    {label}
  </kbd>
)

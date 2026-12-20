import type { FC } from 'react'
import { Icon, type IconName } from '@/components/icons'
import { Spinner } from '@/components/ui/spinner'

export interface BusyIconProps {
  name: IconName
  busy?: boolean
}

const part = `[transition:opacity_0.18s_var(--ease-enter),transform_0.18s_var(--ease-enter)]`
const waiting = '[transition-delay:0.15s]'

export const BusyIcon: FC<BusyIconProps> = ({ name, busy = false }) => (
  <span className="relative inline-grid flex-none">
    <span className={`grid ${part} ${busy ? `opacity-0 [transform:scale(0.6)] ${waiting}` : ''}`}><Icon name={name} /></span>
    <span className={`absolute inset-0 grid ${part} ${busy ? waiting : 'opacity-0 [transform:scale(0.6)]'}`} aria-hidden="true">
      {busy && <Spinner className="size-full!" />}
    </span>
  </span>
)

import type { CSSProperties, FC, ReactNode } from 'react'
import { useChangeDirection } from '@/hooks/use-change-direction'

export interface TravelProps {
  position: number
  children: ReactNode
}

export const Travel: FC<TravelProps> = ({ position, children }) => {
  const direction = useChangeDirection(position)
  return (
    <div key={position} className="[--travel-x:1rem] [--travel-from:0.35] [animation:dt-travel_0.2s_var(--ease-enter)]" style={{ '--travel': direction } as CSSProperties}>
      {children}
    </div>
  )
}

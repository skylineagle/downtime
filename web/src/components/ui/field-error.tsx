import type { FC, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface FieldErrorProps {
  id?: string
  className?: string
  children: ReactNode
}

export const FieldError: FC<FieldErrorProps> = ({ id, className, children }) => (
  <p id={id} role="alert" className={cn(`ferr text-(--danger) text-[0.875rem] [margin:-2px_0_0.5rem]
    [animation:dt-enter_var(--t-page)_var(--ease-enter)]`, className)}>{children}</p>
)

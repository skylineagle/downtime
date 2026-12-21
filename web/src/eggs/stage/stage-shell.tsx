import { Dialog } from 'radix-ui'
import type { FC, ReactNode } from 'react'
import '../eggs.css'

export interface StageShellProps {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void
  name: string
  className?: string
  children: ReactNode
}

export const StageShell: FC<StageShellProps> = ({ title, open, onOpenChange, onClosed, name, className = '', children }) => (
  <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Content data-egg={name} aria-describedby={undefined} onCloseAutoFocus={onClosed}
        className={`fixed inset-0 z-[70] overflow-hidden outline-none text-(--ink) select-none
          data-[state=closed]:[animation:dt-fade-out_0.24s_ease-out_forwards] data-[state=closed]:pointer-events-none ${className}`}>
        <Dialog.Title className="sr-only">{title}</Dialog.Title>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
)

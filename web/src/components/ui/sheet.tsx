import type { ReactNode } from 'react'
import { Dialog as D } from 'radix-ui'

/**
 * The one dialog: a bottom sheet on phones, a centered card on wide screens.
 * Title is required for screen readers.
 */
export function Sheet({ open, onOpenChange, title, children, initialFocus = true }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: string
  children: ReactNode
  initialFocus?: boolean
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="scrim fixed inset-0 [background:rgba(10,_10,_8,_0.32)] z-[40] [animation:dt-fade_0.2s_ease-out]
          [&[data-state=closed]]:[animation:dt-fade-out_var(--t-out)_ease-out_forwards]" />
        <D.Content className="sheet fixed z-[41] bg-(--panel) text-(--ink) [inset-inline:0] bottom-0 m-auto [width:min(31.25rem,_100%)]
          max-h-[88dvh] overflow-auto p-6 [border-radius:1rem_1rem_0_0]
          [animation:dt-up_var(--t-sheet)_var(--ease-drawer)] [box-shadow:0_-1.25rem_3.75rem_-1.25rem_rgba(0,_0,_0,_0.3)]
          outline-none wrap-anywhere [&[data-state=closed]]:[animation:dt-down_0.2s_var(--ease-drawer)_forwards]
          [&[data-state=closed]]:pointer-events-none [@media(min-width:43.75em)]:top-0
          [@media(min-width:43.75em)]:bottom-0 [@media(min-width:43.75em)]:[height:fit-content]
          [@media(min-width:43.75em)]:rounded-[1rem] [@media(min-width:43.75em)]:[animation:dt-pop_0.2s_var(--ease-enter)]
          [@media(min-width:43.75em)]:[&[data-state=closed]]:[animation:dt-pop-out_var(--t-out)_var(--ease-enter)_forwards]
          [&_h2]:[font:var(--h2)] [&_h2]:mb-2 [&>p]:mb-4 [&_.note]:mb-4 [&_.f]:mb-4 [&_.btns]:mt-3" aria-describedby={undefined} onOpenAutoFocus={initialFocus ? undefined : (e) => e.preventDefault()}>
          <D.Title asChild><h2>{title}</h2></D.Title>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
export const SheetClose = D.Close

import type { ComponentProps } from 'react'
import { Popover as Primitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export const Popover = Primitive.Root
export const PopoverTrigger = Primitive.Trigger

export function PopoverContent({ className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content data-slot="popover-content" align="start" sideOffset={6} className={cn(`pop bg-(--panel) border border-(--line) rounded-(--rl) p-2 z-[50]
        [box-shadow:0_1rem_2.5rem_-1rem_rgba(0,_0,_0,_0.28)] max-h-85 overflow-auto text-(--ink)
        [width:var(--radix-popover-trigger-width)] min-w-65 [animation:dt-pop_var(--t-pop)_var(--ease-enter)]
        [&[data-state=closed]]:[animation:dt-pop-out_0.11s_var(--ease-enter)_forwards] [&[data-state=closed]]:pointer-events-none
        [transform-origin:var(--radix-popover-content-transform-origin)] [&_input]:mb-1.5`, className)} {...props} />
    </Primitive.Portal>
  )
}

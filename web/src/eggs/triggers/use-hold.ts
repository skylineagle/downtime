import { useRef, type PointerEvent, type SyntheticEvent } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

const HOLD_MS = 900

export function useHold(onHeld: () => void) {
  const charge = useRef<{ timer: number; swell?: Animation }>(undefined)
  const cancel = () => {
    window.clearTimeout(charge.current?.timer)
    charge.current?.swell?.cancel()
    charge.current = undefined
  }
  return {
    onPointerDown: ({ currentTarget, button }: PointerEvent<HTMLElement>) => {
      if (button) return
      const swell = prefersReducedMotion() ? undefined : currentTarget.animate(
        [{ transform: 'none' }, { transform: 'none', offset: 0.25 }, { transform: 'scale(1.09)' }],
        { duration: HOLD_MS, easing: 'ease-in', fill: 'forwards' },
      )
      const timer = window.setTimeout(() => {
        cancel()
        onHeld()
      }, HOLD_MS)
      charge.current = { timer, swell }
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (event: SyntheticEvent) => { if (charge.current) event.preventDefault() },
  }
}

import { useRef, type MouseEvent, type PointerEvent, type SyntheticEvent } from 'react'
import { clamp } from '../engine/math'
import { prefersReducedMotion } from '@/lib/motion'

const TAP_MS = 350
const FULL_MS = 2000
const SHAKES = 24

const shiver = Array.from({ length: SHAKES + 1 }, (_, index): Keyframe => {
  const force = index / SHAKES
  const side = index % 2 ? 1 : -1
  return { transform: `translate(${side * force * 3}px, ${side * force * -1.5}px) rotate(${side * force * 9}deg) scale(${1 + force * 0.35})` }
})

export function useCharge(onReleased: (power: number) => void) {
  const charge = useRef<{ from: number; shake?: Animation }>(undefined)
  const fired = useRef(false)
  const stop = () => {
    const held = charge.current ? performance.now() - charge.current.from : 0
    charge.current?.shake?.cancel()
    charge.current = undefined
    return held
  }
  return {
    draggable: false,
    onPointerDown: ({ currentTarget, button }: PointerEvent<HTMLElement>) => {
      fired.current = false
      if (button) return
      const shake = prefersReducedMotion() ? undefined : currentTarget.querySelector('svg')?.animate(shiver, { delay: TAP_MS, duration: FULL_MS - TAP_MS, fill: 'forwards' })
      charge.current = { from: performance.now(), shake }
    },
    onPointerUp: () => {
      const held = stop()
      if (held < TAP_MS) return
      fired.current = true
      onReleased(clamp((held - TAP_MS) / (FULL_MS - TAP_MS)))
    },
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (event: SyntheticEvent) => { if (charge.current) event.preventDefault() },
    onClickCapture: (event: MouseEvent) => {
      if (!fired.current) return
      fired.current = false
      event.preventDefault()
      event.stopPropagation()
    },
  }
}

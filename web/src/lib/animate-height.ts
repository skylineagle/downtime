import { flushSync } from 'react-dom'
import { prefersReducedMotion } from '@/lib/motion'

export function animateHeight(element: HTMLElement, change: () => void) {
  const before = element.offsetHeight
  flushSync(change)
  const after = element.offsetHeight
  if (before === after || prefersReducedMotion()) return
  element.animate(
    { height: [`${before}px`, `${after}px`], overflow: ['clip', 'clip'] },
    { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
  )
}

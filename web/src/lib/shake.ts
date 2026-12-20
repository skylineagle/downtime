import { prefersReducedMotion } from '@/lib/motion'

const path = ['0', '-0.375rem', '0.3125rem', '-0.1875rem', '0']

export function shake(element?: Element | null) {
  if (!element || prefersReducedMotion()) return
  element.animate({ transform: path.map((x) => `translateX(${x})`) }, { duration: 280, easing: 'ease-out' })
}

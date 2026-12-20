import { useLayoutEffect, useRef, type FC } from 'react'
import { cn } from '@/lib/utils'

export interface SlidingIndicatorProps {
  active: string
  className?: string
}

const selected = ['[aria-current=page]', '[aria-selected=true]', '[aria-checked=true]', '[aria-pressed=true]']
  .map((state) => `:scope > ${state}`)
  .join(', ')

const boxOf = ({ offsetLeft, offsetTop, offsetWidth, offsetHeight }: HTMLElement) => ({
  transform: `translate(${offsetLeft}px, ${offsetTop}px)`,
  width: `${offsetWidth}px`,
  height: `${offsetHeight}px`,
})

export const SlidingIndicator: FC<SlidingIndicatorProps> = ({ active, className }) => {
  const ref = useRef<HTMLSpanElement>(null)
  const placed = useRef('')

  useLayoutEffect(() => {
    const indicator = ref.current
    const container = indicator?.parentElement
    if (!indicator || !container) return

    const place = (slide: boolean) => {
      const target = container.querySelector<HTMLElement>(selected)
      indicator.style.opacity = target ? '1' : '0'
      if (!target) {
        placed.current = ''
        return
      }
      const box = boxOf(target)
      const next = Object.values(box).join()
      if (next === placed.current) return
      const jump = !slide || !placed.current
      if (jump) indicator.style.transition = 'none'
      Object.assign(indicator.style, box)
      if (jump) {
        indicator.getBoundingClientRect()
        indicator.style.transition = ''
      }
      placed.current = next
    }

    place(true)
    const watch = new ResizeObserver(() => place(false))
    watch.observe(container)
    for (const item of container.children) if (item !== indicator) watch.observe(item)
    return () => watch.disconnect()
  }, [active])

  return (
    <span ref={ref} aria-hidden="true" data-slot="sliding-indicator" className={cn(`absolute left-0 top-0 -z-1 pointer-events-none
      [transition:transform_var(--t-move)_var(--ease-enter),width_var(--t-move)_var(--ease-enter),height_var(--t-move)_var(--ease-enter),opacity_0.15s]`, className)} />
  )
}

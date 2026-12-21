import { useRef } from 'react'

export interface PressesOptions {
  count: number
  within: number
  onReached: () => void
}

export function usePresses({ count, within, onReached }: PressesOptions) {
  const presses = useRef<number[]>([])
  return () => {
    const now = performance.now()
    presses.current = [...presses.current.filter((at) => now - at < within), now]
    if (presses.current.length < count) return
    presses.current = []
    onReached()
  }
}

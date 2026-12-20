import { useState } from 'react'

export type ChangeDirection = -1 | 0 | 1

export function useChangeDirection(position: number): ChangeDirection {
  const [last, setLast] = useState<{ position: number; direction: ChangeDirection }>({ position, direction: 0 })
  if (Object.is(position, last.position)) return last.direction
  const direction = position > last.position ? 1 : -1
  setLast({ position, direction })
  return direction
}

import type { FeatId } from '../catalog'
import type { Scene } from './scene'
import type { Store } from './store'

export type Phase = 'ready' | 'playing' | 'over'
export type Control = 'action' | 'up' | 'down' | 'left' | 'right' | 'special'

export interface GameStatus {
  phase: Phase
  score: number
  feat?: FeatId
}

export interface PointerInput {
  kind: 'down' | 'move' | 'up'
  x: number
  y: number
  touch: boolean
}

export interface Game extends Scene {
  status: Store<GameStatus>
  start: (seed?: number) => void
  press: (control: Control) => void
  release: (control: Control) => void
  point: (input: PointerInput) => void
  dispose: () => void
}

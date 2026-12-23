import type { Scene } from '../engine/scene'
import type { Store } from '../engine/store'

export interface TrailerStatus {
  playing: boolean
  cue: number
  closing: boolean
}

export interface Film extends Scene {
  status: Store<TrailerStatus>
  play: () => void
  dispose: () => void
}

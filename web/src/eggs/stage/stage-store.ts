import type { Downtime } from '@/lib/pb'
import type { StagedEgg } from '../catalog'
import { createStore } from '../engine/store'

export interface StageState {
  egg: StagedEgg | null
  downtime?: Downtime
}

export const stage = createStore<StageState>({ egg: null })
export const openEgg = (egg: StagedEgg, downtime?: Downtime) => stage.set({ egg, downtime })
export const closeEgg = () => stage.set({ egg: null, downtime: undefined })

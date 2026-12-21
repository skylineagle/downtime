import type { EggId } from '../catalog'
import { BlackoutPreview } from './blackout-preview'
import { ConfettiPreview } from './confetti-preview'
import { TrailerPreview } from './trailer-preview'
import type { Scene } from '../engine/scene'
import { NinesGame } from '../nines/nines-engine'
import { UptimeGame } from '../uptime/uptime-engine'
import { FreezePreview } from './freeze-preview'

export interface Preview {
  width: number
  create: () => Scene
}

export const PREVIEWS: Record<EggId, Preview> = {
  confetti: { width: 420, create: () => new ConfettiPreview() },
  uptime: { width: 640, create: () => new UptimeGame() },
  blackout: { width: 420, create: () => new BlackoutPreview() },
  trailer: { width: 640, create: () => new TrailerPreview() },
  freeze: { width: 420, create: () => new FreezePreview() },
  nines: { width: 460, create: () => new NinesGame() },
}

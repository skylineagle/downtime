import type { Lang } from '@/lib/pb'
import { BoardGame } from '../board/board-engine'
import { BOARD_WORDS } from '../board/words'
import type { EggId } from '../catalog'
import type { Scene } from '../engine/scene'
import { NinesGame } from '../nines/nines-engine'
import { RollbackGame } from '../rollback/rollback-engine'
import { ROLLBACK_WORDS } from '../rollback/words'
import { UptimeGame } from '../uptime/uptime-engine'
import { UPTIME_WORDS } from '../uptime/words'
import { BlackoutPreview } from './blackout-preview'
import { ConfettiPreview } from './confetti-preview'
import { FreezePreview } from './freeze-preview'
import { InternPreview } from './intern-preview'
import { TrailerPreview } from './trailer-preview'

export interface Preview {
  width: number
  create: (lang: Lang) => Scene
}

export const PREVIEWS: Record<EggId, Preview> = {
  confetti: { width: 420, create: () => new ConfettiPreview() },
  uptime: { width: 640, create: (lang) => new UptimeGame(UPTIME_WORDS[lang]) },
  blackout: { width: 420, create: () => new BlackoutPreview() },
  trailer: { width: 640, create: () => new TrailerPreview() },
  freeze: { width: 420, create: () => new FreezePreview() },
  nines: { width: 460, create: () => new NinesGame() },
  rollback: { width: 400, create: (lang) => new RollbackGame(ROLLBACK_WORDS[lang]) },
  board: { width: 760, create: (lang) => new BoardGame(BOARD_WORDS[lang]) },
  intern: { width: 420, create: () => new InternPreview() },
}

import type { MessageKey } from '@/lib/i18n'
import type { GameId } from '../catalog'

export interface ControlHint {
  keys: string[]
  touch: MessageKey
  action: MessageKey
}

export const GAME_CONTROLS: Record<GameId, readonly ControlHint[]> = {
  uptime: [
    { keys: ['Space', 'Click'], touch: 'egg.touch.tap', action: 'egg.uptime.jump' },
    { keys: ['↓'], touch: 'egg.touch.swipeDown', action: 'egg.uptime.duck' },
    { keys: ['Shift'], touch: 'egg.touch.tapBelow', action: 'egg.uptime.window' },
  ],
  blackout: [
    { keys: ['Mouse', '↑↓←→'], touch: 'egg.touch.drag', action: 'egg.blackout.move' },
    { keys: ['Click', 'Space'], touch: 'egg.touch.tap', action: 'egg.blackout.flip' },
  ],
  freeze: [
    { keys: ['Mouse', '←→'], touch: 'egg.touch.drag', action: 'egg.freeze.move' },
    { keys: ['Click', 'Space'], touch: 'egg.touch.lift', action: 'egg.freeze.launch' },
  ],
  nines: [{ keys: ['Space', 'Click'], touch: 'egg.touch.tap', action: 'egg.nines.place' }],
}

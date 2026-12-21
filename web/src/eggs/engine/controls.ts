import type { Control } from './game'

const CONTROLS: Record<string, Control> = {
  Space: 'action', Enter: 'action',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'special', ShiftRight: 'special', KeyX: 'special',
}

export const controlFor = (event: KeyboardEvent): Control | undefined =>
  event.metaKey || event.ctrlKey || event.altKey ? undefined : CONTROLS[event.code]

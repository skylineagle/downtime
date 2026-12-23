import type { FeatId } from '../catalog'
import { controlFor } from '../engine/controls'
import type { Game, PointerInput } from '../engine/game'
import { runScene } from '../engine/scene'

export interface GameEvents {
  onFinish: (score: number) => void
  onFeat: (feat: FeatId) => void
}

export function mountGame(canvas: HTMLCanvasElement, game: Game, { onFinish, onFeat }: GameEvents) {
  const listeners = new AbortController()
  const { signal } = listeners
  const isPlaying = () => game.status.get().phase === 'playing'
  const onControl = ({ target }: Event) => target instanceof Element && !!target.closest('button')

  window.addEventListener('keydown', (event) => {
    const control = controlFor(event)
    if (!control || !isPlaying() || onControl(event)) return
    event.preventDefault()
    if (!event.repeat) game.press(control)
  }, { signal })
  window.addEventListener('keyup', (event) => {
    const control = controlFor(event)
    if (control) game.release(control)
  }, { signal })

  const point = (kind: PointerInput['kind']) => (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    game.point({ kind, x: event.clientX - box.left, y: event.clientY - box.top, touch: event.pointerType === 'touch' })
  }
  canvas.addEventListener('pointerdown', point('down'), { signal })
  canvas.addEventListener('pointermove', point('move'), { signal })
  canvas.addEventListener('pointerup', point('up'), { signal })
  canvas.addEventListener('pointercancel', point('up'), { signal })

  const earned = new Set<FeatId>()
  let previous = game.status.get().phase
  const unsubscribe = game.status.subscribe(() => {
    const { phase, score, feat } = game.status.get()
    if (feat && !earned.has(feat)) {
      earned.add(feat)
      onFeat(feat)
    }
    if (phase === 'over' && previous !== 'over') onFinish(score)
    previous = phase
  })
  const stop = runScene(canvas, game)

  return () => {
    stop()
    unsubscribe()
    listeners.abort()
    game.dispose()
  }
}

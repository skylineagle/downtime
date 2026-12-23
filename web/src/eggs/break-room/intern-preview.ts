import { drawActor } from '../engine/costume'
import { pagePalette } from '../engine/palette'
import type { Scene } from '../engine/scene'

const SPEED = 44
const EDGE = 40

export class InternPreview implements Scene {
  private width = 1
  private height = 1
  private time = 0

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  update(seconds: number) {
    this.time += seconds
  }

  draw(context: CanvasRenderingContext2D) {
    const palette = pagePalette()
    const { width, height, time } = this
    context.fillStyle = palette.bg
    context.fillRect(0, 0, width, height)
    const top = height * 0.62
    for (let row = 0; row < 2; row++) {
      context.fillStyle = palette.panel
      context.strokeStyle = palette.line
      context.lineWidth = 1.5
      context.beginPath()
      context.roundRect(EDGE, top + row * 62, width - EDGE * 2, 50, 10)
      context.fill()
      context.stroke()
      context.fillStyle = palette.line
      context.beginPath()
      context.roundRect(EDGE + 16, top + row * 62 + 19, width * (0.34 - row * 0.1), 12, 6)
      context.fill()
    }
    const path = width - EDGE * 4
    const along = (time * SPEED + path * 0.4) % (path * 2)
    const forward = along < path
    drawActor(context, {
      x: EDGE * 2 + (forward ? along : path * 2 - along), y: top, size: 58, ink: palette.ink, fill: palette.panel, accent: palette.accent,
      stride: time * 9, glance: forward ? 0.9 : -0.9, blink: time % 3 < 0.12 ? 1 : 0, costume: 'cap', cloth: palette.accent,
    })
  }
}

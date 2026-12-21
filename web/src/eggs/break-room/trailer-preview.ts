import type { Scene } from '../engine/scene'
import { drawCorridor } from '../trailer/backdrops'

export class TrailerPreview implements Scene {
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
    const { width, height, time } = this
    context.fillStyle = '#08080b'
    context.fillRect(0, 0, width, height)
    drawCorridor(context, { width, height, time: time * 0.6, darkness: 0 })
    context.fillStyle = '#000000'
    context.fillRect(0, 0, width, height * 0.1)
    context.fillRect(0, height * 0.9, width, height * 0.1)
  }
}

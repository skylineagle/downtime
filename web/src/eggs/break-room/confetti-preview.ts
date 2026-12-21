import { drawPiece, SHAPES, type Shape } from '../confetti/piece'
import { noiseAt, TAU } from '../engine/math'
import { pagePalette } from '../engine/palette'
import type { Scene } from '../engine/scene'

const COUNT = 34

export class ConfettiPreview implements Scene {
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
    const colors = [palette.accent, palette.ink, palette.ok, '#d08b3e', '#4a6f8a']
    context.fillStyle = palette.accentSoft
    context.fillRect(0, 0, this.width, this.height)
    for (let index = 0; index < COUNT; index++) {
      const fall = (noiseAt(index) * (this.height + 60) + this.time * (22 + noiseAt(index + 9) * 34)) % (this.height + 60)
      const flip = this.time * (1 + noiseAt(index + 5) * 2) + index
      const shape: Shape = SHAPES[index % SHAPES.length]
      context.save()
      context.translate(noiseAt(index + 70) * this.width + Math.sin(this.time + index) * 12, fall - 30)
      context.rotate(noiseAt(index + 3) * TAU + this.time * 0.4)
      context.scale(1, Math.max(0.15, Math.abs(Math.cos(flip))))
      drawPiece(context, palette, { shape, size: 18 + noiseAt(index + 1) * 16, color: colors[index % colors.length], flip })
      context.restore()
    }
  }
}

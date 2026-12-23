import { TAU } from '../engine/math'
import { pagePalette } from '../engine/palette'
import type { Scene } from '../engine/scene'
import { drawBrick, type Brick } from '../freeze/brick'

const COLUMNS = 7
const ROWS = 3
const GAP = 6
const BUSY = [4, 9, 16]
const BROKEN = [18, 19, 13]

export class FreezePreview implements Scene {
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
    const brickWidth = (width - 40 - GAP * (COLUMNS - 1)) / COLUMNS
    const brickHeight = height * 0.15
    for (let index = 0; index < COLUMNS * ROWS; index++) {
      if (BROKEN.includes(index)) continue
      const box = { x: 20 + (index % COLUMNS) * (brickWidth + GAP), y: 20 + Math.floor(index / COLUMNS) * (brickHeight + GAP), width: brickWidth, height: brickHeight }
      const strength = BUSY.includes(index) ? 3 : 1
      const brick: Brick = { ...box, from: box, delay: 0, strength, hits: strength, flash: 0, ice: false, thawed: 0, day: { number: index + 1, downtimes: [], today: index === 10 } }
      drawBrick(context, palette, brick, box)
    }
    const swing = Math.sin(time * 1.1)
    const x = width * (0.66 + swing * 0.12)
    const rise = Math.abs(Math.sin(time * 2.2))
    context.fillStyle = palette.accent
    context.beginPath()
    context.arc(x, height * (0.84 - rise * 0.2), 9, 0, TAU)
    context.fill()
    context.fillStyle = palette.ink
    context.beginPath()
    context.roundRect(x - 48, height * 0.88, 96, 13, 6.5)
    context.fill()
  }
}

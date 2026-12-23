import { fade } from '../engine/palette'

const GRAIN_SIZE = 160

export interface FilmFrame {
  width: number
  height: number
  time: number
  shade: number
}

function makeGrain() {
  const grain = document.createElement('canvas')
  grain.width = grain.height = GRAIN_SIZE
  const context = grain.getContext('2d')
  if (!context) return grain
  const pixels = context.createImageData(GRAIN_SIZE, GRAIN_SIZE)
  for (let index = 0; index < pixels.data.length; index += 4) {
    pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = Math.random() * 255
    pixels.data[index + 3] = 17
  }
  context.putImageData(pixels, 0, 0)
  return grain
}

export class FilmStock {
  private readonly grain = makeGrain()

  draw(context: CanvasRenderingContext2D, { width, height, time, shade }: FilmFrame) {
    const edge = context.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.38, width / 2, height / 2, Math.max(width, height) * 0.74)
    edge.addColorStop(0, fade('#000000', 0))
    edge.addColorStop(1, fade('#000000', shade))
    context.fillStyle = edge
    context.fillRect(0, 0, width, height)
    const pattern = context.createPattern(this.grain, 'repeat')
    if (!pattern) return
    const shift = Math.floor(time * 18) * 37
    pattern.setTransform(new DOMMatrix().translate(shift % GRAIN_SIZE, (shift * 1.7) % GRAIN_SIZE))
    context.fillStyle = pattern
    context.fillRect(0, 0, width, height)
  }
}

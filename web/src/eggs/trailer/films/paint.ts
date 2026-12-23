import { noiseAt, TAU } from '../../engine/math'
import { fade } from '../../engine/palette'

type Context = CanvasRenderingContext2D
export type Stop = readonly [number, string]

export function sky(context: Context, width: number, height: number, stops: readonly Stop[]) {
  const gradient = context.createLinearGradient(0, 0, 0, height)
  for (const [at, color] of stops) gradient.addColorStop(at, color)
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
}

export function glow(context: Context, x: number, y: number, radius: number, color: string, alpha: number) {
  const light = context.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, fade(color, alpha))
  light.addColorStop(1, fade(color, 0))
  context.fillStyle = light
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

export function disc(context: Context, x: number, y: number, radius: number, color: string) {
  context.fillStyle = color
  context.beginPath()
  context.arc(x, y, radius, 0, TAU)
  context.fill()
}

export function shape(context: Context, points: readonly (readonly [number, number])[], color: string) {
  context.fillStyle = color
  context.beginPath()
  points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)))
  context.closePath()
  context.fill()
}

export function stars(context: Context, width: number, height: number, time: number, count = 140) {
  for (let index = 0; index < count; index++) {
    context.fillStyle = fade('#ffffff', 0.25 + 0.6 * Math.abs(Math.sin(time * 0.8 + index)))
    const size = 0.8 + noiseAt(index + 90) * 1.8
    context.fillRect(noiseAt(index) * width, noiseAt(index + 300) * height, size, size)
  }
}

export interface RackLook {
  x: number
  y: number
  width: number
  height: number
  time: number
  body: string
  seed?: number
  lights?: readonly string[]
}

export function rack(context: Context, { x, y, width, height, time, body, seed = 0, lights = ['#7fe0aa', '#e58a63'] }: RackLook) {
  context.fillStyle = body
  context.beginPath()
  context.roundRect(x, y, width, height, Math.min(8, width * 0.06))
  context.fill()
  const unit = Math.max(9, height / 16)
  for (let row = 0; row * unit < height - unit * 1.4; row++) {
    const top = y + unit * 0.7 + row * unit
    context.fillStyle = 'rgba(0,0,0,0.32)'
    context.fillRect(x + width * 0.09, top, width * 0.82, unit * 0.62)
    for (let light = 0; light < 3; light++) {
      const busy = noiseAt(row * 13 + light * 5 + seed)
      if (Math.sin(time * (2 + busy * 8) + busy * 40) < -0.3) continue
      context.fillStyle = lights[busy > 0.8 ? 1 : 0] ?? lights[0]
      context.fillRect(x + width * (0.82 - light * 0.07), top + unit * 0.22, unit * 0.2, unit * 0.2)
    }
  }
}

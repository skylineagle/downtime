import { clamp, TAU } from '../engine/math'
import { fade } from '../engine/palette'

export interface Breaker {
  x: number
  y: number
  on: boolean
  throwing: number
  sparkIn: number
  spark: number
  flash: number
}

export const BREAKER_WIDTH = 46
export const BREAKER_HEIGHT = 66

export function drawBreaker(context: CanvasRenderingContext2D, { x, y, throwing }: Breaker) {
  context.save()
  context.translate(x, y)
  context.fillStyle = fade('#000000', 0.3)
  context.beginPath()
  context.roundRect(-BREAKER_WIDTH / 2 + 3, -BREAKER_HEIGHT / 2 + 5, BREAKER_WIDTH, BREAKER_HEIGHT, 7)
  context.fill()
  context.fillStyle = '#c9c4b8'
  context.beginPath()
  context.roundRect(-BREAKER_WIDTH / 2, -BREAKER_HEIGHT / 2, BREAKER_WIDTH, BREAKER_HEIGHT, 7)
  context.fill()
  context.strokeStyle = '#8c877a'
  context.lineWidth = 1.5
  context.stroke()
  context.fillStyle = '#8c877a'
  for (const screwX of [-1, 1]) {
    for (const screwY of [-1, 1]) {
      context.beginPath()
      context.arc(screwX * 17, screwY * 27, 2, 0, TAU)
      context.fill()
    }
  }
  context.fillStyle = '#2a2824'
  context.beginPath()
  context.roundRect(-9, -20, 18, 40, 5)
  context.fill()
  const lever = 11 - throwing * 22
  context.fillStyle = '#b4441f'
  context.beginPath()
  context.roundRect(-12, lever - 7, 24, 14, 4)
  context.fill()
  context.fillStyle = fade('#ffffff', 0.35)
  context.fillRect(-9, lever - 4, 18, 2)
  context.restore()
}

export function drawBreakerGlow(context: CanvasRenderingContext2D, breaker: Breaker, time: number) {
  const { x, y, on, spark, flash } = breaker
  if (flash > 0) {
    const light = context.createRadialGradient(x, y, 0, x, y, 78)
    light.addColorStop(0, fade('#ffe2a8', 0.95 * flash))
    light.addColorStop(0.35, fade('#ffb84d', 0.6 * flash))
    light.addColorStop(1, fade('#ffb84d', 0))
    context.fillStyle = light
    context.fillRect(x - 78, y - 78, 156, 156)
  }
  if (on) {
    const glow = context.createRadialGradient(x, y, 0, x, y, 46)
    glow.addColorStop(0, fade('#5fc28d', 0.4))
    glow.addColorStop(1, fade('#5fc28d', 0))
    context.fillStyle = glow
    context.fillRect(x - 46, y - 46, 92, 92)
    context.fillStyle = '#9ff0c0'
    context.beginPath()
    context.arc(x, y, 4 + Math.sin(time * 3 + x) * 0.6, 0, TAU)
    context.fill()
    return
  }
  if (spark <= 0) return
  const strength = clamp(spark * 4)
  const arc = context.createRadialGradient(x, y - 30, 0, x, y - 30, 60)
  arc.addColorStop(0, fade('#ffd9a8', 0.5 * strength))
  arc.addColorStop(1, fade('#ffd9a8', 0))
  context.fillStyle = arc
  context.fillRect(x - 60, y - 90, 120, 120)
  context.strokeStyle = fade('#fff1d6', strength)
  context.lineWidth = 1.6
  context.beginPath()
  context.moveTo(x - 10, y - 34)
  for (let step = 1; step <= 4; step++) context.lineTo(x - 10 + step * 6, y - 34 + Math.sin(time * 90 + step * 9) * 9)
  context.stroke()
}

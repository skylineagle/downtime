import { clamp, noiseAt, progress, TAU } from '../engine/math'
import { fade, mix } from '../engine/palette'

interface Air {
  level: number
  top: string
  bottom: string
}

const AIR: readonly Air[] = [
  { level: 0, top: '#f3ede2', bottom: '#fafaf8' },
  { level: 10, top: '#e9c4a4', bottom: '#f7ebdf' },
  { level: 20, top: '#a85a48', bottom: '#eeb18a' },
  { level: 32, top: '#33293f', bottom: '#99554d' },
  { level: 46, top: '#12121a', bottom: '#30283c' },
  { level: 70, top: '#08080c', bottom: '#12121a' },
]

const DUSK = 26
const CLOUD_LEVELS = [7, 11, 16, 21, 27]

export function airAt(level: number) {
  const next = AIR.findIndex((air) => air.level > level)
  if (next === -1) return AIR[AIR.length - 1]
  const from = AIR[Math.max(0, next - 1)]
  const to = AIR[next]
  const amount = progress(level, from.level, to.level)
  return { level, top: mix(from.top, to.top, amount), bottom: mix(from.bottom, to.bottom, amount) }
}

export const inkAt = (level: number) => (level > DUSK - 10 ? '#fbf3ea' : '#1b1b19')

export interface SkyView {
  width: number
  height: number
  level: number
  rise: number
  time: number
}

function drawCloud(context: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number) {
  context.fillStyle = fade('#ffffff', alpha)
  context.beginPath()
  for (const [offset, lift, radius] of [[-0.9, 0, 0.42], [-0.35, -0.24, 0.58], [0.3, -0.16, 0.5], [0.85, 0.03, 0.36]]) {
    context.moveTo(x + (offset + radius) * size, y + lift * size)
    context.arc(x + offset * size, y + lift * size, radius * size, 0, TAU)
  }
  context.roundRect(x - 1.25 * size, y - 0.05 * size, 2.45 * size, 0.44 * size, 0.22 * size)
  context.fill()
}

function drawSatellite(context: CanvasRenderingContext2D, x: number, y: number, time: number) {
  context.save()
  context.translate(x, y)
  context.rotate(-0.4 + Math.sin(time * 0.3) * 0.1)
  context.fillStyle = '#5d7ea6'
  for (const side of [-1, 1]) context.fillRect(side * 27 - 14, -7, 28, 14)
  context.fillStyle = '#e8e2d6'
  context.beginPath()
  context.roundRect(-10, -11, 20, 22, 4)
  context.fill()
  context.fillStyle = '#1b1b19'
  context.fillRect(-5, -5, 3, 10)
  context.fillStyle = '#e58a63'
  context.fillRect(2, -5, 3, 10)
  if (Math.sin(time * 3) > 0.6) {
    context.fillStyle = '#ff6a4d'
    context.beginPath()
    context.arc(0, -15, 2.6, 0, TAU)
    context.fill()
  }
  context.restore()
}

export function drawAltitude(context: CanvasRenderingContext2D, { width, height, level, rise, time }: SkyView) {
  const air = airAt(level)
  const gradient = context.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, air.top)
  gradient.addColorStop(1, air.bottom)
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)

  const night = progress(level, DUSK - 4, DUSK + 14)
  if (night > 0) {
    for (let index = 0; index < 120; index++) {
      const x = noiseAt(index) * width
      const y = (noiseAt(index + 300) * height * 1.3 + rise * (0.05 + noiseAt(index + 50) * 0.08)) % (height * 1.3)
      const size = 0.8 + noiseAt(index + 900) * 1.7
      context.fillStyle = fade('#ffffff', night * (0.35 + 0.5 * Math.abs(Math.sin(time * 0.9 + index))))
      context.fillRect(x, y - height * 0.15, size, size)
    }
  }

  const sunY = height * 0.3 + rise * 0.32
  const sunSize = Math.min(width, height) * 0.13
  context.fillStyle = fade('#b4441f', 0.09 * (1 - night))
  context.beginPath()
  context.arc(width * 0.76, sunY, sunSize * 1.6, 0, TAU)
  context.fill()
  context.fillStyle = fade('#d9683c', 0.85 * (1 - night))
  context.beginPath()
  context.arc(width * 0.76, sunY, sunSize, 0, TAU)
  context.fill()

  const moonY = height * -0.5 + rise * 0.42 - 32 * 6
  if (night > 0) {
    context.fillStyle = fade('#f4ead8', night)
    context.beginPath()
    context.arc(width * 0.2, moonY, sunSize * 0.8, 0, TAU)
    context.fill()
    context.fillStyle = fade('#d9c9ae', night)
    for (const [x, y, radius] of [[-0.25, -0.2, 0.17], [0.22, 0.18, 0.22], [0.1, -0.38, 0.1]]) {
      context.beginPath()
      context.arc(width * 0.2 + x * sunSize, moonY + y * sunSize, radius * sunSize, 0, TAU)
      context.fill()
    }
  }

  CLOUD_LEVELS.forEach((cloud, index) => {
    const y = height * 0.35 + (level - cloud) * 46
    const drift = ((noiseAt(index + 4) * width + time * (5 + index * 2)) % (width * 1.4)) - width * 0.2
    drawCloud(context, drift, y, 38 + noiseAt(index) * 34, 0.62 * clamp(1 - night * 0.8))
  })

  if (level > 40) drawSatellite(context, ((time * 14) % (width + 200)) - 100, height * 0.22 + Math.sin(time * 0.4) * 24, time)
}

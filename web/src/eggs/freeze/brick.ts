import { clamp, easeInOut, lerp, progress } from '../engine/math'
import { fade, mix, type Palette } from '../engine/palette'

export type Power = 'multiply' | 'widen' | 'slow' | 'net'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface CalendarDay {
  number: number
  downtimes: string[]
  today: boolean
  origin?: Box
}

export interface CalendarMonth {
  label: string
  frozen: boolean
  leading: number
  days: CalendarDay[]
}

export interface Brick extends Box {
  day: CalendarDay
  from: Box
  delay: number
  strength: number
  hits: number
  flash: number
  ice: boolean
  thawed: number
}

export const POWERS: readonly Power[] = ['multiply', 'widen', 'slow', 'net']

export function brickBox(brick: Brick, arrival: number): Box {
  const amount = easeInOut(progress(arrival, brick.delay, brick.delay + 0.7))
  return {
    x: lerp(brick.from.x, brick.x, amount),
    y: lerp(brick.from.y, brick.y, amount),
    width: lerp(brick.from.width, brick.width, amount),
    height: lerp(brick.from.height, brick.height, amount),
  }
}

export function drawBrick(context: CanvasRenderingContext2D, palette: Palette, brick: Brick, box: Box) {
  const { x, y, width, height } = box
  const { day, strength, hits, flash } = brick
  const heavy = strength > 1
  context.save()
  context.translate(x, y)
  context.beginPath()
  context.roundRect(0, 0, width, height, Math.min(7, height / 4))
  context.fillStyle = mix(heavy ? palette.accentSoft : palette.panel, palette.accent, flash * 0.7)
  context.fill()
  context.strokeStyle = heavy ? fade(palette.accent, 0.65) : palette.line
  context.lineWidth = 1.3
  context.stroke()

  const type = clamp(height * 0.34, 11, 17)
  const labelX = 8 + type * 0.55
  const labelY = 7 + type * 0.62
  if (day.today) {
    context.fillStyle = palette.accent
    context.beginPath()
    context.arc(labelX, labelY, type * 0.86, 0, Math.PI * 2)
    context.fill()
  }
  context.font = `${day.today ? 700 : 500} ${type}px "Assistant Variable", sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = day.today ? palette.bg : heavy ? palette.ink : palette.mute
  context.fillText(String(day.number), labelX, labelY + 0.5)

  for (let index = 0; index < strength - 1; index++) {
    const barY = height - 6 - index * 6
    if (barY < labelY + type * 0.7 && width < 52) break
    context.fillStyle = index < hits - 1 ? palette.accent : fade(palette.accent, 0.2)
    context.beginPath()
    context.roundRect(6, barY - 2, width - 12, 3.4, 1.7)
    context.fill()
  }

  if (hits < strength) {
    context.strokeStyle = fade(palette.ink, 0.45)
    context.lineWidth = 1.2
    context.beginPath()
    context.moveTo(width * 0.62, 0)
    context.lineTo(width * 0.52, height * 0.34)
    context.lineTo(width * 0.66, height * 0.52)
    context.lineTo(width * 0.55, height)
    if (strength - hits > 1) {
      context.moveTo(width, height * 0.3)
      context.lineTo(width * 0.66, height * 0.52)
      context.lineTo(width * 0.3, height * 0.66)
    }
    context.stroke()
  }
  context.restore()
}

export function drawPower(context: CanvasRenderingContext2D, palette: Palette, power: Power, x: number, y: number, size: number) {
  context.save()
  context.translate(x, y)
  context.fillStyle = palette.accent
  context.beginPath()
  context.roundRect(-size / 2, -size / 2, size, size, size * 0.3)
  context.fill()
  context.strokeStyle = palette.bg
  context.fillStyle = palette.bg
  context.lineWidth = size * 0.09
  context.lineCap = 'round'
  context.lineJoin = 'round'
  const unit = size / 24
  context.beginPath()
  if (power === 'multiply') {
    for (const [dotX, dotY] of [[0, -4.5], [-4.8, 3.6], [4.8, 3.6]]) {
      context.moveTo(dotX * unit + 2.6 * unit, dotY * unit)
      context.arc(dotX * unit, dotY * unit, 2.6 * unit, 0, Math.PI * 2)
    }
    context.fill()
  } else if (power === 'widen') {
    context.moveTo(-7 * unit, 0)
    context.lineTo(7 * unit, 0)
    context.moveTo(-4 * unit, -3.4 * unit)
    context.lineTo(-7.4 * unit, 0)
    context.lineTo(-4 * unit, 3.4 * unit)
    context.moveTo(4 * unit, -3.4 * unit)
    context.lineTo(7.4 * unit, 0)
    context.lineTo(4 * unit, 3.4 * unit)
    context.stroke()
  } else if (power === 'slow') {
    context.arc(0, 0, 6.6 * unit, 0, Math.PI * 2)
    context.moveTo(0, -3.6 * unit)
    context.lineTo(0, 0)
    context.lineTo(2.8 * unit, 1.6 * unit)
    context.stroke()
  } else {
    context.moveTo(-7 * unit, 5 * unit)
    context.lineTo(7 * unit, 5 * unit)
    context.moveTo(-5 * unit, -4 * unit)
    context.lineTo(0, 1.6 * unit)
    context.lineTo(5 * unit, -4 * unit)
    context.stroke()
  }
  context.restore()
}

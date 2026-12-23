import { fade, type Palette } from '../engine/palette'
import type { Rival } from '../stage/use-rivals'

export function drawFlag(context: CanvasRenderingContext2D, palette: Palette, { name }: Rival, x: number, ground: number, time: number, passed: boolean) {
  context.font = '700 14px "Assistant Variable", sans-serif'
  const width = context.measureText(name).width + 18
  const top = ground - 128
  const color = passed ? palette.ok : palette.ink
  context.strokeStyle = color
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(x, ground)
  context.lineTo(x, top)
  context.stroke()
  context.fillStyle = color
  context.beginPath()
  const wave = (step: number) => Math.sin(time * 6 - step * 2.4) * 2.5
  context.moveTo(x, top)
  for (let step = 1; step <= 4; step++) context.lineTo(x + (width * step) / 4, top + wave(step))
  for (let step = 4; step >= 0; step--) context.lineTo(x + (width * step) / 4, top + 25 + wave(step))
  context.closePath()
  context.fill()
  context.fillStyle = palette.panel
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  context.fillText(name, x + 9, top + 13 + wave(2))
  context.fillStyle = fade(color, 0.3)
  context.fillRect(x - 7, ground - 4, 14, 4)
}

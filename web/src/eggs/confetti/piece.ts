import { drawCheck } from '../engine/mascot'
import { TAU } from '../engine/math'
import type { Palette } from '../engine/palette'

export type Shape = 'window' | 'check' | 'pause' | 'clock' | 'page' | 'strip'

export interface PieceLook {
  shape: Shape
  size: number
  color: string
  flip: number
}

export const SHAPES: readonly Shape[] = ['window', 'strip', 'check', 'pause', 'strip', 'clock', 'page', 'window', 'strip']

export function drawPiece(context: CanvasRenderingContext2D, palette: Palette, { shape, size, color, flip }: PieceLook) {
  const half = size / 2
  const back = Math.cos(flip) < 0
  context.fillStyle = color
  context.strokeStyle = color
  if (shape === 'strip') {
    context.fillRect(-half * 0.36, -half, half * 0.72, size)
    return
  }
  if (shape === 'check') return drawCheck(context, 0, 0, half, back ? palette.line : color, palette.panel)
  if (shape === 'pause') {
    for (const side of [-1, 1]) {
      context.beginPath()
      context.roundRect(side * half * 0.5 - half * 0.24, -half, half * 0.48, size, half * 0.16)
      context.fillStyle = side > 0 ? palette.accent : color
      context.fill()
    }
    return
  }
  context.fillStyle = palette.panel
  context.lineWidth = size * 0.1
  context.beginPath()
  if (shape === 'clock') context.arc(0, 0, half * 0.92, 0, TAU)
  else context.roundRect(-half, -half * 0.88, size, size * 0.88, size * 0.18)
  context.fill()
  context.stroke()
  if (back) return
  if (shape === 'clock') {
    context.beginPath()
    context.moveTo(0, -half * 0.5)
    context.lineTo(0, 0)
    context.lineTo(half * 0.36, half * 0.2)
    context.stroke()
    return
  }
  context.fillStyle = color
  if (shape === 'page') {
    context.fillRect(-half, -half * 0.8, size, size * 0.24)
    context.fillRect(-half * 0.3, -half * 0.08, size * 0.3, size * 0.24)
    return
  }
  context.fillRect(-half * 0.42, -half * 0.42, size * 0.13, size * 0.42)
  context.fillStyle = palette.accent
  context.fillRect(half * 0.16, -half * 0.42, size * 0.13, size * 0.42)
}

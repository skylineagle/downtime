import { clamp, noiseAt } from '../engine/math'
import { fade } from '../engine/palette'
import type { Box } from './brick'

export const REFREEZE_SECONDS = 9
const GROWTH_SECONDS = 1.6

export function drawIce(context: CanvasRenderingContext2D, { x, y, width, height }: Box, frozen: boolean, thawed: number, seed: number) {
  const cover = frozen ? 1 : clamp(1 - (REFREEZE_SECONDS - thawed) / GROWTH_SECONDS)
  if (cover <= 0) return
  context.save()
  context.translate(x, y)
  context.beginPath()
  context.roundRect(-1.5, -1.5, width + 3, height + 3, 8)
  context.clip()
  const sheet = context.createLinearGradient(0, 0, width, height)
  sheet.addColorStop(0, fade('#d9f0ff', 0.78 * cover))
  sheet.addColorStop(0.5, fade('#8cc6e8', 0.55 * cover))
  sheet.addColorStop(1, fade('#c4e6fa', 0.72 * cover))
  context.fillStyle = sheet
  context.fillRect(-2, -2, width + 4, (height + 4) * cover)
  context.strokeStyle = fade('#ffffff', 0.8 * cover)
  context.lineWidth = 1.4
  context.beginPath()
  for (let crack = 0; crack < 3; crack++) {
    const from = noiseAt(seed + crack * 3) * width
    context.moveTo(from, 0)
    context.lineTo(from - width * 0.22, height * 0.55 * cover)
  }
  context.stroke()
  context.strokeStyle = fade('#5aa4cf', 0.7 * cover)
  context.lineWidth = 3
  context.beginPath()
  context.roundRect(0, 0, width, height, 7)
  context.stroke()
  context.restore()
}

import { fade } from '../engine/palette'
import type { Rival } from '../stage/use-rivals'

const LABEL_GAP = 24

export interface RecordsView {
  width: number
  height: number
  color: string
  score: number
  heightOf: (score: number) => number
}

export function drawRecords(context: CanvasRenderingContext2D, rivals: readonly Rival[], { width, height, color, score, heightOf }: RecordsView) {
  context.font = '650 14px "Assistant Variable", sans-serif'
  context.textAlign = 'left'
  context.textBaseline = 'alphabetic'
  let labelled = Infinity
  for (const rival of [...rivals].sort((a, b) => a.score - b.score)) {
    const y = heightOf(rival.score)
    if (rival.score < 1 || y < 0 || y > height || labelled - y < LABEL_GAP) continue
    labelled = y
    const alpha = rival.score <= score ? 0.35 : 0.8
    context.strokeStyle = fade(color, alpha * 0.55)
    context.lineWidth = 1.5
    context.setLineDash([3, 8])
    context.beginPath()
    context.moveTo(0, y)
    context.lineTo(width, y)
    context.stroke()
    context.setLineDash([])
    context.fillStyle = fade(color, alpha)
    context.fillText(`${rival.name} ${rival.score}`, 20, y - 6)
  }
}

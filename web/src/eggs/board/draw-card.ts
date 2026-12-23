import { isRightToLeft } from '../engine/direction'
import { TAU } from '../engine/math'
import { wrapText } from '../engine/wrap'
import type { ChangeRequest } from './requests'
import type { BoardWords } from './words'

export interface CardPlace {
  x: number
  y: number
  angle: number
  width: number
  height: number
}

export const CARD_RED = '#b4281f'
const PAPER = '#fdfaf3'
const VIP_PAPER = '#fff3cf'
const GOLD = '#d9a62e'
const INK = '#1b1b19'
const MUTE = '#6e6b64'
const FONT = '"Assistant Variable", sans-serif'
const TALLEST = 330

export const cardHeight = (screenHeight: number) => Math.min(TALLEST, screenHeight * 0.5)
const clock = (hour: number) => `${String(hour).padStart(2, '0')}:00`

function drawSeal(context: CanvasRenderingContext2D, x: number, y: number, label: string) {
  context.save()
  context.translate(x, y)
  context.rotate(-0.12)
  context.fillStyle = GOLD
  for (let point = 0; point < 14; point++) {
    context.rotate(TAU / 14)
    context.fillRect(-9, -40, 18, 40)
  }
  context.beginPath()
  context.arc(0, 0, 34, 0, TAU)
  context.fill()
  context.fillStyle = '#fff8e2'
  context.textAlign = 'center'
  context.font = `800 20px ${FONT}`
  context.fillText(label, 0, 1, 56)
  context.restore()
}

export function drawCard(context: CanvasRenderingContext2D, words: BoardWords, request: ChangeRequest, { x, y, angle, width, height }: CardPlace) {
  const mirrored = isRightToLeft()
  const inward = mirrored ? -1 : 1
  const start = (width / 2 - 24) * -inward
  const top = -height / 2
  context.save()
  context.translate(x, y)
  context.rotate(angle)
  context.shadowColor = 'rgba(0,0,0,0.26)'
  context.shadowBlur = 26
  context.shadowOffsetY = 10
  context.fillStyle = request.vip ? VIP_PAPER : PAPER
  context.beginPath()
  context.roundRect(-width / 2, top, width, height, 10)
  context.fill()
  context.shadowColor = 'transparent'
  context.fillStyle = request.vip ? GOLD : '#b4441f'
  context.beginPath()
  context.roundRect(-width / 2, top, width, 9, [10, 10, 0, 0])
  context.fill()

  const type = Math.min(23, width * 0.056)
  context.textBaseline = 'middle'
  context.textAlign = mirrored ? 'right' : 'left'
  context.fillStyle = INK
  context.font = `700 ${type}px ${FONT}`
  wrapText(context, words.titles[request.title], width - 48).forEach((line, index) => context.fillText(line, start, top + 42 + index * type * 1.2))
  const facts: readonly (readonly [string, string])[] = [
    [words.when, `${words.days[request.day]}, ${clock(request.hour)}`],
    [words.takes, words.hours(request.hours)],
    [words.rollback, request.rollback ? words.tested : words.untested],
    [words.askedBy, words.people[request.requester]],
    [words.reviewer, words.people[request.reviewer]],
  ]
  facts.forEach(([label, value], index) => {
    const line = top + height * (0.375 + index * 0.125)
    context.font = `500 ${type * 0.76}px ${FONT}`
    context.fillStyle = MUTE
    context.fillText(label, start, line)
    context.font = `650 ${type * 0.82}px ${FONT}`
    context.fillStyle = INK
    context.fillText(value, start + inward * width * 0.27, line)
  })
  if (request.vip) drawSeal(context, (width / 2 - 64) * inward, height / 2 - 48, words.seal)
  context.restore()
}

import { TAU } from './math'

export interface MascotLook {
  x: number
  y: number
  size: number
  ink: string
  fill: string
  accent: string
  lean?: number
  stretchX?: number
  stretchY?: number
  blink?: number
  glance?: number
  stride?: number
  legs?: boolean
}

export function drawMascot(context: CanvasRenderingContext2D, look: MascotLook) {
  const { x, y, size, ink, fill, accent, lean = 0, stretchX = 1, stretchY = 1, blink = 0, glance = 0, stride = 0, legs = true } = look
  const width = size
  const height = size * 0.88
  const legLength = legs ? size * 0.24 : 0

  context.save()
  context.translate(x, y)
  context.lineCap = 'round'
  context.lineJoin = 'round'

  if (legs) {
    context.strokeStyle = ink
    context.lineWidth = size * 0.095
    for (const side of [-1, 1]) {
      const swing = Math.sin(stride + (side > 0 ? Math.PI : 0))
      const lift = Math.max(0, Math.cos(stride + (side > 0 ? Math.PI : 0))) * legLength * 0.7
      const hip = side * width * 0.2
      context.beginPath()
      context.moveTo(hip, -legLength - size * 0.04)
      context.lineTo(hip + swing * size * 0.17, -lift - size * 0.03)
      context.lineTo(hip + swing * size * 0.17 + size * 0.09, -lift - size * 0.03)
      context.stroke()
    }
  }

  context.translate(0, -legLength)
  context.rotate(lean)
  context.scale(stretchX, stretchY)
  context.beginPath()
  context.roundRect(-width / 2, -height, width, height, size * 0.2)
  context.fillStyle = fill
  context.fill()
  context.strokeStyle = ink
  context.lineWidth = size * 0.115
  context.stroke()

  const eyeHeight = height * 0.48 * (1 - blink * 0.86)
  const eyeWidth = size * 0.14
  for (const side of [-1, 1]) {
    context.beginPath()
    context.roundRect(side * size * 0.155 - eyeWidth / 2 + glance * size * 0.07, -height / 2 - eyeHeight / 2, eyeWidth, eyeHeight, eyeWidth * 0.36)
    context.fillStyle = side > 0 ? accent : ink
    context.fill()
  }
  context.restore()
}

export function drawCheck(context: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string, stroke: string) {
  context.save()
  context.translate(x, y)
  context.beginPath()
  context.arc(0, 0, radius, 0, TAU)
  context.fillStyle = fill
  context.fill()
  context.beginPath()
  context.moveTo(-radius * 0.42, radius * 0.04)
  context.lineTo(-radius * 0.1, radius * 0.36)
  context.lineTo(radius * 0.46, -radius * 0.32)
  context.strokeStyle = stroke
  context.lineWidth = radius * 0.24
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.stroke()
  context.restore()
}

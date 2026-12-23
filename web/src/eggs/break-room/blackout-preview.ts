import { drawBreaker, drawBreakerGlow, type Breaker } from '../blackout/breaker'
import { drawMascot } from '../engine/mascot'
import type { Scene } from '../engine/scene'

const breaker = (x: number, y: number, on: boolean): Breaker => ({ x, y, on, throwing: on ? 1 : 0, sparkIn: 0, spark: 0, flash: 0 })

export class BlackoutPreview implements Scene {
  private width = 1
  private height = 1
  private time = 0

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  update(seconds: number) {
    this.time += seconds
  }

  draw(context: CanvasRenderingContext2D) {
    const { width, height, time } = this
    const x = width * (0.5 + 0.27 * Math.sin(time * 0.6 + 1))
    const y = height * (0.52 + 0.1 * Math.sin(time * 0.9))
    context.fillStyle = '#07070a'
    context.fillRect(0, 0, width, height)
    context.save()
    context.beginPath()
    context.arc(x, y, height * 0.38, 0, Math.PI * 2)
    context.clip()
    const beam = context.createRadialGradient(x, y, 0, x, y, height * 0.38)
    beam.addColorStop(0, '#f6e9d2')
    beam.addColorStop(0.7, '#a89877')
    beam.addColorStop(1, '#07070a')
    context.fillStyle = beam
    context.fillRect(0, 0, width, height)
    drawBreaker(context, breaker(width * 0.72, height * 0.5, false))
    drawMascot(context, { x: width * 0.3, y: height * 0.72, size: 52, ink: '#1b1b19', fill: '#fafaf8', accent: '#b4441f' })
    context.restore()
    drawBreakerGlow(context, breaker(width * 0.12, height * 0.28, true), time)
    drawBreakerGlow(context, breaker(width * 0.9, height * 0.8, true), time)
  }
}

import type { Chance } from '../engine/chance'
import { clamp, TAU } from '../engine/math'

export interface Lamp {
  x: number
  y: number
  radius: number
}

interface Moth {
  x: number
  y: number
  angle: number
  seat: number
  landed: boolean
  away: number
  beat: number
}

const PULL = 190
const LANDING = 26
const FLEE = 620
const SHAKES_TO_CLEAR = 3
const SHAKE_SPEED = 330
const SHAKE_MEMORY = 1.1
const DIMMING = 0.09
const MOST = 5

export class Moths {
  private items: Moth[] = []
  private shakes = 0
  private memory = 0
  private heading = { x: 0, y: 0 }
  private lampBefore: Lamp | undefined

  arrive(count: number, width: number, height: number, chance: Chance) {
    this.shakes = 0
    this.items = Array.from({ length: Math.min(count, MOST) }, (_, index) => ({
      x: chance.happens(0.5) ? -40 : width + 40, y: chance.between(0, height), angle: chance.between(0, TAU), seat: index * 2.4, landed: false, away: 2 + index * 3.5, beat: chance.between(0, TAU),
    }))
  }

  get landed() {
    return this.items.filter((moth) => moth.landed).length
  }

  get dimming() {
    return 1 - this.landed * DIMMING
  }

  update(seconds: number, lamp: Lamp, chance: Chance) {
    for (const moth of this.items) {
      moth.beat += seconds * (moth.landed ? 5 : 26)
      if (moth.landed) continue
      moth.away -= seconds
      const distance = Math.hypot(lamp.x - moth.x, lamp.y - moth.y)
      const homeward = Math.atan2(lamp.y - moth.y, lamp.x - moth.x)
      const fleeing = moth.away > 0
      moth.angle = fleeing ? homeward + Math.PI + Math.sin(moth.beat * 0.2) : homeward + Math.sin(moth.beat * 0.18) * 1.1
      const speed = fleeing ? (distance < 420 ? FLEE : 0) : PULL
      moth.x += Math.cos(moth.angle) * speed * seconds
      moth.y += Math.sin(moth.angle) * speed * seconds
      if (!fleeing && distance < LANDING) moth.landed = true
    }
    if (!this.shaken(seconds, lamp)) return false
    for (const moth of this.items) {
      if (!moth.landed) continue
      Object.assign(moth, { ...this.seatOf(moth, lamp), landed: false, away: chance.between(4, 8) })
    }
    return true
  }

  drawLoose(context: CanvasRenderingContext2D, lamp: Lamp) {
    for (const moth of this.items) {
      const near = Math.hypot(moth.x - lamp.x, moth.y - lamp.y)
      if (moth.landed || near > lamp.radius) continue
      this.drawMoth(context, moth.x, moth.y, 13, moth.beat, moth.angle + Math.PI / 2, '#5a4b3a')
    }
  }

  drawLanded(context: CanvasRenderingContext2D, lamp: Lamp) {
    for (const moth of this.items) {
      if (!moth.landed) continue
      const { x, y } = this.seatOf(moth, lamp)
      this.drawMoth(context, x, y, lamp.radius * 0.36, moth.beat, moth.seat, '#0b0a0c')
    }
  }

  private seatOf({ seat }: Moth, { x, y, radius }: Lamp) {
    return { x: x + Math.cos(seat) * radius * 0.42, y: y + Math.sin(seat) * radius * 0.42 }
  }

  private shaken(seconds: number, lamp: Lamp) {
    const before = this.lampBefore ?? lamp
    this.lampBefore = { ...lamp }
    this.memory -= seconds
    if (this.memory <= 0) this.shakes = 0
    if (seconds <= 0) return false
    const move = { x: (lamp.x - before.x) / seconds, y: (lamp.y - before.y) / seconds }
    if (Math.hypot(move.x, move.y) < SHAKE_SPEED) return false
    const turned = move.x * this.heading.x + move.y * this.heading.y < 0
    this.heading = move
    if (!turned) return false
    this.shakes++
    this.memory = SHAKE_MEMORY
    if (this.shakes < SHAKES_TO_CLEAR || !this.landed) return false
    this.shakes = 0
    return true
  }

  private drawMoth(context: CanvasRenderingContext2D, x: number, y: number, size: number, beat: number, angle: number, color: string) {
    const spread = 0.72 + Math.sin(beat) * 0.26
    context.save()
    context.translate(x, y)
    context.rotate(angle)
    context.fillStyle = color
    for (const side of [-1, 1]) {
      context.beginPath()
      context.moveTo(0, -size * 0.2)
      context.quadraticCurveTo(side * size * 1.1 * spread, -size * 1.05, side * size * 1.15 * spread, -size * 0.1)
      context.quadraticCurveTo(side * size * 0.9 * spread, size * 0.25, 0, size * 0.15)
      context.quadraticCurveTo(side * size * 0.85 * spread, size * 0.4, side * size * 0.5 * spread, size * 0.85)
      context.quadraticCurveTo(side * size * 0.15, size * 0.7, 0, size * 0.3)
      context.fill()
    }
    context.beginPath()
    context.ellipse(0, size * 0.1, clamp(size * 0.12, 1.5, 12), size * 0.55, 0, 0, TAU)
    context.fill()
    context.restore()
  }
}

import type { Ledge } from '../engine/ledges'
import { drawMascot } from '../engine/mascot'
import { approach, between, clamp } from '../engine/math'
import type { Palette } from '../engine/palette'

interface Body {
  x: number
  y: number
  velocityX: number
  velocityY: number
  angle: number
  size: number
  waitFor: number
  stay: number
  passes: number
}

const GRAVITY = 1500
const BOUNCE = 0.32
const ROUNDS = 3
const PUSH_REACH = 60

export class MascotPile {
  private bodies: Body[] = []

  get empty() {
    return !this.bodies.length
  }

  drop(count: number, width: number) {
    const middle = between(width * 0.3, width * 0.7)
    for (let index = 0; index < count; index++) {
      this.bodies.push({
        x: clamp(middle + between(-90, 90), 30, width - 30), y: -40, velocityX: between(-60, 60), velocityY: 0, angle: between(-0.6, 0.6),
        size: between(26, 42), waitFor: 0.5 + index * 0.13, stay: between(7, 10), passes: Math.floor(between(0, 3)),
      })
    }
  }

  push({ clientX, clientY, movementX, movementY }: PointerEvent) {
    for (const body of this.bodies) {
      if (Math.hypot(body.x - clientX, body.y - clientY) > PUSH_REACH) continue
      body.velocityX += clamp(movementX * 14, -500, 500)
      body.velocityY += clamp(movementY * 14, -600, 100)
    }
  }

  update(seconds: number, ledges: readonly Ledge[], width: number, height: number, scrolled: number) {
    const active = this.bodies.filter((body) => {
      body.waitFor -= seconds
      return body.waitFor <= 0
    })
    for (const body of active) this.move(body, seconds, ledges, width, height, scrolled)
    for (let round = 0; round < ROUNDS; round++) this.separate(active, height)
    this.bodies = this.bodies.filter((body) => body.y < height + 80)
  }

  draw(context: CanvasRenderingContext2D, palette: Palette) {
    for (const { x, y, angle, size, waitFor } of this.bodies) {
      if (waitFor > 0) continue
      context.save()
      context.translate(x, y)
      context.rotate(angle)
      drawMascot(context, { x: 0, y: size * 0.44, size, ink: palette.ink, fill: palette.panel, accent: palette.accent, legs: false })
      context.restore()
    }
  }

  private move(body: Body, seconds: number, ledges: readonly Ledge[], width: number, height: number, scrolled: number) {
    const reach = body.size * 0.46
    const before = body.y + reach
    body.stay -= seconds
    body.velocityY += GRAVITY * seconds
    body.x += body.velocityX * seconds
    body.y += body.velocityY * seconds
    body.angle += (body.velocityX / body.size) * seconds
    if (body.x < reach || body.x > width - reach) {
      body.x = clamp(body.x, reach, width - reach)
      body.velocityX *= -BOUNCE
    }
    if (body.stay < 0 || body.velocityY < 0) return
    const after = body.y + reach
    const floor = ledges.find(({ left, right, y }) => body.x > left && body.x < right && before <= y - scrolled + 6 && after >= y)
    if (!floor) return
    if (body.passes > 0 && floor.y < height - 2) {
      body.passes--
      body.y += 8
      return
    }
    body.y = floor.y - reach
    body.velocityY *= -BOUNCE
    if (Math.abs(body.velocityY) < 60) body.velocityY = 0
    body.velocityX = approach(body.velocityX, 0, 5, seconds)
    body.angle = approach(body.angle, 0, 4, seconds)
  }

  private separate(bodies: readonly Body[], height: number) {
    bodies.forEach((body, index) => {
      if (body.stay < 0) return
      for (const other of bodies.slice(index + 1)) {
        if (other.stay < 0) continue
        const room = (body.size + other.size) * 0.45
        const gapX = other.x - body.x
        const gapY = other.y - body.y
        const distance = Math.hypot(gapX, gapY) || 1
        if (distance >= room) continue
        const share = (room - distance) / distance / 2
        body.x -= gapX * share
        body.y = Math.min(body.y - gapY * share, height - body.size * 0.46)
        other.x += gapX * share
        other.y = Math.min(other.y + gapY * share, height - other.size * 0.46)
      }
    })
  }
}

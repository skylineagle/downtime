import type { Chance } from '../engine/chance'
import { approach, clamp, overshoot } from '../engine/math'
import { fade, mix, type Palette } from '../engine/palette'
import type { Box } from './brick'

export interface Ink {
  x: number
  y: number
  velocityX: number
  angle: number
}

const HEALTH = 10
const HEALTH_PER_BOSS = 4
const ARRIVAL = 0.7
const SWAY = 0.9
const FIRST_SHOT = 2
const INK_SPEED = 250
const LAUNCH_SPREAD = 90

export class Boss implements Box {
  x = 0
  y = 0
  width = 1
  height = 1
  age = 0
  flash = 0
  health: number
  readonly strength: number
  inks: Ink[] = []
  private readonly chance: Chance
  private readonly pace: number
  private shotIn = FIRST_SHOT
  private slam = 0

  constructor(order: number, chance: Chance) {
    this.chance = chance
    this.strength = this.health = HEALTH + (order - 1) * HEALTH_PER_BOSS
    this.pace = SWAY + order * 0.14
  }

  get arrived() {
    return this.age > ARRIVAL
  }

  hit() {
    this.health--
    this.flash = 1
    return this.health <= 0
  }

  update(seconds: number, screenWidth: number, top: number) {
    this.age += seconds
    this.flash = Math.max(0, this.flash - seconds * 5)
    this.slam = approach(this.slam, 0, 7, seconds)
    this.width = clamp(screenWidth * 0.42, 210, 380)
    this.height = this.width * 0.34
    this.x = screenWidth / 2 - this.width / 2 + Math.sin(this.age * this.pace) * (screenWidth - this.width) * 0.42
    this.y = top + 34 + Math.sin(this.age * 1.7) * 16 + this.slam * 46
    for (const ink of this.inks) {
      ink.x += ink.velocityX * seconds
      ink.y += INK_SPEED * seconds
      ink.angle += seconds * 2
    }
    if (!this.arrived) return false
    this.shotIn -= seconds
    if (this.shotIn > 0) return false
    const angry = 1 - this.health / this.strength
    this.shotIn = this.chance.between(1.7, 2.8) - angry * 0.8
    this.slam = 1
    this.inks.push({ x: this.x + this.width * this.chance.between(0.2, 0.8), y: this.y + this.height + 20, velocityX: this.chance.between(-LAUNCH_SPREAD, LAUNCH_SPREAD), angle: this.chance.between(-0.5, 0.5) })
    return true
  }

  draw(context: CanvasRenderingContext2D, palette: Palette, word: string) {
    const red = palette.accent
    const arrive = overshoot(clamp(this.age / ARRIVAL))
    context.save()
    context.translate(this.x + this.width / 2, this.y + this.height / 2)
    context.rotate(-0.05 + Math.sin(this.age * 2.3) * 0.03)
    context.scale(2.2 - arrive * 1.2, 2.2 - arrive * 1.2)
    context.globalAlpha = clamp(this.age / 0.25)
    context.fillStyle = mix(palette.panel, red, this.flash * 0.6)
    context.strokeStyle = red
    context.lineWidth = 7
    context.beginPath()
    context.roundRect(-this.width / 2, -this.height / 2, this.width, this.height, 12)
    context.fill()
    context.stroke()
    context.lineWidth = 2
    context.beginPath()
    context.roundRect(-this.width / 2 + 9, -this.height / 2 + 9, this.width - 18, this.height - 18, 6)
    context.stroke()
    context.fillStyle = red
    context.font = `800 ${this.width * 0.155}px "Assistant Variable", sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(word, 0, 2, this.width - 40)
    context.fillStyle = fade(red, 0.2)
    context.fillRect(-this.width / 2, this.height / 2 + 13, this.width, 5)
    context.fillStyle = red
    context.fillRect(-this.width / 2, this.height / 2 + 13, this.width * (this.health / this.strength), 5)
    context.restore()
    for (const ink of this.inks) {
      context.save()
      context.translate(ink.x, ink.y)
      context.rotate(ink.angle)
      context.strokeStyle = red
      context.lineWidth = 5
      context.lineCap = 'round'
      context.beginPath()
      for (const side of [-1, 1]) {
        context.moveTo(-10 * side, -10)
        context.lineTo(10 * side, 10)
      }
      context.stroke()
      context.restore()
    }
  }
}

import { Chance } from '../engine/chance'
import { clamp, lerp, noiseAt } from '../engine/math'
import { fade } from '../engine/palette'

const WINDY_FROM = 20
const GENTLEST = 9
const STRONGEST = 44
const STRONGEST_AT = 45
const STREAKS = 16

export interface WindView {
  width: number
  height: number
  time: number
  color: string
}

export class Wind {
  private strength = 0
  private pace = 1
  private phase = 0
  private age = 0

  turn(height: number, chance: Chance) {
    const rise = clamp((height - WINDY_FROM) / (STRONGEST_AT - WINDY_FROM))
    this.strength = height < WINDY_FROM ? 0 : lerp(GENTLEST, STRONGEST, rise)
    this.pace = chance.between(1.5, 3.1)
    this.phase = chance.between(0, Math.PI * 2)
    this.age = 0
  }

  update(seconds: number) {
    this.age += seconds
  }

  get push() {
    return Math.sin(this.age * this.pace + this.phase) * this.strength
  }

  draw(context: CanvasRenderingContext2D, { width, height, time, color }: WindView) {
    if (!this.strength) return
    const force = this.push / STRONGEST
    context.lineWidth = 2
    context.lineCap = 'round'
    for (let index = 0; index < STREAKS; index++) {
      const travel = (noiseAt(index) + time * (0.12 + noiseAt(index + 20) * 0.2)) % 1
      const x = (force < 0 ? 1 - travel : travel) * width * 1.3 - width * 0.15
      const y = noiseAt(index + 40) * height
      const long = 130 * Math.abs(force) * (0.5 + noiseAt(index + 60))
      context.strokeStyle = fade(color, 0.3 * Math.abs(force))
      context.beginPath()
      context.moveTo(x, y)
      context.quadraticCurveTo(x + long / 2, y - 6, x + long, y + Math.sin(time * 2 + index) * 4)
      context.stroke()
    }
  }
}

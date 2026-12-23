import type { Chance } from '../engine/chance'
import { approach, clamp, TAU } from '../engine/math'
import { fade, type Palette } from '../engine/palette'
import type { Soundboard } from '../engine/soundboard'
import type { Obstacle } from './obstacles'

type Stage = 'warning' | 'throwing' | 'charging' | 'reeling' | 'beaten'

export interface IncidentOptions {
  edge: number
  sound: Soundboard
  chance: Chance
  title: string
}

export interface IncidentView {
  playerX: number
  width: number
  ground: number
  time: number
}

const HITS_TO_CLOSE = 3
const WARNING_SECONDS = 2
const THROW_GAP = 0.95
const REEL_SECONDS = 1.1
const BEATEN_SECONDS = 0.7
const CHARGE_SPEED = 470
const HALF_WIDTH = 44
const TALL = 74
const THROW_CRAWL = 190

export class Incident {
  over = false
  private stage: Stage = 'warning'
  private left = WARNING_SECONDS
  private offset: number
  private home: number
  private throws = 2
  private hits = 0
  private squash = 0
  private thrown: Obstacle[] = []
  private readonly sound: Soundboard
  private readonly chance: Chance
  private readonly title: string

  constructor({ edge, sound, chance, title }: IncidentOptions) {
    this.sound = sound
    this.chance = chance
    this.title = title
    this.home = edge - 80
    this.offset = edge + 160
    for (let turn = 0; turn < 3; turn++) {
      sound.tone({ frequency: 620, slideTo: 930, delay: turn * 0.6, duration: 0.3, wave: 'square', gain: 0.14 })
      sound.tone({ frequency: 930, slideTo: 620, delay: turn * 0.6 + 0.3, duration: 0.3, wave: 'square', gain: 0.14 })
    }
  }

  takeThrown() {
    const { thrown } = this
    this.thrown = []
    return thrown
  }

  update(seconds: number, edge: number) {
    this.home = edge - 80
    this.left -= seconds
    this.squash = approach(this.squash, 0, 8, seconds)
    if (this.stage === 'charging') return this.charge(seconds, edge)
    if (this.stage !== 'beaten') this.offset = approach(this.offset, this.home, this.stage === 'warning' ? 2.2 : 5, seconds)
    if (this.left > 0) return
    if (this.stage === 'beaten') this.over = true
    else if (this.stage === 'throwing') this.throwOne()
    else this.reload()
  }

  touch(height: number, velocity: number): 'stomp' | 'hit' | undefined {
    if (this.stage !== 'charging' || Math.abs(this.offset) > HALF_WIDTH || height > TALL) return undefined
    if (velocity >= 0 || height < TALL * 0.3) return 'hit'
    this.hits++
    this.squash = 1
    this.stage = this.hits < HITS_TO_CLOSE ? 'reeling' : 'beaten'
    this.left = this.stage === 'beaten' ? BEATEN_SECONDS : REEL_SECONDS
    this.sound.tone({ frequency: 160, slideTo: 50, duration: 0.3, wave: 'square', gain: 0.3 })
    this.sound.noise({ frequency: 1800, slideTo: 200, duration: 0.25, gain: 0.4 })
    return 'stomp'
  }

  draw(context: CanvasRenderingContext2D, palette: Palette, { playerX, width, ground, time }: IncidentView) {
    if (this.stage === 'warning') {
      context.fillStyle = fade(palette.accent, 0.12 + 0.1 * Math.sin(time * 10))
      context.fillRect(0, ground - 400, width, 400)
      context.fillStyle = palette.accent
      context.font = '800 34px "Assistant Variable", sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(this.title, width / 2, ground - 176)
    }
    const x = playerX + this.offset
    const shiver = this.stage === 'throwing' && this.left < 0.25 ? Math.sin(time * 90) * 3 : 0
    context.save()
    context.translate(x + shiver, ground - (this.stage === 'charging' ? Math.abs(Math.sin(time * 18)) * 6 : 0))
    context.scale(1 + this.squash * 0.3, 1 - this.squash * 0.55)
    this.drawBeetle(context, palette, time)
    context.restore()
    for (let hit = 0; hit < HITS_TO_CLOSE; hit++) {
      context.fillStyle = hit < HITS_TO_CLOSE - this.hits ? palette.accent : fade(palette.mute, 0.35)
      context.beginPath()
      context.roundRect(x - 34 + hit * 24, ground - TALL - 56, 20, 7, 3)
      context.fill()
    }
  }

  private reload() {
    this.stage = 'throwing'
    this.throws = 2 + this.hits
    this.left = 0.5
  }

  private throwOne() {
    if (this.throws <= 0) {
      this.stage = 'charging'
      this.sound.tone({ frequency: 90, slideTo: 220, duration: 0.6, wave: 'sawtooth', gain: 0.26 })
      return
    }
    this.throws--
    this.left = THROW_GAP
    const high = this.chance.happens(0.4)
    this.thrown.push({
      kind: high ? 'pager' : 'bug', x: this.offset - 50, width: high ? 40 : 34, bottom: high ? 34 : 0, height: high ? 30 : 22,
      crawl: THROW_CRAWL, seed: this.throws, passed: false, squashed: false,
    })
    this.sound.tone({ frequency: high ? 880 : 300, slideTo: high ? 440 : 180, duration: 0.16, wave: 'square', gain: 0.14 })
  }

  private charge(seconds: number, edge: number) {
    this.offset -= CHARGE_SPEED * seconds
    if (this.offset > -edge * 0.5 - 160) return
    this.offset = edge + 160
    this.reload()
  }

  private drawBeetle(context: CanvasRenderingContext2D, palette: Palette, time: number) {
    context.strokeStyle = palette.ink
    context.lineWidth = 5
    context.lineCap = 'round'
    context.beginPath()
    for (let leg = -1; leg <= 1; leg++) {
      const wiggle = Math.sin(time * 20 + leg * 2) * 7
      context.moveTo(leg * 24, -22)
      context.lineTo(leg * 32 + wiggle, -2)
    }
    context.stroke()
    context.fillStyle = palette.accent
    context.lineWidth = 4
    context.beginPath()
    context.ellipse(8, -36, 46, 32, 0, 0, TAU)
    context.fill()
    context.stroke()
    context.beginPath()
    context.moveTo(12, -67)
    context.lineTo(12, -6)
    context.stroke()
    context.fillStyle = palette.ink
    context.beginPath()
    context.arc(-36, -32, 21, 0, TAU)
    context.fill()
    context.fillStyle = '#fff3e6'
    for (const eye of [-46, -30]) {
      context.beginPath()
      context.moveTo(eye - 6, -42)
      context.lineTo(eye + 6, -37)
      context.lineTo(eye + 5, -29)
      context.lineTo(eye - 5, -30)
      context.closePath()
      context.fill()
    }
    const flash = clamp(Math.sin(time * 14) * 2)
    context.fillStyle = fade('#ff5340', 0.35 + flash * 0.65)
    context.beginPath()
    context.roundRect(-4, -84, 24, 18, [12, 12, 0, 0])
    context.fill()
    context.fillStyle = fade('#ff5340', 0.2 * flash)
    context.beginPath()
    context.arc(8, -76, 38, 0, TAU)
    context.fill()
  }
}

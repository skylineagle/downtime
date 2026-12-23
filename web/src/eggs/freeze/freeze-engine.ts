import { prefersReducedMotion } from '@/lib/motion'
import { Chance } from '../engine/chance'
import type { Control, Game, GameStatus, PointerInput } from '../engine/game'
import { approach, clamp, easeOut, lerp, progress, TAU } from '../engine/math'
import { drawMascot } from '../engine/mascot'
import { fade, pagePalette } from '../engine/palette'
import { Particles } from '../engine/particles'
import { Soundboard } from '../engine/soundboard'
import { createStore } from '../engine/store'
import { Boss } from './boss'
import { brickBox, drawBrick, drawPower, POWERS, type Box, type Brick, type CalendarMonth, type Power } from './brick'
import { drawIce, REFREEZE_SECONDS } from './ice'
import type { FreezeWords } from './words'

interface Ball {
  x: number
  y: number
  velocityX: number
  velocityY: number
  held: boolean
  trail: { x: number; y: number }[]
}

interface Drop {
  power: Power
  x: number
  y: number
}

interface NameTag {
  text: string
  x: number
  y: number
  age: number
}

const LIVES = 3
const COLUMNS = 7
const GAP = 6
const RADIUS = 8.5
const TOP = 112
const KEY_SPEED = 820
const FALL_SPEED = 170
const POWER_SECONDS = 11
const ARRIVAL_SECONDS = 1.5
const CLEARED_SECONDS = 1.1
const FAREWELL_SECONDS = 1.1
const HIT_POINTS = 10
const MONTH_POINTS = 250
const DROP_CHANCE = 0.09
const MOST_BALLS = 8
const NEARLY_CLEAR = 5
const HOMING = 0.55
const WIDEST_ANGLE = 1.08
const BOSS_EVERY = 3
const BOSS_POINTS = 600
const INKED_SECONDS = 4
const INKED_SIZE = 0.6
const LONG_COMBO = 10
const NAME_SECONDS = 1.7
const ICE = ['#e6f6ff', '#a8d6ef', '#ffffff']
const NOTES = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24]

export class FreezeGame implements Game {
  status = createStore<GameStatus>({ phase: 'ready', score: 0 })
  private readonly sound = new Soundboard()
  private readonly particles = new Particles()
  private readonly calm = prefersReducedMotion()
  private readonly monthAt: (offset: number) => CalendarMonth
  private readonly words: FreezeWords
  private chance = new Chance()
  private boss: Boss | undefined
  private names: NameTag[] = []
  private inkedFor = 0
  private flawless = true
  private width = 900
  private height = 600
  private time = 0
  private month: CalendarMonth
  private monthOffset = 0
  private bricks: Brick[] = []
  private balls: Ball[] = []
  private drops: Drop[] = []
  private arrival = 0
  private cleared = 0
  private farewell = 0
  private paddle = 450
  private aim = 450
  private paddleWidth = 120
  private squash = 0
  private lives = LIVES
  private combo = 0
  private wideFor = 0
  private slowFor = 0
  private net = false
  private shake = 0
  private backdrop = 0
  private readonly held = new Set<Control>()

  constructor(monthAt: (offset: number) => CalendarMonth, words: FreezeWords) {
    this.words = words
    this.monthAt = monthAt
    this.month = monthAt(0)
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.paddle = clamp(this.paddle, 0, width)
    if (this.status.get().phase === 'ready') this.paddle = this.aim = width / 2
    if (this.bricks.length) this.place()
    else this.fill()
  }

  start(seed?: number) {
    this.chance = new Chance(seed)
    this.boss = undefined
    this.names = []
    this.inkedFor = 0
    this.flawless = true
    this.status.set({ phase: 'playing', score: 0 })
    this.lives = LIVES
    this.farewell = 0
    this.cleared = 0
    this.drops = []
    this.calmPowers()
    this.particles.clear()
    if (this.monthOffset > 0 || this.bricks.length < this.month.days.length || this.bricks.some(({ hits, strength, ice }) => hits < strength || ice !== this.month.frozen)) {
      this.monthOffset = 0
      this.month = this.monthAt(0)
      this.arrival = 0
      this.fill()
    }
    this.serve()
  }

  press(control: Control) {
    this.held.add(control)
    if (control === 'action' || control === 'up') this.letGo()
  }

  release(control: Control) {
    this.held.delete(control)
  }

  point(input: PointerInput) {
    this.aim = input.x
    if (input.touch ? input.kind === 'up' : input.kind === 'down') this.letGo()
  }

  dispose() {
    this.sound.dispose()
  }

  update(seconds: number) {
    this.time += seconds
    this.arrival += seconds
    this.backdrop = approach(this.backdrop, 1, 4, seconds)
    this.shake = Math.max(0, this.shake - seconds * 3)
    this.squash = approach(this.squash, 0, 12, seconds)
    this.particles.update(seconds)
    for (const name of this.names) name.age += seconds
    this.names = this.names.filter(({ age }) => age < NAME_SECONDS)
    for (const brick of this.bricks) brick.flash = Math.max(0, brick.flash - seconds * 5)

    if (this.farewell > 0) {
      this.farewell -= seconds
      if (this.farewell <= 0) this.status.set({ phase: 'over' })
      return
    }
    if (this.status.get().phase !== 'playing') return
    this.movePaddle(seconds)
    this.wideFor = Math.max(0, this.wideFor - seconds)
    this.slowFor = Math.max(0, this.slowFor - seconds)
    this.inkedFor = Math.max(0, this.inkedFor - seconds)
    this.refreeze(seconds)
    this.moveBoss(seconds)
    if (this.cleared > 0) {
      this.cleared -= seconds
      if (this.cleared <= 0) this.nextMonth()
      return
    }
    const pace = this.slowFor > 0 ? 0.62 : 1
    const steps = Math.max(1, Math.ceil(seconds * 300))
    for (let step = 0; step < steps; step++) this.moveBalls((seconds / steps) * pace)
    this.moveDrops(seconds)
    for (const ball of this.balls) {
      ball.trail.unshift({ x: ball.x, y: ball.y })
      ball.trail.length = Math.min(ball.trail.length, 9)
    }
  }

  draw(context: CanvasRenderingContext2D) {
    const palette = pagePalette()
    const jolt = this.calm ? 0 : this.shake ** 2 * 9
    context.fillStyle = fade(palette.bg, this.backdrop)
    context.fillRect(0, 0, this.width, this.height)
    context.save()
    context.translate(Math.sin(this.time * 70) * jolt, Math.cos(this.time * 61) * jolt)

    context.globalAlpha = this.backdrop
    context.font = '600 26px "Assistant Variable", sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'alphabetic'
    context.fillStyle = palette.ink
    context.fillText(this.month.label, this.width / 2, TOP - 26)
    context.globalAlpha = 1

    for (const brick of this.bricks) {
      const box = brickBox(brick, this.arrival)
      drawBrick(context, palette, brick, box)
      if (this.month.frozen) drawIce(context, box, brick.ice, brick.thawed, brick.day.number)
    }
    this.boss?.draw(context, palette, this.words.declined)
    for (const drop of this.drops) drawPower(context, palette, drop.power, drop.x, drop.y + Math.sin(this.time * 6) * 2, 30)
    if (this.net) {
      context.strokeStyle = palette.accent
      context.lineWidth = 3
      context.setLineDash([10, 7])
      context.beginPath()
      context.moveTo(0, this.height - 18)
      context.lineTo(this.width, this.height - 18)
      context.stroke()
      context.setLineDash([])
    }
    if (this.status.get().phase === 'playing') {
      this.drawBalls(context, palette.accent, palette.ink)
      this.drawPaddle(context)
      this.drawLives(context)
    }
    this.particles.draw(context)
    this.drawNames(context)
    context.restore()
  }

  private get paddleY() {
    return this.height - 62
  }

  private get speed() {
    const reach = clamp(this.height / 760, 0.75, 1.25)
    return Math.min(820, 430 + this.monthOffset * 45 + (this.month.days.length - this.bricks.length) * 5) * reach
  }

  private fill() {
    this.bricks = this.month.days.map((day) => {
      const strength = 1 + Math.min(3, day.downtimes.length)
      return { x: 0, y: 0, width: 0, height: 0, day, from: { x: 0, y: 0, width: 0, height: 0 }, delay: 0, strength, hits: strength, flash: 0, ice: this.month.frozen, thawed: 0 }
    })
    this.place()
  }

  private place() {
    const rows = Math.ceil((this.month.leading + this.month.days.length) / COLUMNS)
    const areaWidth = Math.min(this.width - 28, 980)
    const width = (areaWidth - GAP * (COLUMNS - 1)) / COLUMNS
    const height = clamp((this.height * 0.42) / rows - GAP, 24, 62)
    const left = (this.width - areaWidth) / 2
    const mirrored = document.documentElement.dir === 'rtl'
    for (const brick of this.bricks) {
      const cell = this.month.leading + brick.day.number - 1
      const column = mirrored ? COLUMNS - 1 - (cell % COLUMNS) : cell % COLUMNS
      const row = Math.floor(cell / COLUMNS)
      brick.x = left + column * (width + GAP)
      brick.y = TOP + row * (height + GAP)
      brick.width = width
      brick.height = height
      const origin = this.monthOffset === 0 && !this.calm ? brick.day.origin : undefined
      brick.from = origin ?? { x: brick.x, y: this.calm ? brick.y : brick.y - this.height * 0.75, width, height }
      brick.delay = this.calm ? -1 : origin ? cell * 0.012 : (rows - row) * 0.06 + column * 0.025
    }
  }

  private calmPowers() {
    this.wideFor = 0
    this.slowFor = 0
    this.net = false
  }

  private serve() {
    this.combo = 0
    this.balls = [{ x: this.paddle, y: this.paddleY - RADIUS, velocityX: 0, velocityY: 0, held: true, trail: [] }]
  }

  private letGo() {
    if (this.status.get().phase !== 'playing' || this.arrival < ARRIVAL_SECONDS || this.cleared > 0) return
    for (const ball of this.balls) {
      if (!ball.held) continue
      ball.held = false
      const angle = -Math.PI / 2 + this.chance.between(-0.35, 0.35)
      ball.velocityX = Math.cos(angle)
      ball.velocityY = Math.sin(angle)
      this.sound.tone({ frequency: 330, slideTo: 660, duration: 0.12, wave: 'triangle', gain: 0.24 })
    }
  }

  private movePaddle(seconds: number) {
    const direction = Number(this.held.has('right')) - Number(this.held.has('left'))
    if (direction) this.aim = this.paddle + direction * KEY_SPEED * seconds * 1.6
    const base = clamp(this.width * 0.13, 78, 136)
    this.paddleWidth = approach(this.paddleWidth, base * (this.wideFor > 0 ? 1.65 : 1) * (this.inkedFor > 0 ? INKED_SIZE : 1), 10, seconds)
    const half = this.paddleWidth / 2
    this.aim = clamp(this.aim, half, this.width - half)
    this.paddle = approach(this.paddle, this.aim, 30, seconds)
    for (const ball of this.balls) if (ball.held) ball.x = this.paddle
  }

  private moveBalls(seconds: number) {
    const { speed } = this
    for (const ball of this.balls) {
      if (ball.held) continue
      ball.x += ball.velocityX * speed * seconds
      ball.y += ball.velocityY * speed * seconds
      if (ball.x < RADIUS || ball.x > this.width - RADIUS) {
        ball.velocityX = Math.abs(ball.velocityX) * (ball.x < RADIUS ? 1 : -1)
        ball.x = clamp(ball.x, RADIUS, this.width - RADIUS)
        this.tick()
      }
      if (ball.y < 60) {
        ball.velocityY = Math.abs(ball.velocityY)
        ball.y = 60
        this.tick()
      }
      this.bouncePaddle(ball)
      this.bounceBricks(ball)
      this.bounceBoss(ball)
      if (this.net && ball.y > this.height - 18 - RADIUS && ball.velocityY > 0) {
        ball.velocityY *= -1
        this.net = false
        this.sound.tone({ frequency: 180, slideTo: 420, duration: 0.2, wave: 'triangle', gain: 0.3 })
      }
    }
    const remaining = this.balls.filter((ball) => ball.y < this.height + 40)
    if (remaining.length === this.balls.length) return
    this.balls = remaining
    if (!remaining.length) this.loseBall()
  }

  private homeIn(ball: Ball, angle: number) {
    if (!this.bricks.length || this.bricks.length > NEARLY_CLEAR) return angle
    const target = this.chance.pick(this.bricks)
    const direct = Math.atan2(target.y + target.height / 2 - ball.y, target.x + target.width / 2 - ball.x)
    return clamp(lerp(angle, direct, HOMING), -Math.PI / 2 - WIDEST_ANGLE, -Math.PI / 2 + WIDEST_ANGLE)
  }

  private bouncePaddle(ball: Ball) {
    const near = ball.velocityY > 0 && ball.y > this.paddleY - RADIUS && ball.y < this.paddleY + 14
    if (!near || Math.abs(ball.x - this.paddle) > this.paddleWidth / 2 + RADIUS) return
    const offset = clamp((ball.x - this.paddle) / (this.paddleWidth / 2), -1, 1)
    const angle = this.homeIn(ball, -Math.PI / 2 + offset * WIDEST_ANGLE)
    ball.velocityX = Math.cos(angle)
    ball.velocityY = Math.sin(angle)
    ball.y = this.paddleY - RADIUS
    this.combo = 0
    this.squash = 1
    this.sound.tone({ frequency: 196, duration: 0.09, wave: 'triangle', gain: 0.3 })
  }

  private bounceBricks(ball: Ball) {
    if (this.arrival < ARRIVAL_SECONDS) return
    for (const brick of this.bricks) {
      if (!this.bounceOff(ball, brick)) continue
      this.strike(brick)
      return
    }
  }

  private bounceOff(ball: Ball, { x, y, width, height }: Box) {
    const gapX = ball.x - clamp(ball.x, x, x + width)
    const gapY = ball.y - clamp(ball.y, y, y + height)
    if (gapX ** 2 + gapY ** 2 > RADIUS ** 2) return false
    const depthX = Math.min(ball.x + RADIUS - x, x + width - ball.x + RADIUS)
    const depthY = Math.min(ball.y + RADIUS - y, y + height - ball.y + RADIUS)
    if (depthX < depthY) ball.velocityX = Math.abs(ball.velocityX) * (ball.x < x + width / 2 ? -1 : 1)
    else ball.velocityY = Math.abs(ball.velocityY) * (ball.y < y + height / 2 ? -1 : 1)
    if (Math.abs(ball.velocityY) < 0.18) {
      ball.velocityY = 0.18 * (Math.sign(ball.velocityY) || 1)
      ball.velocityX = Math.sign(ball.velocityX) * Math.sqrt(1 - ball.velocityY ** 2)
    }
    return true
  }

  private bounceBoss(ball: Ball) {
    const { boss } = this
    if (!boss?.arrived || !this.bounceOff(ball, boss)) return
    ball.y = ball.velocityY > 0 ? Math.max(ball.y, boss.y + boss.height + RADIUS + 1) : Math.min(ball.y, boss.y - RADIUS - 1)
    this.extendCombo()
    this.addScore(HIT_POINTS * 2)
    this.shake = Math.max(this.shake, 0.4)
    this.sound.tone({ frequency: 150, slideTo: 90, duration: 0.14, wave: 'square', gain: 0.18 })
    this.particles.burst({ x: ball.x, y: ball.y, count: 8, colors: [pagePalette().accent], speed: 260, size: 6, life: 0.5 })
    if (!boss.hit()) return
    this.particles.burst({ x: boss.x + boss.width / 2, y: boss.y + boss.height / 2, count: 90, colors: [pagePalette().accent, pagePalette().ink, pagePalette().panel], speed: 620, size: 11, life: 1.3 })
    this.boss = undefined
    this.shake = 1
    this.addScore(BOSS_POINTS)
    this.status.set({ feat: 'freeze.boss' })
    this.clearMonth()
  }

  private moveBoss(seconds: number) {
    const { boss } = this
    if (!boss) return
    if (boss.update(seconds * (this.slowFor > 0 ? 0.62 : 1), this.width, TOP)) {
      this.shake = Math.max(this.shake, 0.35)
      this.sound.tone({ frequency: 90, slideTo: 40, duration: 0.25, gain: 0.5 })
    }
    boss.inks = boss.inks.filter((ink) => {
      const splashed = Math.abs(ink.y - this.paddleY) < 18 && Math.abs(ink.x - this.paddle) < this.paddleWidth / 2 + 10
      if (splashed) this.ink(ink.x)
      return !splashed && ink.y < this.height + 30
    })
  }

  private ink(x: number) {
    this.inkedFor = INKED_SECONDS
    this.shake = 0.7
    this.particles.burst({ x, y: this.paddleY, count: 22, colors: [pagePalette().accent], speed: 300, direction: -Math.PI / 2, spread: 2.6, size: 7, life: 0.6, shape: 'dot' })
    this.sound.tone({ frequency: 220, slideTo: 80, duration: 0.3, wave: 'sawtooth', gain: 0.2 })
  }

  private refreeze(seconds: number) {
    if (!this.month.frozen) return
    for (const brick of this.bricks) {
      if (brick.ice) continue
      brick.thawed += seconds
      if (brick.thawed < REFREEZE_SECONDS) continue
      brick.ice = true
      this.sound.tone({ frequency: 1900, slideTo: 2500, duration: 0.08, gain: 0.05, pan: (brick.x / this.width) * 1.4 - 0.7 })
    }
  }

  private extendCombo() {
    this.combo++
    if (this.combo === LONG_COMBO) this.status.set({ feat: 'freeze.combo' })
  }

  private crackIce(brick: Brick) {
    brick.ice = false
    brick.thawed = 0
    this.sound.noise({ filter: 'highpass', frequency: 3600, slideTo: 1800, duration: 0.12, gain: 0.24, pan: (brick.x / this.width) * 1.4 - 0.7 })
    this.particles.burst({ x: brick.x + brick.width / 2, y: brick.y + brick.height / 2, count: 9, colors: ICE, speed: 240, size: 6, life: 0.6 })
  }

  private strike(brick: Brick) {
    const palette = pagePalette()
    this.extendCombo()
    if (brick.ice) return this.crackIce(brick)
    brick.hits--
    brick.flash = 1
    const note = NOTES[Math.min(this.combo - 1, NOTES.length - 1)]
    this.sound.tone({ frequency: 392 * 2 ** (note / 12), duration: 0.14, wave: brick.hits ? 'square' : 'triangle', gain: brick.hits ? 0.09 : 0.24, pan: (brick.x / this.width) * 1.4 - 0.7 })
    const x = brick.x + brick.width / 2
    const y = brick.y + brick.height / 2
    this.addScore(HIT_POINTS * Math.min(this.combo, 10))
    if (brick.hits > 0) {
      this.particles.burst({ x, y, count: 5, colors: [palette.accent], speed: 200, size: 4, life: 0.4 })
      return
    }
    this.bricks = this.bricks.filter((other) => other !== brick)
    const colors = brick.strength > 1 ? [palette.accent, palette.accentSoft, palette.ink] : [palette.line, palette.mute, palette.panel]
    this.particles.burst({ x, y, count: 14, colors, speed: 300, size: 8, life: 0.75 })
    if (brick.strength > 1) {
      this.shake = Math.max(this.shake, 0.5)
      this.sound.noise({ frequency: 1800, slideTo: 200, duration: 0.2, gain: 0.3 })
      brick.day.downtimes.slice(0, 3).forEach((text, line) => this.names.push({ text, x, y: y + line * 24, age: -line * 0.12 }))
    }
    if (brick.strength > 1 || this.chance.happens(DROP_CHANCE)) this.drops.push({ power: this.chance.pick(POWERS), x, y })
    if (this.bricks.length) return
    if ((this.monthOffset + 1) % BOSS_EVERY === 0) this.boss = new Boss((this.monthOffset + 1) / BOSS_EVERY, this.chance)
    else this.clearMonth()
  }

  private clearMonth() {
    if (this.flawless) this.status.set({ feat: 'freeze.month' })
    this.cleared = CLEARED_SECONDS
    this.addScore(MONTH_POINTS)
    this.sound.chord([392, 494, 587, 784], { duration: 0.9, wave: 'triangle', gain: 0.18 })
  }

  private moveDrops(seconds: number) {
    for (const drop of this.drops) drop.y += FALL_SPEED * seconds
    this.drops = this.drops.filter((drop) => {
      const caught = Math.abs(drop.y - this.paddleY) < 24 && Math.abs(drop.x - this.paddle) < this.paddleWidth / 2 + 15
      if (caught) this.empower(drop.power)
      return !caught && drop.y < this.height + 30
    })
  }

  private empower(power: Power) {
    const palette = pagePalette()
    this.squash = 1
    this.particles.burst({ x: this.paddle, y: this.paddleY, count: 16, colors: [palette.accent, palette.ok], speed: 260, direction: -Math.PI / 2, spread: 2, size: 5, life: 0.6, shape: 'dot' })
    this.sound.tone({ frequency: 523, duration: 0.1, wave: 'triangle', gain: 0.24 })
    this.sound.tone({ frequency: 784, delay: 0.09, duration: 0.2, wave: 'triangle', gain: 0.24 })
    if (power === 'widen') this.wideFor = POWER_SECONDS
    if (power === 'slow') this.slowFor = POWER_SECONDS
    if (power === 'net') this.net = true
    if (power !== 'multiply') return
    const copies = this.balls.filter((ball) => !ball.held).flatMap((ball) => [-0.4, 0.4].map((turn) => {
      const angle = Math.atan2(ball.velocityY, ball.velocityX) + turn
      return { ...ball, velocityX: Math.cos(angle), velocityY: Math.sin(angle), trail: [] }
    }))
    this.balls = [...this.balls, ...copies].slice(0, MOST_BALLS)
  }

  private loseBall() {
    this.lives--
    this.flawless = false
    this.inkedFor = 0
    if (this.boss) this.boss.inks = []
    this.shake = 1
    this.drops = []
    this.calmPowers()
    this.sound.tone({ frequency: 260, slideTo: 70, duration: 0.5, wave: 'sawtooth', gain: 0.24 })
    if (this.lives > 0) return this.serve()
    this.farewell = FAREWELL_SECONDS
    this.sound.tone({ frequency: 196, slideTo: 49, delay: 0.3, duration: 0.9, wave: 'triangle', gain: 0.3 })
  }

  private nextMonth() {
    this.monthOffset++
    this.flawless = true
    this.month = this.monthAt(this.monthOffset)
    this.arrival = 0
    this.drops = []
    this.fill()
    this.serve()
  }

  private addScore(points: number) {
    this.status.set({ score: this.status.get().score + points })
  }

  private tick() {
    this.sound.tone({ frequency: 294, duration: 0.05, gain: 0.12 })
  }

  private drawNames(context: CanvasRenderingContext2D) {
    const palette = pagePalette()
    context.font = '700 18px "Assistant Variable", sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    for (const { text, x, y, age } of this.names) {
      if (age < 0) continue
      const wide = Math.min(context.measureText(text).width + 24, this.width - 24)
      const middle = clamp(x, wide / 2 + 12, this.width - wide / 2 - 12)
      const top = y - (this.calm ? 0 : easeOut(age / NAME_SECONDS) * 34)
      context.globalAlpha = clamp((NAME_SECONDS - age) * 3)
      context.fillStyle = palette.accent
      context.beginPath()
      context.roundRect(middle - wide / 2, top - 15, wide, 30, 8)
      context.fill()
      context.fillStyle = palette.bg
      context.fillText(text, middle, top + 1, wide - 16)
    }
    context.globalAlpha = 1
  }

  private drawBalls(context: CanvasRenderingContext2D, accent: string, ink: string) {
    for (const ball of this.balls) {
      ball.trail.forEach((point, index) => {
        context.fillStyle = fade(accent, 0.2 * (1 - index / ball.trail.length))
        context.beginPath()
        context.arc(point.x, point.y, RADIUS * (1 - index / 12), 0, TAU)
        context.fill()
      })
      context.fillStyle = accent
      context.beginPath()
      context.arc(ball.x, ball.y, RADIUS, 0, TAU)
      context.fill()
      if (!ball.held || this.arrival < ARRIVAL_SECONDS) continue
      context.strokeStyle = fade(ink, 0.35 + 0.3 * Math.sin(this.time * 5))
      context.lineWidth = 2
      context.lineCap = 'round'
      context.beginPath()
      context.moveTo(ball.x - 6, ball.y - 24)
      context.lineTo(ball.x, ball.y - 31)
      context.lineTo(ball.x + 6, ball.y - 24)
      context.stroke()
    }
  }

  private drawPaddle(context: CanvasRenderingContext2D) {
    const palette = pagePalette()
    const press = easeOut(clamp(this.squash)) * 4
    context.save()
    context.translate(this.paddle, this.paddleY + press)
    context.fillStyle = palette.ink
    context.beginPath()
    context.roundRect(-this.paddleWidth / 2, 0, this.paddleWidth, 15, 7.5)
    context.fill()
    context.fillStyle = this.wideFor > 0 && this.wideFor < 2 && Math.sin(this.time * 14) > 0 ? palette.mute : palette.accent
    context.beginPath()
    context.roundRect(4, 4, 4, 7, 1.5)
    context.fill()
    context.fillStyle = palette.bg
    context.beginPath()
    context.roundRect(-8, 4, 4, 7, 1.5)
    context.fill()
    if (this.slowFor > 0) {
      context.fillStyle = fade(palette.accent, 0.7)
      context.fillRect(-this.paddleWidth / 2 + 8, 19, (this.paddleWidth - 16) * progress(this.slowFor, 0, POWER_SECONDS), 2.5)
    }
    context.restore()
  }

  private drawLives(context: CanvasRenderingContext2D) {
    const palette = pagePalette()
    for (let index = 0; index < this.lives - 1; index++) {
      drawMascot(context, { x: 28 + index * 28, y: this.height - 14, size: 18, ink: palette.ink, fill: palette.panel, accent: palette.accent, legs: false })
    }
  }
}

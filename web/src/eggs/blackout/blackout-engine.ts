import { prefersReducedMotion } from '@/lib/motion'
import { Chance } from '../engine/chance'
import type { Control, Game, GameStatus, PointerInput } from '../engine/game'
import { approach, between, clamp, progress, TAU } from '../engine/math'
import { drawMascot } from '../engine/mascot'
import { fade } from '../engine/palette'
import { Particles } from '../engine/particles'
import { Soundboard, type Hum } from '../engine/soundboard'
import { createStore } from '../engine/store'
import { BREAKER_HEIGHT, BREAKER_WIDTH, drawBreaker, drawBreakerGlow, type Breaker } from './breaker'
import { MainSwitch } from './main-switch'
import { Moths } from './moths'
import type { BlackoutWords } from './words'

const NIGHT = '#07070a'
const FULL_BATTERY = 100
const DRAIN = 3.1
const DRAIN_PER_ROUND = 0.42
const MISS_COST = 4
const FLIP_CHARGE = 3
const ROUND_CHARGE = 24
const FRIEND_CHARGE = 16
const MOST_BREAKERS = 10
const POWER_ON_SECONDS = 1.5
const FAREWELL_SECONDS = 3.2
const KEY_SPEED = 560
const PITCH_DARK = 0.9
const TOP_MARGIN = 96
const BOTTOM_MARGIN = 96
const MAIN_EVERY = 3
const MAIN_BREAKERS = 3
const MOST_MAIN_BREAKERS = 7
const WRONG_ORDER_COST = 9
const MOTHS_FROM = 2
const FRIENDSHIP = 3
const ROOM = 210

interface Friend {
  x: number
  y: number
  fear: number
  moveIn: number
  hidden: number
}

const flicker = [[0, 0], [0.12, 0.92], [0.34, 0.25], [0.5, 1], [0.95, 0.55], [1.15, 1]] as const

function flickerAt(time: number) {
  const next = flicker.findIndex(([at]) => at > time)
  return next === -1 ? 1 : flicker[Math.max(0, next - 1)][1]
}

export class BlackoutGame implements Game {
  status = createStore<GameStatus>({ phase: 'ready', score: 0 })
  private readonly sound = new Soundboard()
  private readonly particles = new Particles()
  private readonly calm = prefersReducedMotion()
  private readonly darkness = document.createElement('canvas')
  private readonly held = new Set<Control>()
  private readonly words: BlackoutWords
  private readonly moths = new Moths()
  private readonly whims = new Chance()
  private chance = new Chance()
  private main: MainSwitch | undefined
  private clean = true
  private friendships = 0
  private hum: Hum | undefined
  private width = 800
  private height = 600
  private time = 0
  private torch = { x: 400, y: 300 }
  private aim = { x: 400, y: 300 }
  private battery = FULL_BATTERY
  private shownBattery = FULL_BATTERY
  private round = 0
  private breakers: Breaker[] = []
  private friend: Friend = { x: 0, y: 0, fear: 0, moveIn: 4, hidden: 0 }
  private powerOn = 0
  private farewell = 0
  private jolt = 0

  constructor(words: BlackoutWords) {
    this.words = words
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.darkness.width = Math.max(1, Math.round(width))
    this.darkness.height = Math.max(1, Math.round(height))
    for (const breaker of this.breakers) {
      breaker.x = clamp(breaker.x, 40, width - 40)
      breaker.y = clamp(breaker.y, TOP_MARGIN, height - BOTTOM_MARGIN)
    }
    if (this.status.get().phase === 'ready') this.torch = { x: width / 2, y: height / 2 }
  }

  start(seed?: number) {
    this.chance = new Chance(seed)
    this.friendships = 0
    this.battery = FULL_BATTERY
    this.shownBattery = FULL_BATTERY
    this.farewell = 0
    this.round = 0
    this.powerOn = 0
    this.status.set({ phase: 'playing', score: 0 })
    this.hum ??= this.sound.hum(58)
    this.nextRound()
    this.sound.noise({ filter: 'highpass', frequency: 2400, duration: 0.03, gain: 0.3 })
  }

  press(control: Control) {
    this.held.add(control)
    if (control === 'action') this.click(this.torch.x, this.torch.y)
  }

  release(control: Control) {
    this.held.delete(control)
  }

  point(input: PointerInput) {
    if (this.status.get().phase === 'over') return
    this.aim = { x: input.x, y: input.y }
    if (input.touch && input.kind === 'down') this.torch = { ...this.aim }
    if (input.kind === 'down') this.click(input.x, input.y)
  }

  dispose() {
    this.sound.dispose()
  }

  update(seconds: number) {
    this.time += seconds
    this.particles.update(seconds)
    this.jolt = Math.max(0, this.jolt - seconds * 5)
    this.shownBattery = approach(this.shownBattery, this.battery, 8, seconds)
    this.steer(seconds)
    for (const breaker of this.breakers) {
      breaker.throwing = approach(breaker.throwing, breaker.on ? 1 : 0, 22, seconds)
      breaker.spark = Math.max(0, breaker.spark - seconds)
    }
    if (this.farewell > 0) {
      this.farewell -= seconds
      if (this.farewell <= 0) this.status.set({ phase: 'over' })
      return
    }
    if (this.status.get().phase !== 'playing') return
    if (this.powerOn > 0) {
      this.powerOn -= seconds
      if (this.powerOn <= 0) this.nextRound()
      return
    }
    if (!this.main?.showing) this.battery -= (DRAIN + this.round * DRAIN_PER_ROUND) * seconds
    if (this.main) this.main.update(seconds)
    else {
      this.sparkle(seconds)
      this.moveFriend(seconds)
      this.moveMoths(seconds)
    }
    this.listen()
    if (this.battery <= 0) this.lose()
  }

  draw(context: CanvasRenderingContext2D) {
    const { phase } = this.status.get()
    const lit = this.powerOn > 0
    const dark = this.darknessLevel()
    context.save()
    if (!this.calm) context.translate(Math.sin(this.time * 80) * this.jolt * 3, 0)
    if (phase === 'playing') {
      for (const breaker of this.breakers) if (dark < PITCH_DARK || this.inTorchlight(breaker)) drawBreaker(context, breaker)
      if (this.inTorchlight(this.friend) && this.friend.hidden <= 0 && !lit && !this.farewell && !this.main) this.drawFriend(context)
    }
    const mothsOut = phase === 'playing' && !lit && !this.farewell && !this.main
    if (mothsOut) this.moths.drawLoose(context, this.lamp)
    this.drawDarkness(context, dark)
    if (mothsOut) this.moths.drawLanded(context, this.lamp)
    if (phase === 'playing') {
      for (const breaker of this.breakers) drawBreakerGlow(context, breaker, this.time)
      if (!lit && !this.farewell && !this.main && this.friend.hidden <= 0) this.drawEyes(context, this.friend.x, this.friend.y, this.friend.fear)
      this.particles.draw(context)
      if (!this.farewell) this.drawBattery(context, lit)
      if (!this.farewell && !lit) this.drawAdvice(context)
    }
    if (this.farewell > 0 && this.farewell < 2.1) this.drawEyes(context, this.torch.x, this.torch.y, 0, 1.6)
    context.restore()
  }

  private get radius() {
    if (this.status.get().phase === 'over') return 0
    if (this.farewell > 0) return Math.max(0, (this.farewell - 2.4) / 0.8) * 70
    const strength = this.battery / FULL_BATTERY
    const failing = this.battery < 22 && !this.calm ? 0.9 + 0.1 * Math.sin(this.time * 9) : 1
    return (92 + 92 * clamp(strength)) * failing * (this.main ? 1 : this.moths.dimming) * Math.min(1.25, Math.max(0.85, this.width / 1100))
  }

  private get lamp() {
    return { ...this.torch, radius: this.radius }
  }

  private inTorchlight({ x, y }: { x: number; y: number }) {
    return Math.hypot(x - this.torch.x, y - this.torch.y) < this.radius + BREAKER_HEIGHT
  }

  private darknessLevel() {
    if (this.powerOn > 0) {
      const since = POWER_ON_SECONDS - this.powerOn
      return this.calm ? 0.2 : Math.max(0.06, 0.985 - progress(since, 0, 0.25)) + progress(since, 1.25, 1.5) * 0.5
    }
    return 0.985 * (this.calm ? progress(this.time, 0, 1.1) : flickerAt(this.time))
  }

  private steer(seconds: number) {
    const horizontal = Number(this.held.has('right')) - Number(this.held.has('left'))
    const vertical = Number(this.held.has('down')) - Number(this.held.has('up'))
    if (horizontal || vertical) {
      this.aim.x = clamp(this.aim.x + horizontal * KEY_SPEED * seconds, 0, this.width)
      this.aim.y = clamp(this.aim.y + vertical * KEY_SPEED * seconds, 0, this.height)
    }
    this.torch.x = approach(this.torch.x, this.aim.x, 20, seconds)
    this.torch.y = approach(this.torch.y, this.aim.y, 20, seconds)
  }

  private nextRound() {
    this.round++
    this.clean = true
    const mains = this.round % MAIN_EVERY === 0 ? this.round / MAIN_EVERY : 0
    const wanted = mains ? Math.min(MAIN_BREAKERS + mains, MOST_MAIN_BREAKERS) : Math.min(MOST_BREAKERS, 2 + this.round - Math.floor(this.round / MAIN_EVERY))
    const count = Math.min(wanted, Math.floor((this.width * this.height) / 34_000))
    this.breakers = []
    for (let index = 0; index < count; index++) {
      const spot = this.freeSpot(this.chance, this.breakers)
      this.breakers.push({ ...spot, on: false, throwing: 0, sparkIn: between(1, 6), spark: 0, flash: 0 })
    }
    this.main = mains ? new MainSwitch(this.chance.shuffle(this.breakers), (breaker, position) => this.chime(breaker, position)) : undefined
    if (this.main) this.hum?.set(0, 0)
    this.moths.arrive(this.round - MOTHS_FROM + 1, this.width, this.height, this.whims)
    this.placeFriend()
    if (this.round > 1) this.sound.tone({ frequency: 160, slideTo: 42, duration: 0.7, wave: 'sawtooth', gain: 0.26 })
  }

  private freeSpot(chance: Chance, taken: readonly { x: number; y: number }[]) {
    let best = { x: this.width / 2, y: this.height / 2 }
    let bestRoom = -1
    for (let attempt = 0; attempt < 24; attempt++) {
      const spot = { x: chance.between(44, this.width - 44), y: chance.between(TOP_MARGIN, this.height - BOTTOM_MARGIN) }
      const room = Math.min(...taken.map((other) => Math.hypot(other.x - spot.x, other.y - spot.y)))
      if (room > ROOM) return spot
      if (room > bestRoom) [best, bestRoom] = [spot, room]
    }
    return best
  }

  private placeFriend() {
    this.friend = { ...this.freeSpot(this.whims, [...this.breakers, this.torch]), fear: 0, moveIn: between(4, 8), hidden: this.friend.hidden }
  }

  private click(x: number, y: number) {
    if (this.status.get().phase !== 'playing' || this.powerOn > 0 || this.farewell > 0) return
    if (this.main?.showing) return
    const breaker = this.breakers.find((item) => !item.on && Math.abs(item.x - x) < BREAKER_WIDTH / 2 + 9 && Math.abs(item.y - y) < BREAKER_HEIGHT / 2 + 9)
    if (breaker && this.main?.try(breaker) === 'wrong') return this.refuse()
    if (breaker) return this.flip(breaker)
    if (!this.main && this.friend.hidden <= 0 && Math.hypot(this.friend.x - x, this.friend.y - 18 - y) < 40) return this.meetFriend()
    this.clean = false
    this.battery -= MISS_COST
    this.jolt = 1
    this.sound.tone({ frequency: 110, duration: 0.09, wave: 'square', gain: 0.12 })
  }

  private refuse() {
    this.clean = false
    this.battery -= WRONG_ORDER_COST
    this.jolt = 1
    this.sound.tone({ frequency: 150, slideTo: 70, duration: 0.4, wave: 'sawtooth', gain: 0.26 })
  }

  private chime(breaker: Breaker, position: number) {
    this.sound.tone({ frequency: 330 * 2 ** (position / 6), duration: 0.34, wave: 'triangle', gain: 0.26, pan: this.panOf(breaker.x) })
  }

  private moveMoths(seconds: number) {
    if (!this.moths.update(seconds, this.lamp, this.whims)) return
    this.jolt = 0.6
    this.sound.noise({ filter: 'bandpass', frequency: 1800, slideTo: 3600, sharpness: 3, duration: 0.35, gain: 0.3 })
  }

  private flip(breaker: Breaker) {
    breaker.on = true
    this.battery = Math.min(FULL_BATTERY, this.battery + FLIP_CHARGE)
    this.jolt = 0.6
    this.status.set({ score: this.status.get().score + 1 })
    const pan = this.panOf(breaker.x)
    const done = this.breakers.filter((item) => item.on).length
    this.particles.burst({ x: breaker.x, y: breaker.y - 24, count: 20, colors: ['#ffd9a8', '#ffb070', '#fff6e6'], speed: 330, gravity: 700, size: 3, life: 0.55, shape: 'bar' })
    this.sound.noise({ frequency: 2600, slideTo: 300, duration: 0.09, gain: 0.5, pan })
    this.sound.tone({ frequency: 120, slideTo: 70, duration: 0.12, wave: 'square', gain: 0.24, pan })
    this.sound.tone({ frequency: 440 * 2 ** (done / 6), delay: 0.07, duration: 0.3, wave: 'triangle', gain: 0.18, pan })
    if (this.breakers.some((item) => !item.on)) return
    if (this.main?.mistakes === 0) this.status.set({ feat: 'blackout.main' })
    if (this.clean) this.status.set({ feat: 'blackout.clean' })
    this.powerOn = POWER_ON_SECONDS
    this.battery = Math.min(FULL_BATTERY, this.battery + ROUND_CHARGE)
    this.hum?.set(0, 0)
    this.sound.chord([220, 277, 330, 440], { delay: 0.12, duration: 1.1, wave: 'triangle', gain: 0.16, attack: 0.08 })
  }

  private meetFriend() {
    this.battery = Math.min(FULL_BATTERY, this.battery + FRIEND_CHARGE)
    this.friend.hidden = 14
    this.friendships++
    if (this.friendships === FRIENDSHIP) this.status.set({ feat: 'blackout.friend' })
    this.particles.burst({ x: this.friend.x, y: this.friend.y - 20, count: 16, colors: ['#5fc28d', '#9ff0c0'], speed: 200, gravity: -120, size: 5, life: 0.8, shape: 'dot' })
    this.sound.tone({ frequency: 700, slideTo: 1100, duration: 0.09, gain: 0.25 })
    this.sound.tone({ frequency: 900, slideTo: 1500, delay: 0.1, duration: 0.12, gain: 0.25 })
  }

  private moveFriend(seconds: number) {
    if (this.friend.hidden > 0) {
      this.friend.hidden -= seconds
      if (this.friend.hidden <= 0) this.placeFriend()
      return
    }
    const seen = Math.hypot(this.friend.x - this.torch.x, this.friend.y - this.torch.y) < this.radius * 0.8
    this.friend.fear = clamp(this.friend.fear + (seen ? seconds : -seconds))
    this.friend.moveIn -= seen ? 0 : seconds
    if (this.friend.fear < 1 && this.friend.moveIn > 0) return
    if (this.friend.fear >= 1) this.sound.tone({ frequency: 900, slideTo: 1400, duration: 0.08, gain: 0.1, pan: this.panOf(this.friend.x) })
    this.placeFriend()
  }

  private sparkle(seconds: number) {
    for (const breaker of this.breakers) {
      if (breaker.on) continue
      breaker.sparkIn -= seconds
      if (breaker.sparkIn > 0) continue
      breaker.sparkIn = between(4, 9)
      breaker.spark = 0.32
      this.sound.noise({ filter: 'highpass', frequency: 3200, duration: 0.14, gain: 0.12, pan: this.panOf(breaker.x) })
    }
  }

  private listen() {
    if (this.main) return
    const waiting = this.breakers.filter((item) => !item.on)
    const nearest = waiting.reduce<Breaker | undefined>((best, item) => {
      const distance = Math.hypot(item.x - this.torch.x, item.y - this.torch.y)
      return !best || distance < Math.hypot(best.x - this.torch.x, best.y - this.torch.y) ? item : best
    }, undefined)
    if (!nearest) return
    const distance = Math.hypot(nearest.x - this.torch.x, nearest.y - this.torch.y)
    this.hum?.set(0.02 + 0.2 * clamp(1 - distance / 520) ** 2, clamp((nearest.x - this.torch.x) / 320, -1, 1))
  }

  private lose() {
    this.battery = 0
    this.farewell = FAREWELL_SECONDS
    this.hum?.set(0, 0)
    this.sound.tone({ frequency: 330, slideTo: 48, duration: 1, wave: 'triangle', gain: 0.3 })
    this.sound.tone({ frequency: 620, slideTo: 820, delay: 1.4, duration: 0.08, gain: 0.14 })
    this.sound.tone({ frequency: 620, slideTo: 820, delay: 1.55, duration: 0.08, gain: 0.14 })
  }

  private panOf(x: number) {
    return clamp((x / this.width) * 2 - 1, -1, 1) * 0.8
  }

  private drawDarkness(context: CanvasRenderingContext2D, level: number) {
    const shade = this.darkness.getContext('2d')
    if (!shade) return
    shade.globalCompositeOperation = 'source-over'
    shade.clearRect(0, 0, this.width, this.height)
    shade.fillStyle = fade(NIGHT, level)
    shade.fillRect(0, 0, this.width, this.height)
    const { radius } = this
    const { phase } = this.status.get()
    if (radius > 1 && phase === 'playing') {
      const { x, y } = this.torch
      const beam = shade.createRadialGradient(x, y, 0, x, y, radius)
      beam.addColorStop(0, 'rgba(0,0,0,1)')
      beam.addColorStop(0.62, 'rgba(0,0,0,0.94)')
      beam.addColorStop(0.86, 'rgba(0,0,0,0.4)')
      beam.addColorStop(1, 'rgba(0,0,0,0)')
      shade.globalCompositeOperation = 'destination-out'
      shade.fillStyle = beam
      shade.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
    context.drawImage(this.darkness, -6, 0, this.width + 12, this.height)
    if (radius <= 1 || phase !== 'playing' || this.powerOn > 0) return
    const { x, y } = this.torch
    const warmth = context.createRadialGradient(x, y, 0, x, y, radius)
    warmth.addColorStop(0, fade('#ffd9a0', 0.2))
    warmth.addColorStop(0.8, fade('#ffb870', 0.09))
    warmth.addColorStop(1, fade('#ffb870', 0))
    context.fillStyle = warmth
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    context.fillStyle = fade('#fff2dc', 0.4)
    for (let index = 0; index < 14; index++) {
      const drift = this.time * (0.1 + (index % 5) * 0.03) + index * 2.4
      const reach = radius * 0.75 * Math.abs(Math.sin(index * 12.9))
      context.beginPath()
      context.arc(x + Math.cos(drift) * reach, y + Math.sin(drift * 1.3) * reach, 0.8 + (index % 3) * 0.5, 0, TAU)
      context.fill()
    }
  }

  private drawFriend(context: CanvasRenderingContext2D) {
    const { x, y, fear } = this.friend
    const shiver = this.calm ? 0 : Math.sin(this.time * 60) * fear * 2
    drawMascot(context, { x: x + shiver, y, size: 38, ink: '#1b1b19', fill: '#fafaf8', accent: '#b4441f', stretchY: 1 - fear * 0.25, stretchX: 1 + fear * 0.12 })
  }

  private drawEyes(context: CanvasRenderingContext2D, x: number, y: number, fear: number, scale = 1) {
    const blink = Math.sin(this.time * 1.7 + x) > 0.96 ? 0.15 : 1
    const height = 15 * scale * blink * (1 - fear * 0.3)
    for (const side of [-1, 1]) {
      context.fillStyle = side > 0 ? '#e58a63' : '#ecebe7'
      context.beginPath()
      context.roundRect(x + side * 6 * scale - 2.6 * scale, y - 26 * scale - height / 2, 5.2 * scale, height, 2 * scale)
      context.fill()
    }
  }

  private drawAdvice(context: CanvasRenderingContext2D) {
    const text = this.main ? (this.main.showing ? this.words.watch : this.words.repeat) : this.moths.landed ? this.words.shake : ''
    if (!text) return
    context.font = '650 19px "Assistant Variable", sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = fade('#ffe2b8', 0.92)
    context.fillText(text, this.width / 2, this.height - 88, this.width - 32)
  }

  private drawBattery(context: CanvasRenderingContext2D, lit: boolean) {
    const level = clamp(this.shownBattery / FULL_BATTERY)
    const width = 132
    const x = this.width / 2 - width / 2
    const y = this.height - 52
    const color = level < 0.22 ? '#f0705c' : level < 0.5 ? '#e9b45f' : '#5fc28d'
    context.fillStyle = fade(NIGHT, lit ? 0.85 : 0.5)
    context.beginPath()
    context.roundRect(x - 8, y - 8, width + 24, 40, 12)
    context.fill()
    context.strokeStyle = fade('#ecebe7', 0.75)
    context.lineWidth = 2
    context.beginPath()
    context.roundRect(x, y, width, 24, 6)
    context.stroke()
    context.fillStyle = fade('#ecebe7', 0.75)
    context.beginPath()
    context.roundRect(x + width + 3, y + 7, 4, 10, 2)
    context.fill()
    context.fillStyle = color
    context.beginPath()
    context.roundRect(x + 4, y + 4, Math.max(2, (width - 8) * level), 16, 3)
    context.fill()
  }
}

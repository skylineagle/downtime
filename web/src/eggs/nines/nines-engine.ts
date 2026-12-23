import { prefersReducedMotion } from '@/lib/motion'
import { Chance } from '../engine/chance'
import type { Control, Game, GameStatus, PointerInput } from '../engine/game'
import { approach, between, clamp, easeInOut, overshoot, TAU } from '../engine/math'
import { fade, isDark, mix } from '../engine/palette'
import { Particles } from '../engine/particles'
import { Soundboard } from '../engine/soundboard'
import { createStore } from '../engine/store'
import { drawAltitude, inkAt } from './altitude'
import type { Rival } from '../stage/use-rivals'
import { drawRecords } from './records'
import { drawSlab, project, SLAB_HEIGHT, type Camera, type Slab } from './slab'
import { Wind } from './wind'

const FULL_SIZE = 108
const REACH = 158
const TOLERANCE = 4.2
const NINES_FOR_REPAIR = 5
const REPAIR = 16
const FULL_RACK = 42
const FAREWELL_SECONDS = 2.1
const FALL = 900
const NIGHT_START = 26
const GOLD = '#e8b32c'
const GOLDEN_FROM = 4
const GOLDEN_ODDS = 1 / 9
const GOLDEN_BONUS = 2
const NINES = ['90%', '99%', '99.9%', '99.99%', '99.999%']
const COLORS = ['#b4441f', '#c8642f', '#d08b3e', '#a3924c', '#6f8a5c', '#4d8073', '#4a6f8a', '#5e5c8c', '#7f527f', '#9c4a60']
const SCALE_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]

interface Debris {
  slab: Slab
  velocity: number
  drop: number
}

interface Banner {
  text: string
  age: number
  strong: boolean
}

const colorAt = (level: number) => {
  const position = (level / 4) % COLORS.length
  const index = Math.floor(position)
  return mix(COLORS[index], COLORS[(index + 1) % COLORS.length], position - index)
}

export class NinesGame implements Game {
  status = createStore<GameStatus>({ phase: 'ready', score: 0 })
  private readonly sound = new Soundboard()
  private readonly particles = new Particles()
  private readonly calm = prefersReducedMotion()
  private readonly startLevel = isDark() ? NIGHT_START : 0
  private readonly rivals: readonly Rival[]
  private readonly wind = new Wind()
  private chance = new Chance()
  private bonus = 0
  private width = 800
  private height = 600
  private time = 0
  private tower: Slab[] = []
  private moving: Slab | undefined
  private travel = 0
  private debris: Debris[] = []
  private nines = 0
  private cameraLevel = 0
  private banner: Banner | undefined
  private glow = 0
  private settle = 0
  private farewell = 0
  private shake = 0

  constructor(rivals: readonly Rival[] = []) {
    this.rivals = rivals
    this.reset(5)
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  start(seed?: number) {
    this.chance = new Chance(seed)
    this.reset(1)
    this.cameraLevel = 0
    this.farewell = 0
    this.status.set({ phase: 'playing', score: 0 })
    this.launch()
    this.sound.chord([262, 330, 392], { duration: 0.3, wave: 'triangle', gain: 0.2 })
  }

  press(control: Control) {
    if (control === 'action' || control === 'down') this.place()
  }

  release() {
    return
  }

  point(input: PointerInput) {
    if (input.kind === 'down') this.place()
  }

  dispose() {
    this.sound.dispose()
  }

  update(seconds: number) {
    this.time += seconds
    this.particles.update(seconds)
    this.glow = Math.max(0, this.glow - seconds * 2.6)
    this.settle = Math.max(0, this.settle - seconds * 5)
    this.shake = Math.max(0, this.shake - seconds * 3)
    if (this.banner && (this.banner.age += seconds) > 1.3) this.banner = undefined
    for (const piece of this.debris) {
      piece.velocity += FALL * seconds
      piece.drop += piece.velocity * seconds
    }
    this.debris = this.debris.filter((piece) => piece.drop < 1400)

    if (this.farewell > 0) {
      this.farewell -= seconds
      if (this.farewell <= 0) this.status.set({ phase: 'over' })
    }
    if (this.moving) {
      this.travel += seconds * this.pace
      this.wind.update(seconds)
      if (this.moving.golden) this.glitter(this.moving)
      this.steer(this.moving)
    }
    if (this.status.get().phase === 'playing') this.cameraLevel = approach(this.cameraLevel, this.tower.length, 5, seconds)
  }

  draw(context: CanvasRenderingContext2D) {
    const level = this.cameraLevel + this.startLevel
    drawAltitude(context, { width: this.width, height: this.height, level, rise: this.cameraLevel * 26, time: this.time })

    const camera = this.camera()
    const ink = inkAt(level)
    if (this.moving) this.wind.draw(context, { width: this.width, height: this.height, time: this.time, color: ink })
    const { phase, score } = this.status.get()
    if (phase !== 'ready') drawRecords(context, this.rivals, { width: this.width, height: this.height, color: ink, score, heightOf: (record) => project(camera, 0, (record - this.bonus + 1) * SLAB_HEIGHT, 0).y })
    this.drawGround(context, camera)
    const hidden = Math.max(0, Math.floor((camera.baseY - this.height) / (SLAB_HEIGHT * camera.zoom)) - 3)
    const last = this.tower.length - 1
    for (let index = hidden; index <= last; index++) {
      const top = index === last
      drawSlab(context, camera, {
        slab: this.tower[index], time: this.time, height: SLAB_HEIGHT,
        drop: top && !this.calm ? this.settle * 3 : 0,
        glow: this.glow * clamp(1 - (last - index) / 5),
      })
    }
    for (const piece of this.debris) drawSlab(context, camera, { slab: piece.slab, time: this.time, height: SLAB_HEIGHT, drop: piece.drop, lights: false })
    if (this.moving) {
      this.drawGuide(context, camera, this.moving)
      drawSlab(context, camera, { slab: this.moving, time: this.time, height: SLAB_HEIGHT })
    }
    this.particles.draw(context)
    this.drawBanner(context, camera, level)
  }

  private get top() {
    return this.tower[this.tower.length - 1]
  }

  private get pace() {
    return Math.min(2.9, 1.25 + this.tower.length * 0.026)
  }

  private get alongX() {
    return this.tower.length % 2 === 1
  }

  private reset(levels: number) {
    this.tower = Array.from({ length: levels }, (_, level) => ({ x: 0, z: 0, width: FULL_SIZE, depth: FULL_SIZE, level, color: colorAt(level) }))
    this.debris = []
    this.moving = undefined
    this.nines = 0
    this.bonus = 0
    this.banner = undefined
    this.particles.clear()
  }

  private launch() {
    const level = this.tower.length
    this.travel = this.tower.length % 4 < 2 ? -Math.PI / 2 : Math.PI / 2
    const golden = this.chance.happens(GOLDEN_ODDS) && level > GOLDEN_FROM
    this.wind.turn(level - 1, this.chance)
    this.moving = { ...this.top, level, golden, color: golden ? GOLD : colorAt(level) }
    this.steer(this.moving)
  }

  private steer(slab: Slab) {
    const offset = Math.sin(this.travel) * REACH + this.wind.push
    if (this.alongX) slab.x = this.top.x + offset
    else slab.z = this.top.z + offset
  }

  private place() {
    const slab = this.moving
    if (!slab || this.status.get().phase !== 'playing') return
    const axis = this.alongX ? 'x' : 'z'
    const span = this.alongX ? 'width' : 'depth'
    const offset = slab[axis] - this.top[axis]
    const overlap = this.top[span] - Math.abs(offset)
    this.moving = undefined

    if (overlap <= 0) return this.topple(slab)
    if (Math.abs(offset) <= TOLERANCE) {
      slab[axis] = this.top[axis]
      this.nines++
      this.celebrate(slab)
    } else {
      const side = Math.sign(offset)
      const cut = Math.abs(offset)
      this.debris.push({ slab: { ...slab, [span]: cut, [axis]: this.top[axis] + side * (this.top[span] / 2 + cut / 2) }, velocity: 0, drop: 0 })
      slab[axis] = this.top[axis] + offset / 2
      slab[span] = overlap
      this.nines = 0
      this.sound.noise({ frequency: 900, slideTo: 200, duration: 0.12, gain: 0.3 })
      this.sound.tone({ frequency: 130, slideTo: 90, duration: 0.14, wave: 'square', gain: 0.12 })
    }
    this.tower.push(slab)
    this.settle = 1
    const height = this.tower.length - 1
    this.status.set({ score: height + this.bonus })
    if (height === FULL_RACK) this.fullRack()
    this.launch()
  }

  private celebrate(slab: Slab) {
    this.glow = 1
    const step = SCALE_STEPS[Math.min(this.nines - 1, SCALE_STEPS.length - 1)]
    this.sound.tone({ frequency: 392 * 2 ** (step / 12), duration: 0.42, wave: 'triangle', gain: 0.3 })
    this.sound.tone({ frequency: 784 * 2 ** (step / 12), duration: 0.3, gain: 0.12 })
    this.banner = { text: NINES[Math.min(this.nines, NINES.length) - 1], age: 0, strong: this.nines % NINES_FOR_REPAIR === 0 }
    if (this.nines === NINES_FOR_REPAIR) this.status.set({ feat: 'nines.five' })
    if (slab.golden) this.strikeGold()
    if (this.nines % NINES_FOR_REPAIR) return
    slab.width = Math.min(FULL_SIZE, slab.width + REPAIR)
    slab.depth = Math.min(FULL_SIZE, slab.depth + REPAIR)
    this.fireworks(46)
    this.sound.chord([523, 659, 784, 1047], { delay: 0.06, duration: 0.9, wave: 'triangle', gain: 0.16 })
  }

  private strikeGold() {
    this.bonus += GOLDEN_BONUS
    this.banner = { text: '×3', age: 0, strong: true }
    this.status.set({ feat: 'nines.golden' })
    this.fireworks(60)
    this.sound.chord([784, 988, 1175, 1568], { delay: 0.05, duration: 0.7, wave: 'triangle', gain: 0.14 })
  }

  private glitter(slab: Slab) {
    if (this.calm || Math.random() > 0.25) return
    const point = project(this.camera(), slab.x + between(-0.5, 0.5) * slab.width, (slab.level + 1) * SLAB_HEIGHT, slab.z + between(-0.5, 0.5) * slab.depth)
    this.particles.burst({ x: point.x, y: point.y, count: 1, colors: ['#fff3c4', GOLD], speed: 60, gravity: -60, size: 4, life: 0.6, shape: 'dot' })
  }

  private fullRack() {
    this.status.set({ feat: 'nines.rack' })
    this.banner = { text: '42U', age: -0.6, strong: true }
    this.fireworks(120)
    this.sound.chord([392, 494, 587, 784], { delay: 0.1, duration: 1.4, wave: 'triangle', gain: 0.18 })
  }

  private fireworks(count: number) {
    const point = project(this.camera(), this.top.x, this.tower.length * SLAB_HEIGHT, this.top.z)
    this.particles.burst({ x: point.x, y: point.y, count, colors: COLORS, speed: 480, direction: -Math.PI / 2, spread: 3.6, gravity: 620, size: 6, life: 1.4 })
  }

  private topple(slab: Slab) {
    this.debris.push({ slab, velocity: 0, drop: 0 })
    this.farewell = FAREWELL_SECONDS
    this.shake = 1
    this.sound.tone({ frequency: 294, slideTo: 60, duration: 1.1, wave: 'triangle', gain: 0.3 })
    this.sound.noise({ frequency: 1400, slideTo: 80, delay: 0.5, duration: 0.7, gain: 0.35 })
  }

  private camera(): Camera {
    const close = Math.min(this.width / 420, this.height / 560, 1.5)
    const jolt = this.calm ? 0 : this.shake ** 2 * 8 * Math.sin(this.time * 60)
    const following = { centerX: this.width / 2 + jolt, baseY: this.height * 0.6 + this.cameraLevel * SLAB_HEIGHT * close, zoom: close }
    const { phase } = this.status.get()
    const reveal = phase === 'over' ? 1 : this.farewell > 0 ? easeInOut(clamp(1 - (this.farewell - 0.3) / 1.4)) : 0
    if (!reveal) return following
    const zoom = Math.min(close, (this.height * 0.66) / (this.tower.length * SLAB_HEIGHT + 90))
    const mixed = (from: number, to: number) => from + (to - from) * reveal
    return {
      centerX: mixed(following.centerX, this.width * (this.width > 900 ? 0.27 : 0.5)),
      baseY: mixed(following.baseY, this.height * 0.86),
      zoom: mixed(following.zoom, zoom),
    }
  }

  private drawGround(context: CanvasRenderingContext2D, camera: Camera) {
    const base = project(camera, 0, 0, 0)
    if (base.y > this.height + 260) return
    const shadow = context.createRadialGradient(0, 0, 0, 0, 0, 230 * camera.zoom)
    shadow.addColorStop(0, fade('#14100e', 0.34))
    shadow.addColorStop(1, fade('#14100e', 0))
    context.save()
    context.translate(base.x, base.y + 8 * camera.zoom)
    context.scale(1, 0.5)
    context.fillStyle = shadow
    context.beginPath()
    context.arc(0, 0, 230 * camera.zoom, 0, TAU)
    context.fill()
    context.restore()
  }

  private drawGuide(context: CanvasRenderingContext2D, camera: Camera, slab: Slab) {
    const y = slab.level * SLAB_HEIGHT
    const from = this.alongX ? project(camera, this.top.x - REACH, y, this.top.z) : project(camera, this.top.x, y, this.top.z - REACH)
    const to = this.alongX ? project(camera, this.top.x + REACH, y, this.top.z) : project(camera, this.top.x, y, this.top.z + REACH)
    context.strokeStyle = fade(inkAt(this.cameraLevel + this.startLevel), 0.14)
    context.lineWidth = 1.5
    context.setLineDash([4, 7])
    context.beginPath()
    context.moveTo(from.x, from.y)
    context.lineTo(to.x, to.y)
    context.stroke()
    context.setLineDash([])
  }

  private drawBanner(context: CanvasRenderingContext2D, camera: Camera, level: number) {
    if (!this.banner || this.banner.age < 0) return
    const { text, age, strong } = this.banner
    const point = project(camera, this.top.x, this.tower.length * SLAB_HEIGHT, this.top.z)
    const size = (strong ? 64 : 40) * Math.min(camera.zoom, 1.2)
    const grow = this.calm ? 1 : overshoot(clamp(age / 0.28))
    context.save()
    context.translate(point.x, point.y - 118 * camera.zoom - age * 16)
    context.scale(grow, grow)
    context.globalAlpha = clamp((1.3 - age) * 3)
    context.font = `700 ${size}px "Assistant Variable", sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = strong ? '#e58a63' : inkAt(level)
    context.fillText(text, 0, 0)
    context.restore()
  }
}

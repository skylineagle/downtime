import { prefersReducedMotion } from '@/lib/motion'
import type { Control, Game, GameStatus, PointerInput } from '../engine/game'
import { Chance } from '../engine/chance'
import { approach, between, clamp, easeOut, progress } from '../engine/math'
import { dayPalette, fade, isDark, mixPalette, nightPalette, type Palette } from '../engine/palette'
import { Particles } from '../engine/particles'
import { Soundboard } from '../engine/soundboard'
import { createStore } from '../engine/store'
import type { Rival } from '../stage/use-rivals'
import { nextStretch, type Approval, type Obstacle } from './obstacles'
import { drawWorld, GROUND, type HourMark, type WorldView } from './uptime-world'
import { Incident } from './incident'
import { CREEP, CRUISE_SPEED, MINUTES_PER_SECOND, paceAt, START_SPEED, TOP_SPEED, WARM_UP } from './pace'
import { drawFlag } from './rival'
import type { UptimeWords } from './words'

const VIEW_HEIGHT = 380
const NARROWEST_VIEW = 560
const JUMP = 760
const FALL = 3000
const FLOAT = 1850
const FIRST_STRETCH = 680
const APPROVALS_PER_WINDOW = 5
const MOST_WINDOWS = 3
const WINDOW_SECONDS = 2.8
const FAREWELL_SECONDS = 1.3
const SWIPE = 26
const FIRST_INCIDENT = 170
const INCIDENT_EVERY = 480
const INCIDENT_BONUS = 60
const NIGHT_SHIFT = 8 * 60
const BUGS_FOR_FEAT = 5

interface FloatingText {
  x: number
  y: number
  age: number
  text: string
}

const hourOf = (minutes: number) => (minutes / 60) % 24
const nightness = (hour: number) => clamp(Math.max(progress(hour, 18, 18.5), 1 - progress(hour, 6, 6.5)))

export class UptimeGame implements Game {
  status = createStore<GameStatus>({ phase: 'ready', score: 0 })
  private readonly sound = new Soundboard()
  private readonly particles = new Particles()
  private readonly calm = prefersReducedMotion()
  private readonly startMinute = isDark() ? 21 * 60 : 9 * 60
  private scale = 1
  private viewWidth = 800
  private viewTop = 0
  private screenHeight = 600
  private time = 0
  private distance = 0
  private speed = START_SPEED
  private minutes = 0
  private bonus = 0
  private obstacles: Obstacle[] = []
  private approvals: Approval[] = []
  private hours: HourMark[] = []
  private nextSpawn = 0
  private lastHour = 0
  private height = 0
  private velocity = 0
  private ducking = false
  private holding = false
  private airborneFor = 0
  private jumpWantedFor = 0
  private stride = 0
  private squash = 0
  private blinkIn = 2
  private collected = APPROVALS_PER_WINDOW
  private windowLeft = 0
  private windowOpenness = 0
  private farewell = 0
  private freeze = 0
  private shake = 0
  private texts: FloatingText[] = []
  private touchStart: PointerInput | undefined
  private streak = 0
  private incident: Incident | undefined
  private incidentAt = FIRST_INCIDENT
  private readonly rivals: readonly Rival[]
  private readonly words: UptimeWords
  private chance = new Chance()
  private bugs = 0
  private helped = false
  private flags: { rival: Rival; x: number; passed: boolean }[] = []

  constructor(words: UptimeWords, rivals: readonly Rival[] = []) {
    this.words = words
    this.rivals = rivals
  }

  resize(width: number, height: number) {
    this.scale = Math.min(height / VIEW_HEIGHT, width / NARROWEST_VIEW)
    this.viewWidth = width / this.scale
    this.screenHeight = height / this.scale
    this.viewTop = Math.max(0, (this.screenHeight - VIEW_HEIGHT) * 0.55)
  }

  start(seed?: number) {
    this.chance = new Chance(seed)
    this.bugs = 0
    this.distance = 0
    this.speed = START_SPEED
    this.minutes = 0
    this.bonus = 0
    this.obstacles = []
    this.approvals = []
    this.hours = []
    this.nextSpawn = FIRST_STRETCH
    this.lastHour = Math.floor(hourOf(this.startMinute))
    this.height = 0
    this.velocity = 0
    this.ducking = false
    this.collected = APPROVALS_PER_WINDOW
    this.windowLeft = 0
    this.farewell = 0
    this.texts = []
    this.streak = 0
    this.incident = undefined
    this.incidentAt = FIRST_INCIDENT
    this.flags = []
    this.particles.clear()
    this.status.set({ phase: 'playing', score: 0 })
    this.sound.chord([392, 523], { duration: 0.16, wave: 'triangle', gain: 0.25 })
  }

  press(control: Control) {
    if (this.status.get().phase !== 'playing' || this.farewell) return
    if (control === 'action' || control === 'up') {
      this.holding = true
      this.jumpWantedFor = 0.13
    }
    if (control === 'down') this.duck(true)
    if (control === 'special') this.openWindow()
  }

  release(control: Control) {
    if (control === 'action' || control === 'up') {
      this.holding = false
      if (this.velocity > 0) this.velocity *= 0.5
    }
    if (control === 'down') this.duck(false)
  }

  point(input: PointerInput) {
    if (input.kind === 'down') {
      this.touchStart = input
      if (input.y / this.scale - this.viewTop > GROUND + 14) this.press('special')
      else this.press('action')
    } else if (input.kind === 'move' && this.touchStart && input.y - this.touchStart.y > SWIPE) {
      this.press('down')
    } else if (input.kind === 'up') {
      this.touchStart = undefined
      this.release('action')
      this.release('down')
    }
  }

  dispose() {
    this.sound.dispose()
  }

  update(seconds: number) {
    this.time += seconds
    this.shake = Math.max(0, this.shake - seconds * 2.4)
    this.squash = approach(this.squash, 0, 14, seconds)
    this.blinkIn -= seconds
    if (this.blinkIn < -0.12) this.blinkIn = between(1.6, 4)
    this.windowOpenness = approach(this.windowOpenness, this.windowLeft > 0 ? 1 : 0, this.windowLeft > 0 ? 11 : 16, seconds)
    if (this.freeze > 0) {
      this.freeze -= seconds
      return
    }
    this.particles.update(seconds)
    for (const text of this.texts) text.age += seconds
    this.texts = this.texts.filter((text) => text.age < 0.9)

    if (this.farewell > 0) {
      this.farewell -= seconds
      if (this.farewell <= 0) this.status.set({ phase: 'over' })
      return
    }
    const phase = this.status.get().phase
    if (phase === 'over') return
    const steps = Math.max(1, Math.ceil(seconds * 120))
    for (let step = 0; step < steps && !this.farewell; step++) this.advance(seconds / steps, phase === 'playing')
  }

  draw(context: CanvasRenderingContext2D) {
    const jolt = this.calm ? 0 : this.shake ** 2 * 14
    context.save()
    context.scale(this.scale, this.scale)
    context.translate(Math.sin(this.time * 71) * jolt, this.viewTop + Math.cos(this.time * 57) * jolt)

    const darkness = nightness(hourOf(this.startMinute + this.minutes))
    const world = mixPalette(dayPalette, nightPalette, darkness)
    const view = this.view(darkness)
    drawWorld(context, world, view)
    if (this.windowOpenness > 0.01) this.drawWindow(context, view, darkness)
    for (const flag of this.flags) drawFlag(context, world, flag.rival, flag.x - this.distance + this.playerX, GROUND, this.time, flag.passed)
    this.incident?.draw(context, world, { playerX: this.playerX, width: this.viewWidth, ground: GROUND, time: this.time })
    this.particles.draw(context)
    this.drawTexts(context, world)
    this.drawCharges(context, world)
    context.restore()
  }

  private get playerX() {
    return Math.min(170, this.viewWidth * 0.22)
  }

  private get grounded() {
    return this.height <= 0
  }

  private advance(seconds: number, playing: boolean) {
    this.distance += this.speed * seconds
    this.stride += seconds * (9 + this.speed / 48)
    if (!playing) return

    this.speed = Math.min(TOP_SPEED, this.speed + seconds * (this.speed < CRUISE_SPEED ? WARM_UP : CREEP))
    const before = this.minutes
    this.minutes += seconds * MINUTES_PER_SECOND
    if (before < NIGHT_SHIFT && this.minutes >= NIGHT_SHIFT) this.status.set({ feat: 'uptime.night' })
    this.windowLeft = Math.max(0, this.windowLeft - seconds)
    this.spawn()
    this.move(seconds)
    this.collide()
    if (!this.farewell) this.face(seconds)
    this.pass()
    const score = Math.floor(this.minutes + this.bonus)
    if (score !== this.status.get().score) this.status.set({ score })
  }

  private spawn() {
    const edge = this.distance + this.viewWidth
    const hour = Math.floor(hourOf(this.startMinute + this.minutes))
    if (hour !== this.lastHour) {
      this.lastHour = hour
      this.hours.push({ x: edge, label: `${String((hour + 1) % 24).padStart(2, '0')}:00` })
    }
    this.plant(edge)
    if (!this.incident && edge + 80 > this.nextSpawn) {
      const { speed, minutes } = paceAt(this.nextSpawn)
      const stretch = nextStretch(this.chance, this.nextSpawn + 80, speed, minutes)
      this.obstacles.push(...stretch.obstacles)
      this.approvals.push(...stretch.approvals)
      this.nextSpawn += stretch.length
    }
    const behind = this.distance - this.playerX - 200
    this.obstacles = this.obstacles.filter((item) => item.x + item.width > behind)
    this.approvals = this.approvals.filter((item) => item.x > behind && !item.taken)
    this.hours = this.hours.filter((item) => item.x > behind)
  }

  private plant(edge: number) {
    const ahead = this.minutes + this.bonus + ((this.viewWidth - this.playerX) / this.speed) * MINUTES_PER_SECOND
    for (const rival of this.rivals) {
      if (rival.score > ahead || rival.score < this.minutes + this.bonus || this.flags.some((flag) => flag.rival === rival)) continue
      this.flags.push({ rival, x: edge, passed: false })
    }
  }

  private pass() {
    for (const flag of this.flags) {
      if (flag.passed || flag.x > this.distance) continue
      flag.passed = true
      this.texts.push({ x: this.playerX + 16, y: GROUND - this.height - 104, age: 0, text: this.words.passed(flag.rival.name) })
      this.sound.chord([523, 659, 784], { duration: 0.35, wave: 'triangle', gain: 0.18 })
    }
    this.flags = this.flags.filter((flag) => flag.x > this.distance - this.playerX - 200)
  }

  private face(seconds: number) {
    if (!this.incident) {
      if (this.minutes < this.incidentAt) return
      this.incident = new Incident({ edge: this.viewWidth - this.playerX, sound: this.sound, chance: this.chance, title: this.words.incident })
      this.helped = this.windowLeft > 0
      this.shake = 0.6
      return
    }
    const { incident } = this
    incident.update(seconds, this.viewWidth - this.playerX)
    for (const thrown of incident.takeThrown()) this.obstacles.push({ ...thrown, x: this.distance + thrown.x })
    const contact = incident.touch(this.height, this.velocity)
    if (contact === 'stomp') {
      this.velocity = 700
      this.height = Math.max(this.height, 60)
      this.freeze = 0.09
      this.shake = 0.8
      this.particles.burst({ x: this.playerX, y: GROUND - 60, count: 30, colors: [dayPalette.accent, nightPalette.accent, dayPalette.ink], speed: 460, direction: -Math.PI / 2, spread: 3, size: 7, life: 0.9 })
      this.reward(20, 90)
    } else if (contact === 'hit' && !this.windowLeft) return this.crash(false)
    if (!incident.over) return
    if (!this.helped) this.status.set({ feat: 'uptime.incident' })
    this.incident = undefined
    this.incidentAt = this.minutes + INCIDENT_EVERY
    this.nextSpawn = this.distance + this.viewWidth + this.speed * 0.9
    this.approvals.push(...Array.from({ length: 10 }, (_, index) => ({ x: this.distance + this.viewWidth * 0.7 + index * 34, height: 24 + Math.sin(index * 0.7) * 34 + 30, taken: false })))
    this.bonus += INCIDENT_BONUS
    this.texts.push({ x: this.playerX + 16, y: GROUND - 130, age: -0.8, text: this.words.closed(INCIDENT_BONUS) })
    this.particles.burst({ x: this.viewWidth * 0.7, y: GROUND - 60, count: 70, colors: [dayPalette.accent, dayPalette.ok, nightPalette.ink], speed: 620, size: 9, life: 1.3 })
    this.sound.chord([392, 494, 587, 784], { duration: 0.9, wave: 'triangle', gain: 0.2 })
  }

  private move(seconds: number) {
    for (const item of this.obstacles) if (!item.squashed && item.x - this.distance < this.viewWidth) item.x -= item.crawl * seconds
    this.airborneFor = this.grounded ? 0 : this.airborneFor + seconds
    this.jumpWantedFor -= seconds
    if (this.jumpWantedFor > 0 && this.airborneFor < 0.08 && this.velocity <= 0) this.jump()

    if (this.grounded && this.velocity <= 0) return
    const pull = this.ducking ? FALL * 1.9 : this.holding && this.velocity > 0 ? FLOAT : FALL
    this.velocity -= pull * seconds
    this.height += this.velocity * seconds
    if (this.height > 0) return
    this.height = 0
    this.velocity = 0
    this.squash = 0.24
    this.dust(5)
    this.sound.noise({ frequency: 420, duration: 0.05, gain: 0.12 })
  }

  private jump() {
    this.jumpWantedFor = 0
    this.velocity = JUMP
    this.height = Math.max(this.height, 0.01)
    this.squash = -0.2
    this.dust(6)
    this.sound.tone({ frequency: 260, slideTo: 540, duration: 0.13, wave: 'triangle', gain: 0.26 })
  }

  private duck(ducking: boolean) {
    if (ducking && !this.ducking) this.sound.noise({ filter: 'bandpass', frequency: 900, slideTo: 300, duration: 0.12, gain: 0.1 })
    this.ducking = ducking
  }

  private openWindow() {
    if (this.windowLeft > 0 || this.collected < APPROVALS_PER_WINDOW) return
    this.collected -= APPROVALS_PER_WINDOW
    this.windowLeft = WINDOW_SECONDS
    this.helped = true
    this.sound.chord([330, 415, 494, 659], { duration: 0.7, wave: 'triangle', gain: 0.17, attack: 0.03 })
    this.sound.noise({ filter: 'bandpass', frequency: 300, slideTo: 3200, duration: 0.35, gain: 0.14 })
  }

  private collide() {
    const reach = this.ducking ? 22 : 15
    const top = this.height + (this.ducking ? 24 : 42)
    for (const item of this.obstacles) {
      if (item.squashed) continue
      const left = item.x - this.distance
      if (item.kind === 'gap') {
        const over = left < -7 && left + item.width > 7
        if (over && this.grounded && !this.windowLeft) return this.crash(true)
        continue
      }
      const inset = 5
      const touching = left + inset < reach && left + item.width - inset > -reach && this.height < item.bottom + item.height - 4 && top > item.bottom + 3
      if (touching && this.windowLeft > 0) {
        if (!item.passed) this.reward(15, item.height + item.bottom)
        item.passed = true
      } else if (touching && item.kind === 'bug' && this.velocity < 0 && this.height > 6) {
        this.squish(item)
      } else if (touching && !item.passed) return this.crash(false)
    }
    for (const approval of this.approvals) {
      const near = Math.abs(approval.x - this.distance) < 27 && approval.height + 8 > this.height - 12 && approval.height + 8 < top + 14
      if (near && !approval.taken) this.collect(approval)
    }
  }

  private squish(item: Obstacle) {
    item.squashed = true
    this.bugs++
    if (this.bugs === BUGS_FOR_FEAT) this.status.set({ feat: 'uptime.bugs' })
    this.velocity = this.holding ? 640 : 430
    this.freeze = 0.045
    this.reward(30, 40)
    this.particles.burst({ x: this.playerX, y: GROUND - 10, count: 14, colors: [dayPalette.accent, nightPalette.accent], speed: 320, direction: -Math.PI / 2, spread: 2.4 })
    this.sound.tone({ frequency: 190, slideTo: 70, duration: 0.16, wave: 'square', gain: 0.2 })
    this.sound.noise({ frequency: 1600, duration: 0.08, gain: 0.22 })
  }

  private collect(approval: Approval) {
    approval.taken = true
    const ready = this.collected >= APPROVALS_PER_WINDOW
    this.collected = Math.min(APPROVALS_PER_WINDOW * MOST_WINDOWS, this.collected + 1)
    this.streak = (this.streak + 1) % 8
    this.particles.burst({ x: approval.x - this.distance + this.playerX, y: GROUND - approval.height - 8, count: 6, colors: [dayPalette.ok, nightPalette.ok], speed: 170, gravity: 200, size: 3.4, life: 0.45, shape: 'dot' })
    this.sound.tone({ frequency: 660 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][this.streak] / 12), duration: 0.13, gain: 0.2 })
    if (!ready && this.collected === APPROVALS_PER_WINDOW) this.sound.chord([523, 784], { delay: 0.08, duration: 0.3, wave: 'triangle', gain: 0.16 })
  }

  private reward(points: number, height: number) {
    this.bonus += points
    this.texts.push({ x: this.playerX + 16, y: GROUND - height - 26, age: 0, text: `+${points}` })
  }

  private dust(count: number) {
    this.particles.burst({ x: this.playerX - 6, y: GROUND - 2, count, colors: [dayPalette.mute, nightPalette.mute], speed: 110, direction: -2.5, spread: 1.4, gravity: 260, size: 4, life: 0.4, shape: 'dot' })
  }

  private crash(fell: boolean) {
    this.farewell = FAREWELL_SECONDS
    this.freeze = 0.14
    this.shake = 1
    const y = GROUND - (fell ? 6 : this.height + 22)
    const { ink, accent, panel } = isDark() ? nightPalette : dayPalette
    this.particles.burst({ x: this.playerX, y, count: 26, colors: [ink, accent, panel, ink], speed: 520, direction: -Math.PI / 2, spread: 3.4, size: 9, life: 1.3, shape: 'bar' })
    this.particles.burst({ x: this.playerX, y, count: 18, colors: [accent], speed: 340, size: 4, life: 0.7, shape: 'dot' })
    this.sound.noise({ frequency: 2400, slideTo: 90, duration: 0.55, gain: 0.5 })
    this.sound.tone({ frequency: 220, slideTo: 38, duration: 0.8, wave: 'sawtooth', gain: 0.3 })
    this.sound.tone({ frequency: 440, slideTo: 110, delay: 0.28, duration: 0.7, wave: 'triangle', gain: 0.18 })
  }

  private view(darkness: number): WorldView {
    const idle = this.status.get().phase === 'ready'
    const threat = this.obstacles.some((item) => item.x > this.distance && item.x - this.distance < this.speed * 0.42)
    return {
      width: this.viewWidth,
      height: this.screenHeight,
      distance: this.distance,
      playerX: this.playerX,
      time: this.time,
      darkness,
      obstacles: this.obstacles,
      approvals: this.approvals,
      hours: this.hours,
      safe: false,
      runner: {
        height: this.height + (idle ? Math.abs(Math.sin(this.time * 5)) * 3 : 0),
        ducking: this.ducking,
        stride: this.grounded ? this.stride : 0.9,
        lean: this.grounded ? 0.09 : clamp(-this.velocity / 5200, -0.16, 0.2),
        squash: this.squash,
        blink: this.blinkIn < 0 && !threat ? 1 : 0,
        glance: threat ? 1 : 0.55,
        visible: !this.farewell && this.status.get().phase !== 'over',
      },
    }
  }

  private drawWindow(context: CanvasRenderingContext2D, view: WorldView, darkness: number) {
    const openness = easeOut(clamp(this.windowOpenness))
    const closing = this.windowLeft > 0 && this.windowLeft < 0.8 && Math.sin(this.time * 24) > 0.2
    const halfWidth = Math.max(this.viewWidth * 0.36, 180) * openness
    const top = GROUND - 176 * openness
    const left = this.playerX - Math.min(halfWidth, 92 * openness)
    const width = halfWidth * 2 - 60 * openness
    const frame = new Path2D()
    frame.roundRect(left, top, Math.max(width, 1), (GROUND - top) + 26 * openness, 16)
    const inside: Palette = mixPalette(nightPalette, dayPalette, darkness)

    context.save()
    context.clip(frame)
    drawWorld(context, inside, { ...view, darkness: 1 - darkness, safe: true })
    context.restore()
    context.strokeStyle = closing ? fade(inside.accent, 0.35) : inside.accent
    context.lineWidth = 5
    context.stroke(frame)
    const gripY = (top + GROUND) / 2
    context.fillStyle = inside.accent
    context.beginPath()
    context.roundRect(left + width - 3, gripY - 15, 6, 30, 3)
    context.fill()
  }

  private drawTexts(context: CanvasRenderingContext2D, palette: Palette) {
    context.font = '700 17px "Assistant Variable", sans-serif'
    context.textAlign = 'left'
    for (const text of this.texts) {
      context.fillStyle = fade(palette.accent, clamp((0.9 - text.age) * 3))
      context.fillText(text.text, text.x, text.y - easeOut(text.age / 0.9) * 30)
    }
  }

  private drawCharges(context: CanvasRenderingContext2D, palette: Palette) {
    if (this.status.get().phase !== 'playing') return
    const size = 26
    const y = GROUND + 58
    for (let index = 0; index < MOST_WINDOWS; index++) {
      const x = this.viewWidth / 2 + (index - 1) * (size + 14) - size / 2
      const filled = clamp(this.collected / APPROVALS_PER_WINDOW - index)
      const full = filled === 1
      const pulse = full ? 1 + Math.sin(this.time * 5 + index) * 0.04 : 1
      context.save()
      context.translate(x + size / 2, y + size / 2)
      context.scale(pulse, pulse)
      const box = new Path2D()
      box.roundRect(-size / 2, -size / 2, size, size, 6)
      context.save()
      context.clip(box)
      context.fillStyle = full ? palette.accent : palette.line
      context.fillRect(-size / 2, size / 2 - size * filled, size, size * filled)
      context.restore()
      context.strokeStyle = full ? palette.accent : palette.mute
      context.lineWidth = 2
      context.stroke(box)
      context.fillStyle = full ? palette.panel : palette.mute
      for (const side of [-1, 1]) {
        context.beginPath()
        context.roundRect(side * 4 - 1.7, -6, 3.4, 12, 1.2)
        context.fill()
      }
      context.restore()
    }
  }
}

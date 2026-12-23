import type { Control, Game, GameStatus, PointerInput } from '../engine/game'
import { Chance } from '../engine/chance'
import { approach, clamp, easeOut } from '../engine/math'
import { fade, pagePalette, type Palette } from '../engine/palette'
import { Particles } from '../engine/particles'
import { Soundboard } from '../engine/soundboard'
import { createStore } from '../engine/store'
import { wrapText } from '../engine/wrap'
import { centerOf, drawFloor, drawStanding, type Grid } from './draw-room'
import { Crew, isWay, TICK, WINDOW_TICKS, type Way } from './crew'
import { ROOMS, type Room, type Tile } from './rooms'
import type { RollbackWords } from './words'

const REWIND_SECONDS = 0.75
const CLEARED_SECONDS = 1.4
const SPARE_ROLLBACKS = 3
const ROOM_POINTS = 1000
const ROLLBACK_COST = 150
const SECOND_POINTS = 20
const SWIPE = 16
const SHORTEST_RUN = 8
const LAST_SECOND = 60
const THRIFTY_ROOMS = 3
const EASY_ROOMS = 3
const DAILY_ROOMS = 3
const FONT = '"Assistant Variable", sans-serif'

export class RollbackGame implements Game {
  status = createStore<GameStatus>({ phase: 'ready', score: 0 })
  private readonly sound = new Soundboard()
  private readonly particles = new Particles()
  private width = 900
  private height = 600
  private time = 0
  private readonly words: RollbackWords
  private rooms = ROOMS
  private roomIndex = 0
  private crew = new Crew(ROOMS[0])
  private spare = 0
  private thrifty = 0
  private held: Way[] = []
  private openness = new Map<Tile, number>()
  private rewind = 0
  private rewindFrom = 0
  private cleared = 0
  private pointer: PointerInput | undefined
  private entrance = 0
  private pending = 0

  constructor(words: RollbackWords) {
    this.words = words
    this.enter(0)
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  start(seed?: number) {
    this.rooms = seed === undefined ? ROOMS : new Chance(seed).shuffle(ROOMS.slice(EASY_ROOMS)).slice(0, DAILY_ROOMS)
    this.thrifty = 0
    this.held = []
    this.status.set({ phase: 'playing', score: 0 })
    this.enter(0)
    this.sound.chord([262, 392], { duration: 0.25, wave: 'triangle', gain: 0.2 })
  }

  press(control: Control) {
    if (isWay(control)) this.held = [control, ...this.held.filter((way) => way !== control)]
    if (control === 'action' || control === 'special') this.rollBack()
  }

  release(control: Control) {
    this.held = this.held.filter((way) => way !== control)
  }

  point(input: PointerInput) {
    if (input.kind === 'down') {
      this.pointer = input
      if (Math.abs(input.x - this.width / 2) < 92 && Math.abs(input.y - this.buttonY) < 26) this.rollBack()
      return
    }
    if (input.kind === 'up') {
      this.pointer = undefined
      this.held = []
      return
    }
    if (!this.pointer) return
    const x = input.x - this.pointer.x
    const y = input.y - this.pointer.y
    if (Math.hypot(x, y) < SWIPE) return
    this.held = [Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up']
    this.pointer = input
  }

  dispose() {
    this.sound.dispose()
  }

  update(seconds: number) {
    this.time += seconds
    this.entrance = Math.min(1, this.entrance + seconds * 2.2)
    this.particles.update(seconds)
    for (const tile of this.room.tiles) if (tile.door) this.openness.set(tile, approach(this.openness.get(tile) ?? 0, this.crew.isOpen(tile) ? 1 : 0, 18, seconds))
    if (this.status.get().phase !== 'playing') return
    if (this.cleared > 0) {
      this.cleared -= seconds
      if (this.cleared <= 0) this.advance()
      return
    }
    if (this.rewind > 0) {
      this.rewind -= seconds
      this.crew.tick = Math.round(this.rewindFrom * clamp(this.rewind / REWIND_SECONDS))
      if (this.rewind > 0) return
      this.rewind = 0
      this.crew.begin()
      return
    }
    this.pending += seconds
    while (this.pending >= TICK && !this.cleared && !this.rewind) {
      this.pending -= TICK
      this.stepOnce()
    }
  }

  draw(context: CanvasRenderingContext2D) {
    const palette = pagePalette()
    context.fillStyle = palette.bg
    context.fillRect(0, 0, this.width, this.height)
    const grid = this.grid()
    context.save()
    context.globalAlpha = easeOut(this.entrance)
    context.translate(0, (1 - easeOut(this.entrance)) * 26)
    const { crew, room, openness, time } = this
    drawFloor(context, palette, room, grid, crew.pressed, time)
    const ghosts = crew.ghostsNow().map((ghost) => ({ ...ghost, ghost: true }))
    drawStanding(context, palette, { room, grid, crowd: [...ghosts, { ...crew.meNow(), ghost: false }], openness, time })
    context.restore()
    this.particles.draw(context)
    if (this.status.get().phase === 'playing') this.drawPanel(context, palette, grid)
    if (this.rewind > 0) this.drawRewind(context, palette)
  }

  private get room(): Room {
    return this.crew.room
  }

  private get buttonY() {
    return this.height - 62
  }

  private grid(): Grid {
    const { columns, rows } = this.room
    const size = Math.min((this.width - 32) / columns, (this.height - 290) / rows, 84)
    return { size, left: (this.width - columns * size) / 2, top: Math.max(130 + size * 0.5, (this.height - rows * size) / 2 - 6) }
  }

  private enter(index: number) {
    this.roomIndex = index
    this.crew = new Crew(this.rooms[index])
    this.spare = this.room.par + SPARE_ROLLBACKS
    this.entrance = 0
    this.rewind = 0
    this.pending = 0
    this.openness = new Map(this.room.tiles.filter((tile) => tile.door).map((tile) => [tile, tile.door?.openWhenPressed ? 0 : 1]))
  }

  private rollBack() {
    const { length } = this.crew.record
    if (this.status.get().phase !== 'playing' || this.rewind > 0 || this.cleared > 0 || length < SHORTEST_RUN) return
    if (this.spare <= 0) {
      this.status.set({ phase: 'over' })
      this.sound.tone({ frequency: 260, slideTo: 60, duration: 0.8, wave: 'sawtooth', gain: 0.24 })
      return
    }
    this.spare--
    this.crew.leaveGhost()
    this.rewindFrom = length - 1
    this.rewind = REWIND_SECONDS
    this.sound.tone({ frequency: 880, slideTo: 110, duration: REWIND_SECONDS, wave: 'triangle', gain: 0.2 })
    this.sound.noise({ filter: 'bandpass', frequency: 3600, slideTo: 400, sharpness: 3, duration: REWIND_SECONDS, gain: 0.3 })
  }

  private stepOnce() {
    const before = this.crew.pressed
    const outcome = this.crew.step(this.held)
    const { pressed } = this.crew
    if (pressed.size !== before.size || [...pressed].some((circuit) => !before.has(circuit)))
      this.sound.tone({ frequency: pressed.size > before.size ? 392 : 262, duration: 0.12, wave: 'square', gain: 0.11 })
    if (outcome === 'exit') this.clear()
    if (outcome === 'late') this.rollBack()
  }

  private clear() {
    const left = WINDOW_TICKS - this.crew.record.length
    const wasted = Math.max(0, this.crew.ghosts.length - this.room.par)
    this.status.set({ score: this.status.get().score + ROOM_POINTS + Math.floor(left / 60) * SECOND_POINTS - wasted * ROLLBACK_COST })
    this.thrifty = wasted ? 0 : this.thrifty + 1
    if (left < LAST_SECOND) this.status.set({ feat: 'rollback.late' })
    if (this.thrifty === THRIFTY_ROOMS) this.status.set({ feat: 'rollback.spare' })
    this.cleared = CLEARED_SECONDS
    const { x, y } = centerOf(this.grid(), this.room.exit)
    const palette = pagePalette()
    this.particles.burst({ x, y, count: 60, colors: [palette.ok, palette.accent, palette.ink], speed: 460, size: 7, life: 1.2 })
    this.sound.chord([392, 494, 587, 784], { duration: 0.9, wave: 'triangle', gain: 0.18 })
  }

  private advance() {
    this.cleared = 0
    if (this.roomIndex + 1 < this.rooms.length) return this.enter(this.roomIndex + 1)
    if (this.rooms.length === ROOMS.length) this.status.set({ feat: 'rollback.all' })
    this.status.set({ phase: 'over' })
  }

  private drawPanel(context: CanvasRenderingContext2D, palette: Palette, { top, size }: Grid) {
    const room = this.words.rooms[this.room.id]
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = palette.ink
    context.font = `700 ${Math.min(26, this.width * 0.052)}px ${FONT}`
    context.fillText(`${this.roomIndex + 1}. ${room.name}`, this.width / 2, 84)
    context.fillStyle = palette.mute
    context.font = `500 ${Math.min(17, this.width * 0.036)}px ${FONT}`
    wrapText(context, room.hint, this.width - 40).forEach((line, index) => context.fillText(line, this.width / 2, 112 + index * 20))

    const left = 1 - this.crew.record.length / WINDOW_TICKS
    const bar = Math.min(420, this.width - 60)
    const y = Math.min(this.buttonY - 62, top + this.room.rows * size + 26)
    context.fillStyle = palette.line
    context.beginPath()
    context.roundRect(this.width / 2 - bar / 2, y, bar, 8, 4)
    context.fill()
    context.fillStyle = left < 0.25 ? palette.accent : palette.ink
    context.beginPath()
    context.roundRect(this.width / 2 - bar / 2, y, bar * Math.max(0, left), 8, 4)
    context.fill()

    const ready = this.spare > 0
    context.fillStyle = ready ? palette.accent : palette.line
    context.beginPath()
    context.roundRect(this.width / 2 - 92, this.buttonY - 24, 184, 48, 12)
    context.fill()
    context.fillStyle = ready ? palette.panel : palette.mute
    context.font = `700 18px ${FONT}`
    context.fillText(ready ? this.words.rollBack(this.spare) : this.words.giveUp, this.width / 2, this.buttonY + 1)
  }

  private drawRewind(context: CanvasRenderingContext2D, palette: Palette) {
    const strength = Math.sin(clamp(this.rewind / REWIND_SECONDS) * Math.PI)
    context.fillStyle = fade(palette.accent, 0.1 * strength)
    context.fillRect(0, 0, this.width, this.height)
    context.fillStyle = fade(palette.ink, 0.07 * strength)
    for (let y = (this.time * 700) % 9; y < this.height; y += 9) context.fillRect(0, y, this.width, 3)
    const x = this.width / 2
    const y = this.height / 2
    context.fillStyle = fade(palette.accent, 0.9 * strength)
    for (const offset of [-46, 14]) {
      context.beginPath()
      context.moveTo(x + offset - 6, y)
      context.lineTo(x + offset + 44, y - 38)
      context.lineTo(x + offset + 44, y + 38)
      context.closePath()
      context.fill()
    }
  }
}

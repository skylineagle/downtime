import { tileAt, type Circuit, type Room, type Tile } from './rooms'

export type Way = 'up' | 'down' | 'left' | 'right'

export interface Step {
  x: number
  y: number
  stride: number
  glance: number
}

export type Outcome = 'walking' | 'exit' | 'late'

export const TICK = 1 / 60
export const WINDOW_TICKS = 12 * 60
const TILES_PER_SECOND = 5.6
const STRIDE = 0.32
const WAYS: Record<Way, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

export const isWay = (control: string): control is Way => control in WAYS

export class Crew {
  readonly room: Room
  ghosts: Step[][] = []
  record: Step[] = []
  pressed = new Set<Circuit>()
  tick = 0
  private target: Tile
  private me: Step

  constructor(room: Room) {
    this.room = room
    this.target = room.start
    this.me = this.standAtStart()
    this.begin()
  }

  begin() {
    this.record = []
    this.tick = 0
    this.target = this.room.start
    this.me = this.standAtStart()
    this.feelPlates()
  }

  leaveGhost() {
    this.ghosts.push(this.record)
  }

  step(held: readonly Way[]): Outcome {
    this.walk(held)
    this.record.push(this.me)
    this.tick = this.record.length - 1
    this.feelPlates()
    if (this.tileUnder(this.me) === this.room.exit) return 'exit'
    return this.record.length >= WINDOW_TICKS ? 'late' : 'walking'
  }

  isOpen({ door }: Tile) {
    return !!door && this.pressed.has(door.circuit) === door.openWhenPressed
  }

  ghostsNow() {
    return this.ghosts.map((ghost) => ghost[Math.min(this.tick, ghost.length - 1)])
  }

  meNow() {
    return this.record[Math.min(this.tick, this.record.length - 1)] ?? this.me
  }

  private standAtStart(): Step {
    const { column, row } = this.room.start
    return { x: column + 0.5, y: row + 0.5, stride: 0, glance: 1 }
  }

  private walk(held: readonly Way[]) {
    const goal = { x: this.target.column + 0.5, y: this.target.row + 0.5 }
    const left = Math.hypot(goal.x - this.me.x, goal.y - this.me.y)
    const reach = TILES_PER_SECOND * TICK
    if (left > reach) {
      this.me = {
        ...this.me, stride: this.me.stride + STRIDE,
        x: this.me.x + ((goal.x - this.me.x) / left) * reach,
        y: this.me.y + ((goal.y - this.me.y) / left) * reach,
      }
      return
    }
    const way = held.find((candidate) => this.canEnter(candidate))
    if (!way) {
      this.me = { ...this.me, ...goal, stride: 0 }
      return
    }
    const [x, y] = WAYS[way]
    this.target = tileAt(this.room, this.target.column + x, this.target.row + y)
    this.me = { ...this.me, ...goal, glance: x || this.me.glance }
  }

  private canEnter(way: Way) {
    const [x, y] = WAYS[way]
    const next = tileAt(this.room, this.target.column + x, this.target.row + y)
    return !!next && !next.wall && (!next.door || this.isOpen(next))
  }

  private tileUnder({ x, y }: { x: number; y: number }) {
    return tileAt(this.room, Math.floor(x), Math.floor(y))
  }

  private feelPlates() {
    const plates = [this.me, ...this.ghostsNow()].map((spot) => this.tileUnder(spot).plate)
    this.pressed = new Set(plates.filter((plate) => plate !== undefined))
  }
}

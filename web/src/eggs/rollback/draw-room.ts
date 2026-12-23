import { drawCheck, drawMascot } from '../engine/mascot'
import { noiseAt, TAU } from '../engine/math'
import { fade, mix, type Palette } from '../engine/palette'
import type { Circuit, Room, Tile } from './rooms'

type Context = CanvasRenderingContext2D

export const CIRCUITS: Record<Circuit, string> = { a: '#d08b3e', b: '#4a86b8', c: '#9a5fa0' }
const WALL_HEIGHT = 0.55

export interface Grid {
  left: number
  top: number
  size: number
}

export interface Walker {
  x: number
  y: number
  stride: number
  glance: number
}

export const centerOf = ({ left, top, size }: Grid, { column, row }: { column: number; row: number }) => ({ x: left + (column + 0.5) * size, y: top + (row + 0.5) * size })

function drawWall(context: Context, palette: Palette, grid: Grid, tile: Tile, { open, low }: { open: boolean; low: boolean }, time: number) {
  const { size } = grid
  const x = grid.left + tile.column * size
  const y = grid.top + tile.row * size
  const lift = size * WALL_HEIGHT
  const top = mix(palette.line, palette.ink, 0.12)
  const front = mix(palette.ink, palette.bg, 0.1)
  context.fillStyle = top
  const rise = low ? 0 : lift
  context.fillRect(x, y - rise, size + 0.6, size + rise + 0.6)
  if (!open) return
  context.fillStyle = front
  context.fillRect(x, y + size - lift, size + 0.6, lift)
  for (let row = 0; row < 3; row++) {
    context.fillStyle = fade(palette.bg, 0.13)
    context.fillRect(x + size * 0.1, y + size - lift + size * (0.09 + row * 0.15), size * 0.8, size * 0.08)
    const busy = noiseAt(tile.column * 7 + tile.row * 31 + row)
    context.fillStyle = Math.sin(time * (2 + busy * 6) + busy * 40) > -0.2 ? (busy > 0.8 ? palette.accent : palette.ok) : fade(palette.ok, 0.25)
    context.fillRect(x + size * 0.8, y + size - lift + size * (0.115 + row * 0.15), size * 0.05, size * 0.05)
  }
}

export function drawFloor(context: Context, palette: Palette, room: Room, grid: Grid, pressed: ReadonlySet<Circuit>, time: number) {
  const { size } = grid
  for (const tile of room.tiles) {
    if (tile.wall) continue
    context.fillStyle = (tile.column + tile.row) % 2 ? palette.panel : mix(palette.panel, palette.soft, 0.7)
    context.fillRect(grid.left + tile.column * size, grid.top + tile.row * size, size + 0.6, size + 0.6)
  }
  for (const plate of room.tiles.filter((tile) => tile.plate)) {
    const from = centerOf(grid, plate)
    for (const door of room.tiles.filter((tile) => tile.door?.circuit === plate.plate)) {
      const to = centerOf(grid, door)
      const live = !!plate.plate && pressed.has(plate.plate)
      const color = CIRCUITS[plate.plate ?? 'a']
      context.strokeStyle = fade(color, live ? 0.9 : 0.34)
      context.lineWidth = size * 0.055
      context.setLineDash(live ? [size * 0.16, size * 0.1] : [])
      context.lineDashOffset = -time * size * 1.4
      context.beginPath()
      context.moveTo(from.x, from.y)
      context.lineTo(from.x, to.y + size * 0.28)
      context.lineTo(to.x, to.y + size * 0.28)
      context.stroke()
      context.setLineDash([])
    }
  }
  for (const tile of room.tiles) {
    const { x, y } = centerOf(grid, tile)
    if (tile.plate) {
      const down = pressed.has(tile.plate)
      const color = CIRCUITS[tile.plate]
      context.fillStyle = mix(color, '#000000', 0.35)
      context.beginPath()
      context.roundRect(x - size * 0.36, y - size * 0.3, size * 0.72, size * 0.66, size * 0.1)
      context.fill()
      context.fillStyle = down ? mix(color, '#ffffff', 0.35) : color
      context.beginPath()
      context.roundRect(x - size * 0.36, y - size * (down ? 0.3 : 0.37), size * 0.72, size * 0.64, size * 0.1)
      context.fill()
    }
    if (tile !== room.exit) continue
    context.fillStyle = fade(palette.ok, 0.16 + 0.08 * Math.sin(time * 3))
    context.beginPath()
    context.arc(x, y, size * 0.47, 0, TAU)
    context.fill()
    drawCheck(context, x, y + Math.sin(time * 3) * size * 0.03, size * 0.29, palette.ok, palette.panel)
  }
}

function drawDoor(context: Context, palette: Palette, grid: Grid, tile: Tile, openness: number) {
  if (!tile.door) return
  const { size } = grid
  const { x, y } = centerOf(grid, tile)
  const color = CIRCUITS[tile.door.circuit]
  const tall = size * (1 - openness * 0.92)
  context.fillStyle = fade(color, 0.2)
  context.fillRect(x - size * 0.13, y - size / 2, size * 0.26, size)
  context.fillStyle = mix(color, palette.ink, 0.35)
  context.fillRect(x - size * 0.15, y - size / 2, size * 0.3, tall)
  context.fillStyle = color
  context.fillRect(x - size * 0.15, y - size / 2 - size * 0.3 * (1 - openness), size * 0.3, tall)
  if (tile.door.openWhenPressed) return
  context.strokeStyle = palette.panel
  context.lineWidth = size * 0.05
  context.setLineDash([size * 0.12, size * 0.1])
  context.beginPath()
  context.moveTo(x, y - size / 2 - size * 0.24)
  context.lineTo(x, y - size / 2 + tall - size * 0.32)
  context.stroke()
  context.setLineDash([])
}

export interface CrowdMember extends Walker {
  ghost: boolean
}

export interface RoomView {
  room: Room
  grid: Grid
  crowd: CrowdMember[]
  openness: ReadonlyMap<Tile, number>
  time: number
}

export function drawStanding(context: Context, palette: Palette, { room, grid, crowd, openness, time }: RoomView) {
  for (let row = 0; row < room.rows; row++) {
    for (const tile of room.tiles) {
      if (tile.row !== row) continue
      if (tile.wall) {
        const below = room.tiles[(row + 1) * room.columns + tile.column]
        const above = room.tiles[(row - 1) * room.columns + tile.column]
        drawWall(context, palette, grid, tile, { open: !below || !below.wall, low: !!above && !above.wall }, time)
      }
      drawDoor(context, palette, grid, tile, openness.get(tile) ?? 0)
    }
    for (const member of crowd) {
      if (Math.floor(member.y) !== row) continue
      const x = grid.left + member.x * grid.size
      const y = grid.top + (member.y + 0.32) * grid.size
      context.save()
      context.fillStyle = 'rgba(0,0,0,0.14)'
      context.beginPath()
      context.ellipse(x, y, grid.size * 0.27, grid.size * 0.07, 0, 0, TAU)
      context.fill()
      context.globalAlpha = member.ghost ? 0.5 : 1
      drawMascot(context, {
        x, y, size: grid.size * 0.58, stride: member.stride, glance: member.glance,
        ink: member.ghost ? palette.accent : palette.ink, fill: member.ghost ? palette.accentSoft : palette.panel, accent: palette.accent,
      })
      context.restore()
    }
  }
}

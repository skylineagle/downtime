import { noiseAt } from '../engine/math'
import { fade, mix } from '../engine/palette'

export interface Slab {
  x: number
  z: number
  width: number
  depth: number
  level: number
  color: string
  golden?: boolean
}

export interface Camera {
  centerX: number
  baseY: number
  zoom: number
}

export interface SlabLook {
  slab: Slab
  time: number
  height: number
  drop?: number
  glow?: number
  lights?: boolean
}

interface Point {
  x: number
  y: number
}

const COS = Math.cos(Math.PI / 6)
const SIN = 0.5

export const SLAB_HEIGHT = 24

export const project = (camera: Camera, x: number, y: number, z: number): Point => ({
  x: camera.centerX + (x - z) * COS * camera.zoom,
  y: camera.baseY + ((x + z) * SIN - y) * camera.zoom,
})

function face(context: CanvasRenderingContext2D, points: Point[], color: string) {
  context.beginPath()
  points.forEach(({ x, y }, index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)))
  context.closePath()
  context.fillStyle = color
  context.fill()
  context.strokeStyle = color
  context.lineWidth = 0.7
  context.stroke()
}

export function drawSlab(context: CanvasRenderingContext2D, camera: Camera, { slab, time, height, drop = 0, glow = 0, lights = true }: SlabLook) {
  const bottom = slab.level * SLAB_HEIGHT - drop
  const top = bottom + height
  const left = slab.x - slab.width / 2
  const right = slab.x + slab.width / 2
  const back = slab.z - slab.depth / 2
  const front = slab.z + slab.depth / 2
  const at = (x: number, y: number, z: number) => project(camera, x, y, z)

  const lit = mix(slab.color, '#ffffff', 0.2 + glow * 0.6)
  const mid = mix(slab.color, '#ffffff', glow * 0.5)
  const dim = mix(slab.color, '#14100e', 0.3 - glow * 0.25)
  face(context, [at(left, bottom, front), at(right, bottom, front), at(right, top, front), at(left, top, front)], mid)
  face(context, [at(right, bottom, back), at(right, bottom, front), at(right, top, front), at(right, top, back)], dim)
  face(context, [at(left, top, back), at(right, top, back), at(right, top, front), at(left, top, front)], lit)

  if (!lights || height < SLAB_HEIGHT * 0.8) return
  const vents = Math.floor(slab.width / 7)
  context.strokeStyle = fade('#14100e', 0.26)
  context.lineWidth = 1.5 * camera.zoom
  context.beginPath()
  for (let index = 2; index < vents - 3; index++) {
    const x = left + index * 7
    const from = at(x, bottom + 7, front)
    const to = at(x, bottom + 17, front)
    context.moveTo(from.x, from.y)
    context.lineTo(to.x, to.y)
  }
  context.stroke()

  for (let index = 0; index < Math.min(3, Math.floor(slab.width / 16)); index++) {
    const seed = noiseAt(slab.level * 13 + index * 5)
    const on = Math.sin(time * (3 + seed * 7) + seed * 30) > -0.3
    const point = at(right - 7 - index * 6, bottom + 12, front)
    context.fillStyle = on ? '#c9ffd9' : fade('#c9ffd9', 0.3)
    context.fillRect(point.x - 1.6 * camera.zoom, point.y - 1.6 * camera.zoom, 3.2 * camera.zoom, 3.2 * camera.zoom)
  }
  const stripeFrom = at(right, bottom + 12, back + 6)
  const stripeTo = at(right, bottom + 12, front - 6)
  context.strokeStyle = fade('#ffffff', 0.14)
  context.lineWidth = 3 * camera.zoom
  context.beginPath()
  context.moveTo(stripeFrom.x, stripeFrom.y)
  context.lineTo(stripeTo.x, stripeTo.y)
  context.stroke()
}

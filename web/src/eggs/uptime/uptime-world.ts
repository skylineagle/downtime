import { drawCheck, drawMascot } from '../engine/mascot'
import { noiseAt, TAU } from '../engine/math'
import { fade, mix, type Palette } from '../engine/palette'
import type { Approval, Obstacle } from './obstacles'

export const GROUND = 276

export interface HourMark {
  x: number
  label: string
}

export interface Runner {
  height: number
  ducking: boolean
  stride: number
  lean: number
  squash: number
  blink: number
  glance: number
  visible: boolean
}

export interface WorldView {
  width: number
  height: number
  distance: number
  playerX: number
  time: number
  darkness: number
  obstacles: Obstacle[]
  approvals: Approval[]
  hours: HourMark[]
  runner: Runner
  safe: boolean
}

const METRIC_STEP = 26
const TOWER_STEP = 74

const metricHeight = (index: number) =>
  34 + 62 * noiseAt(Math.floor(index / 5)) + 26 * noiseAt(index) + (noiseAt(index * 3.7) > 0.93 ? 70 : 0)

function drawSky(context: CanvasRenderingContext2D, palette: Palette, view: WorldView) {
  const { width, height, darkness, distance, time } = view
  const sky = context.createLinearGradient(0, -height, 0, GROUND)
  sky.addColorStop(0, palette.bg)
  sky.addColorStop(1, mix(palette.bg, palette.accentSoft, 0.9))
  context.fillStyle = sky
  context.fillRect(0, -height, width, GROUND + height)

  if (darkness > 0.2) {
    for (let index = 0; index < 60; index++) {
      const x = (noiseAt(index) * width * 1.4 - distance * 0.02) % (width * 1.4)
      const twinkle = 0.45 + 0.55 * Math.sin(time * 1.6 + index * 2.4)
      context.fillStyle = fade(palette.ink, (darkness - 0.2) * 0.7 * twinkle)
      const size = 1 + noiseAt(index + 90) * 1.4
      context.fillRect(x < 0 ? x + width * 1.4 : x, noiseAt(index + 40) * 170 - 40, size, size)
    }
  }

  const orbX = width * 0.76
  const orbY = 74
  context.fillStyle = fade(palette.accent, 0.1)
  context.beginPath()
  context.arc(orbX, orbY, 46 + Math.sin(time) * 2, 0, TAU)
  context.fill()
  context.fillStyle = mix(palette.accent, palette.ink, darkness)
  context.beginPath()
  context.arc(orbX, orbY, 27, 0, TAU)
  context.fill()
  if (darkness > 0) {
    context.fillStyle = mix(palette.bg, palette.accentSoft, 0.35)
    context.beginPath()
    context.arc(orbX + 58 - 46 * darkness, orbY - 6, 25, 0, TAU)
    context.fill()
  }
}

function drawMetrics(context: CanvasRenderingContext2D, palette: Palette, { width, distance }: WorldView) {
  const offset = distance * 0.12
  const first = Math.floor(offset / METRIC_STEP)
  const count = Math.ceil(width / METRIC_STEP) + 2
  const line = new Path2D()
  for (let index = 0; index <= count; index++) {
    const x = (first + index) * METRIC_STEP - offset
    const y = GROUND - 62 - metricHeight(first + index)
    if (index === 0) line.moveTo(x, y)
    else line.lineTo(x, y)
  }
  const area = new Path2D(line)
  area.lineTo(width + METRIC_STEP * 2, GROUND)
  area.lineTo(-METRIC_STEP * 2, GROUND)
  area.closePath()
  const shade = context.createLinearGradient(0, GROUND - 200, 0, GROUND)
  shade.addColorStop(0, fade(palette.accent, 0.2))
  shade.addColorStop(1, fade(palette.accent, 0.02))
  context.fillStyle = shade
  context.fill(area)
  context.strokeStyle = fade(palette.accent, 0.5)
  context.lineWidth = 1.6
  context.lineJoin = 'round'
  context.stroke(line)
}

function drawTowers(context: CanvasRenderingContext2D, palette: Palette, { width, distance, time }: WorldView) {
  const offset = distance * 0.34
  const first = Math.floor(offset / TOWER_STEP)
  const body = mix(palette.soft, palette.line, 0.75)
  const slot = mix(body, palette.ink, 0.12)
  for (let index = first; index <= first + Math.ceil(width / TOWER_STEP) + 1; index++) {
    if (noiseAt(index * 1.9) < 0.2) continue
    const x = index * TOWER_STEP - offset
    const towerWidth = 40 + noiseAt(index) * 22
    const towerHeight = 46 + noiseAt(index + 7) * 96
    const top = GROUND - towerHeight
    context.fillStyle = body
    context.beginPath()
    context.roundRect(x, top, towerWidth, towerHeight + 4, [4, 4, 0, 0])
    context.fill()
    for (let y = top + 8, unit = 0; y < GROUND - 8; y += 11, unit++) {
      context.fillStyle = slot
      context.fillRect(x + 6, y, towerWidth - 12, 6)
      const busy = noiseAt(index * 31 + unit * 7)
      const lit = Math.sin(time * (2 + busy * 6) + busy * 40) > -0.2
      context.fillStyle = busy > 0.86 ? palette.accent : lit ? palette.ok : fade(palette.ok, 0.3)
      context.fillRect(x + towerWidth - 11, y + 2, 2.4, 2.4)
    }
  }
}

function drawGround(context: CanvasRenderingContext2D, palette: Palette, view: WorldView) {
  const { width, height, distance, playerX, obstacles, hours, safe } = view
  const toScreen = (x: number) => x - distance + playerX
  context.fillStyle = palette.panel
  context.fillRect(0, GROUND, width, height)
  context.strokeStyle = palette.ink
  context.lineWidth = 2.4
  context.lineCap = 'butt'
  context.beginPath()
  context.moveTo(0, GROUND)
  context.lineTo(width, GROUND)
  context.stroke()

  context.strokeStyle = palette.line
  context.lineWidth = 1.4
  context.beginPath()
  for (let x = 30 - (distance % 30); x < width; x += 30) {
    context.moveTo(x, GROUND + 7)
    context.lineTo(x, GROUND + 12)
  }
  context.stroke()

  context.font = '600 13px "Assistant Variable", sans-serif'
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  for (const hour of hours) {
    const x = toScreen(hour.x)
    context.strokeStyle = palette.mute
    context.beginPath()
    context.moveTo(x, GROUND + 4)
    context.lineTo(x, GROUND + 30)
    context.stroke()
    context.fillStyle = palette.mute
    context.fillText(hour.label, x + 7, GROUND + 24)
  }

  for (const item of obstacles) {
    if (item.kind !== 'gap') continue
    const x = toScreen(item.x)
    context.fillStyle = safe ? palette.accentSoft : palette.bg
    context.fillRect(x, GROUND - 2, item.width, height)
    context.strokeStyle = palette.ink
    context.lineWidth = 2.4
    context.beginPath()
    for (const [edge, side] of [[x, -1], [x + item.width, 1]]) {
      context.moveTo(edge, GROUND - 1)
      for (let step = 1; step <= 6; step++) context.lineTo(edge + side * (step % 2) * 5, GROUND + step * 14)
    }
    context.stroke()
    if (safe) {
      context.setLineDash([7, 6])
      context.strokeStyle = palette.accent
      context.beginPath()
      context.moveTo(x, GROUND)
      context.lineTo(x + item.width, GROUND)
      context.stroke()
      context.setLineDash([])
    }
  }
}

function drawRack(context: CanvasRenderingContext2D, palette: Palette, item: Obstacle, x: number, time: number) {
  const count = Math.round(item.width / 28)
  for (let index = 0; index < count; index++) {
    const left = x + index * 28
    const height = item.height - (index % 2) * 7
    const top = GROUND - height
    context.fillStyle = palette.ink
    context.beginPath()
    context.roundRect(left + 1, top, 26, height, [4, 4, 0, 0])
    context.fill()
    for (let y = top + 6; y < GROUND - 6; y += 10) {
      context.fillStyle = fade(palette.bg, 0.22)
      context.fillRect(left + 5, y, 18, 5)
      const alarm = Math.sin(time * 9 + item.seed + y) > 0
      context.fillStyle = alarm ? palette.accent : fade(palette.accent, 0.35)
      context.fillRect(left + 18, y + 1.2, 3, 3)
    }
  }
  for (let puff = 0; puff < 3; puff++) {
    const age = (time * 0.7 + puff / 3 + noiseAt(item.seed)) % 1
    context.fillStyle = fade(palette.mute, 0.28 * (1 - age))
    context.beginPath()
    context.arc(x + item.width / 2 + Math.sin(age * 5 + puff) * 6, GROUND - item.height - 4 - age * 30, 3 + age * 8, 0, TAU)
    context.fill()
  }
}

function drawBug(context: CanvasRenderingContext2D, palette: Palette, item: Obstacle, x: number, time: number) {
  const flat = item.squashed ? 0.25 : 1
  context.save()
  context.translate(x + item.width / 2, GROUND)
  context.scale(item.squashed ? 1.25 : 1, flat)
  context.strokeStyle = palette.ink
  context.lineWidth = 2.2
  context.lineCap = 'round'
  context.beginPath()
  for (let leg = -1; leg <= 1; leg++) {
    const wiggle = Math.sin(time * 22 + leg * 2) * 3
    context.moveTo(leg * 8, -8)
    context.lineTo(leg * 11 + wiggle, -1)
  }
  context.moveTo(-13, -14)
  context.lineTo(-20, -21 + Math.sin(time * 9) * 2)
  context.moveTo(-10, -16)
  context.lineTo(-14, -25 + Math.cos(time * 9) * 2)
  context.stroke()
  context.fillStyle = palette.accent
  context.beginPath()
  context.ellipse(2, -11, 15, 9.5, 0, 0, TAU)
  context.fill()
  context.stroke()
  context.fillStyle = palette.ink
  context.beginPath()
  context.arc(-12, -11, 6, 0, TAU)
  context.fill()
  context.beginPath()
  context.moveTo(3, -20)
  context.lineTo(3, -2)
  context.stroke()
  context.restore()
}

function drawPager(context: CanvasRenderingContext2D, palette: Palette, item: Obstacle, x: number, time: number) {
  const buzz = Math.sin(time * 46) * (Math.sin(time * 5) > 0 ? 1.6 : 0)
  const top = GROUND - item.bottom - item.height + Math.sin(time * 4 + item.seed) * 3
  context.save()
  context.translate(x + buzz, top)
  context.strokeStyle = palette.ink
  context.lineWidth = 2.2
  const flap = Math.sin(time * 26) * 7
  context.fillStyle = palette.panel
  for (const side of [-1, 1]) {
    context.beginPath()
    context.ellipse(20 + side * 9, -4 + flap * 0.3, 11, 5, side * (0.5 + flap * 0.05), 0, TAU)
    context.fill()
    context.stroke()
  }
  context.fillStyle = palette.ink
  context.beginPath()
  context.roundRect(0, 0, item.width, item.height, 6)
  context.fill()
  context.fillStyle = palette.accent
  context.fillRect(6, 6, item.width - 12, 11)
  context.fillStyle = palette.bg
  for (let dot = 0; dot < 3; dot++) context.fillRect(10 + dot * 8, 10, 4, 3)
  context.beginPath()
  context.arc(item.width / 2, 23.5, 2.6, 0, TAU)
  context.fill()
  context.restore()
}

function drawResolved(context: CanvasRenderingContext2D, palette: Palette, item: Obstacle, x: number) {
  context.setLineDash([5, 5])
  context.strokeStyle = palette.accent
  context.lineWidth = 1.8
  context.beginPath()
  context.roundRect(x, GROUND - item.bottom - item.height, item.width, item.height, 5)
  context.stroke()
  context.setLineDash([])
}

export function drawRunner(context: CanvasRenderingContext2D, palette: Palette, { runner, playerX }: WorldView) {
  if (!runner.visible) return
  if (runner.height > 0) {
    const spread = Math.max(0.35, 1 - runner.height / 170)
    context.fillStyle = fade(palette.ink, 0.16 * spread)
    context.beginPath()
    context.ellipse(playerX, GROUND + 4, 20 * spread, 3, 0, 0, TAU)
    context.fill()
  }
  drawMascot(context, {
    x: playerX,
    y: GROUND - runner.height,
    size: 40,
    ink: palette.ink,
    fill: palette.panel,
    accent: palette.accent,
    stride: runner.stride,
    lean: runner.lean,
    blink: runner.blink,
    glance: runner.glance,
    stretchX: (runner.ducking ? 1.25 : 1) * (1 + runner.squash),
    stretchY: (runner.ducking ? 0.52 : 1) * (1 - runner.squash),
  })
}

export function drawWorld(context: CanvasRenderingContext2D, palette: Palette, view: WorldView) {
  const toScreen = (x: number) => x - view.distance + view.playerX
  drawSky(context, palette, view)
  drawMetrics(context, palette, view)
  drawTowers(context, palette, view)
  drawGround(context, palette, view)
  for (const item of view.obstacles) {
    const x = toScreen(item.x)
    if (item.kind === 'gap' || x > view.width + 60) continue
    if (view.safe) drawResolved(context, palette, item, x)
    else if (item.kind === 'rack') drawRack(context, palette, item, x, view.time)
    else if (item.kind === 'bug') drawBug(context, palette, item, x, view.time)
    else drawPager(context, palette, item, x, view.time)
  }
  for (const approval of view.approvals) {
    if (approval.taken) continue
    const x = toScreen(approval.x)
    if (x > -20 && x < view.width + 20)
      drawCheck(context, x, GROUND - approval.height - 8 + Math.sin(view.time * 5 + approval.x) * 2.5, 9.5, palette.ok, palette.panel)
  }
  drawRunner(context, palette, view)
}

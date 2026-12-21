import { clamp, easeInOut, easeOut, lerp, noiseAt, progress, TAU } from '../engine/math'
import { drawMascot } from '../engine/mascot'
import { fade, mix } from '../engine/palette'

export interface Frame {
  width: number
  height: number
  time: number
}

const NIGHT = '#08080b'
const WARM = '#e58a63'
const PAPER = '#ecebe7'

export function drawStars(context: CanvasRenderingContext2D, { width, height, time }: Frame) {
  const centerX = width / 2
  const centerY = height * 0.42
  const gather = easeInOut(progress(time, 0, 2))
  const reach = Math.max(width, height)
  for (let index = 0; index < 170; index++) {
    const angle = noiseAt(index) * TAU + time * 0.08
    const far = (0.14 + noiseAt(index + 200) * 0.75) * reach
    const pulled = index % 3 === 0 ? lerp(far, 0, gather) : far * (1 + time * 0.03)
    const size = 0.7 + noiseAt(index + 400) * 1.9
    context.fillStyle = fade(index % 5 ? PAPER : WARM, clamp(time) * (0.35 + 0.6 * noiseAt(index + 600)))
    context.beginPath()
    context.arc(centerX + Math.cos(angle) * pulled, centerY + Math.sin(angle) * pulled * 0.7, size, 0, TAU)
    context.fill()
  }
  const arrival = easeOut(progress(time, 1.5, 2.4))
  if (!arrival) return
  const size = Math.min(width, height) * 0.2
  const halo = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, size * 2.4)
  halo.addColorStop(0, fade(WARM, 0.32 * arrival))
  halo.addColorStop(1, fade(WARM, 0))
  context.fillStyle = halo
  context.fillRect(centerX - size * 2.4, centerY - size * 2.4, size * 4.8, size * 4.8)
  context.save()
  context.globalAlpha = arrival
  const blink = time > 3 && time < 3.14 ? 1 : 0
  drawMascot(context, { x: centerX, y: centerY + size * 0.44, size: size * lerp(1.35, 1, arrival), ink: PAPER, fill: NIGHT, accent: WARM, legs: false, blink })
  context.restore()
}

export interface CorridorFrame extends Frame {
  darkness: number
}

export function drawCorridor(context: CanvasRenderingContext2D, { width, height, time, darkness }: CorridorFrame) {
  const vanishX = width / 2 + Math.sin(time * 0.35) * width * 0.02
  const vanishY = height * 0.47
  const focal = Math.max(width, height) * 0.5
  const spacing = 1.15
  const rows = 15
  const travel = time * 0.95
  const offset = travel % spacing
  const first = Math.floor(travel / spacing)
  const at = (x: number, y: number, z: number) => ({ x: vanishX + (x / z) * focal, y: vanishY + (y / z) * focal })
  const isOut = (row: number) => darkness > 0 && row >= rows - Math.floor(darkness * (rows + 1))

  for (let row = rows; row >= 0; row--) {
    const near = Math.max(0.28, (row + 1) * spacing - offset)
    const far = near + spacing * 0.93
    if (far <= 0.3) continue
    const out = isOut(row)
    const haze = clamp(1 - near / (rows * spacing))
    const wall = mix(NIGHT, out ? '#15100f' : '#3a322d', haze ** 1.4)
    for (const side of [-1, 1]) {
      const quad = [at(side, -1.1, near), at(side, -1.1, far), at(side, 0.95, far), at(side, 0.95, near)]
      context.beginPath()
      quad.forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)))
      context.closePath()
      context.fillStyle = wall
      context.fill()
      context.strokeStyle = fade('#000000', 0.7)
      context.lineWidth = 1.5
      context.stroke()
      if (haze < 0.04) continue
      for (let unit = 0; unit < 11; unit++) {
        for (let light = 0; light < 3; light++) {
          const seed = noiseAt((first + row) * 53 + unit * 11 + light * 3 + side)
          if (seed < 0.35) continue
          const z = lerp(near, far, 0.24 + light * 0.24)
          const point = at(side, -0.94 + unit * 0.17, z)
          const size = Math.min(7, (0.016 * focal) / z)
          const alive = Math.sin(time * (2 + seed * 9) + seed * 50) > -0.4
          const color = out ? '#ff5a3c' : seed > 0.9 ? WARM : '#7fe0aa'
          const strength = out ? (light === 0 && unit % 5 === 0 ? 0.75 : 0) : alive ? 0.95 : 0.25
          if (!strength) continue
          context.fillStyle = fade(color, strength * clamp(haze * 1.5))
          context.fillRect(point.x - size / 2, point.y - size / 2, size, size * 0.62)
        }
      }
    }
    if (!out) {
      const lamp = [at(-0.2, -1.1, near), at(-0.2, -1.1, far - 0.35), at(0.2, -1.1, far - 0.35), at(0.2, -1.1, near)]
      const shine = [at(-0.24, 0.95, near), at(-0.24, 0.95, far - 0.35), at(0.24, 0.95, far - 0.35), at(0.24, 0.95, near)]
      for (const [shape, alpha] of [[lamp, 0.95], [shine, 0.13]] as const) {
        context.beginPath()
        shape.forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)))
        context.closePath()
        context.fillStyle = fade('#fff0dc', alpha * haze)
        context.fill()
      }
    }
  }
  const glow = context.createRadialGradient(vanishX, vanishY, 0, vanishX, vanishY, focal * 0.7)
  glow.addColorStop(0, fade(darkness > 0 ? '#b4441f' : '#ffe2c4', darkness > 0 ? 0.24 * (1 - darkness * 0.5) : 0.34))
  glow.addColorStop(1, fade(WARM, 0))
  context.fillStyle = glow
  context.fillRect(0, 0, width, height)
}

export function drawClock(context: CanvasRenderingContext2D, { width, height, time }: Frame) {
  const radius = Math.max(width, height) * 0.62
  const centerX = width * 0.5
  const centerY = height * 0.5 + radius * 0.72
  context.save()
  context.translate(centerX, centerY)
  context.rotate(-0.06 + time * 0.012)
  const dial = context.createRadialGradient(0, -radius * 0.6, 0, 0, -radius * 0.6, radius)
  dial.addColorStop(0, '#2b221d')
  dial.addColorStop(1, NIGHT)
  context.fillStyle = dial
  context.beginPath()
  context.arc(0, 0, radius, 0, TAU)
  context.fill()
  for (let mark = 0; mark < 60; mark++) {
    const major = mark % 5 === 0
    context.save()
    context.rotate((mark / 60) * TAU)
    context.fillStyle = fade(PAPER, major ? 0.9 : 0.35)
    context.fillRect(major ? -4 : -1.5, -radius * 0.97, major ? 8 : 3, radius * (major ? 0.09 : 0.045))
    context.restore()
  }
  const step = Math.floor(time * 2)
  const settle = easeOut(clamp((time * 2 - step) * 4))
  const second = ((step - 1 + settle - 8) / 60) * TAU
  context.rotate(second)
  context.fillStyle = WARM
  context.fillRect(-3, -radius * 0.99, 6, radius)
  context.restore()
}

export function drawSpotlight(context: CanvasRenderingContext2D, { width, height, time }: Frame) {
  const sway = Math.sin(time * 0.6) * 0.05
  for (const side of [-1, 1]) {
    context.save()
    context.translate(width * (0.5 + side * 0.34), -height * 0.12)
    context.rotate(side * 0.42 + sway * side)
    const beam = context.createLinearGradient(0, 0, 0, height * 1.25)
    beam.addColorStop(0, fade('#ffd9b0', 0.42))
    beam.addColorStop(1, fade('#ffd9b0', 0))
    context.fillStyle = beam
    context.beginPath()
    context.moveTo(-18, 0)
    context.lineTo(18, 0)
    context.lineTo(height * 0.3, height * 1.3)
    context.lineTo(-height * 0.3, height * 1.3)
    context.closePath()
    context.fill()
    context.restore()
  }
  for (let index = 0; index < 50; index++) {
    const x = noiseAt(index) * width + Math.sin(time * 0.4 + index) * 30
    const y = (noiseAt(index + 70) * height + time * -14 * (0.5 + noiseAt(index + 20))) % height
    context.fillStyle = fade('#ffe8cc', 0.1 + 0.25 * noiseAt(index + 30))
    context.beginPath()
    context.arc(x, y < 0 ? y + height : y, 0.8 + noiseAt(index + 9) * 1.8, 0, TAU)
    context.fill()
  }
}

export interface FuseFrame extends Frame {
  burned: number
}

export function drawFuse(context: CanvasRenderingContext2D, { width, height, time, burned }: FuseFrame) {
  const at = (amount: number) => ({ x: lerp(width * 1.02, width * 0.08, amount), y: height * 0.74 + Math.sin(amount * 9) * height * 0.045 })
  context.lineWidth = 6
  context.lineCap = 'round'
  for (const [from, to, color] of [[0, burned, '#2b211c'], [burned, 1, '#b8a891']] as const) {
    context.strokeStyle = color
    context.beginPath()
    for (let step = 0; step <= 60; step++) {
      const point = at(lerp(from, to, step / 60))
      if (step) context.lineTo(point.x, point.y)
      else context.moveTo(point.x, point.y)
    }
    context.stroke()
  }
  const head = at(burned)
  const glow = context.createRadialGradient(head.x, head.y, 0, head.x, head.y, height * 0.5)
  glow.addColorStop(0, fade('#ffb070', 0.55))
  glow.addColorStop(0.2, fade(WARM, 0.2))
  glow.addColorStop(1, fade(WARM, 0))
  context.fillStyle = glow
  context.fillRect(0, 0, width, height)
  for (let index = 0; index < 34; index++) {
    const age = (time * 2.6 + noiseAt(index)) % 1
    const angle = noiseAt(index + Math.floor(time * 2.6 + noiseAt(index)) * 7) * TAU
    const reach = age * (30 + noiseAt(index + 5) * 70)
    context.strokeStyle = fade(index % 3 ? '#ffd9a8' : '#ffffff', 1 - age)
    context.lineWidth = 2
    context.beginPath()
    context.moveTo(head.x + Math.cos(angle) * reach, head.y + Math.sin(angle) * reach + age * age * 26)
    context.lineTo(head.x + Math.cos(angle) * (reach + 9), head.y + Math.sin(angle) * (reach + 9) + age * age * 26)
    context.stroke()
  }
}

export function drawEmbers(context: CanvasRenderingContext2D, { width, height, time }: Frame) {
  const arrival = easeOut(clamp(time / 1.4))
  const horizon = context.createRadialGradient(width / 2, height * 1.12, 0, width / 2, height * 1.12, Math.max(width * 0.62, height * 0.9))
  horizon.addColorStop(0, fade('#ff9a5c', 0.75 * arrival))
  horizon.addColorStop(0.35, fade('#b4441f', 0.5 * arrival))
  horizon.addColorStop(1, fade('#b4441f', 0))
  context.fillStyle = horizon
  context.fillRect(0, 0, width, height)
  const towers = Math.ceil(width / 54) + 1
  for (let index = 0; index < towers; index++) {
    const tall = height * (0.06 + noiseAt(index * 3.1) * 0.13)
    context.fillStyle = '#0a0809'
    context.fillRect(index * 54 - 6, height - tall, 44 + noiseAt(index) * 16, tall)
    if (Math.sin(time * 1.4 + index * 2) > 0.55) {
      context.fillStyle = fade('#ff5a3c', 0.9)
      context.fillRect(index * 54 + 14, height - tall + 8, 3, 3)
    }
  }
  for (let index = 0; index < 70; index++) {
    const speed = 24 + noiseAt(index) * 60
    const y = height - ((noiseAt(index + 40) * height + time * speed) % (height * 1.05))
    const x = noiseAt(index + 80) * width + Math.sin(time * 0.8 + index) * 26
    context.fillStyle = fade(index % 4 ? '#ffa869' : '#ffe0bd', arrival * clamp(y / height) * (0.3 + noiseAt(index + 3) * 0.7))
    context.beginPath()
    context.arc(x, y, 0.8 + noiseAt(index + 12) * 2, 0, TAU)
    context.fill()
  }
}

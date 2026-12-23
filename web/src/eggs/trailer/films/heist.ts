import { clamp, easeInOut, easeOut, lerp, noiseAt, overshoot, progress, TAU } from '../../engine/math'
import { fade } from '../../engine/palette'
import { drawActor, type Costume } from '../../engine/costume'
import type { Facts } from './facts'
import { boom, brass, riser, snap, stab, walkingBass } from './music'
import { disc, glow, rack, shape, sky, stars } from './paint'
import type { Cut, Shot, View } from './shot'
import type { FilmWords } from './words'

type Context = CanvasRenderingContext2D

const RED = '#ff3b2f'
const PANELS = ['#d9402b', '#e0a021', '#1f7f86', '#6a4b9a', '#2f6b45']
const COSTUMES: readonly Costume[] = ['tie', 'burglar', 'cap', 'headset', 'burglar']

function drawCity(context: Context, { width, height, time }: View) {
  sky(context, width, height, [[0, '#0a0f24'], [0.7, '#2c2350'], [1, '#7c3a4c']])
  stars(context, width, height * 0.5, time, 70)
  const ground = height * 0.84
  for (const layer of [0, 1]) {
    const step = width / (layer ? 11 : 17)
    for (let index = -1; index < 20; index++) {
      const tall = height * (0.12 + noiseAt(index + layer * 40) * (layer ? 0.24 : 0.36))
      const x = index * step - time * (layer ? 14 : 6)
      context.fillStyle = layer ? '#0b0a16' : '#191634'
      context.fillRect(x, ground - tall, step * 0.86, tall + height * 0.2)
      if (!layer) continue
      for (let window = 0; window < 14; window++) {
        if (noiseAt(index * 31 + window) < 0.62) continue
        context.fillStyle = '#e8b04b'
        context.fillRect(x + step * (0.14 + (window % 3) * 0.26), ground - tall + 14 + Math.floor(window / 3) * 20, step * 0.1, 7)
      }
    }
  }
  const x = width * 0.5
  const wide = Math.min(width * 0.36, height * 0.62)
  const tall = height * 0.42
  for (const side of [-1, 1]) {
    context.save()
    context.translate(x + side * wide * 0.4, ground - tall)
    context.rotate(Math.sin(time * 0.9 + side) * 0.55)
    shape(context, [[-4, 0], [4, 0], [height * 0.13, -height], [-height * 0.13, -height]], 'rgba(255,240,200,0.13)')
    context.restore()
  }
  context.fillStyle = '#05050a'
  context.fillRect(x - wide / 2, ground - tall, wide, tall + height * 0.2)
  for (let index = 0; index < 5; index++) rack(context, { x: x - wide * 0.44 + index * wide * 0.18, y: ground - tall * 0.84, width: wide * 0.15, height: tall * 0.7, time, body: '#141428', seed: index * 9 })
  context.fillStyle = '#05050a'
  context.fillRect(0, ground, width, height)
}

function drawBlueprint(context: Context, { width, height, time, length }: View) {
  context.fillStyle = '#123b73'
  context.fillRect(0, 0, width, height)
  context.save()
  context.translate(width / 2, height * 0.42)
  context.scale(1 + time * 0.025, 1 + time * 0.025)
  context.rotate(-0.03)
  context.lineWidth = 1
  context.strokeStyle = 'rgba(255,255,255,0.1)'
  context.beginPath()
  for (let line = -30; line <= 30; line++) {
    context.moveTo(line * 34, -height)
    context.lineTo(line * 34, height)
    context.moveTo(-width, line * 34)
    context.lineTo(width, line * 34)
  }
  context.stroke()
  const unit = Math.min(width / 16, height / 11.5)
  const drawn = easeInOut(progress(time, 0.1, 1.6))
  context.strokeStyle = '#e8f1ff'
  context.lineWidth = 3
  context.setLineDash([unit * 40 * drawn, unit * 60])
  context.strokeRect(-unit * 6, -unit * 3, unit * 12, unit * 6)
  for (const [fromX, fromY, toX, toY] of [[-2, -3, -2, 1], [2, -1, 2, 3], [2, -1, 4.5, -1], [-6, 0.6, -4, 0.6]]) {
    context.beginPath()
    context.moveTo(fromX * unit, fromY * unit)
    context.lineTo(toX * unit, toY * unit)
    context.stroke()
  }
  context.setLineDash([])
  context.lineWidth = 1.6
  for (let index = 0; index < 8; index++) {
    context.globalAlpha = clamp(drawn * 8 - index)
    context.strokeRect((-1.4 + (index % 4) * 0.8) * unit, (index < 4 ? -2.4 : 1.4) * unit, unit * 0.6, unit * 1.1)
  }
  context.globalAlpha = 1
  const route = [[-5, 2.3], [-3, 2.3], [-3, -2], [-0.5, 0.4], [1, 0.4], [1, -1.8], [5, -2], [5, 1.6]].map(([x, y]) => [x * unit, y * unit] as const)
  const reach = progress(time, 1.5, length - 0.6) * (route.length - 1)
  context.strokeStyle = '#ff7a5c'
  context.lineWidth = 5
  context.setLineDash([13, 9])
  context.beginPath()
  context.moveTo(...route[0])
  let head = route[0]
  for (let index = 1; index < route.length; index++) {
    const amount = clamp(reach - index + 1)
    if (!amount) break
    head = [lerp(route[index - 1][0], route[index][0], amount), lerp(route[index - 1][1], route[index][1], amount)]
    context.lineTo(...head)
  }
  context.stroke()
  context.setLineDash([])
  drawActor(context, { x: head[0], y: head[1] + 12, size: unit * 0.62, ink: '#0b1c38', fill: '#ffffff', accent: '#ff7a5c', stride: time * 14, costume: 'burglar', cloth: '#0b1c38' })
  const [endX, endY] = route[route.length - 1]
  const mark = overshoot(progress(time, 1, 1.4)) * unit * 0.45
  context.lineWidth = 9
  context.beginPath()
  context.moveTo(endX - mark, endY - mark)
  context.lineTo(endX + mark, endY + mark)
  context.moveTo(endX + mark, endY - mark)
  context.lineTo(endX - mark, endY + mark)
  context.stroke()
  context.restore()
}

const crewShot = (name: string, role: string, index: number): Shot => ({
  seconds: 1.75,
  caption: { title: name, intro: role, at: 'side' },
  play: (sound, at) => {
    stab(sound, at, [0, 3, 5, 7, 10][index % 5])
    boom(sound, at, 0.4)
  },
  draw: (context, { width, height, time }) => {
    const color = PANELS[index % PANELS.length]
    context.fillStyle = '#0b0a10'
    context.fillRect(0, 0, width, height)
    const slide = easeOut(progress(time, 0, 0.22))
    const lean = height * 0.22
    const left = lerp(width * 1.1, width * 0.36, slide) - time * 9
    shape(context, [[left + lean, 0], [width * 1.2, 0], [width * 1.2, height], [left - lean, height]], color)
    for (let line = 0; line < 9; line++) {
      context.fillStyle = 'rgba(255,255,255,0.09)'
      context.fillRect(left + noiseAt(line) * width * 0.6 - time * 260, height * noiseAt(line + 9), width * 0.24, 5)
    }
    const size = Math.min(height * 0.58, width * 0.34)
    const x = width * 0.7 + (1 - slide) * width * 0.4 + time * 7
    const settle = 1 - easeOut(progress(time, 0.1, 0.5))
    context.fillStyle = 'rgba(0,0,0,0.25)'
    context.beginPath()
    context.ellipse(x, height * 0.86, size * 0.52, size * 0.06, 0, 0, TAU)
    context.fill()
    drawActor(context, {
      x, y: height * 0.86, size, ink: '#17120f', fill: '#fdf6ea', accent: color, lean: -0.14 * settle, stretchX: 1 + settle * 0.2, stretchY: 1 - settle * 0.16,
      blink: time > 0.9 && time < 1.02 ? 1 : 0, glance: -0.8, costume: COSTUMES[index % COSTUMES.length], cloth: '#17120f',
    })
  },
})

function drawLasers(context: Context, { width, height, time, length }: View) {
  sky(context, width, height, [[0, '#050a14'], [1, '#0b2430']])
  const floor = height * 0.82
  for (let index = 0; index < 9; index++) {
    const wide = width / 9.5
    rack(context, { x: index * wide * 1.06, y: height * 0.24, width: wide * 0.92, height: floor - height * 0.24, time, body: '#0f2733', seed: index * 5 })
  }
  context.fillStyle = '#06131b'
  context.fillRect(0, floor, width, height)
  const drop = easeInOut(progress(time, 0.2, length - 1.3))
  const x = width / 2 + Math.sin(time * 1.6) * width * 0.018
  const y = lerp(-height * 0.08, floor - height * 0.09, drop)
  glow(context, x, y - height * 0.08, height * 0.42, '#8fe6ff', 0.2)
  context.globalCompositeOperation = 'lighter'
  for (let beam = 0; beam < 11; beam++) {
    const sway = Math.sin(time * (0.4 + noiseAt(beam) * 0.6) + beam * 2) * height * 0.07
    const from = height * (0.12 + noiseAt(beam + 3) * 0.68)
    const to = height * (0.12 + noiseAt(beam + 13) * 0.68)
    const nearX = Math.abs(lerp(from, to, 0.5) + sway - (y - height * 0.07)) < height * 0.1
    for (const [thick, alpha] of [[9, 0.12], [2, 0.95]]) {
      context.strokeStyle = fade(RED, nearX ? alpha * 0.25 : alpha)
      context.lineWidth = thick
      context.beginPath()
      context.moveTo(0, from + sway)
      context.lineTo(width, to - sway * 0.6)
      context.stroke()
    }
  }
  context.globalCompositeOperation = 'source-over'
  const size = height * 0.15
  context.strokeStyle = '#d8dde2'
  context.lineWidth = 2.5
  context.beginPath()
  context.moveTo(width / 2, -10)
  context.lineTo(x, y - size)
  context.stroke()
  drawActor(context, { x, y, size, ink: '#0a0f14', fill: '#fdf6ea', accent: '#ff7a5c', lean: Math.sin(time * 1.6) * 0.09, stride: Math.sin(time * 5) * 0.9, glance: Math.sin(time * 2.4), costume: 'burglar', cloth: '#1b2b33' })
  const sweat = progress(time, length - 1.7, length - 1.1)
  if (sweat > 0 && sweat < 1) disc(context, x + size * 0.4, y - size * 0.4 + sweat ** 2 * (floor - y + size * 0.4), 4, '#bfeaff')
}

function drawDial(context: Context, { width, height, time, length }: View) {
  sky(context, width, height, [[0, '#1c1f27'], [1, '#0a0b10']])
  const radius = Math.min(width, height) * 0.25
  const x = width / 2
  const y = height * 0.4
  glow(context, x, y, radius * 2, '#e0a021', 0.24)
  disc(context, x, y, radius * 1.2, '#2b2f3a')
  disc(context, x, y, radius, '#d7d2c6')
  disc(context, x, y, radius * 0.9, '#1a1c22')
  const turns = [0, 1.9, -2.6, 0.9]
  const step = clamp((time / (length - 0.6)) * 3, 0, 2.999)
  const index = Math.floor(step)
  const angle = lerp(turns[index], turns[index + 1], easeInOut(clamp((step - index) * 1.5)))
  context.save()
  context.translate(x, y)
  context.rotate(angle)
  for (let mark = 0; mark < 60; mark++) {
    context.save()
    context.rotate((mark / 60) * TAU)
    context.fillStyle = mark % 5 ? 'rgba(255,255,255,0.4)' : '#fdf6ea'
    context.fillRect(-1.5, -radius * 0.86, mark % 5 ? 2 : 4, radius * (mark % 5 ? 0.06 : 0.11))
    context.restore()
  }
  disc(context, 0, 0, radius * 0.5, '#343947')
  context.fillStyle = '#fdf6ea'
  for (const side of [-1, 1]) {
    context.beginPath()
    context.roundRect(side * radius * 0.16 - radius * 0.06, -radius * 0.24, radius * 0.12, radius * 0.48, radius * 0.03)
    context.fill()
    context.fillStyle = '#e0a021'
  }
  context.restore()
  shape(context, [[x - 12, y - radius * 1.17], [x + 12, y - radius * 1.17], [x, y - radius * 0.94]], RED)
}

const closeUp = (index: number): Shot => ({
  seconds: 0.42,
  play: (sound, at) => {
    boom(sound, at, 0.5)
    snap(sound, at)
  },
  draw: (context, view) => {
    const { width, height, time } = view
    if (index === 0) return drawDial(context, { ...view, time: time + 2.2, length: 3.4 })
    if (index === 1) return drawLasers(context, { ...view, time: time + 4, length: 5.2 })
    context.fillStyle = index === 2 ? '#fdf6ea' : '#b91f14'
    context.fillRect(0, 0, width, height)
    const eye = Math.min(width, height)
    for (const side of [-1, 1]) {
      context.fillStyle = side < 0 ? '#17120f' : '#d9402b'
      context.beginPath()
      context.roundRect(width / 2 + side * eye * 0.24 - eye * 0.1 + time * 40, height / 2 - eye * 0.27, eye * 0.2, eye * 0.54, eye * 0.07)
      context.fill()
    }
  },
})

function drawGetaway(context: Context, { width, height, time }: View) {
  sky(context, width, height, [[0, '#0b0a10'], [0.55, '#4a1610'], [1, '#d9402b']])
  for (let ray = 0; ray < 16; ray++) {
    const angle = (ray / 16) * TAU + time * 0.05
    shape(context, [[width / 2, height * 0.98], [width / 2 + Math.cos(angle) * width * 1.4, height * 0.98 + Math.sin(angle) * width * 1.4], [width / 2 + Math.cos(angle + 0.18) * width * 1.4, height * 0.98 + Math.sin(angle + 0.18) * width * 1.4]], 'rgba(255,190,90,0.07)')
  }
  const size = Math.min(height * 0.17, width * 0.1)
  for (let index = 0; index < 5; index++) {
    const walk = easeOut(clamp(time / 1.4))
    drawActor(context, {
      x: width / 2 + (index - 2) * size * 1.35, y: height * 0.95 + (1 - walk) * size * 1.6, size: size * (index === 2 ? 1.2 : 1), ink: '#0b0807', fill: '#1b1210', accent: PANELS[index], stride: time * 5 + index,
      costume: COSTUMES[index], cloth: '#0b0807',
    })
  }
}

export function heist(facts: Facts, { heist: words }: FilmWords): Cut {
  const crew = facts.voters.slice(0, 3)
  return {
    tint: '#e0a021',
    shots: [
      { seconds: 4, draw: drawCity, caption: { title: words.plan, at: 'top' }, play: (sound, at) => walkingBass(sound, at + 0.4, 3.4) },
      { seconds: 5.2, draw: drawBlueprint, caption: { intro: facts.moment, title: words.inAndOut(facts.window), at: 'low' }, play: (sound, at) => walkingBass(sound, at, 5) },
      crewShot(facts.admin, words.mastermind, 0),
      ...crew.map((voter, index) => crewShot(voter.name, voter.state === 'approved' ? words.roles[index] : words.unanswered, index + 1)),
      { seconds: 5.2, draw: drawLasers, caption: { intro: words.target, title: facts.system, at: 'low' }, play: (sound, at) => { walkingBass(sound, at, 3.2, 0.4); riser(sound, at + 3, 2.2) } },
      { seconds: 3.4, draw: drawDial, caption: { title: words.putBack(facts.rollback), at: 'low' }, play: (sound, at) => { for (let tick = 0; tick < 12; tick++) snap(sound, at + tick * 0.24, tick % 2 ? 0.3 : -0.3) } },
      ...[0, 1, 2, 3].map(closeUp),
      { seconds: 2, draw: () => undefined, caption: { title: words.whatCouldGoWrong }, play: (sound, at) => snap(sound, at + 1.5) },
      { seconds: 7, draw: drawGetaway, caption: { title: facts.name, intro: facts.when, look: 'poster', credits: words.credits(facts.admin) }, play: (sound, at) => { brass(sound, at, 55, 3); walkingBass(sound, at + 1.2, 5.4) } },
    ],
  }
}

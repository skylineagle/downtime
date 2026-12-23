import { clamp, easeIn, easeInOut, easeOut, lerp, noiseAt, progress, TAU } from '../../engine/math'
import { fade } from '../../engine/palette'
import { drawAltitude } from '../../nines/altitude'
import { drawActor } from '../../engine/costume'
import { isRightToLeft } from '../../engine/direction'
import type { Facts, Voter } from './facts'
import { boom, brass, engine, radio, riser, strings } from './music'
import { disc, glow, rack, shape, sky, stars } from './paint'
import type { Cut, View } from './shot'
import type { FilmWords } from './words'

type Context = CanvasRenderingContext2D

function drawRocket(context: Context, x: number, y: number, size: number, time: number, fire = 0) {
  context.save()
  context.translate(x, y)
  if (fire > 0) {
    glow(context, 0, size * 0.3, size * 1.5, '#ffb35c', 0.6 * fire)
    for (const [color, wide, long] of [['#ff6a2b', 0.2, 1], ['#ffc35c', 0.13, 0.7], ['#fff6d8', 0.07, 0.42]] as const) {
      const flicker = 1 + Math.sin(time * 60) * 0.09 + Math.sin(time * 37) * 0.07
      shape(context, [[-size * wide, 0], [size * wide, 0], [size * wide * 0.3, size * long * fire * flicker * 0.8], [0, size * long * fire * flicker], [-size * wide * 0.3, size * long * fire * flicker * 0.8]], color)
    }
  }
  for (const side of [-1, 1]) shape(context, [[side * size * 0.19, -size * 0.42], [side * size * 0.42, 0], [side * size * 0.19, -size * 0.03]], '#b4441f')
  rack(context, { x: -size * 0.2, y: -size * 1.42, width: size * 0.4, height: size * 1.42, time, body: '#e9e4d8', lights: ['#1f9a5f', '#b4441f'] })
  shape(context, [[-size * 0.2, -size * 1.41], [0, -size * 1.88], [size * 0.2, -size * 1.41]], '#b4441f')
  disc(context, 0, -size * 1.5, size * 0.075, '#1b1b19')
  context.fillStyle = '#f6f2ea'
  context.fillRect(-size * 0.03, -size * 1.535, size * 0.02, size * 0.07)
  context.fillStyle = '#e58a63'
  context.fillRect(size * 0.01, -size * 1.535, size * 0.02, size * 0.07)
  context.fillStyle = '#3b3833'
  context.fillRect(-size * 0.13, -size * 0.02, size * 0.26, size * 0.07)
  context.restore()
}

function drawSmoke(context: Context, x: number, y: number, size: number, time: number, amount: number) {
  for (let puff = 0; puff < 46; puff++) {
    const age = (time * 0.55 + noiseAt(puff)) % 1
    const side = puff % 2 ? 1 : -1
    disc(context, x + side * age * size * (0.5 + noiseAt(puff + 8) * 2.6), y - age * size * 0.42 * noiseAt(puff + 3), size * (0.12 + age * 0.42), fade(puff % 5 ? '#f1e6da' : '#ffb877', amount * 0.42 * (1 - age)))
  }
}

function drawPad(context: Context, view: View) {
  const { width, height, time } = view
  sky(context, width, height, [[0, '#1c2747'], [0.5, '#a4576a'], [0.8, '#f2b077'], [1, '#241822']])
  stars(context, width, height * 0.3, time, 40)
  const ground = height * 0.86
  const size = height * lerp(0.2, 0.24, time / view.length)
  const x = width * 0.5
  glow(context, x, ground, height * 0.8, '#ffd9a0', 0.34)
  for (const side of [-1, 1]) shape(context, [[x + side * width * 0.42, ground], [x + side * width * 0.42 + 9, ground], [x + side * size * 0.6, 0], [x - side * size * 0.4, 0]], 'rgba(255,240,210,0.11)')
  context.strokeStyle = '#20141c'
  context.lineWidth = 6
  context.beginPath()
  const tower = x - size * 0.95
  context.moveTo(tower, ground)
  context.lineTo(tower, ground - size * 2)
  context.moveTo(tower + size * 0.4, ground)
  context.lineTo(tower + size * 0.4, ground - size * 2)
  for (let level = 0; level < 9; level++) {
    context.moveTo(tower, ground - level * size * 0.22)
    context.lineTo(tower + size * 0.4, ground - (level + 1) * size * 0.22)
  }
  context.moveTo(tower + size * 0.4, ground - size * 1.2)
  context.lineTo(x - size * 0.2, ground - size * 1.2)
  context.stroke()
  drawRocket(context, x, ground, size, time)
  drawSmoke(context, x, ground, size, time, 0.35)
  context.fillStyle = '#1a1118'
  context.fillRect(0, ground, width, height)
  drawActor(context, { x: x + size * 1.5, y: ground + 4, size: size * 0.24, ink: '#140d13', fill: '#f6f2ea', accent: '#e58a63', glance: -1, costume: 'headset', cloth: '#140d13' })
}

const ANSWER_COLORS: Record<Voter['state'], string> = { approved: '#7fe0aa', pending: '#ffc35c', rejected: '#ff6a4d' }

const drawControl = (voters: Voter[], words: FilmWords['space']) => (context: Context, { width, height, time }: View) => {
  sky(context, width, height, [[0, '#08131c'], [1, '#04090d']])
  const wide = Math.min(width * 0.8, height * 1.15)
  const top = height * 0.13
  const tall = height * 0.45
  const left = width / 2 - wide / 2
  glow(context, width / 2, top + tall / 2, wide * 0.8, '#4fb6d8', 0.24)
  context.fillStyle = '#0b2a38'
  context.fillRect(left, top, wide, tall)
  const rows = voters.slice(0, 5)
  const mirrored = isRightToLeft()
  const near = left + wide * (mirrored ? 0.94 : 0.06)
  const far = left + wide * (mirrored ? 0.06 : 0.94)
  const line = tall / (rows.length + 0.6)
  const type = Math.min(line * 0.52, wide * 0.062)
  context.textBaseline = 'middle'
  rows.forEach((voter, index) => {
    const y = top + line * (index + 0.8)
    const color = ANSWER_COLORS[voter.state]
    context.font = `600 ${type}px "Assistant Variable", sans-serif`
    context.textAlign = mirrored ? 'right' : 'left'
    context.fillStyle = '#cfeaf5'
    context.fillText(voter.name, near, y, wide * 0.52)
    if (time < 0.6 + index * 0.5) return
    context.textAlign = mirrored ? 'left' : 'right'
    context.font = `800 ${type}px "Assistant Variable", sans-serif`
    context.fillStyle = voter.state === 'pending' && Math.sin(time * 9) < -0.2 ? fade(color, 0.4) : color
    context.fillText(words.answers[voter.state], far, y, wide * 0.32)
  })
  if (!rows.length) {
    context.font = `600 ${wide * 0.055}px "Assistant Variable", sans-serif`
    context.textAlign = 'center'
    context.fillStyle = fade('#ffc35c', 0.7 + Math.sin(time * 5) * 0.3)
    context.fillText(words.nobody, width / 2, top + tall / 2, wide * 0.9)
  }
  for (const row of [0, 1]) {
    const size = height * (row ? 0.17 : 0.12)
    const count = Math.ceil(width / (size * 1.7)) + 1
    for (let index = 0; index < count; index++) {
      const x = (index + (row ? 0 : 0.5)) * size * 1.7 + Math.sin(time * 0.7 + index) * 2
      const y = height * (row ? 1 : 0.83)
      drawActor(context, { x, y: y + Math.sin(time * 2 + index * 3) * 2, size, ink: '#2f5a6e', fill: row ? '#0c1f2b' : '#0a1822', accent: '#e58a63', legs: false, costume: 'headset', cloth: '#5b94ab' })
      context.fillStyle = '#04090d'
      context.fillRect(0, y - size * 0.24, width, size * 0.5)
    }
  }
}

function drawIgnition(context: Context, view: View) {
  const { width, height, time } = view
  sky(context, width, height, [[0, '#2a1a26'], [1, '#6b3324']])
  const fire = easeOut(progress(time, 2.1, 3))
  glow(context, width / 2, height * 0.66, height * 1.1, '#ffb35c', 0.2 + fire * 0.7)
  drawRocket(context, width / 2, height * 0.55, height * 0.95, time, fire)
  drawSmoke(context, width / 2, height * 0.98, height * 0.5, time, 0.25 + fire * 0.75)
  if (time >= 2.25) return
  const count = 3 - Math.floor(time / 0.75)
  const beat = (time % 0.75) / 0.75
  context.save()
  context.translate(width * 0.8, height * 0.4)
  context.scale(1 + (1 - easeOut(beat)) * 0.5, 1 + (1 - easeOut(beat)) * 0.5)
  context.font = `800 ${height * 0.34}px "Assistant Variable", sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = fade('#fff6e6', clamp(1.6 - beat * 1.4))
  context.fillText(String(Math.max(1, count)), 0, 0)
  context.restore()
}

function drawClimb(context: Context, view: View) {
  const { width, height, time, length } = view
  const rise = easeIn(time / length)
  drawAltitude(context, { width, height, level: rise * 62, rise: rise * 1700, time })
  const size = height * lerp(0.22, 0.17, rise)
  for (let puff = 0; puff < 30; puff++) {
    const age = (time * 1.6 + noiseAt(puff)) % 1
    disc(context, width / 2 + (noiseAt(puff + 4) - 0.5) * size * age * 1.5, height * 0.5 + age * height * 0.6, size * (0.07 + age * 0.3), fade('#fff3e6', 0.45 * (1 - age) * (1 - rise * 0.8)))
  }
  drawRocket(context, width / 2 + Math.sin(time * 43) * 3 * (1 - rise), height * 0.52, size, time, 1)
}

function drawOrbit(context: Context, { width, height, time }: View) {
  context.fillStyle = '#030409'
  context.fillRect(0, 0, width, height)
  stars(context, width, height, time)
  const radius = Math.max(width, height) * 1.1
  const y = height * 0.72 + radius
  glow(context, width / 2, y, radius * 1.09, '#6fb7ff', 0.9)
  disc(context, width / 2, y, radius, '#173a63')
  context.save()
  context.beginPath()
  context.arc(width / 2, y, radius, 0, TAU)
  context.clip()
  for (let patch = 0; patch < 60; patch++) {
    context.fillStyle = patch % 3 ? 'rgba(255,255,255,0.13)' : 'rgba(110,150,100,0.34)'
    context.beginPath()
    context.ellipse(((noiseAt(patch) * width * 1.6 + time * 16) % (width * 1.6)) - width * 0.3, height * (0.74 + noiseAt(patch + 9) * 0.3), width * 0.06 * (0.4 + noiseAt(patch + 5)), height * 0.012, 0, 0, TAU)
    context.fill()
  }
  context.restore()
  const drift = easeInOut(clamp(time / 5))
  const shipX = lerp(width * 0.26, width * 0.32, drift)
  const unit = Math.min(height, width * 1.1)
  context.save()
  context.translate(shipX, height * 0.46)
  context.rotate(1.15 + time * 0.02)
  drawRocket(context, 0, 0, unit * 0.19, time)
  context.restore()
  const x = lerp(width * 0.6, width * 0.7, drift)
  const bodyY = height * 0.4 + Math.sin(time) * 10
  context.strokeStyle = '#d8dde2'
  context.lineWidth = 2.5
  context.beginPath()
  context.moveTo(shipX, height * 0.43)
  context.bezierCurveTo(width * 0.44, height * 0.25, width * 0.5, height * 0.62, x, bodyY)
  context.stroke()
  const size = unit * 0.13
  context.save()
  context.translate(x, bodyY)
  context.rotate(-0.4 + time * 0.13)
  drawActor(context, { x: 0, y: size * 0.6, size, ink: '#1b1b19', fill: '#f6f2ea', accent: '#e58a63', stride: 0.8 + Math.sin(time) * 0.4, glance: -1, blink: time % 2.6 < 0.12 ? 1 : 0, costume: 'astronaut', cloth: '#f6f2ea' })
  context.restore()
}

function drawReturn(context: Context, { width, height, time }: View) {
  sky(context, width, height, [[0, '#05060c'], [0.6, '#152340'], [1, '#e58a63']])
  stars(context, width, height * 0.7, time)
  const fall = clamp(time / 7)
  const x = lerp(width * 0.92, width * 0.12, fall)
  const y = lerp(-height * 0.05, height * 0.8, fall ** 1.3)
  const tail = height * 0.75
  for (const [color, wide, long, alpha] of [['#ff8a3d', 16, 1, 0.55], ['#ffd08a', 10, 0.6, 0.7], ['#fff6d8', 6, 0.3, 0.9]] as const) {
    const trail = context.createLinearGradient(x, y, x + tail * long, y - tail * long * 0.53)
    trail.addColorStop(0, fade(color, alpha))
    trail.addColorStop(1, fade(color, 0))
    context.fillStyle = trail
    context.beginPath()
    context.moveTo(x - wide * 0.47, y - wide * 0.88)
    context.lineTo(x + tail * long, y - tail * long * 0.53)
    context.lineTo(x + wide * 0.47, y + wide * 0.88)
    context.closePath()
    context.fill()
    disc(context, x, y, wide, color)
  }
  glow(context, x, y, height * 0.16, '#ffd9a0', 0.8)
}

export function launch(facts: Facts, { space: words }: FilmWords): Cut {
  return {
    tint: '#6fb7ff',
    shots: [
      { seconds: 5, draw: drawPad, caption: { title: words.generation, at: 'top' }, play: (sound, at) => { strings(sound, at, 5, [0, 7, 12]); radio(sound, at + 3.6) } },
      { seconds: 5.2, draw: drawControl(facts.voters, words), play: (sound, at) => { strings(sound, at, 5.2, [-2, 5, 10, 14]); facts.voters.slice(0, 5).forEach((_, index) => radio(sound, at + 0.6 + index * 0.5)); riser(sound, at + 3.2, 2) } },
      { seconds: 3.4, draw: drawIgnition, shake: 0.5, play: (sound, at) => { for (const beat of [0, 0.75, 1.5]) boom(sound, at + beat, 0.7); engine(sound, at + 2.1, 3) } },
      { seconds: 5, draw: drawClimb, shake: 0.18, caption: { intro: facts.when, title: words.leave(facts.systems), at: 'low' }, play: (sound, at) => { engine(sound, at, 4.8); strings(sound, at, 5, [3, 10, 15, 19, 22], 0.13); brass(sound, at + 0.2, 65, 3) } },
      { seconds: 5.4, draw: drawOrbit, caption: { intro: words.wayBack, title: `${facts.rollback}.`, at: 'low' }, play: (sound, at) => { sound.tone({ frequency: 880, delay: at + 0.6, duration: 2.6, gain: 0.06, attack: 0.6 }); radio(sound, at + 2.5); strings(sound, at + 1.6, 3.8, [12, 19, 24], 0.05) } },
      { seconds: 1.8, draw: () => undefined, caption: { title: words.houston }, play: radio },
      { seconds: 7.4, draw: drawReturn, caption: { title: facts.name, intro: facts.when, look: 'poster', credits: words.credits(facts.admin, facts.systems) }, play: (sound, at) => { brass(sound, at, 55, 3.4); strings(sound, at + 0.6, 6.4, [0, 7, 12, 16, 19, 24], 0.12) } },
    ],
  }
}

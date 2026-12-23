import { clamp, easeInOut, easeOut, lerp, noiseAt, overshoot, progress, TAU } from '../../engine/math'
import { fade } from '../../engine/palette'
import { drawActor } from '../../engine/costume'
import { boom, brass, snap, twang, whistle } from './music'
import { disc, glow, shape, sky } from './paint'
import type { Facts } from './facts'
import type { Cut, View } from './shot'
import type { FilmWords } from './words'

type Context = CanvasRenderingContext2D

const HERO = '#c8642f'
const RIVAL = '#8d1f16'

function drawDesert(context: Context, { width, height, time }: View, dusk = 0) {
  sky(context, width, height, dusk ? [[0, '#2a1530'], [0.5, '#a83a2a'], [0.78, '#f08a3c'], [1, '#3b140f']] : [[0, '#e88f3e'], [0.55, '#f7c56d'], [0.78, '#fbe3a6'], [1, '#c07a3b']])
  const ground = height * 0.76
  const sun = Math.min(width, height) * 0.26
  glow(context, width / 2, ground - sun * 0.5, sun * 2.6, '#fff0b8', 0.6)
  disc(context, width / 2, ground - sun * 0.5, sun, dusk ? '#d2552a' : '#fff3cc')
  for (const [at, wide, tall] of [[0.06, 0.13, 0.27], [0.17, 0.06, 0.16], [0.8, 0.07, 0.2], [0.9, 0.15, 0.31]]) {
    const left = width * at - time * 5
    context.fillStyle = dusk ? '#4a1a18' : '#b3622f'
    context.fillRect(left, ground - height * tall, width * wide, height * tall)
    context.fillRect(left - width * 0.012, ground - height * tall * 0.4, width * (wide + 0.024), height * tall * 0.4)
    for (let row = 0; row < 6; row++) {
      context.fillStyle = 'rgba(60,20,10,0.24)'
      context.fillRect(left + width * 0.008, ground - height * tall * (0.93 - row * 0.15), width * (wide - 0.016), height * 0.012)
      context.fillStyle = Math.sin(time * 4 + row * 3 + at * 50) > 0 ? '#ffe9a8' : '#8d3f1e'
      context.fillRect(left + width * (wide - 0.018), ground - height * tall * (0.93 - row * 0.15), 5, 4)
    }
  }
  context.fillStyle = dusk ? '#2a0f0d' : '#a9602c'
  context.fillRect(0, ground, width, height)
  context.fillStyle = 'rgba(70,25,10,0.18)'
  for (let line = 0; line < 26; line++) context.fillRect(noiseAt(line) * width, ground + 8 + noiseAt(line + 30) * height * 0.22, width * (0.02 + noiseAt(line + 60) * 0.07), 3)
  return ground
}

function drawTumbleweed(context: Context, x: number, y: number, radius: number, angle: number) {
  context.save()
  context.translate(x, y - radius - Math.abs(Math.sin(angle * 0.5)) * radius)
  context.rotate(angle)
  context.lineWidth = radius * 0.09
  for (let loop = 0; loop < 9; loop++) {
    context.strokeStyle = ['#6b3a18', '#8d4e22', '#4a6f8a', '#b4441f'][loop % 4]
    context.beginPath()
    context.ellipse(0, 0, radius * (0.5 + noiseAt(loop) * 0.5), radius * (0.35 + noiseAt(loop + 7) * 0.5), loop * 0.7, 0, TAU)
    context.stroke()
  }
  context.fillStyle = '#d8dde2'
  context.fillRect(radius * 0.7, -radius * 0.14, radius * 0.4, radius * 0.26)
  context.restore()
}

function drawTown(context: Context, view: View) {
  const { width, height, time } = view
  const ground = drawDesert(context, view)
  drawTumbleweed(context, lerp(width * 1.1, -width * 0.12, time / view.length), ground + height * 0.1, height * 0.06, -time * 5)
}

function drawRide(context: Context, { width, height, time, length }: View) {
  sky(context, width, height, [[0, '#6e2a18'], [0.5, '#c9582a'], [0.84, '#f3a64f'], [1, '#2a0f0d']])
  const ground = height * 0.8
  const sun = Math.min(height * 0.34, width * 0.44)
  glow(context, width / 2, ground - sun * 0.5, sun * 2.4, '#ffd58a', 0.5)
  disc(context, width / 2, ground - sun * 0.5, sun, '#ffe2a0')
  context.fillStyle = '#2a0f0d'
  context.fillRect(0, ground, width, height)
  const size = Math.min(height * 0.27, width * 0.3)
  const x = width / 2 + lerp(-1, 0.25, time / length) * Math.min(width * 0.4, height * 0.7)
  for (let puff = 0; puff < 12; puff++) {
    const age = (time * 0.9 + noiseAt(puff)) % 1
    disc(context, x - size * (0.2 + age * 1.3), ground - age * size * 0.22 * noiseAt(puff + 4), size * (0.03 + age * 0.09), fade('#5a2413', 0.5 * (1 - age)))
  }
  drawActor(context, { x, y: ground + 3, size, ink: '#1a0907', fill: '#3a1810', accent: HERO, glance: 1, stride: time * 5.4, costume: 'cowboy', cloth: '#1a0907' })
}

function drawStandoff(context: Context, view: View) {
  const { width, height, time } = view
  const ground = drawDesert(context, view)
  const size = height * 0.2
  const step = easeOut(clamp(time / 0.9))
  for (const side of [-1, 1]) {
    const x = width / 2 + side * lerp(width * 0.5, width * 0.31, step)
    shape(context, [[x - size * 0.4, ground + height * 0.1], [x + size * 0.4, ground + height * 0.1], [x + size * 0.4 + side * size * 2, ground + height * 0.22], [x - size * 0.4 + side * size * 2, ground + height * 0.22]], 'rgba(50,15,5,0.3)')
    drawActor(context, {
      x, y: ground + height * 0.1, size, ink: '#24130b', fill: side < 0 ? '#fdf1da' : '#3a2620', accent: side < 0 ? HERO : '#ff5a3c', glance: -side, stride: step < 1 ? time * 9 : 0,
      costume: side < 0 ? 'cowboy' : 'bandit', cloth: side < 0 ? '#7a4320' : RIVAL,
    })
  }
}

function drawEyes(context: Context, { width, height, time, length }: View) {
  const squeeze = easeInOut(time / length)
  const face = Math.min(height, width * 1.2)
  const bands: readonly (readonly [number, string, string, string, number])[] = [[0, '#fdf1da', '#24130b', HERO, 1], [1, '#4a2e26', '#ffe3c0', '#ff5a3c', -1]]
  context.fillStyle = '#0d0605'
  context.fillRect(0, 0, width, height)
  for (const [row, skin, first, second, facing] of bands) {
    const middle = height * (0.25 + row * 0.5)
    const tall = height * lerp(0.15, 0.11, squeeze)
    context.save()
    context.beginPath()
    context.rect(0, middle - tall, width, tall * 2)
    context.clip()
    context.fillStyle = skin
    context.fillRect(0, 0, width, height)
    const x = width / 2 + facing * time * 16
    const narrow = lerp(1, 0.44, squeeze)
    for (const side of [-1, 1]) {
      context.fillStyle = side < 0 ? first : second
      context.beginPath()
      context.roundRect(x + side * face * 0.2 - face * 0.05 + facing * face * 0.025, middle - face * 0.12 * narrow, face * 0.1, face * 0.24 * narrow, face * 0.03)
      context.fill()
    }
    shape(context, [[0, middle - tall], [width, middle - tall], [width, middle - tall * lerp(0.95, 0.52, squeeze)], [width / 2, middle - tall * lerp(0.86, 0.38, squeeze)], [0, middle - tall * lerp(0.95, 0.52, squeeze)]], row ? '#160806' : '#7a4320')
    if (!row) disc(context, x - face * 0.38, middle - tall * 0.3 + (time * 26) % (tall * 1.4), 6, '#bfeaff')
    context.restore()
  }
}

function drawStamp(context: Context, x: number, y: number, size: number, color: string) {
  context.save()
  context.translate(x, y)
  context.fillStyle = '#5b2f18'
  context.beginPath()
  context.arc(0, -size * 1.05, size * 0.3, 0, TAU)
  context.roundRect(-size * 0.14, -size * 0.95, size * 0.28, size * 0.62, size * 0.08)
  context.fill()
  context.fillStyle = '#3a1c0f'
  context.beginPath()
  context.roundRect(-size * 0.62, -size * 0.42, size * 1.24, size * 0.3, size * 0.07)
  context.fill()
  context.fillStyle = color
  context.fillRect(-size * 0.58, -size * 0.13, size * 1.16, size * 0.12)
  context.restore()
}

function drawHolster(context: Context, { width, height, time, length }: View) {
  sky(context, width, height, [[0, '#f0a650'], [1, '#fbe3a6']])
  const size = Math.min(height * 0.42, width * 0.3)
  const x = width / 2
  const y = height * 0.74
  context.fillStyle = '#24130b'
  context.fillRect(0, y - size * 0.42, width, size * 0.3)
  context.fillStyle = '#e0a021'
  context.fillRect(x - size * 1.3, y - size * 0.5, size * 0.42, size * 0.46)
  drawStamp(context, x, y - size * 0.1, size, '#1f7a4d')
  context.fillStyle = '#7a4320'
  context.beginPath()
  context.roundRect(x - size * 0.75, y - size * 0.4, size * 1.5, size * 0.95, [size * 0.1, size * 0.1, size * 0.4, size * 0.4])
  context.fill()
  context.strokeStyle = '#e7b877'
  context.lineWidth = 3
  context.setLineDash([9, 7])
  context.stroke()
  context.setLineDash([])
  const reach = easeInOut(progress(time, 0.2, length)) * size * 0.2
  const twitch = Math.sin(time * 34) * size * 0.012 * progress(time, length * 0.5, length)
  const palmX = x + size * 0.92 - reach
  const palmY = y - size * 1.12
  context.lineCap = 'round'
  for (const [color, extra] of [['#24130b', size * 0.07], ['#fdf1da', 0]] as const) {
    context.strokeStyle = context.fillStyle = color
    context.lineWidth = size * 0.34 + extra
    context.beginPath()
    context.moveTo(width + size, palmY - size * 0.5)
    context.lineTo(palmX + size * 0.2, palmY - size * 0.04)
    context.stroke()
    disc(context, palmX, palmY, size * 0.27 + extra / 2, color)
    context.lineWidth = size * 0.13 + extra
    for (let finger = 0; finger < 4; finger++) {
      const angle = Math.PI * (0.94 - finger * 0.15) + twitch / size * (finger + 1) * 3
      context.beginPath()
      context.moveTo(palmX + Math.cos(angle) * size * 0.2, palmY + Math.sin(angle) * size * 0.2)
      context.lineTo(palmX + Math.cos(angle) * size * 0.5, palmY + Math.sin(angle) * size * 0.5)
      context.stroke()
    }
  }
}

const drawShot = ({ approved, declined }: FilmWords['western']) => (context: Context, { width, height, time }: View) => {
  context.fillStyle = time < 0.12 ? '#ffffff' : '#fdf1da'
  context.fillRect(0, 0, width, height)
  const size = Math.min(width * 0.3, height * 0.4)
  for (const [side, word, color] of [[-1, approved, '#1f7a4d'], [1, declined, '#b4281f']] as const) {
    const slam = overshoot(progress(time, 0.05 + (side > 0 ? 0.32 : 0), 0.24 + (side > 0 ? 0.32 : 0)))
    if (slam <= 0) continue
    context.save()
    context.translate(width / 2 + side * size * 0.52, height / 2 + side * size * 0.18)
    context.rotate(side * 0.13)
    context.scale(lerp(2.4, 1, slam), lerp(2.4, 1, slam))
    context.globalAlpha = clamp(slam * 1.4)
    context.strokeStyle = context.fillStyle = color
    context.lineWidth = size * 0.045
    context.beginPath()
    context.roundRect(-size * 0.72, -size * 0.23, size * 1.44, size * 0.46, size * 0.05)
    context.stroke()
    context.font = `800 ${size * 0.27}px "Assistant Variable", sans-serif`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(word, 0, size * 0.02, size * 1.3)
    context.restore()
  }
}

function drawSunset(context: Context, view: View) {
  const { width, height, time } = view
  const ground = drawDesert(context, view, 1)
  const size = height * lerp(0.15, 0.09, clamp(time / 7))
  drawActor(context, { x: width / 2, y: ground + height * 0.12, size, ink: '#120606', fill: '#1c0a08', accent: '#5a1c12', stride: time * 5, costume: 'cowboy', cloth: '#120606' })
}

export function duel(facts: Facts, { western: words }: FilmWords): Cut {
  const rival = facts.voters.find((voter) => voter.state === 'rejected')
  return {
    tint: '#f0a650',
    shots: [
      { seconds: 4.6, draw: drawTown, caption: { title: words.town, at: 'top' }, play: (sound, at) => { whistle(sound, at + 0.4); sound.noise({ filter: 'bandpass', frequency: 420, slideTo: 800, delay: at, duration: 4.4, gain: 0.12, attack: 1.4 }) } },
      { seconds: 3.6, draw: drawRide, caption: { intro: facts.admin, title: words.wanted(facts.moment), at: 'top' }, play: (sound, at) => { for (const step of [0.3, 1, 1.7, 2.4, 3.1]) { boom(sound, at + step, 0.3); sound.tone({ frequency: 3100, delay: at + step + 0.06, duration: 0.16, gain: 0.07 }) } twang(sound, at) } },
      { seconds: 3.8, draw: drawStandoff, caption: { intro: rival?.name, title: words.saidNo, at: 'top' }, play: (sound, at) => { twang(sound, at, 0); twang(sound, at + 0.3, 3); twang(sound, at + 0.6, -2); whistle(sound, at + 1) } },
      { seconds: 4.4, draw: drawEyes, caption: rival?.reason ? { title: `“${rival.reason}”`, look: 'quote' } : undefined, play: (sound, at) => { for (let tick = 0; tick < 9; tick++) snap(sound, at + tick * 0.48, tick % 2 ? 0.5 : -0.5) } },
      { seconds: 2.4, draw: drawHolster, play: (sound, at) => { for (let beat = 0; beat < 12; beat++) sound.tone({ frequency: 62, delay: at + 2.3 * (1 - (1 - beat / 12) ** 1.6), duration: 0.12, gain: 0.6 }) } },
      { seconds: 1.5, draw: drawShot(words), shake: 1, play: (sound, at) => { boom(sound, at + 0.05, 1); boom(sound, at + 0.37, 1) } },
      { seconds: 1.4, draw: () => undefined },
      { seconds: 7.4, draw: drawSunset, caption: { title: facts.name, intro: facts.when, look: 'poster', credits: words.credits(facts.admin, rival?.name ?? '') }, play: (sound, at) => { brass(sound, at, 55, 2.4); whistle(sound, at + 1.4); twang(sound, at + 5, 0) } },
    ],
  }
}

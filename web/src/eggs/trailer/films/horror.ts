import { clamp, easeInOut, easeOut, lerp, noiseAt, progress, TAU } from '../../engine/math'
import { fade } from '../../engine/palette'
import { drawCorridor } from '../backdrops'
import { drawActor } from '../../engine/costume'
import { boom, brass, drone, heartbeat, musicBox, scream } from './music'
import { disc, glow, rack, shape, sky } from './paint'
import type { Facts } from './facts'
import type { Cut, Shot, View } from './shot'
import type { FilmWords } from './words'

type Context = CanvasRenderingContext2D

function drawBuilding(context: Context, { width, height, time }: View) {
  const bolt = (time > 1.4 && time < 1.5) || (time > 1.62 && time < 1.76) ? 1 : 0
  sky(context, width, height, bolt ? [[0, '#8fa0b8'], [1, '#46546a']] : [[0, '#05070d'], [1, '#1a2433']])
  disc(context, width * 0.76, height * 0.26, height * 0.1, bolt ? '#dfe8f4' : '#8c97a5')
  for (let cloud = 0; cloud < 7; cloud++) {
    context.fillStyle = 'rgba(5,7,13,0.62)'
    context.beginPath()
    context.ellipse(((noiseAt(cloud) * width * 1.6 + time * 22) % (width * 1.6)) - width * 0.3, height * (0.12 + noiseAt(cloud + 5) * 0.3), width * 0.17, height * 0.045, 0, 0, TAU)
    context.fill()
  }
  const zoom = 1 + time * 0.035
  context.save()
  context.translate(width / 2, height * 0.8)
  context.scale(zoom, zoom)
  const wide = Math.min(width * 0.44, height * 0.8)
  const tall = height * 0.4
  context.fillStyle = '#020307'
  shape(context, [[-width, height * 0.05], [-wide * 0.8, 0], [wide * 0.8, 0], [width, height * 0.05], [width, height], [-width, height]], '#020307')
  context.fillRect(-wide / 2, -tall, wide, tall + 4)
  context.fillRect(-wide * 0.3, -tall * 1.22, wide * 0.13, tall)
  context.fillRect(wide * 0.12, -tall * 1.5, 5, tall)
  for (let row = 0; row < 3; row++) for (let column = 0; column < 7; column++) {
    const lit = row === 1 && column === 4
    context.fillStyle = lit ? (Math.sin(time * 31) > -0.7 ? '#ffc46b' : '#5c4120') : '#0b111b'
    context.fillRect(-wide * 0.42 + column * wide * 0.125, -tall * 0.84 + row * tall * 0.27, wide * 0.08, tall * 0.15)
    if (!lit) continue
    glow(context, -wide * 0.38 + column * wide * 0.125, -tall * 0.76 + row * tall * 0.27, height * 0.16, '#ffc46b', 0.4)
    const shadow = progress(time, 2.4, 2.8)
    context.fillStyle = fade('#020307', shadow)
    context.fillRect(-wide * 0.4 + column * wide * 0.125, -tall * 0.8 + row * tall * 0.27, wide * 0.04, tall * 0.12)
  }
  context.restore()
  context.strokeStyle = 'rgba(170,190,215,0.26)'
  context.lineWidth = 1.2
  context.beginPath()
  for (let drop = 0; drop < 150; drop++) {
    const x = noiseAt(drop) * width * 1.1
    const y = (noiseAt(drop + 200) * height + time * height * 1.9) % (height * 1.1)
    context.moveTo(x, y)
    context.lineTo(x - 7, y + 26)
  }
  context.stroke()
}

const drawPhone = (caller: string, missedCalls: FilmWords['horror']['missedCalls']) => (context: Context, { width, height, time }: View) => {
  sky(context, width, height, [[0, '#040507'], [1, '#0c0f15']])
  const calls = Math.min(3, 1 + Math.floor(time / 1.15))
  const buzzing = (time % 1.15) < 0.62
  const x = width / 2 + (buzzing ? Math.sin(time * 90) * 4 : 0)
  const y = height * 0.44
  const size = Math.min(height * 0.5, width * 0.62)
  glow(context, x, y, size * 1.4, '#9cc4ff', buzzing ? 0.3 : 0.12)
  context.save()
  context.translate(x, y)
  context.rotate(-0.12 + (buzzing ? Math.sin(time * 80) * 0.012 : 0))
  context.fillStyle = '#1a1d24'
  context.beginPath()
  context.roundRect(-size * 0.62, -size * 0.36, size * 1.24, size * 0.72, size * 0.08)
  context.fill()
  context.fillStyle = buzzing ? '#c5dcff' : '#64748d'
  context.beginPath()
  context.roundRect(-size * 0.53, -size * 0.27, size * 1.06, size * 0.44, size * 0.03)
  context.fill()
  context.fillStyle = '#10141c'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = `700 ${size * 0.105}px "Assistant Variable", sans-serif`
  context.fillText(missedCalls(calls), 0, -size * 0.12, size)
  context.font = `500 ${size * 0.075}px "Assistant Variable", sans-serif`
  context.fillText(caller, 0, size * 0.04, size)
  for (const button of [-1, 0, 1]) disc(context, button * size * 0.18, size * 0.265, size * 0.035, '#39404d')
  context.restore()
}

const drawWatchers = (count: number) => (context: Context, { width, height, time, length }: View) => {
  context.fillStyle = '#030305'
  context.fillRect(0, 0, width, height)
  const total = 26
  for (let index = 0; index < total; index++) {
    const own = index < count
    const opens = own ? 0.35 + index * 0.42 : 0.35 + count * 0.42 + (index / total) * (length - count * 0.42 - 1.3)
    if (time < opens) continue
    const open = easeOut(progress(time, opens, opens + 0.14))
    const x = own ? width / 2 + (index - (count - 1) / 2) * Math.min(width / (count + 1), height * 0.3) : noiseAt(index * 3) * width
    const y = own ? height * 0.36 : height * (0.1 + noiseAt(index * 7) * 0.5)
    const size = height * (own ? 0.052 : 0.014 + noiseAt(index) * 0.03)
    const blink = Math.sin(time * 1.3 + index * 5) > 0.97 ? 0.1 : 1
    for (const side of [-1, 1]) {
      context.fillStyle = side > 0 ? '#ff6a45' : '#e9e6de'
      context.beginPath()
      context.roundRect(x + side * size * 0.6 - size * 0.24, y - size * open * blink, size * 0.48, size * 2 * open * blink, size * 0.2)
      context.fill()
    }
  }
}

function drawSearch(context: Context, { width, height, time, length }: View) {
  context.fillStyle = '#050507'
  context.fillRect(0, 0, width, height)
  const walk = progress(time, 0, length - 1.2)
  const x = lerp(width * 0.12, width * 0.46, walk)
  const floor = height * 0.8
  const size = height * 0.17
  const turn = easeInOut(progress(time, length - 1.5, length - 1))
  context.save()
  const beam = new Path2D()
  const aim = lerp(0.03, -0.16, turn) + Math.sin(time * 1.7) * 0.03
  const lampX = x + size * 0.5
  const lampY = floor - size * 0.6
  const far = width * 1.1
  beam.moveTo(lampX, lampY)
  beam.lineTo(lampX + far, lampY + Math.tan(aim - 0.24) * far)
  beam.lineTo(lampX + far, lampY + Math.tan(aim + 0.24) * far)
  beam.closePath()
  context.clip(beam)
  for (let index = 0; index < 8; index++) rack(context, { x: index * width * 0.135, y: height * 0.2, width: width * 0.12, height: floor - height * 0.2, time: 1, body: '#2c2926', seed: index * 7, lights: ['#6d4a3a', '#6d4a3a'] })
  context.fillStyle = '#211d1a'
  context.fillRect(0, floor, width, height)
  const thing = progress(time, length - 1.3, length - 0.9)
  if (thing > 0) drawActor(context, { x: width * 0.83, y: floor, size: height * 0.42, ink: '#000000', fill: '#060606', accent: '#ff3a20', stretchY: 1.35, glance: -1 })
  context.restore()
  glow(context, lampX, lampY, height * 0.32, '#ffdca0', 0.38)
  drawActor(context, { x, y: floor, size, ink: '#0c0a09', fill: '#cfc6b6', accent: '#d2683f', stride: walk < 1 ? time * 7 : 0, glance: 1, stretchX: 1 - turn * 0.05 })
}

function drawFace(context: Context, { width, height, time, calm }: View) {
  const shake = () => (calm ? 0 : (Math.random() - 0.5) * 26)
  context.fillStyle = '#8d130b'
  context.fillRect(0, 0, width, height)
  const size = Math.min(width * 1.3, height) * (calm ? 1.1 : lerp(0.85, 1.4, easeOut(clamp(time / 0.6))))
  const x = width / 2 + shake()
  const y = height / 2 + shake()
  context.fillStyle = '#050304'
  context.beginPath()
  context.roundRect(x - size / 2, y - size * 0.44, size, size * 0.88, size * 0.16)
  context.fill()
  for (const side of [-1, 1]) {
    context.fillStyle = side > 0 ? '#ff3a20' : '#fbf6ec'
    context.beginPath()
    context.roundRect(x + side * size * 0.16 - size * 0.075, y - size * 0.27, size * 0.15, size * 0.38, size * 0.05)
    context.fill()
  }
  context.fillStyle = '#fbf6ec'
  for (let tooth = -4; tooth <= 4; tooth++) shape(context, [[x + tooth * size * 0.07 - size * 0.035, y + size * 0.2], [x + tooth * size * 0.07 + size * 0.035, y + size * 0.2], [x + tooth * size * 0.07, y + size * 0.31]], '#fbf6ec')
}

function drawAftermath(context: Context, { width, height, time }: View) {
  sky(context, width, height, [[0, '#050304'], [0.7, '#22080a'], [1, '#5c0f0c']])
  for (let index = 0; index < 9; index++) {
    context.fillStyle = 'rgba(140,40,30,0.07)'
    context.beginPath()
    context.ellipse(((noiseAt(index) * width * 1.5 + time * (12 + index * 4)) % (width * 1.5)) - width * 0.25, height * (0.8 + noiseAt(index + 4) * 0.16), width * 0.3, height * 0.06, 0, 0, TAU)
    context.fill()
  }
  const peek = easeOut(progress(time, 4.3, 4.8)) * (1 - easeOut(progress(time, 5.7, 5.9)))
  drawActor(context, { x: width * 0.14, y: height * 1.16 - peek * height * 0.15, size: height * 0.2, ink: '#000000', fill: '#0a0404', accent: '#ff3a20', glance: 1, blink: time > 5.2 && time < 5.32 ? 1 : 0 })
}

export function horror(facts: Facts, { horror: words }: FilmWords): Cut {
  const corridor: Shot = {
    seconds: 5.4,
    caption: { intro: words.onlyFor, title: `${facts.window}.`, at: 'low' },
    play: (sound, at) => { drone(sound, at, 5.4); for (let row = 0; row < 7; row++) boom(sound, at + 2.1 + row * 0.4, 0.4) },
    draw: (context, view) => drawCorridor(context, { ...view, time: view.calm ? 1 : view.time, darkness: progress(view.time, 2, 5) }),
  }
  const awake = facts.voters.length
  return {
    tint: '#ff3a20',
    shots: [
      { seconds: 4.4, draw: drawBuilding, caption: { intro: facts.moment, title: words.alone, at: 'low' }, play: (sound, at) => { sound.noise({ frequency: 900, duration: 4.4, delay: at, gain: 0.12, attack: 0.4 }); boom(sound, at + 1.7, 0.9); musicBox(sound, at + 1.9, 5) } },
      corridor,
      { seconds: 3.7, draw: drawPhone(facts.admin, words.missedCalls), caption: { title: words.dontPickUp, at: 'low' }, play: (sound, at) => { for (const ring of [0, 1.15, 2.3]) sound.tone({ frequency: 118, delay: at + ring, duration: 0.6, wave: 'square', gain: 0.2, attack: 0.02 }) } },
      { seconds: 5, draw: drawWatchers(Math.min(awake, 5)), caption: { title: words.witnesses(awake), at: 'low' }, play: (sound, at) => { drone(sound, at, 5); heartbeat(sound, at, 6, 0.8) } },
      { seconds: 5, draw: drawSearch, caption: { intro: words.whatever, title: words.dontRestart(facts.system), at: 'top' }, play: (sound, at) => { heartbeat(sound, at, 8, 0.58); musicBox(sound, at + 0.3, 6, 1.4) } },
      { seconds: 1.7, draw: () => undefined },
      { seconds: 0.75, draw: drawFace, play: scream },
      { seconds: 7.5, draw: drawAftermath, caption: { title: facts.name, intro: facts.when, look: 'poster', credits: words.credits(facts.admin) }, play: (sound, at) => { brass(sound, at + 0.1, 41, 3.4); musicBox(sound, at + 2.2, 8, 1.2) } },
    ],
  }
}

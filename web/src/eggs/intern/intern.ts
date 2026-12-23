import { prefersReducedMotion } from '@/lib/motion'
import { drawActor } from '../engine/costume'
import { ledgeBoxes, type Ledge } from '../engine/ledges'
import { approach, between, clamp, pick } from '../engine/math'
import { pagePalette } from '../engine/palette'
import type { Scene } from '../engine/scene'
import { Soundboard } from '../engine/soundboard'
import type { InternWords } from './words'

type Mood = 'walking' | 'standing' | 'sitting' | 'sleeping' | 'flying' | 'held'

const SIZE = 34
const GRAVITY = 1700
const WALK = 58
const GRAB = 34
const TAP_MS = 220
const TALK_SECONDS = 3.2
const HARD_LANDING = 900
const NEXT: Record<Mood, readonly Mood[]> = {
  walking: ['walking', 'standing', 'sitting'], standing: ['walking', 'walking', 'sitting'], sitting: ['walking', 'sleeping', 'standing'], sleeping: ['standing'], flying: ['standing'], held: ['flying'],
}
const CALM_NEXT: Record<Mood, readonly Mood[]> = {
  walking: ['standing'], standing: ['sitting'], sitting: ['sleeping', 'standing'], sleeping: ['standing'], flying: ['standing'], held: ['flying'],
}

export class Intern implements Scene {
  private readonly words: InternWords
  private readonly calm = prefersReducedMotion()
  private readonly sound = new Soundboard()
  private ledges: Ledge[] = []
  private width = 1
  private height = 1
  private x: number
  private y: number
  private velocityX = 160
  private velocityY = -420
  private direction = 1
  private mood: Mood = 'flying'
  private moodLeft = 3
  private scrollY = window.scrollY
  private stride = 0
  private squash = 0
  private spin = 0
  private time = 0
  private speech = { text: '', left: 0 }
  private pointer = { x: 0, y: 0, velocityX: 0, velocityY: 0, at: 0, downAt: 0 }

  constructor(x: number, y: number, words: InternWords) {
    this.x = x
    this.y = y
    this.words = words
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  covers(x: number, y: number) {
    return Math.abs(x - this.x) < GRAB && y > this.y - SIZE * 1.5 && y < this.y + 12
  }

  grab(x: number, y: number) {
    this.mood = 'held'
    this.pointer = { x, y, velocityX: 0, velocityY: 0, at: performance.now(), downAt: performance.now() }
    this.sound.tone({ frequency: 520, slideTo: 880, duration: 0.09, gain: 0.2 })
  }

  drag(x: number, y: number) {
    const now = performance.now()
    const seconds = Math.max(0.008, (now - this.pointer.at) / 1000)
    this.pointer = {
      ...this.pointer, x, y, at: now,
      velocityX: this.pointer.velocityX * 0.6 + ((x - this.pointer.x) / seconds) * 0.4,
      velocityY: this.pointer.velocityY * 0.6 + ((y - this.pointer.y) / seconds) * 0.4,
    }
  }

  drop() {
    if (this.mood !== 'held') return
    const tapped = performance.now() - this.pointer.downAt < TAP_MS
    this.mood = 'flying'
    this.velocityX = tapped ? 0 : clamp(this.pointer.velocityX, -1700, 1700)
    this.velocityY = tapped ? -330 : clamp(this.pointer.velocityY, -1700, 1200)
    if (tapped) this.say(pick(this.words.lines))
  }

  dispose() {
    this.sound.dispose()
  }

  update(seconds: number) {
    this.time += seconds
    this.squash = approach(this.squash, 0, 10, seconds)
    this.speech.left -= seconds
    this.ledges = this.findLedges()
    const scrolled = window.scrollY - this.scrollY
    this.scrollY = window.scrollY
    if (this.mood === 'held') {
      this.x = approach(this.x, this.pointer.x, 26, seconds)
      this.y = approach(this.y, this.pointer.y + SIZE * 1.1, 26, seconds)
      this.stride += seconds * 22
      return
    }
    if (this.mood === 'flying') return this.calm ? this.settle() : this.fly(seconds)
    this.y -= scrolled
    const under = this.ledges.find((ledge) => Math.abs(ledge.y - this.y) < 9 && this.x >= ledge.left - 4 && this.x <= ledge.right + 4)
    if (!under || this.y < SIZE || this.y > this.height + 4) {
      this.y = clamp(this.y, SIZE, this.height)
      this.mood = 'flying'
      this.velocityX = 0
      this.velocityY = 0
      return
    }
    this.y = under.y
    this.moodLeft -= seconds
    if (this.mood === 'walking') this.walk(seconds, under)
    if (this.moodLeft <= 0) this.changeMood()
  }

  draw(context: CanvasRenderingContext2D) {
    const palette = pagePalette()
    const asleep = this.mood === 'sleeping'
    const seated = this.mood === 'sitting' || asleep
    const near = Math.hypot(this.pointer.x - this.x, this.pointer.y - this.y) < 340
    const airborne = this.mood === 'flying' || this.mood === 'held'
    context.save()
    context.translate(this.x, this.y)
    if (this.mood === 'flying') {
      context.translate(0, -SIZE * 0.5)
      context.rotate(this.spin)
      context.translate(0, SIZE * 0.5)
    }
    drawActor(context, {
      x: 0, y: seated ? SIZE * 0.2 : 0, size: SIZE, ink: palette.ink, fill: palette.panel, accent: palette.accent,
      stride: seated ? 1.4 : airborne ? Math.sin(this.time * 16) * 1.2 : this.mood === 'walking' ? this.stride : 0,
      glance: near ? clamp((this.pointer.x - this.x) / 90, -1, 1) : this.direction * 0.8,
      blink: asleep || Math.sin(this.time * 1.7) > 0.985 ? 1 : 0, stretchX: 1 + this.squash * 0.3, stretchY: (asleep ? 0.94 + Math.sin(this.time * 2) * 0.03 : 1) - this.squash * 0.4,
      costume: 'cap', cloth: palette.accent,
    })
    context.restore()
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    if (asleep) {
      for (let letter = 0; letter < 3; letter++) {
        const age = (this.time * 0.5 + letter / 3) % 1
        context.globalAlpha = Math.sin(age * Math.PI)
        context.fillStyle = palette.mute
        context.font = `700 ${10 + age * 9}px "Assistant Variable", sans-serif`
        context.fillText('z', this.x + 18 + age * 18, this.y - SIZE - age * 28)
      }
      context.globalAlpha = 1
    }
    if (this.speech.left > 0) this.drawSpeech(context)
  }

  private say(text: string) {
    this.speech = { text, left: TALK_SECONDS }
    for (let syllable = 0; syllable < 4; syllable++) this.sound.tone({ frequency: between(420, 720), delay: syllable * 0.07, duration: 0.05, wave: 'triangle', gain: 0.16 })
  }

  private changeMood() {
    this.mood = pick((this.calm ? CALM_NEXT : NEXT)[this.mood])
    this.moodLeft = this.mood === 'sleeping' ? between(6, 12) : between(2, 6)
    if (this.mood === 'walking' && Math.random() < 0.4) this.direction *= -1
    if (this.mood === 'standing' && Math.random() < 0.3) this.say(pick(this.words.lines))
  }

  private walk(seconds: number, ledge: Ledge) {
    this.x += this.direction * WALK * seconds
    this.stride += seconds * 11
    const edge = this.direction > 0 ? ledge.right - this.x : this.x - ledge.left
    if (edge > 6) return
    const reachable = this.x > 40 && this.x < this.width - 40
    if (!reachable || Math.random() < 0.5) {
      this.direction *= -1
      this.x += this.direction * 8
      return
    }
    this.mood = 'flying'
    this.velocityX = this.direction * between(130, 260)
    this.velocityY = -between(420, 760)
    this.x += this.direction * 10
  }

  private fly(seconds: number) {
    const before = this.y
    this.velocityY += GRAVITY * seconds
    this.x += this.velocityX * seconds
    this.y += this.velocityY * seconds
    this.spin += clamp(this.velocityX / 130, -9, 9) * seconds * (Math.abs(this.velocityX) > 420 ? 1 : 0)
    if (this.x < 18 || this.x > this.width - 18) {
      this.x = clamp(this.x, 18, this.width - 18)
      this.velocityX *= -0.6
      this.direction = Math.sign(this.velocityX) || 1
      this.sound.tone({ frequency: 180, duration: 0.06, gain: 0.2 })
    }
    if (this.velocityY < 0) return
    const floor = this.ledges.find((ledge) => before <= ledge.y + 2 && this.y >= ledge.y && this.x > ledge.left && this.x < ledge.right)
    if (!floor) return
    const hard = this.velocityY > HARD_LANDING
    this.y = floor.y
    this.spin = 0
    this.squash = clamp(this.velocityY / 1100, 0.3, 1)
    this.sound.noise({ frequency: 420, duration: 0.07, gain: hard ? 0.4 : 0.14 })
    if (hard && Math.abs(this.velocityX) > 200) this.say(pick(this.words.landings))
    this.velocityX = 0
    this.velocityY = 0
    this.mood = 'standing'
    this.moodLeft = between(0.6, 2)
  }

  private settle() {
    this.x = clamp(this.x, SIZE, this.width - SIZE)
    this.y = Math.min(...this.ledges.filter(({ left, right, y }) => this.x > left && this.x < right && y >= this.y - 2).map(({ y }) => y), this.height - 2)
    this.mood = 'standing'
    this.moodLeft = between(2, 6)
  }

  private drawSpeech(context: CanvasRenderingContext2D) {
    const palette = pagePalette()
    context.save()
    context.globalAlpha = clamp(this.speech.left * 4)
    context.font = '600 15px "Assistant Variable", sans-serif'
    const width = context.measureText(this.speech.text).width + 26
    const x = clamp(this.x, width / 2 + 8, this.width - width / 2 - 8)
    const y = Math.max(28, this.y - SIZE * 1.4 - 28)
    context.fillStyle = palette.ink
    context.beginPath()
    context.roundRect(x - width / 2, y - 17, width, 34, 9)
    context.moveTo(this.x - 6, y + 16)
    context.lineTo(this.x + 6, y + 16)
    context.lineTo(this.x, y + 24)
    context.fill()
    context.fillStyle = palette.bg
    context.fillText(this.speech.text, x, y + 1)
    context.restore()
  }

  private findLedges(): Ledge[] {
    const visible = ledgeBoxes().filter((box) => box.width > 60 && box.top > SIZE * 1.3 && box.top < this.height)
    return [...visible.map(({ left, right, top }) => ({ left, right, y: top })), { left: 0, right: this.width, y: this.height - 2 }]
  }
}

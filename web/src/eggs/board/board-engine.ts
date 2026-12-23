import type { Control, Game, GameStatus, PointerInput } from '../engine/game'
import { Chance } from '../engine/chance'
import { approach, clamp, easeOut, lerp, overshoot, progress } from '../engine/math'
import { isRightToLeft } from '../engine/direction'
import { fade, mix, pagePalette, type Palette } from '../engine/palette'
import { Particles } from '../engine/particles'
import { Soundboard } from '../engine/soundboard'
import { createStore } from '../engine/store'
import { drawActor } from '../engine/costume'
import { CARD_RED, cardHeight, drawCard } from './draw-card'
import { brokenRule, Inbox, isAllowed, RULES, type ChangeRequest, type Rule } from './requests'
import type { BoardWords } from './words'

type Context = CanvasRenderingContext2D
type Verdict = 'approve' | 'decline'

interface Judged {
  request: ChangeRequest
  verdict: Verdict
  right: boolean
  age: number
  offset: number
}

const STRIKES = 3
const CARDS_PER_RULE = 5
const SLOWEST = 9
const FASTEST = 3.2
const SPEED_UP = 0.13
const RULE_SECONDS = 2.6
const FAREWELL_SECONDS = 1.6
const LEAVE_SECONDS = 0.62
const COMMIT = 90
const STREAK_FOR_FEAT = 20
const LAST_MOMENT = 0.1

export class BoardGame implements Game {
  status = createStore<GameStatus>({ phase: 'ready', score: 0 })
  private readonly sound = new Soundboard()
  private readonly particles = new Particles()
  private width = 900
  private height = 600
  private time = 0
  private readonly words: BoardWords
  private inbox: Inbox
  private request: ChangeRequest
  private judged: Judged[] = []
  private seen = 0
  private strikes = 0
  private combo = 0
  private patience = 1
  private arrival = 0
  private offset = 0
  private drag: PointerInput | undefined
  private newRule = 0
  private farewell = 0
  private jolt = 0
  private mood = 0
  private complaint = ''

  constructor(words: BoardWords) {
    this.words = words
    this.inbox = new Inbox(new Chance(), words)
    this.request = this.inbox.next([], false)
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  start(seed?: number) {
    this.inbox = new Inbox(new Chance(seed), this.words)
    this.drag = undefined
    this.status.set({ phase: 'playing', score: 0 })
    this.seen = 0
    this.strikes = 0
    this.combo = 0
    this.judged = []
    this.farewell = 0
    this.complaint = ''
    this.newRule = RULE_SECONDS
    this.deal()
  }

  press(control: Control) {
    if (control === 'right') this.judge('approve')
    if (control === 'left') this.judge('decline')
  }

  release() {
    return
  }

  point(input: PointerInput) {
    if (input.kind === 'down') this.drag = input
    if (input.kind === 'move' && this.drag) this.offset = input.x - this.drag.x
    if (input.kind !== 'up' || !this.drag) return
    this.drag = undefined
    if (Math.abs(this.offset) > COMMIT) this.judge(this.offset > 0 ? 'approve' : 'decline')
  }

  dispose() {
    this.sound.dispose()
  }

  update(seconds: number) {
    this.time += seconds
    this.particles.update(seconds)
    this.jolt = Math.max(0, this.jolt - seconds * 5)
    this.mood = approach(this.mood, 0, 1.6, seconds)
    this.arrival = Math.min(1, this.arrival + seconds * 4.6)
    if (!this.drag) this.offset = approach(this.offset, 0, 16, seconds)
    for (const card of this.judged) card.age += seconds
    this.judged = this.judged.filter((card) => card.age < LEAVE_SECONDS)
    if (this.farewell > 0) {
      this.farewell -= seconds
      if (this.farewell <= 0) this.status.set({ phase: 'over' })
      return
    }
    if (this.status.get().phase !== 'playing') return
    if (this.newRule > 0) {
      this.newRule -= seconds
      return
    }
    const before = this.patience
    this.patience -= seconds / this.seconds
    if (this.patience < 0.3 && Math.floor(before * 20) !== Math.floor(this.patience * 20)) this.sound.tone({ frequency: 1100, duration: 0.03, wave: 'square', gain: 0.06 })
    if (this.patience <= 0) this.mistake(this.words.tooSlow)
  }

  draw(context: Context) {
    const palette = pagePalette()
    context.save()
    context.translate(Math.sin(this.time * 80) * this.jolt * 6, 0)
    this.drawDesk(context, palette)
    const playing = this.status.get().phase === 'playing'
    if (playing) {
      this.drawRules(context, palette)
      this.drawHints(context, palette)
      if (!this.farewell) {
        const rise = (1 - overshoot(this.arrival)) * this.height * 0.5
        drawCard(context, this.words, this.request, { width: this.cardWidth, height: this.cardHeight, x: this.cardX + this.offset, y: this.cardY + rise, angle: this.offset / 1500 })
      }
      for (const card of this.judged) this.drawJudged(context, card)
      this.drawPatience(context, palette)
      this.drawStrikes(context, palette)
    }
    this.particles.draw(context)
    if (playing && this.complaint && (this.farewell > 0 || this.mood < -0.12)) this.drawComplaint(context)
    context.restore()
  }

  private get rules(): readonly Rule[] {
    return RULES.slice(0, 1 + Math.floor(this.seen / CARDS_PER_RULE))
  }

  private get vips() {
    return this.seen >= RULES.length * CARDS_PER_RULE
  }

  private get seconds() {
    return Math.max(FASTEST, SLOWEST - this.seen * SPEED_UP)
  }

  private get cardWidth() {
    return Math.min(430, this.width - 48)
  }

  private get cardHeight() {
    return cardHeight(this.height)
  }

  private get cardX() {
    return this.width > 900 ? this.width * 0.6 : this.width / 2
  }

  private get cardY() {
    return this.width > 900 ? this.height * 0.47 : this.height * 0.56
  }

  private deal() {
    this.request = this.inbox.next(this.rules, this.vips)
    this.patience = 1
    this.arrival = 0
    this.offset = 0
    this.sound.noise({ filter: 'bandpass', frequency: 1800, slideTo: 700, duration: 0.12, gain: 0.2 })
  }

  private judge(verdict: Verdict) {
    if (this.status.get().phase !== 'playing' || this.farewell || this.newRule > 0 || this.arrival < 0.5) return
    const right = isAllowed(this.request, this.rules) === (verdict === 'approve')
    this.judged.push({ request: this.request, verdict, right, age: 0, offset: this.offset })
    this.jolt = 0.7
    this.sound.tone({ frequency: 120, slideTo: 48, duration: 0.16, gain: 0.8 })
    this.sound.noise({ frequency: 900, slideTo: 120, duration: 0.09, gain: 0.5 })
    if (!right) return this.mistake(this.explain(verdict))
    this.combo++
    if (this.combo === STREAK_FOR_FEAT) this.status.set({ feat: 'board.streak' })
    if (this.request.vip && brokenRule(this.request, this.rules)) this.status.set({ feat: 'board.ceo' })
    if (this.patience < LAST_MOMENT) this.status.set({ feat: 'board.close' })
    this.mood = 1
    this.status.set({ score: this.status.get().score + 10 * Math.min(10, this.combo) + Math.round(this.patience * 20) })
    this.sound.tone({ frequency: 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(this.combo - 1, 9)] / 12), delay: 0.06, duration: 0.22, wave: 'triangle', gain: 0.24 })
    this.moveOn()
  }

  private explain(verdict: Verdict) {
    if (this.request.vip) return this.words.vipRule
    const broken = brokenRule(this.request, this.rules)
    return verdict === 'decline' || !broken ? this.words.nothingWrong : this.words.rules[broken.id]
  }

  private mistake(reason: string) {
    this.strikes++
    this.combo = 0
    this.mood = -1.6
    this.complaint = reason
    this.jolt = 1.4
    this.sound.tone({ frequency: 196, slideTo: 92, duration: 0.45, wave: 'sawtooth', gain: 0.24 })
    if (this.strikes < STRIKES) return this.moveOn()
    this.farewell = FAREWELL_SECONDS
    this.sound.tone({ frequency: 147, slideTo: 41, delay: 0.3, duration: 1, wave: 'sawtooth', gain: 0.26 })
  }

  private moveOn() {
    const learned = this.rules.length
    const { vips } = this
    this.seen++
    if (this.rules.length > learned || this.vips !== vips) {
      this.newRule = RULE_SECONDS
      this.sound.chord([523, 659], { delay: 0.2, duration: 0.4, wave: 'triangle', gain: 0.18 })
    }
    this.deal()
  }

  private drawDesk(context: Context, palette: Palette) {
    context.fillStyle = palette.bg
    context.fillRect(0, 0, this.width, this.height)
    const edge = this.height * 0.8
    const size = Math.min(76, this.width * 0.13)
    const count = Math.ceil(this.width / (size * 1.7)) + 1
    for (let index = 0; index < count; index++) {
      const hop = this.mood > 0.1 ? Math.abs(Math.sin(this.time * 11 + index)) * this.mood * 16 : 0
      drawActor(context, {
        x: (index + 0.4) * size * 1.7, y: edge + size * 0.36 - hop, size, ink: mix(palette.ink, palette.bg, 0.25), fill: palette.panel, accent: palette.accent,
        glance: Math.sin(this.time * 0.7 + index * 2), blink: Math.sin(this.time * 1.9 + index * 4) > 0.985 ? 1 : 0, stretchY: 1 + Math.min(0, this.mood) * 0.12, legs: false,
        costume: index % 3 === 1 ? 'tie' : index % 3 === 2 ? 'headset' : 'none', cloth: palette.accent,
      })
    }
    const wood = context.createLinearGradient(0, edge, 0, this.height)
    wood.addColorStop(0, mix(palette.soft, '#a9713f', 0.42))
    wood.addColorStop(1, mix(palette.soft, '#a9713f', 0.62))
    context.fillStyle = wood
    context.fillRect(-20, edge, this.width + 40, this.height)
    context.fillStyle = fade(palette.ink, 0.12)
    context.fillRect(-20, edge, this.width + 40, 4)
  }

  private drawRules(context: Context, palette: Palette) {
    const lines = [...this.rules.map(({ id }) => this.words.rules[id]), ...(this.vips ? [this.words.vipRule] : [])]
    const wide = this.width > 900
    const width = wide ? Math.min(310, this.width * 0.26) : this.width - 32
    const line = wide ? 38 : 23
    const x = wide ? this.width * 0.08 : 16
    const y = wide ? this.height * 0.2 : 68
    context.save()
    context.translate(x, y)
    if (wide) context.rotate(-0.018)
    context.fillStyle = mix(palette.panel, '#ffe28a', 0.36)
    context.beginPath()
    context.roundRect(0, 0, width, lines.length * line + (wide ? 62 : 16), 8)
    context.fill()
    const mirrored = isRightToLeft()
    const start = mirrored ? width - 18 : 18
    context.textAlign = mirrored ? 'right' : 'left'
    context.textBaseline = 'middle'
    context.fillStyle = palette.ink
    if (wide) {
      context.font = '700 19px "Assistant Variable", sans-serif'
      context.fillText(this.words.houseRules, start, 28)
    }
    lines.forEach((text, index) => {
      const fresh = this.newRule > 0 && index === lines.length - 1
      const top = (wide ? 62 : 19) + index * line
      if (fresh) {
        context.fillStyle = fade(palette.accent, 0.16 + 0.12 * Math.sin(this.time * 9))
        context.fillRect(8, top - line * 0.45, width - 16, line * 0.9)
      }
      context.fillStyle = fresh ? palette.accent : palette.ink
      context.font = `${fresh ? 700 : 500} ${wide ? 17 : 15}px "Assistant Variable", sans-serif`
      context.fillText(`${index + 1}. ${text}`, start, top, width - 32)
    })
    context.restore()
  }

  private drawHints(context: Context, palette: Palette) {
    const y = this.height * 0.88
    context.font = '700 18px "Assistant Variable", sans-serif'
    context.textBaseline = 'middle'
    for (const [side, label, color] of [[-1, this.words.decline, CARD_RED], [1, this.words.approve, palette.ok]] as const) {
      const active = clamp((this.offset * side) / COMMIT)
      context.textAlign = 'center'
      const x = this.cardX + side * Math.min(150, this.width * 0.26)
      context.fillStyle = mix(palette.panel, color, active)
      context.beginPath()
      context.roundRect(x - 66, y - 23, 132, 46, 10)
      context.fill()
      context.fillStyle = mix(color, palette.panel, active)
      context.fillText(label, x, y + 1)
    }
  }

  private drawJudged(context: Context, { request, verdict, age, offset }: Judged) {
    const side = verdict === 'approve' ? 1 : -1
    const away = progress(age, 0.22, LEAVE_SECONDS) ** 2
    const x = this.cardX + offset + side * away * this.width * 0.8
    const angle = offset / 1500 + side * away * 0.5
    drawCard(context, this.words, request, { width: this.cardWidth, height: this.cardHeight, x, y: this.cardY, angle })
    const slam = easeOut(clamp(age / 0.09))
    const color = verdict === 'approve' ? '#1f7a4d' : CARD_RED
    context.save()
    context.translate(x, this.cardY)
    context.rotate(angle - 0.16)
    context.scale(lerp(2.2, 1, slam), lerp(2.2, 1, slam))
    context.globalAlpha = slam
    context.strokeStyle = context.fillStyle = color
    context.lineWidth = 7
    context.beginPath()
    context.roundRect(-126, -38, 252, 76, 9)
    context.stroke()
    context.font = '800 46px "Assistant Variable", sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(verdict === 'approve' ? this.words.approved : this.words.declined, 0, 3, 230)
    context.restore()
  }

  private drawPatience(context: Context, palette: Palette) {
    const width = this.cardWidth
    const y = this.cardY + this.cardHeight / 2 + 18
    context.fillStyle = fade(palette.ink, 0.13)
    context.beginPath()
    context.roundRect(this.cardX - width / 2, y, width, 7, 3.5)
    context.fill()
    context.fillStyle = this.patience < 0.3 ? CARD_RED : palette.ink
    context.beginPath()
    context.roundRect(this.cardX - width / 2, y, width * clamp(this.patience), 7, 3.5)
    context.fill()
    if (this.combo < 2) return
    context.fillStyle = palette.accent
    context.textAlign = 'right'
    context.textBaseline = 'middle'
    context.font = '800 22px "Assistant Variable", sans-serif'
    context.fillText(`×${Math.min(10, this.combo)}`, this.cardX + width / 2, this.cardY - this.cardHeight / 2 - 22)
  }

  private drawStrikes(context: Context, palette: Palette) {
    for (let index = 0; index < STRIKES; index++) {
      const x = 118 + index * 26
      const used = index < this.strikes
      context.strokeStyle = used ? CARD_RED : palette.line
      context.lineWidth = used ? 5 : 3
      context.lineCap = 'round'
      context.beginPath()
      context.moveTo(x - 7, 29)
      context.lineTo(x + 7, 43)
      context.moveTo(x + 7, 29)
      context.lineTo(x - 7, 43)
      context.stroke()
    }
  }

  private drawComplaint(context: Context) {
    context.font = '700 19px "Assistant Variable", sans-serif'
    const width = Math.min(this.width - 24, context.measureText(this.complaint).width + 40)
    const y = this.height * 0.755
    context.fillStyle = CARD_RED
    context.beginPath()
    context.roundRect(this.cardX - width / 2, y - 22, width, 44, 10)
    context.fill()
    context.fillStyle = '#ffffff'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(this.complaint, this.cardX, y + 1, width - 24)
  }
}

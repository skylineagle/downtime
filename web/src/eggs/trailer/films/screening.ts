import { prefersReducedMotion } from '@/lib/motion'
import { fade } from '../../engine/palette'
import { Soundboard } from '../../engine/soundboard'
import { createStore } from '../../engine/store'
import type { Film, TrailerStatus } from '../film'
import { FilmStock } from '../film-stock'
import type { Caption, Cut } from './shot'

const LEAD_IN = 0.15
const POSTER_SECONDS = 4.2

export class Screening implements Film {
  status = createStore<TrailerStatus>({ playing: false, cue: -1, closing: false })
  private readonly cut: Cut
  private readonly stock = new FilmStock()
  private readonly calm = prefersReducedMotion()
  private sound: Soundboard | undefined
  private startedAt = 0
  private time = 0
  private width = 1
  private height = 1

  constructor(cut: Cut) {
    this.cut = cut
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  play() {
    this.dispose()
    this.sound = new Soundboard()
    let at = LEAD_IN
    for (const shot of this.cut.shots) {
      shot.play?.(this.sound, at)
      at += shot.seconds
    }
    this.startedAt = performance.now()
    this.status.set({ playing: true, cue: -1, closing: false })
  }

  dispose() {
    this.sound?.dispose()
    this.sound = undefined
  }

  update() {
    const { playing, cue, closing } = this.status.get()
    if (!playing) return
    this.time = (performance.now() - this.startedAt) / 1000
    const { index, since } = this.now()
    if (index !== cue) this.status.set({ cue: index })
    if (!closing && index === this.cut.shots.length - 1 && since > POSTER_SECONDS) this.status.set({ closing: true })
  }

  draw(context: CanvasRenderingContext2D) {
    const { width, height, calm } = this
    context.fillStyle = '#08080b'
    context.fillRect(0, 0, width, height)
    if (!this.status.get().playing) return
    const { index, since } = this.now()
    const shot = this.cut.shots[index]
    context.save()
    if (shot.shake && !calm) {
      const jolt = shot.shake * 9
      context.translate(width / 2 + Math.sin(since * 71) * jolt, height / 2 + Math.cos(since * 57) * jolt)
      context.scale(1.03, 1.03)
      context.translate(-width / 2, -height / 2)
    }
    shot.draw(context, { width, height, time: since, length: shot.seconds, calm })
    context.restore()
    this.shade(context, shot.caption?.at)
    this.stock.draw(context, { width, height, time: calm ? 0 : this.time, shade: 0.55 })
  }

  private shade(context: CanvasRenderingContext2D, at: Caption['at']) {
    if (at !== 'low' && at !== 'top') return
    const { width, height } = this
    const low = at === 'low'
    const shadow = context.createLinearGradient(0, low ? height : 0, 0, height * 0.55)
    shadow.addColorStop(0, fade('#000000', 0.72))
    shadow.addColorStop(1, fade('#000000', 0))
    context.fillStyle = shadow
    context.fillRect(0, low ? height * 0.55 : 0, width, height * (low ? 0.45 : 0.55))
  }

  private now() {
    let left = this.time
    const last = this.cut.shots.length - 1
    for (let index = 0; index < last; index++) {
      if (left < this.cut.shots[index].seconds) return { index, since: left }
      left -= this.cut.shots[index].seconds
    }
    return { index: last, since: left }
  }
}

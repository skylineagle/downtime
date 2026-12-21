import { prefersReducedMotion } from '@/lib/motion'
import { clamp, progress } from '../engine/math'
import { fade } from '../engine/palette'
import type { Scene } from '../engine/scene'
import { Soundboard } from '../engine/soundboard'
import { createStore } from '../engine/store'
import { drawClock, drawCorridor, drawEmbers, drawFuse, drawSpotlight, drawStars } from './backdrops'
import { playScore } from './score'
import { MOMENTS, type TrailerScript } from './script'

export interface TrailerStatus {
  playing: boolean
  cue: number
  closing: boolean
}

const GRAIN_SIZE = 160

function makeGrain() {
  const grain = document.createElement('canvas')
  grain.width = grain.height = GRAIN_SIZE
  const context = grain.getContext('2d')
  if (!context) return grain
  const pixels = context.createImageData(GRAIN_SIZE, GRAIN_SIZE)
  for (let index = 0; index < pixels.data.length; index += 4) {
    pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = Math.random() * 255
    pixels.data[index + 3] = 17
  }
  context.putImageData(pixels, 0, 0)
  return grain
}

export class TrailerScene implements Scene {
  status = createStore<TrailerStatus>({ playing: false, cue: -1, closing: false })
  private script: TrailerScript | undefined
  private readonly grain = makeGrain()
  private readonly calm = prefersReducedMotion()
  private sound: Soundboard | undefined
  private startedAt = 0
  private time = 0
  private width = 1
  private height = 1

  resize(width: number, height: number) {
    this.width = width
    this.height = height
  }

  play(script: TrailerScript) {
    this.dispose()
    this.script = script
    this.sound = new Soundboard()
    const names = script.cues.find((cue) => cue.kind === 'names')?.cast?.length ?? 0
    playScore(this.sound, names)
    this.startedAt = performance.now()
    this.status.set({ playing: true, cue: -1, closing: false })
  }

  dispose() {
    this.sound?.dispose()
    this.sound = undefined
  }

  update() {
    const { playing, cue, closing } = this.status.get()
    if (!playing || !this.script) return
    this.time = (performance.now() - this.startedAt) / 1000
    const current = this.script.cues.findIndex((item) => this.time >= item.from && this.time < item.to)
    if (current !== cue) this.status.set({ cue: current })
    if (!closing && this.time > MOMENTS.credits) this.status.set({ closing: true })
  }

  draw(context: CanvasRenderingContext2D) {
    const { width, height, time } = this
    context.fillStyle = '#08080b'
    context.fillRect(0, 0, width, height)
    if (!this.status.get().playing) return
    const m = MOMENTS
    const frame = { width, height }
    if (time >= m.studio && time < m.corridor) drawStars(context, { ...frame, time: time - m.studio })
    else if (time >= m.corridor && time < m.clock) drawCorridor(context, { ...frame, time: this.calm ? 1 : time - m.corridor, darkness: progress(time, m.blackout + 0.3, m.blackout + 2.8) })
    else if (time >= m.clock && time < m.admin) drawClock(context, { ...frame, time: time - m.clock })
    else if (time >= m.admin && time < m.rollback) drawSpotlight(context, { ...frame, time })
    else if (time >= m.rollback && time < m.button) drawFuse(context, { ...frame, time, burned: progress(time, m.rollback, m.button + 0.2) })
    else if (time >= m.title) drawEmbers(context, { ...frame, time: time - m.title })
    this.dip(context)
    this.finish(context)
  }

  private dip(context: CanvasRenderingContext2D) {
    const cuts = [MOMENTS.corridor, MOMENTS.clock, MOMENTS.admin, MOMENTS.rollback, MOMENTS.studio]
    const near = Math.min(...cuts.map((cut) => Math.abs(this.time - cut)))
    const shade = clamp(1 - near / 0.35)
    if (!shade) return
    context.fillStyle = fade('#08080b', shade)
    context.fillRect(0, 0, this.width, this.height)
  }

  private finish(context: CanvasRenderingContext2D) {
    const { width, height } = this
    const edge = context.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.72)
    edge.addColorStop(0, fade('#000000', 0))
    edge.addColorStop(1, fade('#000000', 0.62))
    context.fillStyle = edge
    context.fillRect(0, 0, width, height)
    const pattern = context.createPattern(this.grain, 'repeat')
    if (!pattern) return
    const shift = this.calm ? 0 : Math.floor(this.time * 18) * 37
    pattern.setTransform(new DOMMatrix().translate(shift % GRAIN_SIZE, (shift * 1.7) % GRAIN_SIZE))
    context.fillStyle = pattern
    context.fillRect(0, 0, width, height)
  }
}

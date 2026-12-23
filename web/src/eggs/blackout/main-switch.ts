import type { Breaker } from './breaker'

export type SwitchAnswer = 'right' | 'wrong' | 'done'

const PAUSE = 0.9
const BEAT = 0.62
const LIT = 0.44
const REPLAY_PAUSE = 1.2

export class MainSwitch {
  mistakes = 0
  private readonly order: readonly Breaker[]
  private readonly onFlash: (breaker: Breaker, position: number) => void
  private elapsed = 0
  private lastShown = -1
  private next = 0

  constructor(order: readonly Breaker[], onFlash: MainSwitch['onFlash']) {
    this.order = order
    this.onFlash = onFlash
  }

  get showing() {
    return this.elapsed < PAUSE + this.order.length * BEAT
  }

  update(seconds: number) {
    for (const breaker of this.order) breaker.flash = Math.max(0, breaker.flash - seconds / LIT)
    if (!this.showing) return
    this.elapsed += seconds
    const position = Math.floor((this.elapsed - PAUSE) / BEAT)
    const breaker = this.order[position]
    if (!breaker || position === this.lastShown) return
    this.lastShown = position
    breaker.flash = 1
    this.onFlash(breaker, position)
  }

  try(breaker: Breaker): SwitchAnswer {
    if (this.order[this.next] === breaker) {
      this.next++
      return this.next === this.order.length ? 'done' : 'right'
    }
    this.mistakes++
    this.next = 0
    this.elapsed = PAUSE - REPLAY_PAUSE
    this.lastShown = -1
    for (const other of this.order) other.on = false
    return 'wrong'
  }
}

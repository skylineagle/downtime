const LARGEST = 2 ** 32

export const seedFrom = (text: string) => [...text].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261)

export class Chance {
  private state: number

  constructor(seed = Math.floor(Math.random() * LARGEST)) {
    this.state = seed
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(this.state ^ (this.state >>> 15), this.state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / LARGEST
  }

  between(low: number, high: number) {
    return low + this.next() * (high - low)
  }

  pick<T>(items: readonly T[]) {
    return items[Math.floor(this.next() * items.length)]
  }

  happens(odds: number) {
    return this.next() < odds
  }

  shuffle<T>(items: readonly T[]) {
    return items.map((item) => ({ item, order: this.next() })).sort((a, b) => a.order - b.order).map(({ item }) => item)
  }
}

import type { Chance } from '../engine/chance'

export type ObstacleKind = 'rack' | 'bug' | 'pager' | 'gap'

export interface Obstacle {
  kind: ObstacleKind
  x: number
  width: number
  bottom: number
  height: number
  crawl: number
  seed: number
  passed: boolean
  squashed: boolean
}

export interface Approval {
  x: number
  height: number
  taken: boolean
}

export interface Stretch {
  obstacles: Obstacle[]
  approvals: Approval[]
  length: number
}

const obstacle = (kind: ObstacleKind, x: number, shape: Partial<Obstacle>): Obstacle => ({
  kind, x, width: 30, bottom: 0, height: 40, crawl: 0, seed: Math.floor(Math.abs(x) % 9999), passed: false, squashed: false, ...shape,
})

const racks = (x: number, count: number, height: number) => obstacle('rack', x, { width: 28 * count, height })
const bug = (x: number, crawl: number) => obstacle('bug', x, { width: 34, height: 22, crawl })
const pager = (x: number, crawl: number) => obstacle('pager', x, { width: 40, bottom: 34, height: 30, crawl })
const gap = (x: number, width: number) => obstacle('gap', x, { width, height: 0 })

function arc(from: number, width: number, peak: number, count: number): Approval[] {
  return Array.from({ length: count }, (_, index) => {
    const position = count === 1 ? 0.5 : index / (count - 1)
    return { x: from + width * position, height: 26 + peak * Math.sin(Math.PI * position), taken: false }
  })
}

const row = (from: number, count: number, height: number): Approval[] =>
  Array.from({ length: count }, (_, index) => ({ x: from + index * 34, height, taken: false }))

export function nextStretch(chance: Chance, x: number, speed: number, minutes: number): Stretch {
  const breather = speed * chance.between(0.62, 1.05)
  const flight = speed * 0.62
  const patterns: (() => Stretch)[] = [
    () => ({ obstacles: [racks(x, chance.pick([1, 1, 2]), chance.pick([40, 52]))], approvals: [], length: 60 }),
    () => ({ obstacles: [racks(x, 1, 48)], approvals: arc(x + 14 - flight / 2, flight, 92, 5), length: 60 }),
    () => ({ obstacles: [], approvals: row(x, 4, 24), length: 130 }),
  ]
  if (minutes > 90) patterns.push(
    () => ({ obstacles: [bug(x + 80, chance.between(50, 110))], approvals: [], length: 120 }),
    () => ({ obstacles: [gap(x, speed * chance.between(0.26, 0.36))], approvals: arc(x, speed * 0.32, 84, 3), length: speed * 0.36 }),
  )
  if (minutes > 200) patterns.push(
    () => ({ obstacles: [pager(x + 60, chance.between(20, 70))], approvals: row(x - 20, 4, 12), length: 140 }),
    () => ({ obstacles: [racks(x, 3, 44)], approvals: [], length: 90 }),
  )
  if (minutes > 420) patterns.push(
    () => ({ obstacles: [racks(x, 1, 40), pager(x + speed * 0.95, chance.between(20, 70))], approvals: [], length: speed * 0.95 + 60 }),
    () => ({ obstacles: [bug(x + 40, chance.between(50, 110)), bug(x + 40 + speed * 0.7, chance.between(50, 110))], approvals: [], length: speed * 0.7 + 90 }),
    () => ({ obstacles: [gap(x, speed * 0.3), racks(x + speed * 1.1, 2, 46)], approvals: arc(x, speed * 0.3, 90, 4), length: speed * 1.1 + 60 }),
  )
  const stretch = chance.pick(patterns)()
  return { ...stretch, length: stretch.length + breather }
}

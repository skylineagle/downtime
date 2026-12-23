import { Crew, type Outcome, type Way } from '../src/eggs/rollback/crew'
import { ROOMS, type RoomId } from '../src/eggs/rollback/rooms'

const WALKS: Record<string, Way> = { u: 'up', d: 'down', l: 'left', r: 'right' }
const MOST_TICKS = 13 * 60

export const SOLUTIONS: Record<RoomId, string[]> = {
  door: ['d3 r1', 'd2 r8'],
  pair: ['d3 r1', 'd2 r5 d1', 'd2 r10'],
  timing: ['....d3 r1', 'r7 d2 r3'],
  hands: ['u1 l4', 'u1 r4', 'd3 r1'],
  errand: ['d2 r1 ........r3', 'r10'],
  airlock: ['d2 r1 ......l1', 'r10'],
  crossing: ['l5', 'r5', 'd3 r2'],
  board: ['....d3 r1', 'r7 d3', 'r7 d2 r5'],
  signatures: ['d3 r1', 'd1 r5 d2', 'd1 r9 d2', 'd1 r12 d1'],
  pacing: ['d2 r1 ....l1 .....r1 ....l1', 'r12'],
  shifts: ['d2 r1 ........r2', 'r6 d2', 'r12'],
  launch: ['..........d2', 'r2 ..........d2', 'r6 d2', 'r10 d5'],
}

export interface Stroke {
  way?: Way
  held: number
  rest: number
}

function* waysOf(script: string): Generator<{ way?: Way; tiles: number }> {
  for (const [, sign, count] of script.matchAll(/([udlr.])(\d*)/g)) yield { way: WALKS[sign], tiles: Number(count || 1) }
}

function run(crew: Crew, script: string) {
  crew.begin()
  let outcome: Outcome = 'walking'
  const strokes: Stroke[] = []
  for (const { way, tiles } of waysOf(script)) {
    const from = crew.meNow()
    const stroke: Stroke = { way, held: 0, rest: 0 }
    for (let waited = 0; outcome === 'walking' && waited < MOST_TICKS; waited++) {
      const { x, y } = crew.meNow()
      const walked = Math.abs(x - from.x) + Math.abs(y - from.y)
      if (way ? walked >= tiles - 0.01 : waited >= 15 * tiles) break
      const holding = way && walked < tiles - 0.95
      outcome = crew.step(holding ? [way] : [])
      stroke[holding ? 'held' : 'rest']++
    }
    strokes.push(stroke)
  }
  return { outcome, strokes }
}

export function playRoom(id: RoomId) {
  const room = ROOMS.find((candidate) => candidate.id === id)
  if (!room) throw new Error(`No room ${id}`)
  const crew = new Crew(room)
  const runs = SOLUTIONS[id].map((script, index) => {
    const played = run(crew, script)
    if (index < SOLUTIONS[id].length - 1) crew.leaveGhost()
    return played
  })
  return { runs, ghosts: crew.ghosts.length, par: room.par }
}

export type Circuit = 'a' | 'b' | 'c'

export interface Door {
  circuit: Circuit
  openWhenPressed: boolean
}

export interface Tile {
  column: number
  row: number
  wall: boolean
  plate?: Circuit
  door?: Door
}

export interface Room {
  id: RoomId
  par: number
  columns: number
  rows: number
  tiles: Tile[]
  start: Tile
  exit: Tile
}

const PLANS = {
  door: {
    par: 1,
    map: [
      '###########',
      '#S...#....#',
      '#....#....#',
      '#....A...E#',
      '#.a..#....#',
      '###########',
    ],
  },
  pair: {
    par: 2,
    map: [
      '#############',
      '#S..#...#...#',
      '#...#...#...#',
      '#...A...B..E#',
      '#.a.#.b.#...#',
      '#############',
    ],
  },
  timing: {
    par: 1,
    map: [
      '#############',
      '#S....1..#..#',
      '#.#####..#..#',
      '#.#####..A.E#',
      '#.a####..#..#',
      '#############',
    ],
  },
  hands: {
    par: 2,
    map: [
      '#############',
      '#.a.......b.#',
      '#.....S.....#',
      '######A######',
      '######B######',
      '#####..E#####',
      '#############',
    ],
  },
  errand: {
    par: 1,
    map: [
      '#############',
      '#S...A..B..E#',
      '#....########',
      '#.a..b.######',
      '#############',
    ],
  },
  airlock: {
    par: 1,
    map: [
      '#############',
      '#S..A...1..E#',
      '#...#########',
      '#.a.#########',
      '#############',
    ],
  },
  crossing: {
    par: 2,
    map: [
      '#############',
      '#a..2.S.1..b#',
      '######A######',
      '######B######',
      '######..E####',
      '#############',
    ],
  },
  board: {
    par: 2,
    map: [
      '###############',
      '#S....1..#.#..#',
      '#.#####..#.#..#',
      '#.#####..A.B.E#',
      '#.a####.b#.#..#',
      '###############',
    ],
  },
  signatures: {
    par: 3,
    map: [
      '###############',
      '#S..#...#...#.#',
      '#...A...B...C.#',
      '#...#...#...#E#',
      '#.a.#.b.#.c.###',
      '###############',
    ],
  },
  pacing: {
    par: 1,
    map: [
      '###############',
      '#S.A.1.A.1...E#',
      '#..############',
      '#.a############',
      '###############',
    ],
  },
  shifts: {
    par: 2,
    map: [
      '###############',
      '#S...A...B.C.E#',
      '#....#...######',
      '#.a.c#.b.######',
      '###############',
    ],
  },
  launch: {
    par: 3,
    map: [
      '#############',
      '#S...1..2...#',
      '#.#.###.###.#',
      '#a#b###c###A#',
      '###########B#',
      '###########C#',
      '###########E#',
      '#############',
    ],
  },
} as const satisfies Record<string, { par: number; map: readonly string[] }>

export type RoomId = keyof typeof PLANS

const CLOSING: Record<string, Circuit> = { 1: 'a', 2: 'b', 3: 'c' }
const OPENING: Record<string, Circuit> = { A: 'a', B: 'b', C: 'c' }
const PLATES: Record<string, Circuit> = { a: 'a', b: 'b', c: 'c' }

function doorOf(sign: string): Door | undefined {
  if (OPENING[sign]) return { circuit: OPENING[sign], openWhenPressed: true }
  if (CLOSING[sign]) return { circuit: CLOSING[sign], openWhenPressed: false }
  return undefined
}

function build(id: RoomId): Room {
  const { par, map } = PLANS[id]
  const signs = map.flatMap((line, row) => [...line].map((sign, column) => ({ sign, column, row })))
  const tiles = signs.map(({ sign, column, row }): Tile => ({ column, row, wall: sign === '#', plate: PLATES[sign], door: doorOf(sign) }))
  const find = (wanted: string) => tiles[signs.findIndex(({ sign }) => sign === wanted)]
  return { id, par, columns: map[0].length, rows: map.length, tiles, start: find('S'), exit: find('E') }
}

const ROOM_IDS: readonly RoomId[] = ['door', 'pair', 'timing', 'hands', 'errand', 'airlock', 'crossing', 'board', 'signatures', 'pacing', 'shifts', 'launch']

export const ROOMS: readonly Room[] = ROOM_IDS.map(build)
export const tileAt = (room: Room, column: number, row: number) => room.tiles[row * room.columns + column]

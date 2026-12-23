export const GAMES = ['uptime', 'blackout', 'freeze', 'nines', 'rollback', 'board'] as const
export const EGGS = ['confetti', 'uptime', 'blackout', 'trailer', 'freeze', 'nines', 'rollback', 'board', 'intern'] as const
export const FEATS = [
  'uptime.incident', 'uptime.night', 'uptime.bugs',
  'blackout.main', 'blackout.clean', 'blackout.friend',
  'freeze.boss', 'freeze.combo', 'freeze.month',
  'nines.five', 'nines.rack', 'nines.golden',
  'rollback.spare', 'rollback.late', 'rollback.all',
  'board.streak', 'board.ceo', 'board.close',
] as const

export type GameId = (typeof GAMES)[number]
export type EggId = (typeof EGGS)[number]
export type FeatId = (typeof FEATS)[number]
export type StagedEgg = Exclude<EggId, 'confetti' | 'intern'>

export const featsOf = (game: GameId) => FEATS.filter((feat) => feat.startsWith(`${game}.`))

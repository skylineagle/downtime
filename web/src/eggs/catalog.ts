export const GAMES = ['uptime', 'blackout', 'freeze', 'nines'] as const
export const EGGS = ['confetti', 'uptime', 'blackout', 'trailer', 'freeze', 'nines'] as const

export type GameId = (typeof GAMES)[number]
export type EggId = (typeof EGGS)[number]
export type StagedEgg = Exclude<EggId, 'confetti'>

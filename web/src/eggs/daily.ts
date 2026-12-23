import { format } from 'date-fns'
import type { GameId } from './catalog'
import { seedFrom } from './engine/chance'

const today = () => format(new Date(), 'yyyy-MM-dd')

export const dayStamp = () => `${today()} 12:00:00.000Z`
export const dailySeed = (game: GameId) => seedFrom(`${game} ${today()}`)

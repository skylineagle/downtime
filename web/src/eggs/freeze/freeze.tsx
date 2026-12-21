import type { FC } from 'react'
import { GameStage } from '../stage/game-stage'
import { FreezeGame } from './freeze-engine'
import { useCalendarMonths } from './use-calendar-months'

export interface FreezeProps {
  onClosed: () => void
}

export const Freeze: FC<FreezeProps> = ({ onClosed }) => {
  const monthAt = useCalendarMonths()
  if (!monthAt) return null
  return <GameStage id="freeze" create={() => new FreezeGame(monthAt)} onClosed={onClosed} />
}

export default Freeze

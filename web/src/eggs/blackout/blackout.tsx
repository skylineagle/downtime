import type { FC } from 'react'
import { GameStage } from '../stage/game-stage'
import { BlackoutGame } from './blackout-engine'

export interface BlackoutProps {
  onClosed: () => void
}

export const Blackout: FC<BlackoutProps> = ({ onClosed }) => <GameStage id="blackout" create={() => new BlackoutGame()} onClosed={onClosed} />

export default Blackout

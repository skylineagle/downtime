import type { FC } from 'react'
import { GameStage } from '../stage/game-stage'
import { NinesGame } from './nines-engine'

export interface NinesProps {
  onClosed: () => void
}

export const Nines: FC<NinesProps> = ({ onClosed }) => <GameStage id="nines" create={() => new NinesGame()} onClosed={onClosed} />

export default Nines

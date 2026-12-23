import type { FC } from 'react'
import { GameStage } from '../stage/game-stage'
import { useRivals } from '../stage/use-rivals'
import { NinesGame } from './nines-engine'

export interface NinesProps {
  onClosed: () => void
}

export const Nines: FC<NinesProps> = ({ onClosed }) => {
  const rivals = useRivals('nines')
  if (!rivals) return null
  return <GameStage id="nines" create={() => new NinesGame(rivals)} onClosed={onClosed} />
}

export default Nines

import type { FC } from 'react'
import { GameStage } from '../stage/game-stage'
import { UptimeGame } from './uptime-engine'

export interface UptimeProps {
  onClosed: () => void
}

export const Uptime: FC<UptimeProps> = ({ onClosed }) => <GameStage id="uptime" create={() => new UptimeGame()} onClosed={onClosed} />

export default Uptime

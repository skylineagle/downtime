import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { GameStage } from '../stage/game-stage'
import { BlackoutGame } from './blackout-engine'
import { BLACKOUT_WORDS } from './words'

export interface BlackoutProps {
  onClosed: () => void
}

export const Blackout: FC<BlackoutProps> = ({ onClosed }) => {
  const { lang } = useI18n()
  return <GameStage id="blackout" create={() => new BlackoutGame(BLACKOUT_WORDS[lang])} onClosed={onClosed} />
}

export default Blackout

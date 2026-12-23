import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { GameStage } from '../stage/game-stage'
import { RollbackGame } from './rollback-engine'
import { ROLLBACK_WORDS } from './words'

export interface RollbackProps {
  onClosed: () => void
}

export const Rollback: FC<RollbackProps> = ({ onClosed }) => {
  const { lang } = useI18n()
  return <GameStage id="rollback" create={() => new RollbackGame(ROLLBACK_WORDS[lang])} onClosed={onClosed} />
}

export default Rollback

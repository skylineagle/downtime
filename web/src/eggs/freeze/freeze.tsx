import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { GameStage } from '../stage/game-stage'
import { FreezeGame } from './freeze-engine'
import { useCalendarMonths } from './use-calendar-months'
import { FREEZE_WORDS } from './words'

export interface FreezeProps {
  onClosed: () => void
}

export const Freeze: FC<FreezeProps> = ({ onClosed }) => {
  const { lang } = useI18n()
  const monthAt = useCalendarMonths()
  if (!monthAt) return null
  return <GameStage id="freeze" create={() => new FreezeGame(monthAt, FREEZE_WORDS[lang])} onClosed={onClosed} />
}

export default Freeze

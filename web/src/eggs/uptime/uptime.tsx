import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { GameStage } from '../stage/game-stage'
import { useRivals } from '../stage/use-rivals'
import { UptimeGame } from './uptime-engine'
import { UPTIME_WORDS } from './words'

export interface UptimeProps {
  onClosed: () => void
}

export const Uptime: FC<UptimeProps> = ({ onClosed }) => {
  const { lang } = useI18n()
  const rivals = useRivals('uptime')
  if (!rivals) return null
  return <GameStage id="uptime" create={() => new UptimeGame(UPTIME_WORDS[lang], rivals)} onClosed={onClosed} />
}

export default Uptime

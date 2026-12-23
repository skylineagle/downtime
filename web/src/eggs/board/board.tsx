import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'
import { GameStage } from '../stage/game-stage'
import { BoardGame } from './board-engine'
import { BOARD_WORDS } from './words'

export interface BoardProps {
  onClosed: () => void
}

export const Board: FC<BoardProps> = ({ onClosed }) => {
  const { lang } = useI18n()
  return <GameStage id="board" create={() => new BoardGame(BOARD_WORDS[lang])} onClosed={onClosed} />
}

export default Board

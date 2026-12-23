import type { FC } from 'react'
import { Button } from '@/components/ui/button'
import { useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import type { GameId } from '../catalog'
import { useScores } from '../egg-queries'
import type { BoardKind } from './use-board'
import { stageCard } from './hud-styles'
import { Standings } from './standings'
import { useScoreText } from './use-score-text'

export interface GameResultProps {
  game: GameId
  kind: BoardKind
  score: number
  previousBest: number
  onPlay: () => void
  onClose: () => void
}

export const GameResult: FC<GameResultProps> = ({ game, kind, score, previousBest, onPlay, onClose }) => {
  const { t } = useI18n()
  const me = useUser()?.id
  const { data = [] } = useScores()
  const scoreText = useScoreText()
  const best = Math.max(score, previousBest)
  const rival = data.filter((row) => row.game === game && row.user !== me && row.score >= best).at(-1)
  const isBest = score > previousBest

  let verdict = t('egg.yourBest', { score: scoreText(game, previousBest) })
  if (isBest) verdict = rival ? t('egg.newBest') : t('egg.leader')
  else if (!score) verdict = t('egg.noScore')

  return (
    <div className={stageCard} role="status">
      <h2 className="text-(--ink2) [font:600_1.0625rem/1.3_var(--sans)]">{t(`egg.${game}.over`)}</h2>
      <p className="num [font:700_3.5rem/1.05_var(--sans)] tracking-[-0.02em] mt-2 [animation:egg-stamp_0.45s_var(--ease-enter)]" data-testid="final-score">
        <bdi>{score ? scoreText(game, score) : 0}</bdi>
      </p>
      <p className={`mt-1 ${isBest ? 'text-(--acc) font-[600]' : 'text-(--mute)'}`}>{verdict}</p>
      {rival && <p className="mt-1 text-[0.9375rem] text-(--mute)">{t('egg.nextRival', { name: rival.expand?.user?.name ?? t('egg.someone'), score: scoreText(game, rival.score) })}</p>}
      <div className="mt-5 -mx-2.5">
        {kind === 'today' && <h3 className="px-2.5 mb-1 font-[600]">{t('egg.today')}</h3>}
        <Standings game={game} kind={kind} limit={5} />
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2 mt-5">
        <Button variant="default" className="min-h-11" autoFocus onClick={onPlay}>{t('egg.playAgain')}</Button>
        <Button className="min-h-11" onClick={onClose}>{t('egg.close')}</Button>
      </div>
    </div>
  )
}

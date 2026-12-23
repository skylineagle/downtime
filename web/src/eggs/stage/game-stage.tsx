import { useState, type FC } from 'react'
import { useI18n } from '@/lib/i18n'
import type { GameId } from '../catalog'
import type { Game } from '../engine/game'
import { useStore } from '../engine/store'
import { CloseButton } from './close-button'
import { GameIntro } from './game-intro'
import { GameResult } from './game-result'
import { SoundToggle } from './sound-toggle'
import { StageShell } from './stage-shell'
import { useRun } from './use-run'
import { useScoreText } from './use-score-text'

export interface GameStageProps {
  id: GameId
  create: () => Game
  onClosed: () => void
}

const LOOKS: Record<GameId, string> = {
  uptime: '[animation:dt-fade_0.25s_ease-out]',
  blackout: 'dark',
  freeze: '',
  rollback: '[animation:dt-fade_0.25s_ease-out]',
  board: '[animation:dt-fade_0.25s_ease-out]',
  nines: '[animation:dt-fade_0.25s_ease-out] [&:has(canvas[data-phase=over])_.stage-card]:[@media(min-width:56.25em)]:[inset:0_8vw_0_auto]',
}

const HIDES_CURSOR: readonly GameId[] = ['blackout', 'freeze']

export const GameStage: FC<GameStageProps> = ({ id, create, onClosed }) => {
  const { t } = useI18n()
  const scoreText = useScoreText()
  const [game] = useState(create)
  const [open, setOpen] = useState(true)
  const { phase, score } = useStore(game.status)
  const { attach, previousBest, kind, play, playToday } = useRun(id, game)
  const playing = phase === 'playing'
  const close = () => setOpen(false)

  return (
    <StageShell name={id} title={t(`egg.${id}.name`)} open={open} onOpenChange={setOpen} onClosed={onClosed} className={LOOKS[id]}>
      <canvas ref={attach} data-phase={phase} aria-hidden="true"
        className={`absolute inset-0 w-full h-full touch-none ${playing && HIDES_CURSOR.includes(id) ? 'cursor-none' : ''}`} />
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 pointer-events-none pt-[calc(1rem+env(safe-area-inset-top))]">
        <p className={`num px-3.5 min-w-19 h-10 grid place-items-center rounded-(--r) border border-(--line2) [font:700_1.25rem/1_var(--sans)]
          [background:color-mix(in_srgb,var(--panel)_84%,transparent)] [transition:opacity_0.2s] ${playing ? '' : 'opacity-0'}`} aria-hidden={!playing}>
          <bdi>{score ? scoreText(id, score) : 0}</bdi>
        </p>
        <span className="flex gap-2"><SoundToggle /><CloseButton onClose={close} /></span>
      </div>
      {!playing && (
        <div key={phase} className="stage-card absolute inset-0 grid place-items-center p-4 pt-17 pointer-events-none">
          {phase === 'ready'
            ? <GameIntro game={id} onPlay={play} onPlayToday={playToday} />
            : <GameResult game={id} kind={kind} score={score} previousBest={previousBest} onPlay={play} onClose={close} />}
        </div>
      )}
    </StageShell>
  )
}

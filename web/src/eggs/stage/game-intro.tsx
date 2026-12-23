import type { FC } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import type { GameId } from '../catalog'
import { GAME_CONTROLS } from './game-controls'
import { stageCard } from './hud-styles'
import { DailyButton } from './daily-button'
import { KeyCap } from './key-cap'
import { Standings } from './standings'

export interface GameIntroProps {
  game: GameId
  onPlay: () => void
  onPlayToday: () => Promise<void>
}

export const GameIntro: FC<GameIntroProps> = ({ game, onPlay, onPlayToday }) => {
  const { t } = useI18n()
  return (
    <div className={stageCard}>
      <h2 className="[font:650_1.75rem/1.15_var(--sans)] tracking-[-0.01em]">{t(`egg.${game}.name`)}</h2>
      <p className="mt-2 text-(--ink2) text-pretty">{t(`egg.${game}.story`)}</p>
      <ul className="grid gap-2 mt-5">
        {GAME_CONTROLS[game].map(({ keys, touch, action }) => (
          <li key={action} className="flex items-start gap-3 text-[0.9375rem]">
            <span className="flex gap-1 min-w-32 [@media(hover:none)]:hidden" dir="ltr">{keys.map((key) => <KeyCap key={key} label={key} />)}</span>
            <span className="hidden min-w-28 font-[600] [@media(hover:none)]:block">{t(touch)}</span>
            <span className="text-(--ink2) [@media(hover:hover)]:pt-0.5">{t(action)}</span>
          </li>
        ))}
      </ul>
      <Button variant="default" size="wide" className="mt-6" autoFocus onClick={onPlay}>{t('egg.play')}</Button>
      <DailyButton game={game} onPlay={onPlayToday} />
      <div className="mt-5 -mx-2.5 [@media(max-height:36rem)]:hidden"><Standings game={game} limit={3} /></div>
    </div>
  )
}

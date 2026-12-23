import { useState, type FC } from 'react'
import { Button } from '@/components/ui/button'
import { useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import type { GameId } from '../catalog'
import { useDailyRuns } from '../egg-queries'
import { useScoreText } from './use-score-text'

export interface DailyButtonProps {
  game: GameId
  onPlay: () => Promise<void>
}

export const DailyButton: FC<DailyButtonProps> = ({ game, onPlay }) => {
  const { t } = useI18n()
  const me = useUser()?.id
  const scoreText = useScoreText()
  const { data } = useDailyRuns()
  const [starting, setStarting] = useState(false)
  if (!data) return null

  const mine = data.find((run) => run.game === game && run.user === me)
  const start = async () => {
    setStarting(true)
    await onPlay()
    setStarting(false)
  }
  if (mine && !starting) return (
    <p className="mt-3 text-center text-[0.9375rem] text-(--mute)">{mine.score ? t('egg.dailyDone', { score: scoreText(game, mine.score) }) : t('egg.dailySpent')}</p>
  )
  return (
    <>
      <Button size="wide" className="mt-2" busy={starting} onClick={() => void start()}>{t('egg.dailyPlay')}</Button>
      <p className="mt-2 text-center text-[0.875rem] text-(--mute)">{t('egg.dailyWhy')}</p>
    </>
  )
}

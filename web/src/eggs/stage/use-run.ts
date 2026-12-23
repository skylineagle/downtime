import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { useCallback, useRef, useState } from 'react'
import { useUser } from '@/lib/auth'
import { errorText } from '@/lib/errors'
import { useI18n } from '@/lib/i18n'
import type { FeatId, GameId } from '../catalog'
import { dailySeed } from '../daily'
import type { Game } from '../engine/game'
import { claimDailyRun, finishDailyRun, knownBest, recordFeat, saveScore } from '../egg-queries'
import { mountGame } from './mount-game'
import type { BoardKind } from './use-board'

export function useRun(id: GameId, game: Game) {
  const client = useQueryClient()
  const user = useUser()?.id
  const { t } = useI18n()
  const [previousBest, setPreviousBest] = useState(0)
  const [kind, setKind] = useState<BoardKind>('best')
  const claimed = useRef<string>(undefined)

  const attach = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return
    const report = (error: unknown) => { toast.error(t('egg.scoreFailed'), { description: errorText(error, '') }) }
    return mountGame(canvas, game, {
      onFinish: (score) => {
        if (!user) return
        setPreviousBest(knownBest(client, id, user))
        saveScore(client, id, user, score).catch(report)
        if (claimed.current) finishDailyRun(client, claimed.current, score).catch(report)
      },
      onFeat: (feat: FeatId) => {
        if (!user) return
        recordFeat(client, feat, user)
          .then((isNew) => { if (isNew) toast.success(t('egg.featEarned'), { description: t(`egg.feat.${feat}`) }) })
          .catch(report)
      },
    })
  }, [client, game, id, t, user])

  const play = () => {
    claimed.current = undefined
    setKind('best')
    game.start()
  }

  const playToday = async () => {
    if (!user) return
    try {
      claimed.current = await claimDailyRun(client, id, user)
    } catch (error) {
      toast.error(t('egg.dailyFailed'), { description: errorText(error, '') })
      return
    }
    setKind('today')
    game.start(dailySeed(id))
  }

  return { attach, previousBest, kind, play, playToday }
}

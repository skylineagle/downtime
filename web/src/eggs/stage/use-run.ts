import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { useCallback, useState } from 'react'
import { useUser } from '@/lib/auth'
import { errorText } from '@/lib/errors'
import { useI18n } from '@/lib/i18n'
import type { GameId } from '../catalog'
import type { Game } from '../engine/game'
import { knownBest, saveScore } from '../egg-queries'
import { mountGame } from './mount-game'

export function useRun(id: GameId, game: Game) {
  const client = useQueryClient()
  const user = useUser()?.id
  const { t } = useI18n()
  const [previousBest, setPreviousBest] = useState(0)

  const attach = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return
    return mountGame(canvas, game, (score) => {
      if (!user) return
      setPreviousBest(knownBest(client, id, user))
      saveScore(client, id, user, score).catch((error: unknown) => toast.error(t('egg.scoreFailed'), { description: errorText(error, '') }))
    })
  }, [client, game, id, t, user])

  return { attach, previousBest }
}

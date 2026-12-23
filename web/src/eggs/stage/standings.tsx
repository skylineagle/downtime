import type { FC } from 'react'
import { ProfilePhoto } from '@/components/profile-photo'
import { avatarStyles } from '@/components/ui/control-styles'
import { useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import type { GameId } from '../catalog'
import { useBoard, type BoardKind } from './use-board'
import { useScoreText } from './use-score-text'

export interface StandingsProps {
  game: GameId
  limit: number
  kind?: BoardKind
}

export const Standings: FC<StandingsProps> = ({ game, limit, kind = 'best' }) => {
  const { t } = useI18n()
  const me = useUser()?.id
  const scoreText = useScoreText()
  const { data, isError } = useBoard(kind)
  if (isError) return <p className="px-2.5 text-(--mute) text-[0.9375rem]" role="alert">{t('egg.scoresFailed')}</p>
  if (!data) return null

  const rows = data.filter((row) => row.game === game && row.score > 0).map((row, index) => ({ ...row, rank: index + 1 }))
  if (!rows.length) return <p className="px-2.5 text-(--mute) text-[0.9375rem]">{t(kind === 'best' ? 'egg.noScores' : 'egg.noRunsToday')}</p>
  const shown = rows.filter((row) => row.rank <= limit || row.user === me)

  return (
    <ol className="grid" data-testid="standings">
      {shown.map((row) => (
        <li key={row.id} data-me={row.user === me || undefined} value={row.rank}
          className="grid grid-cols-[1.5rem_auto_minmax(0,1fr)_auto] items-center gap-3 py-2 px-2.5 rounded-(--r) data-me:bg-(--acc-soft)">
          <span className={`num text-center text-[0.9375rem] ${row.rank === 1 ? 'text-(--acc) font-[700]' : 'text-(--mute)'}`}>{row.rank}</span>
          <span className={avatarStyles}><ProfilePhoto user={row.expand?.user ?? null} /></span>
          <bdi className="truncate font-[500]">{row.expand?.user?.name ?? t('egg.someone')}</bdi>
          <bdi className="num font-[600]">{scoreText(game, row.score)}</bdi>
        </li>
      ))}
    </ol>
  )
}

import { useUser } from '@/lib/auth'
import type { GameId } from '../catalog'
import { useScores } from '../egg-queries'

export interface Rival {
  name: string
  score: number
}

const firstNameOf = (name: string) => name.split(' ')[0]

export function useRivals(game: GameId): Rival[] | undefined {
  const me = useUser()?.id
  const { data, isError } = useScores()
  if (isError) return []
  return data?.filter((row) => row.game === game && row.user !== me && row.expand?.user?.name)
    .map(({ score, expand }) => ({ name: firstNameOf(expand?.user?.name ?? ''), score }))
}

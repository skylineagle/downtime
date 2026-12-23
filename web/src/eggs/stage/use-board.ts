import { useDailyRuns, useScores } from '../egg-queries'

export type BoardKind = 'best' | 'today'

export function useBoard(kind: BoardKind) {
  const best = useScores()
  const today = useDailyRuns()
  return kind === 'best' ? best : today
}

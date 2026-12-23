import { affected, approvers, type Downtime } from '@/lib/pb'

export type Genre = 'western' | 'horror' | 'space' | 'heist'

const DAWN = 5
const FLEET = 5
const QUICK_MS = 60 * 60_000

export function genreOf(downtime: Downtime): Genre | undefined {
  if (approvers(downtime).some(({ state }) => state === 'rejected')) return 'western'
  const scheduled = Boolean(downtime.start) && downtime.status !== 'postponed'
  if (scheduled && new Date(downtime.start).getHours() < DAWN) return 'horror'
  if (affected(downtime).length >= FLEET) return 'space'
  if (scheduled && Date.parse(downtime.end) - Date.parse(downtime.start) <= QUICK_MS) return 'heist'
  return undefined
}

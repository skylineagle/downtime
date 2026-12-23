import type { FC } from 'react'
import { isLive, type Downtime } from '@/lib/pb'
import { useDowntimes } from '@/lib/queries'
import { Theatre } from './theatre'

export interface TrailerProps {
  downtime?: Downtime
  onClosed: () => void
}

const nextUp = (downtimes: Downtime[]) =>
  downtimes.filter((downtime) => isLive(downtime, Date.now())).sort((a, b) => a.start.localeCompare(b.start)).at(0)

export const Trailer: FC<TrailerProps> = ({ downtime, onClosed }) => {
  const { data = [], isPending } = useDowntimes()
  if (!downtime && isPending) return null
  return <Theatre downtime={downtime ?? nextUp(data) ?? data.at(0)} onClosed={onClosed} />
}

export default Trailer

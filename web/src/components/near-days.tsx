import { addDays, isSameDay, nextSaturday, startOfDay } from 'date-fns'
import { useState, type FC } from 'react'
import { choiceChip } from '@/components/ui/control-styles'
import { useFormat } from '@/lib/i18n'

export interface NearDaysProps {
  selected: Date | null
  onPick: (day: Date) => void
}

export const NearDays: FC<NearDaysProps> = ({ selected, onPick }) => {
  const f = useFormat()
  const [today] = useState(() => startOfDay(new Date()))
  const tomorrow = addDays(today, 1)
  return (
    <div className="flex flex-wrap gap-1.5 mb-2.5">
      {[today, tomorrow, nextSaturday(tomorrow)].map((near, index) => (
        <button key={near.getTime()} type="button" className={choiceChip} aria-pressed={!!selected && isSameDay(near, selected)} onClick={() => onPick(near)}>
          {index < 2 ? f.day(near) : f.date(near, 'EEEE')}
        </button>
      ))}
    </div>
  )
}

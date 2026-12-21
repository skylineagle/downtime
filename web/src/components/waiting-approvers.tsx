import type { FC } from 'react'
import { Av } from '@/components/bits'
import { GroupedPeople } from '@/components/downtime-view'
import { personRow } from '@/components/ui/control-styles'
import { useI18n } from '@/lib/i18n'
import type { Participant } from '@/lib/pb'

export type WaitingApproversProps = {
  people: Participant[]
}

export const WaitingApprovers: FC<WaitingApproversProps> = ({ people }) => {
  const { t } = useI18n()
  return (
    <GroupedPeople size={20} openUpTo={6} people={people} keyOf={(p) => p.id} groupOf={(p) => p.group_name || undefined}
      searchOf={(p) => [p.expand?.user?.name, p.expand?.user?.email].join(' ')}
      renderPerson={(p) => (
        <li className={personRow}>
          <Av name={p.expand?.user?.name} className="border border-dashed border-(--line2) bg-transparent text-(--mute)" />
          <span className="pm flex min-w-0 flex-col [&_small]:wrap-anywhere">
            <b className="font-[400] text-(--mute) wrap-anywhere"><bdi>{p.expand?.user?.name || p.expand?.user?.email}</bdi></b>
            <small>{t('req.notAsked')}</small>
          </span>
        </li>
      )} />
  )
}

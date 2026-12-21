import type { FC } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import type { Downtime } from '@/lib/pb'
import { isSentBack } from '@/lib/requests'

export type OwnerBarProps = {
  d: Downtime
  onDelete: () => void
}

export const OwnerBar: FC<OwnerBarProps> = ({ d, onDelete }) => {
  const { t } = useI18n()
  return (
    <>
      {!isSentBack(d) && <Button asChild variant="default"><Link to={`/downtimes/${d.id}/edit`}><Icon name="edit" />{t('req.edit')}</Link></Button>}
      <Button type="button" variant="ghost" onClick={onDelete}>{t('act.delete')}</Button>
    </>
  )
}

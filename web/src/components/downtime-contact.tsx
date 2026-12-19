import type { FC } from 'react'
import { Av } from '@/components/bits'
import { Icon } from '@/components/icons'
import { useI18n } from '@/lib/i18n'
import type { User } from '@/lib/pb'

export type DowntimeContactProps = {
  contact: Pick<User, 'name' | 'email'>
  subject: string
}

export const DowntimeContact: FC<DowntimeContactProps> = ({ contact, subject }) => {
  const { t } = useI18n()
  return (
    <div className="d-contact">
      <Av name={contact.name} />
      <div>
        {contact.email ? (
          <a href={`mailto:${contact.email}?subject=${encodeURIComponent(subject)}`}>
            <bdi>{contact.name}</bdi><Icon name="mail" />
          </a>
        ) : <b><bdi>{contact.name}</bdi></b>}
        <small>
          {t('detail.contact')}{contact.email && <> · <bdi dir="ltr">{contact.email}</bdi></>}
        </small>
      </div>
    </div>
  )
}

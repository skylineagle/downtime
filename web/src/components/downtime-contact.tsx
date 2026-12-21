import type { FC } from 'react'
import { Av } from '@/components/bits'
import { Icon } from '@/components/icons'
import { useI18n } from '@/lib/i18n'
import type { User } from '@/lib/pb'

export type DowntimeContactProps = {
  contact: Pick<User, 'name' | 'email'>
  subject: string
  requested?: boolean
}

export const DowntimeContact: FC<DowntimeContactProps> = ({ contact, subject, requested = false }) => {
  const { t } = useI18n()
  return (
    <div className="d-contact flex items-center gap-3 mb-4 leading-[1.35] [&>.av]:size-11 [&>.av]:text-[0.9375rem]">
      <Av name={contact.name} />
      <div className="min-w-0 wrap-anywhere">
        {contact.email ? (
          <a className="inline-flex items-center gap-2 max-w-full font-[600] [&_bdi]:min-w-0
            [&_.ico]:text-(--mute) [&_.ico]:[transition:color_0.15s] hover:underline hover:underline-offset-[0.2em]
            [&:hover_.ico]:text-(--ink)" href={`mailto:${contact.email}?subject=${encodeURIComponent(subject)}`}>
            <bdi>{contact.name}</bdi><Icon name="mail" />
          </a>
        ) : <b className="font-[600]"><bdi>{contact.name}</bdi></b>}
        <small className="block text-[0.875rem]">
          {requested && `${t('req.requestedThis')} · `}{t('detail.contact')}{contact.email && <> · <bdi dir="ltr">{contact.email}</bdi></>}
        </small>
      </div>
    </div>
  )
}

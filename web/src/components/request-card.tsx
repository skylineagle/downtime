import type { FC } from 'react'
import { Link } from 'react-router'
import { Quote } from '@/components/bits'
import { systemsOf, When } from '@/components/downtime-view'
import { Icon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import { firstName } from '@/lib/names'
import { approvers, participants, type Downtime } from '@/lib/pb'

export type RequestCardProps = {
  d: Downtime
  kind: 'review' | 'sentBack'
  titleId: string
}

export const RequestCard: FC<RequestCardProps> = ({ d, kind, titleId }) => {
  const { t, tn } = useI18n()
  const page = `/downtimes/${d.id}`
  const systems = systemsOf(d)
  const asked = approvers(d).length
  const informed = participants(d).length - asked
  const reviewing = kind === 'review'
  return (
    <>
      <div className="need-txt flex min-w-0 flex-col gap-[2px]">
        <span className="need-k text-[0.8125rem] font-[500] text-(--mute)">
          {reviewing ? t('req.asksYou', { name: firstName(d.expand?.creator?.name) }) : t('req.sentThisBack', { name: firstName(d.expand?.reviewed_by?.name) })}
        </span>
        <Link to={page} id={titleId} className="need-name text-[1.03125rem] font-[600] wrap-anywhere hover:underline hover:underline-offset-[0.1875rem] hover:decoration-(--line2)"><bdi>{d.name}</bdi></Link>
        <span className="muted text-(--mute)"><When d={d} />{systems && <> · <bdi>{systems}</bdi></>}</span>
        {reviewing
          ? <span className="need-m mt-1.5 max-w-[60ch] text-[0.90625rem] text-(--ink2)">{t('req.cardPeople', { approve: tn('common.people', asked), inform: informed })}</span>
          : d.review_note && <Quote>{d.review_note}</Quote>}
      </div>
      <div className="need-act flex flex-wrap items-center justify-end gap-2 [@media(max-width:43.75em)]:justify-start">
        <Button asChild variant="default">
          {reviewing
            ? <Link to={page}><Icon name="review" />{t('req.open')}</Link>
            : <Link to={`${page}/edit`}><Icon name="edit" />{t('req.edit')}</Link>}
        </Button>
      </div>
    </>
  )
}

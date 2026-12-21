import type { FC } from 'react'
import { Link } from 'react-router'
import { Quote } from '@/components/bits'
import { Icon } from '@/components/icons'
import { RequestStep } from '@/components/request-step'
import { Button } from '@/components/ui/button'
import { textButton } from '@/components/ui/control-styles'
import { useNow } from '@/hooks/use-now'
import { usePublish } from '@/hooks/use-publish'
import { useRefreshDowntimes } from '@/hooks/use-refresh-downtimes'
import { isAdmin, useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { firstName } from '@/lib/names'
import { approvers, type Downtime } from '@/lib/pb'
import { takeBackRequest, useAction } from '@/lib/queries'
import { isRequester, isReviewing, isSentBack } from '@/lib/requests'

export type ReviewStepProps = {
  d: Downtime
  onSendBack: () => void
}

const body = 'text-[0.9375rem] text-(--ink2) text-pretty'
const actions = 'mt-1 grid gap-2'

export const ReviewStep: FC<ReviewStepProps> = ({ d, onSendBack }) => {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const now = useNow(d.start)
  const { publish, publishing } = usePublish(d)
  const { run, pending: takingBack } = useAction()
  const refresh = useRefreshDowntimes()

  const requester = firstName(d.expand?.creator?.name)
  const reviewer = d.expand?.reviewer?.name ?? ''
  const reviewedBy = firstName(d.expand?.reviewed_by?.name)
  const own = isRequester(d, user)

  if (isSentBack(d)) return (
    <RequestStep position={1} state="current" title={t('req.sentBackBy', { name: reviewedBy })}>
      {d.review_note && <Quote>{d.review_note}</Quote>}
      {own && (
        <div className={actions}>
          <Button asChild variant="default"><Link to={`/downtimes/${d.id}/edit`}><Icon name="edit" />{t('req.edit')}</Link></Button>
        </div>
      )}
    </RequestStep>
  )

  if (!isReviewing(d)) return (
    <RequestStep position={1} state="done" title={t('req.publishedBy', { name: reviewedBy })}>
      {d.reviewed_at && <p className="text-[0.875rem] text-(--mute)">{f.day(d.reviewed_at)}, <bdi dir="ltr">{f.hm(d.reviewed_at)}</bdi></p>}
    </RequestStep>
  )

  if (!isAdmin(user)) {
    const takeBack = () => void run('take-back', () => takeBackRequest(d.id), t('req.takenBack')).then((ok) => ok && refresh())
    return (
      <RequestStep position={1} state="current" title={t('req.review')}>
        <p className={body}>{t('req.checking', { name: reviewer })}{own && ` ${t('req.emailEitherWay')}`}</p>
        {own && (
          <div className={actions}>
            <Button type="button" busy={takingBack} onClick={takeBack}><Icon name="edit" />{t('req.takeBack')}</Button>
          </div>
        )}
      </RequestStep>
    )
  }

  const startPassed = !!d.start && new Date(d.start).getTime() <= now
  return (
    <RequestStep position={1} state="current" title={t('req.review')}>
      <p className={body}>
        {d.reviewer === user?.id ? t('req.askedYou', { name: requester }) : t('req.askedOther', { name: requester, reviewer })} {t('req.nobodyEmailed')}
      </p>
      {!approvers(d).length && <p className={body}>{t('req.noApprovers')}</p>}
      {startPassed && (
        <p className="text-[0.9375rem] text-(--danger)">
          {t('req.startPassed')} <Link className={textButton} to={`/downtimes/${d.id}/edit`}>{t('req.setTime')}</Link>
        </p>
      )}
      <div className={actions}>
        <Button type="button" variant="default" busy={publishing} disabled={startPassed} onClick={() => void publish()}><Icon name="send" />{t('act.publish')}</Button>
        <Button type="button" disabled={publishing} onClick={onSendBack}><Icon name="rollback" />{t('req.sendBack')}</Button>
      </div>
    </RequestStep>
  )
}

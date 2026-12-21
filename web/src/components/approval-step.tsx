import type { FC, ReactNode } from 'react'
import { RequestStep } from '@/components/request-step'
import { WaitingApprovers } from '@/components/waiting-approvers'
import { AnimatedNumber } from '@/components/ui/animated-number'
import { isAdmin, useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { firstName } from '@/lib/names'
import { approvers, type Downtime, type Status } from '@/lib/pb'

export type ApprovalStepProps = {
  d: Downtime
  children: ReactNode
}

const SETTLED: readonly Status[] = ['approved', 'started', 'finished']

export const ApprovalStep: FC<ApprovalStepProps> = ({ d, children }) => {
  const user = useUser()
  const { t, tn } = useI18n()
  const people = approvers(d)
  const published = d.status !== 'draft'
  const approved = people.filter((p) => p.state === 'approved').length
  const count = published ? <AnimatedNumber value={approved} text={`${approved}/${people.length}`} /> : tn('common.people', people.length)
  const publisher = firstName((d.expand?.reviewer ?? d.expand?.reviewed_by)?.name)
  return (
    <RequestStep position={2} state={!published ? 'todo' : SETTLED.includes(d.status) ? 'done' : 'current'}
      title={<>{t('detail.approvals')} {people.length > 0 && <span className="ms-1 font-[500] text-(--mute) tabular-nums">{count}</span>}</>}>
      {!people.length ? <p className="text-[0.9375rem] text-(--mute)">{t('detail.noApprovers')}</p>
        : published ? children
        : (
          <>
            <p className="text-[0.9375rem] text-(--ink2)">{isAdmin(user) ? t('req.askedOnPublish') : t('req.askedWhenPublished', { name: publisher })}</p>
            <WaitingApprovers people={people} />
          </>
        )}
    </RequestStep>
  )
}

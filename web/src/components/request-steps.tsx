import type { FC, ReactNode } from 'react'
import { ApprovalStep } from '@/components/approval-step'
import { ReviewStep } from '@/components/review-step'
import { useI18n } from '@/lib/i18n'
import type { Downtime } from '@/lib/pb'

export type RequestStepsProps = {
  d: Downtime
  onSendBack: () => void
  children: ReactNode
}

export const RequestSteps: FC<RequestStepsProps> = ({ d, onSendBack, children }) => {
  const { t } = useI18n()
  return (
    <ol aria-label={t('req.steps')} className="[@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-people>&]:[flex:0_1_auto]
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:-m-1 [@media(min-width:62.5em)_and_(min-height:37.5em)]:min-h-36
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:overflow-y-auto [@media(min-width:62.5em)_and_(min-height:37.5em)]:p-1
      [scrollbar-width:thin]">
      <ReviewStep d={d} onSendBack={onSendBack} />
      <ApprovalStep d={d}>{children}</ApprovalStep>
    </ol>
  )
}

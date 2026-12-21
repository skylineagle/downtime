import { motion } from 'motion/react'
import type { FC, ReactNode } from 'react'
import { useI18n } from '@/lib/i18n'
import type { Schedule, ScheduleQuestion } from '@/hooks/use-schedule'
import { easeEnter } from '@/lib/motion'

export interface ScheduleBlankProps {
  schedule: Schedule
  question: ScheduleQuestion
  label: string
  isEmpty: boolean
  className: string
  children: ReactNode
}

export const ScheduleBlank: FC<ScheduleBlankProps> = ({ schedule, question, label, isEmpty, className, children }) => {
  const { t } = useI18n()
  const isAsked = schedule.question === question
  return (
    <button type="button" id={`schedule-${question}`} className={`relative ${className}`} aria-expanded={isAsked} aria-controls="schedule-question"
      aria-invalid={(isAsked && schedule.refused) || undefined} aria-describedby={isAsked && schedule.refused ? 'schedule-error' : undefined}
      onClick={() => schedule.ask(question)}>
      <span className="sr-only">{label} {isEmpty && t('form.notSet')} </span>
      <span key={String(isEmpty)} aria-hidden={isEmpty || undefined}
        className={`block ${schedule.answered === question ? '[animation:dt-enter_0.24s_var(--ease-enter)]' : ''}`}>{children}</span>
      {isAsked && (
        <motion.span layoutId="schedule-ring" aria-hidden="true" className="absolute -inset-1.5 border-[1.5px] border-(--acc) pointer-events-none"
          style={{ borderRadius: 14 }} transition={{ duration: 0.26, ease: easeEnter }} />
      )}
    </button>
  )
}

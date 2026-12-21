import type { FC } from 'react'
import type { RequestStepState } from '@/components/request-step'
import { useI18n } from '@/lib/i18n'

export type StepStateLabelProps = {
  state: RequestStepState
}

const LABELS = { current: 'form.stepCurrent', done: 'form.stepDone', todo: 'form.stepUpcoming' } as const

export const StepStateLabel: FC<StepStateLabelProps> = ({ state }) => {
  const { t } = useI18n()
  return <span className="sr-only">, {t(LABELS[state])}</span>
}

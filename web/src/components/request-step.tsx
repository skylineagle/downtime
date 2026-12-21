import type { FC, ReactNode } from 'react'
import { DrawnCheck } from '@/components/ui/drawn-check'
import { StepStateLabel } from '@/components/step-state-label'

export type RequestStepState = 'current' | 'done' | 'todo'

export type RequestStepProps = {
  position: number
  state: RequestStepState
  title: ReactNode
  children?: ReactNode
}

const DOT_STYLES: Record<RequestStepState, string> = {
  current: 'bg-(--ink) text-(--bg) [box-shadow:inset_0_0_0_1.5px_var(--ink)]',
  done: 'bg-(--soft) text-(--ink)',
  todo: 'text-(--mute) [box-shadow:inset_0_0_0_1.5px_var(--line2)]',
}

export const RequestStep: FC<RequestStepProps> = ({ position, state, title, children }) => (
  <li className="group/step relative grid grid-cols-[1.75rem_minmax(0,_1fr)] gap-x-3.5 pb-6 last:pb-0" data-state={state}
    aria-current={state === 'current' ? 'step' : undefined}>
    <span className="absolute top-8.5 bottom-1.5 start-[0.8125rem] w-[1.5px] bg-(--line2) group-last/step:hidden" aria-hidden="true" />
    <span className={`grid size-7 place-items-center rounded-full text-[0.8125rem] font-[600] tabular-nums ${DOT_STYLES[state]}`} aria-hidden="true">
      {state === 'done' ? <DrawnCheck /> : position}
    </span>
    <div className="grid min-w-0 gap-2 [align-content:start]">
      <h2 className={`text-[1rem] font-[600] leading-[1.75rem] ${state === 'todo' ? 'text-(--mute)' : 'text-(--ink)'}`}>
        {title}<StepStateLabel state={state} />
      </h2>
      {children}
    </div>
  </li>
)

import { addMinutes, startOfDay } from 'date-fns'
import type { FC } from 'react'
import { AnswerChips } from '@/components/answer-chips'
import { EndModeSwitch } from '@/components/end-mode-switch'
import { MonthPicker } from '@/components/month-picker'
import { NearDays } from '@/components/near-days'
import { FieldError } from '@/components/ui/field-error'
import { Travel } from '@/components/ui/travel'
import type { Schedule, ScheduleQuestion as Question } from '@/hooks/use-schedule'
import { useFormat, useI18n } from '@/lib/i18n'
import { atClock, clockOf } from '@/lib/schedule'

export interface ScheduleQuestionProps {
  schedule: Schedule
  question: Question
}

const ORDER: Question[] = ['day', 'time', 'length', 'endDay', 'endTime']
const HEADING = { day: 'form.askDay', time: 'form.askTime', length: 'form.askEnd', endDay: 'form.askEnd', endTime: 'form.askEnd' } as const
const REFUSAL = { day: 'form.needDay', time: 'form.needTime', length: 'form.needLength', endDay: 'form.needEndDay', endTime: 'form.needEndTime' } as const
const START_HOURS = [8, 9, 12, 17, 18, 19, 20, 21, 22, 23, 0].map((hour) => hour * 60)
const END_HOURS = [0, 1, 2, 4, 6, 8, 12, 18, 20, 21, 22, 23].map((hour) => hour * 60)
const LENGTHS = [30, 60, 90, 120, 180, 240, 360, 480, 720]

const including = (options: number[], value: number | null) => value === null || options.includes(value) ? options : [...options, value]

function focusAnswer(node: HTMLDivElement | null) {
  const canHover = window.matchMedia('(hover: hover)').matches
  const answer = canHover && node?.querySelector<HTMLElement>('input, [tabindex="0"]')
  ;(answer || node)?.focus({ preventScroll: true })
}

export const ScheduleQuestion: FC<ScheduleQuestionProps> = ({ schedule, question }) => {
  const { t } = useI18n()
  const f = useFormat()
  const { start, end, endDay } = schedule
  const clockChip = (clock: number) => ({ value: clock, label: f.hm(atClock(schedule.day ?? new Date(), clock)) })
  const typing = { typed: schedule.typed, onType: schedule.setTyped, onSubmitTyped: schedule.submitTyped }
  const isAboutEnd = question === 'length' || question === 'endDay' || question === 'endTime'

  const answers: Record<Question, () => React.ReactNode> = {
    day: () => <MonthPicker selected={schedule.day} onPick={schedule.setDay} />,
    time: () => (
      <AnswerChips {...typing} label={t('form.startTime')} chips={including(START_HOURS, schedule.clock).map(clockChip)} selected={schedule.clock}
        onPick={schedule.setClock} placeholder={t('form.typeTime')} error={schedule.rejected ? t('form.badClock') : ''} />
    ),
    length: () => (
      <AnswerChips {...typing} label={t('form.duration')} selected={schedule.minutes} onPick={schedule.setMinutes}
        chips={including(LENGTHS, schedule.minutes).map((length) => ({
          value: length, label: f.duration(length), detail: start ? t('form.until', { time: f.hm(addMinutes(start, length)) }) : undefined,
        }))}
        placeholder={t('form.typeDuration')} error={schedule.rejected ? t('form.badLength') : ''} />
    ),
    endDay: () => <MonthPicker selected={endDay} startAt={start} isDisabled={(day) => !!start && day < startOfDay(start)} onPick={schedule.setEndDay} />,
    endTime: () => (
      <AnswerChips {...typing} label={t('form.endTime')} selected={end && clockOf(end)} onPick={schedule.setEndClock}
        chips={including(END_HOURS, end && clockOf(end)).filter((clock) => schedule.lengthTo(clock) > 0).map(clockChip)}
        placeholder={t('form.typeEndTime')} error={schedule.rejected ? t('form.badEndTime') : ''} />
    ),
  }

  return (
    <div id="schedule-question" role="group" aria-labelledby="schedule-question-title"
      className="grid gap-x-6 items-start [@container(min-width:34.5rem)]:grid-cols-[17rem_minmax(0,_1fr)]">
      <div>
        <h3 id="schedule-question-title" className="m-0 mb-2.5 text-[1rem] font-[600]" aria-live="polite">{t(HEADING[question])}</h3>
        {schedule.refused && <FieldError id="schedule-error" className="mb-2.5">{t(REFUSAL[question])}</FieldError>}
        {question === 'day' && <NearDays selected={schedule.day} onPick={schedule.setDay} />}
        {isAboutEnd && <EndModeSwitch endsOnDate={question !== 'length'} onChange={(onDate) => schedule.ask(onDate ? 'endDay' : 'length')} />}
      </div>
      <Travel position={ORDER.indexOf(question)}>
        <div ref={focusAnswer} tabIndex={-1} className="outline-none">{answers[question]()}</div>
      </Travel>
    </div>
  )
}

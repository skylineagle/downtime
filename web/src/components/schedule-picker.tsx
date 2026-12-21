import type { FC } from 'react'
import { Num } from '@/components/bits'
import { CalendarDay } from '@/components/calendar-day'
import { RollbackPicker } from '@/components/rollback-picker'
import { ScheduleBlank } from '@/components/schedule-blank'
import { ScheduleNotes } from '@/components/schedule-notes'
import { ScheduleQuestion } from '@/components/schedule-question'
import { timeBlank, windowArrow, windowEnd, windowLayout, windowMiddle } from '@/components/ui/control-styles'
import type { Schedule } from '@/hooks/use-schedule'
import { useFormat, useI18n } from '@/lib/i18n'

export interface SchedulePickerProps {
  schedule: Schedule
  rollback: number
  passed: boolean
  error: string
  excluded: (string | undefined)[]
  onRollback: (rollback: number) => void
}

const pageButton = `rounded-(--rl) font-[400] leading-[1.55] text-[1rem] [&_.cal-page]:[transition:border-color_0.15s]
  hover:[&_.cal-page]:border-(--mute) [@media(max-height:42em)]:[&_.cal-page>b]:text-[1.375rem] [@media(max-height:42em)]:[&_.cal-page>b]:pt-1`
const openLine = `[&::before]:[background:none]! [&::before]:[border-top:1px_dashed_var(--line2)] [&::after]:hidden`
const drawnLine = `[&::before]:[transform-origin:left] [[dir=rtl]_&::before]:[transform-origin:right]
  [&::before]:[animation:dt-line_0.3s_var(--ease-enter)] [&::after]:[animation:dt-fade_0.1s_0.18s_both]`
const landing = `[--travel:1] [--travel-x:-0.6rem] [animation:dt-travel_0.24s_0.16s_var(--ease-enter)_both]`
const shortScreenEnd = `[@media(min-width:47.5em)_and_(max-height:42em)]:grid-flow-col [@media(min-width:47.5em)_and_(max-height:42em)]:items-center`
const emptyBlank = 'text-(--mute)!'

export const SchedulePicker: FC<SchedulePickerProps> = ({ schedule, rollback, passed, error, excluded, onRollback }) => {
  const { t } = useI18n()
  const f = useFormat()
  const { day, start, end, endDay, minutes, question, completed, areaRef } = schedule
  const hasClock = schedule.clock !== null
  const line = !end ? openLine : completed ? drawnLine : ''
  return (
    <div className="schedule pt-1.5 px-1.5">
      <div className={`${windowLayout} max-w-md`}>
        <span className={`${windowEnd} ${shortScreenEnd}`}>
          <ScheduleBlank schedule={schedule} question="day" label={t('form.startDate')} isEmpty={!day} className={pageButton}>
            <CalendarDay at={day} />
          </ScheduleBlank>
          <ScheduleBlank schedule={schedule} question="time" label={t('form.startTime')} isEmpty={!hasClock} className={`${timeBlank} ${hasClock ? '' : emptyBlank}`}>
            <Num>{start ? f.hm(start) : '--:--'}</Num>
          </ScheduleBlank>
        </span>
        <span className={windowMiddle}>
          <small>{day ? f.soon(day.toISOString()) : <>&nbsp;</>}</small>
          <i className={`${windowArrow} ${line}`} />
          <ScheduleBlank schedule={schedule} question="length" label={t('form.duration')} isEmpty={!minutes}
            className={`${timeBlank} text-[1.0625rem]! ${minutes ? '' : emptyBlank}`}>
            {minutes ? f.duration(minutes) : t('form.howLong')}
          </ScheduleBlank>
        </span>
        <span key={String(completed)} className={`${windowEnd} ${shortScreenEnd} ${completed ? landing : ''}`}>
          <ScheduleBlank schedule={schedule} question="endDay" label={t('form.endDate')} isEmpty={!endDay} className={pageButton}>
            <CalendarDay at={endDay} />
          </ScheduleBlank>
          <ScheduleBlank schedule={schedule} question="endTime" label={t('form.endTime')} isEmpty={!end} className={`${timeBlank} ${end ? '' : emptyBlank}`}>
            <Num>{end ? f.hm(end) : '--:--'}</Num>
          </ScheduleBlank>
        </span>
      </div>
      <div ref={areaRef} className="mt-5 pt-4 [@media(max-height:45em)]:mt-3 [@media(max-height:45em)]:pt-3 [border-top:1px_solid_var(--line)]">
        {question && <ScheduleQuestion schedule={schedule} question={question} />}
        {!question && start && end && minutes && (
          <div className={completed ? '[animation:dt-fade_0.2s_ease]' : ''}>
            <RollbackPicker end={end} minutes={minutes} rollback={rollback} onChange={onRollback} />
            <ScheduleNotes start={start} end={end} passed={passed} error={error} excluded={excluded} />
          </div>
        )}
      </div>
    </div>
  )
}

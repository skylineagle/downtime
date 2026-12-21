import { addMinutes, isSameMinute, startOfDay } from 'date-fns'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { animateHeight } from '@/lib/animate-height'
import { atClock, clockOf, minutesBetween, parseClock, parseLength } from '@/lib/schedule'

export type ScheduleQuestion = 'day' | 'time' | 'length' | 'endDay' | 'endTime'

export interface ScheduleWindow {
  start: Date
  end: Date
}

interface Draft {
  day: Date | null
  clock: number | null
  minutes: number | null
  endDay: Date | null
  endsOnDate: boolean
  question: ScheduleQuestion | null
  typed: string
  rejected: boolean
  refused: boolean
  answered: ScheduleQuestion | null
  completed: boolean
}

const EMPTY: Draft = {
  day: null, clock: null, minutes: null, endDay: null, endsOnDate: false,
  question: 'day', typed: '', rejected: false, refused: false, answered: null, completed: false,
}

const PREVIOUS: Record<ScheduleQuestion, ScheduleQuestion | null> = {
  day: null, time: 'day', length: 'time', endDay: 'time', endTime: 'endDay',
}

function missingIn({ day, clock, minutes, endDay, endsOnDate }: Draft): ScheduleQuestion | null {
  if (!day) return 'day'
  if (clock === null) return 'time'
  if (minutes !== null) return null
  if (!endsOnDate) return 'length'
  return endDay ? 'endTime' : 'endDay'
}

function draftOf(initial: ScheduleWindow | null): Draft {
  if (!initial) return EMPTY
  const { start, end } = initial
  const filled: Draft = { ...EMPTY, day: startOfDay(start), clock: clockOf(start), minutes: end > start ? minutesBetween(start, end) : null }
  return { ...filled, question: missingIn(filled) }
}

/** The start and end of a downtime, asked one question at a time until both are known. */
export function useSchedule(initial: ScheduleWindow | null) {
  const [first] = useState(initial)
  const [draft, setDraft] = useState(() => draftOf(first))
  const areaRef = useRef<HTMLDivElement>(null)

  const { day, clock, minutes, question } = draft
  const typedStart = day && clock !== null ? atClock(day, clock) : null
  // Keep the original instants on unrelated edits, including repeated times when DST ends.
  const isFirstStart = !!first && !!typedStart && isSameMinute(typedStart, first.start)
  const start = isFirstStart ? first.start : typedStart
  const isFirstEnd = isFirstStart && minutes === minutesBetween(first.start, first.end)
  const end = isFirstEnd ? first.end : start && minutes !== null ? addMinutes(start, minutes) : null
  const endDay = end ?? draft.endDay
  const missing = missingIn(draft)

  const update = (changes: Partial<Draft>) => {
    const change = () => setDraft((current) => ({ ...current, typed: '', rejected: false, refused: false, answered: null, completed: false, ...changes }))
    if (areaRef.current) animateHeight(areaRef.current, change)
    else flushSync(change)
  }
  const answer = (answered: ScheduleQuestion, changes: Partial<Draft>) => {
    const next = missingIn({ ...draft, ...changes })
    update({ ...changes, question: next, answered, completed: missing !== null && next === null })
    if (!next) document.getElementById(`schedule-${answered}`)?.focus({ preventScroll: true })
  }

  const setDay = (next: Date) => answer('day', { day: next, endDay: draft.endDay && draft.endDay < next ? null : draft.endDay })
  const setClock = (next: number) => answer('time', { clock: next })
  const setMinutes = (next: number) => answer('length', { minutes: next, endDay: null, endsOnDate: false })
  const setEndDay = (next: Date) => {
    const length = start && end ? minutesBetween(start, atClock(next, clockOf(end))) : 0
    answer('endDay', { endsOnDate: true, endDay: next, minutes: length > 0 ? length : null })
  }
  const lengthTo = (endClock: number) => start && endDay ? minutesBetween(start, atClock(endDay, endClock)) : 0
  const setEndClock = (next: number) => answer('endTime', { endsOnDate: true, endDay: null, minutes: lengthTo(next) })

  const ask = (wanted: ScheduleQuestion) => {
    if (wanted === question) return missing ? undefined : update({ question: null })
    if (wanted === 'day' || (wanted === 'time' && day)) return update({ question: wanted })
    if (!start) return update({ question: missing })
    if (wanted === 'length') return update({ question: wanted, endsOnDate: false, endDay: null })
    update({ question: wanted === 'endTime' && !endDay ? 'endDay' : wanted, endsOnDate: true })
  }

  const submitTyped = () => {
    const typedClock = parseClock(draft.typed)
    const typedLength = parseLength(draft.typed)
    if (question === 'time' && typedClock !== null) setClock(typedClock)
    else if (question === 'length' && typedLength) setMinutes(typedLength)
    else if (question === 'endTime' && typedClock !== null && lengthTo(typedClock) > 0) setEndClock(typedClock)
    else setDraft((current) => ({ ...current, rejected: true }))
  }

  /** Move on inside the schedule. False when there is nothing left to do here, or the open question has no answer. */
  const goForward = () => {
    if (question && draft.typed.trim()) {
      submitTyped()
      return true
    }
    if (missing && missing !== question) {
      update({ question: missing })
      return true
    }
    if (!missing) setDraft((current) => ({ ...current, question: null, answered: null, completed: false }))
    return false
  }

  /** Return to the question before this one. False at the first one. */
  const goBack = () => {
    const previous = question ? PREVIOUS[question] : draft.endsOnDate ? 'endTime' : 'length'
    if (previous) update({ question: previous })
    else setDraft((current) => ({ ...current, question: missing && 'day', answered: null, completed: false }))
    return previous !== null
  }

  return {
    ...draft, start, end, endDay, missing, isUnchanged: isFirstStart, areaRef,
    setDay, setClock, setMinutes, setEndDay, setEndClock, lengthTo, ask, submitTyped, goForward, goBack,
    setTyped: (typed: string) => setDraft((current) => ({ ...current, typed, rejected: false, refused: false })),
    refuse: () => setDraft((current) => ({ ...current, question: missingIn(current), refused: true })),
  }
}

export type Schedule = ReturnType<typeof useSchedule>

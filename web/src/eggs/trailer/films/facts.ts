import type { I18n, useFormat } from '@/lib/i18n'
import { affected, approvers, type Downtime, type ParticipantState } from '@/lib/pb'
import type { FilmWords } from './words'

export interface Voter {
  name: string
  state: ParticipantState
  reason?: string
}

export interface Facts {
  name: string
  admin: string
  system: string
  systems: number
  voters: Voter[]
  when: string
  moment: string
  window: string
  rollback: string
}

const DEFAULT_ROLLBACK = 30
const MINUTE_MS = 60_000

export function gatherFacts(downtime: Downtime, t: I18n['t'], format: ReturnType<typeof useFormat>, spell: FilmWords['spell']): Facts {
  const { name, start, end, status, expand } = downtime
  const scheduled = Boolean(start) && status !== 'postponed'
  const someone = t('egg.trailer.someone')
  const systems = affected(downtime)
  return {
    name,
    admin: expand?.creator?.name || someone,
    system: systems[0]?.expand?.target?.name || name,
    systems: systems.length,
    voters: approvers(downtime).map(({ expand: person, state, reason }) => ({ name: person?.user?.name || someone, state: state || 'pending', reason })),
    when: scheduled ? format.range(start, end) : t('egg.trailer.someNight'),
    moment: scheduled ? `${format.date(start, 'EEEE')}, ${format.hm(start)}` : t('egg.trailer.someNight'),
    window: scheduled ? spell(Math.round((Date.parse(end) - Date.parse(start)) / MINUTE_MS)) : t('egg.trailer.someNight'),
    rollback: spell(downtime.rollback_minutes || DEFAULT_ROLLBACK),
  }
}

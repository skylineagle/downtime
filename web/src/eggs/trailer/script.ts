import type { I18n } from '@/lib/i18n'
import type { useFormat } from '@/lib/i18n'
import { affected, approvers, type Downtime } from '@/lib/pb'

export type CueKind = 'rating' | 'studio' | 'line' | 'names' | 'countdown' | 'button' | 'black' | 'poster'
export type Backdrop = 'none' | 'stars' | 'corridor' | 'clock' | 'spotlight' | 'fuse' | 'embers'

export interface CastMember {
  name: string
  approved: boolean
}

export interface Cue {
  kind: CueKind
  from: number
  to: number
  backdrop: Backdrop
  intro?: string
  title?: string
  cast?: CastMember[]
  minutes?: number
}

export interface Poster {
  title: string
  when: string
  credits: string[]
}

export interface TrailerScript {
  cues: Cue[]
  poster: Poster
}

export const MOMENTS = {
  studio: 3.8, corridor: 8.2, system: 12.4, blackout: 16.4, clock: 20.4, admin: 25, approvers: 28.6,
  rollback: 33.6, button: 38.8, click: 42.4, silence: 42.7, title: 44.4, credits: 48,
} as const

const MOST_NAMES = 7
const DEFAULT_ROLLBACK = 30

export function writeScript(downtime: Downtime | undefined, t: I18n['t'], format: ReturnType<typeof useFormat>): TrailerScript {
  const title = downtime?.name ?? t('egg.trailer.untitled')
  const system = (downtime && affected(downtime)[0]?.expand?.target?.name) || title
  const admin = downtime?.expand?.creator?.name || t('egg.trailer.someone')
  const cast = downtime
    ? approvers(downtime).map((person): CastMember => ({ name: person.expand?.user?.name ?? '', approved: person.state === 'approved' })).filter(({ name }) => name)
    : []
  const approved = cast.filter((member) => member.approved).map(({ name }) => name)
  const minutes = downtime?.rollback_minutes || DEFAULT_ROLLBACK
  const when = downtime?.start && downtime.status !== 'postponed' ? format.range(downtime.start, downtime.end) : t('egg.trailer.someNight')
  const m = MOMENTS
  return {
    cues: [
      { kind: 'rating', from: 0.2, to: m.studio, backdrop: 'none' },
      { kind: 'studio', from: m.studio, to: m.corridor, backdrop: 'stars' },
      { kind: 'line', from: m.corridor + 0.5, to: m.system - 0.3, backdrop: 'corridor', title: t('egg.trailer.world') },
      { kind: 'line', from: m.system, to: m.blackout - 0.3, backdrop: 'corridor', intro: t('egg.trailer.oneSystem'), title: system },
      { kind: 'line', from: m.blackout, to: m.clock, backdrop: 'corridor', title: t('egg.trailer.mustGoDown') },
      { kind: 'line', from: m.clock, to: m.admin, backdrop: 'clock', intro: t('egg.trailer.oneWindow'), title: when },
      { kind: 'line', from: m.admin, to: m.approvers, backdrop: 'spotlight', intro: t('egg.trailer.oneAdmin'), title: admin },
      cast.length
        ? { kind: 'names', from: m.approvers, to: m.rollback, backdrop: 'spotlight', intro: t(cast.length === 1 ? 'egg.trailer.oneApprover' : 'egg.trailer.approvers', { n: cast.length }), cast: cast.slice(0, MOST_NAMES) }
        : { kind: 'line', from: m.approvers, to: m.rollback, backdrop: 'spotlight', intro: t('egg.trailer.noApprovers'), title: t('egg.trailer.noMercy') },
      { kind: 'countdown', from: m.rollback, to: m.button, backdrop: 'fuse', intro: t('egg.trailer.toTurnBack'), minutes },
      { kind: 'button', from: m.button, to: m.silence, backdrop: 'none', title },
      { kind: 'black', from: m.silence, to: m.title, backdrop: 'none' },
      { kind: 'poster', from: m.title, to: Infinity, backdrop: 'embers' },
    ],
    poster: {
      title,
      when,
      credits: [
        t('egg.trailer.creditBy', { name: admin }),
        ...(approved.length ? [t('egg.trailer.creditApproved', { names: approved.slice(0, 4).join(', ') })] : []),
        t('egg.trailer.creditCatering'),
        t('egg.trailer.creditServers'),
      ],
    },
  }
}

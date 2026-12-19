import { textButton, chipStyles } from '@/components/ui/control-styles'
import { Fragment, type ReactNode } from 'react'
import { BigList, MoreText, Num, SevDot } from '@/components/bits'
import { Icon } from '@/components/icons'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, type Downtime } from '@/lib/pb'

/**
 * Read-only pieces shared by the downtime page and the planner's step summaries,
 * so a finished step looks the way the downtime page will.
 */

type Moment = Date | string | undefined

export const systemsOf = (d: Downtime) => affected(d).map((a) => a.expand?.target?.name).filter(Boolean).join(', ')

/** "Sat 19 Dec · 22:00–02:00", or "Date to be decided". */
export function When({ d }: { d: Pick<Downtime, 'start' | 'end' | 'status'> }) {
  const { t } = useI18n()
  const f = useFormat()
  if (!d.start || d.status === 'postponed') return <>{t('common.tbd')}</>
  return <>{f.day(d.start)} · <Num>{f.hm(d.start)}–{f.hm(d.end)}</Num></>
}

/** "Tuesday 18 March · 20:00–22:00 · 2h · roll back by 21:30" */
export function WhenLine({ start, end, rollback, className = 'd-when max-w-88 [@media(min-width:47.5em)]:[flex:0_0_20.5rem] [@media(min-width:47.5em)]:[&:has(.no-date)]:[flex:0_1_auto] [.wsum_&]:m-0' }: { start: Moment; end: Moment; rollback?: number; className?: string }) {
  const { t } = useI18n()
  const f = useFormat()
  const rollbackAt = (e: Date | string, m: number) => f.hm(new Date(new Date(e).getTime() - m * 60000))
  const minutes = start && end ? (new Date(end).getTime() - new Date(start).getTime()) / 60000 : 0
  return (
    <p className={className}>
      {start
        ? <>{f.longDay(start)} · <Num>{f.hm(start)}–{f.hm(end!)}</Num>{minutes > 0 && <> · {f.duration(minutes)}</>}
            {!!rollback && end && <span className="d-rb"> · {t('detail.rollbackBy', { time: '' })}<Num>{rollbackAt(end, rollback)}</Num></span>}</>
        : t('common.tbd')}
    </p>
  )
}

/** Contact and tags as a definition list. */
export function Facts({ contact, tags }: { contact?: { name?: string; email?: string } | null; tags: { key: string; name: string }[] }) {
  const { t } = useI18n()
  return (
    <dl className="facts grid gap-0 [border-top:1px_solid_var(--line)] [&>div]:grid [&>div]:grid-cols-[10em_1fr] [&>div]:gap-4
      [&>div]:py-3 [&>div]:px-0 [&>div]:[border-bottom:1px_solid_var(--line)] [&_dt]:text-(--mute)
      [&_dt]:text-[0.9375rem] [&_dd]:wrap-anywhere [&_dd_.link]:ms-2 [.wsum_&>div]:grid-cols-[5.5em_minmax(0,_1fr)]
      [.wsum_&>div]:gap-3 [.wsum_&>div]:py-2 [.wsum_&>div]:px-0 [.wsum_&>div]:items-baseline
      [.wsum_&_dt]:text-[0.84375rem] [@media(max-width:43.75em)]:[&>div]:grid-cols-[1fr]
      [@media(max-width:43.75em)]:[&>div]:gap-[2px]">
      {contact && (
        <div>
          <dt>{t('detail.contact')}</dt>
          <dd>
            <bdi>{contact.name}</bdi>
            {contact.email && <><span className="muted text-(--mute)"> · </span><a className={`${textButton} sm`} href={`mailto:${contact.email}`} dir="ltr">{contact.email}</a></>}
          </dd>
        </div>
      )}
      {tags.length > 0 && (
        <div>
          <dt>{t('form.tags')}</dt>
          <dd className="flex flex-wrap gap-1.5">{tags.map((tg) => <span key={tg.key} className="tag inline-block text-[0.8125rem] bg-(--soft) rounded-(--pill) [padding:2px_0.625rem] text-(--ink2)"><bdi>{tg.name}</bdi></span>)}</dd>
        </div>
      )}
    </dl>
  )
}

/** One affected system: severity dot, name, severity · note. */
export function SystemItem({ name, color, severity, note }: { name: ReactNode; color?: string; severity: string; note?: string }) {
  return (
    <li>
      <SevDot color={color} />
      <span className="min-w-0">
        <b><bdi>{name}</bdi></b>{' '}
        <small className="sys-sev [.detail_&_+_.sys-note::before]:content-['·_']">{severity}</small>{' '}
        {note && <small className="sys-note [&::before]:content-['·_']" dir="auto">{note}</small>}
      </span>
    </li>
  )
}

/** Purpose and what it means, each under its own small heading. Renders nothing when both are empty. */
export function Prose({ purpose, meaning, as: H = 'h2', clamp }: {
  purpose?: string
  meaning?: string
  as?: 'h2' | 'h3'
  clamp?: string
}) {
  const { t } = useI18n()
  if (!purpose?.trim() && !meaning?.trim()) return null
  return (
    <section className="prose-d [.wsum_&]:grid [.wsum_&]:gap-3.5 [.wsum_&_p]:mb-0 [.wsum_&_p]:text-[0.96875rem] [&_p]:max-w-[62ch]
      [&_p]:mb-6 [&_p]:text-[1rem] [&_p]:text-(--ink2) [&_p]:whitespace-pre-wrap [&_p]:wrap-anywhere
      [&_p:last-child]:mb-0 [.detail_&]:grid [.detail_&]:gap-6 [.detail_&_p]:m-0 [.detail_&_p]:text-[1rem]
      [.detail_&_p]:leading-[1.5] [.detail_&_p]:text-left [.detail_&_p]:text-pretty [[dir=rtl]_.detail_&_p]:text-right">
      {purpose?.trim() && <div><H className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]">{t('detail.purpose')}</H><MoreText text={purpose} clamp={clamp} /></div>}
      {meaning?.trim() && <div><H className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]">{t('detail.meaning')}</H><MoreText text={meaning} clamp={clamp} /></div>}
    </section>
  )
}

export interface SystemRow { key: string; name: string; color?: string; severity: string; note?: string; search?: string }

/** Affected systems with their severity; long lists get a search and pages. */
export function SystemsList({ rows, size = 6 }: { rows: SystemRow[]; size?: number }) {
  const { t } = useI18n()
  return (
    <BigList items={rows} size={size} label={t('detail.servicesSearch')} searchText={(r) => r.search ?? [r.name, r.severity, r.note].join(' ')}>
      {(visible) => (
        <ul className="systems [border-top:1px_solid_var(--line)] [&>li]:wrap-anywhere [&>li]:flex [&>li]:gap-3 [&>li]:items-baseline
          [&>li]:py-[0.6875rem] [&>li]:px-0 [&>li]:[border-bottom:1px_solid_var(--line)] [&>li_b]:font-[500]
          [.wsum_&>li]:py-[0.4375rem] [.wsum_&>li]:px-0 [.detail_&]:grid [.detail_&]:gap-3.5 [.detail_&]:border-0
          [.detail_&>li]:p-0 [.detail_&>li]:gap-[0.6875rem] [.detail_&>li]:border-0 [.detail_&>li>span]:flex-1
          [.detail_&>li>span]:leading-[1.4] [.detail_&_b]:block">
          {visible.map((r) => <SystemItem key={r.key} name={r.name} color={r.color} severity={r.severity} note={r.note} />)}
        </ul>
      )}
    </BigList>
  )
}

/**
 * Approvers. People who came in with a group fold into one expandable row;
 * `renderPerson` draws a single person (the downtime page adds answers and actions).
 */
export function GroupedPeople<P>({ people, keyOf, groupOf, searchOf, renderPerson, groupNote, size = 8, openUpTo = 0 }: {
  people: P[]
  keyOf: (p: P) => string
  groupOf: (p: P) => string | undefined
  searchOf: (p: P) => string
  renderPerson: (p: P) => ReactNode
  /** Extra line on a folded group, e.g. "2 of 3 approved". */
  groupNote?: (members: P[]) => ReactNode
  size?: number
  /** Groups with this many people or fewer start unfolded. */
  openUpTo?: number
}) {
  const { t } = useI18n()
  const groups = new Map<string, P[]>()
  const items: ({ kind: 'p'; p: P } | { kind: 'g'; name: string })[] = []
  for (const p of people) {
    const g = groupOf(p)
    if (g) {
      if (!groups.has(g)) items.push({ kind: 'g', name: g })
      groups.set(g, [...(groups.get(g) ?? []), p])
    } else items.push({ kind: 'p', p })
  }
  return (
    <BigList items={items} size={size} label={t('detail.approversSearch')}
      searchText={(it) => it.kind === 'p' ? searchOf(it.p) : [it.name, ...groups.get(it.name)!.map(searchOf)].join(' ')}>
      {(visible) => (
        <ul className="people [border-top:1px_solid_var(--line)] [&>li]:[border-bottom:1px_solid_var(--line)]
          [.people_&]:[border-top:0] [.people_&]:ps-5 [.people_&>li:last-child]:[border-bottom:0]">
          {visible.map((it) => {
            if (it.kind === 'p') return <Fragment key={keyOf(it.p)}>{renderPerson(it.p)}</Fragment>
            const ms = groups.get(it.name)!
            return (
              <li key={`g-${it.name}`} className="grp-row [.wsum_&_summary]:py-2 [.wsum_&_summary]:px-0 [&_summary]:py-[0.6875rem] [&_summary]:px-0
                [&_summary]:cursor-pointer [&_summary]:[list-style:none] [&_summary]:flex [&_summary]:gap-2.5
                [&_summary]:items-baseline [&_summary]:flex-wrap [&_summary::-webkit-details-marker]:hidden
                [&_summary::before]:content-['›'] [&_summary::before]:text-(--mute)
                [&_summary::before]:[transition:transform_0.2s] [&_summary::before]:inline-block [&_summary::before]:w-2.5
                [[dir=rtl]_&_summary::before]:content-['‹'] [&_details[open]_summary::before]:[transform:rotate(90deg)]
                [[dir=rtl]_&_details[open]_summary::before]:[transform:rotate(-90deg)] [&_summary_span]:font-[500]
                [.detail_&_summary]:py-0.5 [.detail_&_summary]:px-0 [.detail_&_.people]:[padding-block-start:0.75rem]
                [@media(min-width:47.5em)_and_(max-width:62.4375em)]:[.d-people_&]:[grid-column:1_/_-1]">
                <details open={ms.length <= openUpTo}>
                  <summary>
                    <span><bdi>{t('detail.groupExpand', { group: it.name, n: ms.length })}</bdi></span>
                    {groupNote && <>{' '}<small>{groupNote(ms)}</small></>}
                  </summary>
                  <ul className="people [border-top:1px_solid_var(--line)] [&>li]:[border-bottom:1px_solid_var(--line)]
                    [.people_&]:[border-top:0] [.people_&]:ps-5 [.people_&>li:last-child]:[border-bottom:0]">{ms.map((p) => <Fragment key={keyOf(p)}>{renderPerson(p)}</Fragment>)}</ul>
                </details>
              </li>
            )
          })}
        </ul>
      )}
    </BigList>
  )
}

export interface InformedPerson { key: string; name: string; email?: string; group?: string }

/** People kept informed, as chips. A group is one chip ("Network team · 4"). */
export function InformedChips({ people, size = 12, namesUpTo = 0 }: {
  people: InformedPerson[]
  size?: number
  /** Groups with this many people or fewer list their names inside the chip. */
  namesUpTo?: number
}) {
  const { t } = useI18n()
  const groups = new Map<string, InformedPerson[]>()
  const single: InformedPerson[] = []
  for (const p of people) {
    if (p.group) groups.set(p.group, [...(groups.get(p.group) ?? []), p])
    else single.push(p)
  }
  const chips = [
    ...[...groups.entries()].map(([g, ms]) => ({
      key: `g-${g}`, label: t('pp.group', { name: g, n: ms.length }), title: ms.map((m) => m.name).join(', '),
      names: ms.length <= namesUpTo ? ms.map((m) => m.name || m.email).join(', ') : '', group: true,
      search: [g, ...ms.flatMap((m) => [m.name, m.email])].join(' '),
    })),
    ...single.map((p) => ({ key: p.key, label: p.name || p.email || '', title: p.email, names: '', group: false, search: [p.name, p.email].join(' ') })),
  ]
  return (
    <BigList items={chips} size={size} label={t('detail.peopleSearch')} searchText={(c) => c.search}>
      {(visible) => <ul className="chips flex flex-wrap gap-1.5 items-center">{visible.map((c) => <li key={c.key} className={chipStyles} title={c.title}>{c.group && namesUpTo > 0 && <Icon name="group" />}<bdi>{c.label}</bdi>{c.names && <small><bdi>{c.names}</bdi></small>}</li>)}</ul>}
    </BigList>
  )
}

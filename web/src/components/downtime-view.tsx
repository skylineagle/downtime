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
export function WhenLine({ start, end, rollback, className = 'd-when' }: { start: Moment; end: Moment; rollback?: number; className?: string }) {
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
    <dl className="facts">
      {contact && (
        <div>
          <dt>{t('detail.contact')}</dt>
          <dd>
            <bdi>{contact.name}</bdi>
            {contact.email && <><span className="muted"> · </span><a className="link sm" href={`mailto:${contact.email}`} dir="ltr">{contact.email}</a></>}
          </dd>
        </div>
      )}
      {tags.length > 0 && (
        <div>
          <dt>{t('form.tags')}</dt>
          <dd className="flex flex-wrap gap-1.5">{tags.map((tg) => <span key={tg.key} className="tag"><bdi>{tg.name}</bdi></span>)}</dd>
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
        <small className="sys-sev">{severity}</small>{' '}
        {note && <small className="sys-note" dir="auto">{note}</small>}
      </span>
    </li>
  )
}

/** Purpose and what it means, each under its own small heading. Renders nothing when both are empty. */
export function Prose({ purpose, meaning, as: H = 'h2', clamp, icons }: {
  purpose?: string
  meaning?: string
  as?: 'h2' | 'h3'
  clamp?: string
  icons?: boolean
}) {
  const { t } = useI18n()
  if (!purpose?.trim() && !meaning?.trim()) return null
  return (
    <section className="prose-d">
      {purpose?.trim() && <div><H className="sec-h">{icons && <Icon name="purpose" />}{t('detail.purpose')}</H><MoreText text={purpose} clamp={clamp} /></div>}
      {meaning?.trim() && <div><H className="sec-h">{icons && <Icon name="impact" />}{t('detail.meaning')}</H><MoreText text={meaning} clamp={clamp} /></div>}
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
        <ul className="systems">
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
        <ul className="people">
          {visible.map((it) => {
            if (it.kind === 'p') return <Fragment key={keyOf(it.p)}>{renderPerson(it.p)}</Fragment>
            const ms = groups.get(it.name)!
            return (
              <li key={`g-${it.name}`} className="grp-row">
                <details open={ms.length <= openUpTo}>
                  <summary>
                    <span><bdi>{t('detail.groupExpand', { group: it.name, n: ms.length })}</bdi></span>
                    {groupNote && <>{' '}<small>{groupNote(ms)}</small></>}
                  </summary>
                  <ul className="people">{ms.map((p) => <Fragment key={keyOf(p)}>{renderPerson(p)}</Fragment>)}</ul>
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
      {(visible) => <ul className="chips">{visible.map((c) => <li key={c.key} className="chip" title={c.title}>{c.group && namesUpTo > 0 && <Icon name="group" />}<bdi>{c.label}</bdi>{c.names && <small><bdi>{c.names}</bdi></small>}</li>)}</ul>}
    </BigList>
  )
}

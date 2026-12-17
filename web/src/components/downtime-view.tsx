import type { ReactNode } from 'react'
import { Num, SevDot } from '@/components/bits'
import { useFormat, useI18n } from '@/lib/i18n'

/**
 * Read-only pieces shared by the downtime page and the planner's step summaries,
 * so a finished step looks the way the downtime page will.
 */

type When = Date | string | undefined

/** "Tuesday 18 March · 20:00–22:00 · 2h" */
export function WhenLine({ start, end, rollback, className = 'd-when' }: { start: When; end: When; rollback?: number; className?: string }) {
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

/** Contact, rollback and tags as a definition list. */
export function Facts({ contact, mailSubject, rollback, end, tags, hideRollback }: {
  contact?: { name?: string; email?: string } | null
  mailSubject?: string
  rollback?: number
  end: When
  tags: { key: string; name: string }[]
  /** The downtime page shows rollback in its time line instead. */
  hideRollback?: boolean
}) {
  const { t } = useI18n()
  const f = useFormat()
  return (
    <dl className="facts">
      {contact && (
        <div>
          <dt>{t('detail.contact')}</dt>
          <dd>
            <bdi>{contact.name}</bdi>
            {contact.email && <span className="muted"> · </span>}
            {contact.email && (
              <a className="link sm" href={`mailto:${contact.email}${mailSubject ? `?subject=${encodeURIComponent(mailSubject)}` : ''}`} dir="ltr">{contact.email}</a>
            )}
          </dd>
        </div>
      )}
      {!hideRollback && <div>
        <dt>{t('form.rollback')}</dt>
        <dd>
          {rollback
            ? <>{t('detail.rollback', { len: f.duration(rollback) })}{end && <> · {t('detail.rollbackBy', { time: '' })}<Num>{f.hm(new Date(new Date(end).getTime() - rollback * 60000))}</Num></>}</>
            : t('form.rollbackNone')}
        </dd>
      </div>}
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
        <small>{severity}{note ? ` · ${note}` : ''}</small>
      </span>
    </li>
  )
}

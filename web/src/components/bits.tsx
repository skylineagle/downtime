import { Dialog as D, DropdownMenu as M } from 'radix-ui'
import { Fragment, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useFormat, useI18n } from '@/lib/i18n'
import type { Downtime, Severity } from '@/lib/pb'
import { cn } from '@/lib/utils'

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
}

/** Round initials. */
export function Av({ name, className }: { name?: string; className?: string }) {
  return <span className={cn('av', className)} aria-hidden="true">{initials(name)}</span>
}
/** Kept for older call sites. */
export const UserAvatar = Av

/** Short status: "Declined" / "Not approved in time" for attention, otherwise the status name. */
export function useStatusText() {
  const { t } = useI18n()
  const f = useFormat()
  return (d: Pick<Downtime, 'status' | 'attention_reason'>, full = false) => {
    if (d.status !== 'attention') return f.status(d.status)
    const why = t(d.attention_reason === 'unapproved' ? 'attention.unapproved' : 'attention.declined')
    return full ? `${t('status.attention')} · ${why}` : why
  }
}

export function StatusPill({ d, full }: { d: Pick<Downtime, 'status' | 'attention_reason'>; full?: boolean }) {
  const text = useStatusText()
  return (
    <span className={`st st-${d.status}`} data-status={d.status}>
      <i className="sdot" aria-hidden="true" />
      {text(d, full)}
    </span>
  )
}
/** Kept for older call sites. */
export const StatusBadge = StatusPill

export function SevDot({ color }: { color?: string }) {
  return <i className="sev" style={{ '--c': color || '#a8a29e' } as React.CSSProperties} aria-hidden="true" />
}

export function SeverityLabel({ s }: { s?: Severity }) {
  const f = useFormat()
  return (
    <span className="inline-flex items-center gap-1.5">
      <SevDot color={s?.color} />
      <small>{f.severity(s)}</small>
    </span>
  )
}

/** Times are always LTR with tabular numerals. */
export function Num({ children }: { children: ReactNode }) {
  return <bdi className="num" dir="ltr">{children}</bdi>
}

/** Someone's own words: a bar beside them says it is a quote, so there are no quotation marks. */
export function Quote({ children, by }: { children: string; by?: string }) {
  return <q className="quote">{by && <small><bdi>{by}</bdi></small>}<bdi>{children}</bdi></q>
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

/**
 * A failed load is not an empty answer. With nothing to show it says so; when an earlier
 * answer is still on screen it says how old that is. Renders nothing while all is well.
 */
export function LoadError({ q, text }: {
  q: { isError: boolean; data: unknown; dataUpdatedAt: number; isFetching: boolean; refetch: () => unknown }
  text?: string
}) {
  const { t } = useI18n()
  const f = useFormat()
  if (!q.isError) return null
  const at = new Date(q.dataUpdatedAt)
  return (
    <div className="note load-err" role="alert">
      <span>{q.data === undefined ? text ?? t('load.failed') : t('load.stale', { time: `${f.day(at)} ${f.hm(at)}` })}</span>
      <button type="button" className="link" disabled={q.isFetching} onClick={() => void q.refetch()}>{t('load.retry')}</button>
    </div>
  )
}

/**
 * A list that may scroll inside itself (the page's CSS decides when). While it does, it takes
 * the keyboard, and `data-more` lets the edge fade to show there is more below.
 */
export function Scroller({ className, labelledBy, children }: { className?: string; labelledBy: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const measure = () => {
    const el = ref.current
    if (!el) return
    const scrolls = el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible'
    if (scrolls) el.tabIndex = 0
    else el.removeAttribute('tabindex')
    el.toggleAttribute('data-more', scrolls && el.scrollTop + el.clientHeight < el.scrollHeight - 2)
  }
  useLayoutEffect(() => {
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(ref.current!)
    watch.observe(inner.current!)
    return () => watch.disconnect()
  }, [])
  return (
    <div ref={ref} role="group" aria-labelledby={labelledBy} className={cn('scroller', className)} onScroll={measure}>
      <div ref={inner}>{children}</div>
    </div>
  )
}

export function Skel({ h = 64, className }: { h?: number; className?: string }) {
  return <div className={cn('skel', className)} style={{ height: `${h / 16}rem` }} />
}

/* ------------------------------------------------------------------ sheet */

/**
 * The one dialog: a bottom sheet on phones, a centered card on wide screens.
 * Title is required for screen readers.
 */
export function Sheet({ open, onOpenChange, title, children, initialFocus = true }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: string
  children: ReactNode
  initialFocus?: boolean
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="scrim" />
        <D.Content className="sheet" aria-describedby={undefined} onOpenAutoFocus={initialFocus ? undefined : (e) => e.preventDefault()}>
          <D.Title asChild><h2>{title}</h2></D.Title>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
export const SheetClose = D.Close

/* ------------------------------------------------------------------ menu */

export interface MenuItem {
  label: ReactNode
  onSelect: () => void
  danger?: boolean
  sep?: boolean // separator before this item
}

export function Menu({ trigger, items, header, align = 'end' }: { trigger: ReactNode; items: MenuItem[]; header?: ReactNode; align?: 'start' | 'end' }) {
  const { dir } = useI18n()
  return (
    <M.Root dir={dir} modal={false}>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content className="menu" align={align} sideOffset={6}>
          {header && <div className="menu-h">{header}</div>}
          {header && <div className="menu-sep" />}
          {items.map((it, i) => (
            <Fragment key={i}>
              {it.sep && i > 0 && <M.Separator className="menu-sep" />}
              <M.Item className={it.danger ? 'danger' : undefined} onSelect={it.onSelect}>{it.label}</M.Item>
            </Fragment>
          ))}
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}

/** Search icon used in search fields. */
export function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="1em" height="1em">
      <circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="m14 14 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

/** Best human message from a PocketBase error. */
/** Long text clamps to a few lines with Read more / Show less; short text stays plain. */
export function MoreText({ text, className, clamp = 'line-clamp-4' }: { text: string; className?: string; clamp?: string }) {
  const { t } = useI18n()
  const ref = useRef<HTMLParagraphElement>(null)
  const id = useId()
  const [open, setOpen] = useState(false)
  const [clipped, setClipped] = useState(false)
  useLayoutEffect(() => {
    const node = ref.current!
    if (open) return
    const measure = () => setClipped(node.scrollHeight > node.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [text, open])
  return (
    <div className={cn('min-w-0', className)}>
      <p ref={ref} id={id} dir="auto" className={cn('whitespace-pre-wrap wrap-anywhere', !open && clamp)}>{text}</p>
      {(clipped || open) && (
        <button type="button" className="link sm" aria-controls={id} aria-expanded={open} onClick={() => {
          // Folding a long text back up: bring its start back into view, below the sticky header.
          const under = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
          if (open && ref.current && ref.current.getBoundingClientRect().top < under) ref.current.scrollIntoView({ block: 'start' })
          setOpen(!open)
        }}>{t(open ? 'detail.less' : 'detail.more')}</button>
      )}
    </div>
  )
}

/** Short lists render as is. Long ones get a search over every item and pages. */
export function BigList<T>({ items, label, searchText, children, size = 8 }: {
  items: T[]
  label: string
  searchText: (item: T) => string
  children: (visible: T[]) => ReactNode
  size?: number
}) {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  if (items.length <= size) return children(items)
  const term = query.trim().toLowerCase()
  const matches = term ? items.filter((item) => searchText(item).toLowerCase().includes(term)) : items
  const last = Math.max(0, Math.ceil(matches.length / size) - 1)
  const current = Math.min(page, last)
  const start = current * size
  const visible = matches.slice(start, start + size)
  return (
    <div role="group" aria-label={label} className="biglist">
      <div className="biglist-bar">
        <label className="search">
          <span className="sr">{label}</span>
          <SearchIcon />
          <input type="search" placeholder={label} value={query} onChange={(e) => { setQuery(e.target.value); setPage(0) }} />
        </label>
        <span role="status" className="muted num">
          {matches.length ? t('detail.range', { start: start + 1, end: start + visible.length, total: matches.length }) : t('detail.noMatches')}
        </span>
        {last > 0 && (
          <span className="pager">
            <button type="button" className="icon" aria-label={t('detail.prev')} disabled={!current} onClick={() => setPage(current - 1)}><span aria-hidden="true">‹</span></button>
            <button type="button" className="icon" aria-label={t('detail.next')} disabled={current === last} onClick={() => setPage(current + 1)}><span aria-hidden="true">›</span></button>
          </span>
        )}
      </div>
      {children(visible)}
    </div>
  )
}

export { errorText } from '@/lib/errors'

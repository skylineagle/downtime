import { textButton, iconButton, searchField, noticeStyles, avatarStyles } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import { Travel } from '@/components/ui/travel'
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useFormat, useI18n } from '@/lib/i18n'
import type { Downtime, Severity } from '@/lib/pb'
import { animateHeight } from '@/lib/animate-height'
import { initials } from '@/lib/names'
import { isReviewing } from '@/lib/requests'
import { cn } from '@/lib/utils'

/** Round initials. */
export function Av({ name, className }: { name?: string; className?: string }) {
  return <span className={cn(avatarStyles, className)} aria-hidden="true">{initials(name)}</span>
}
/** Kept for older call sites. */
export const UserAvatar = Av

/** Short status: "Declined" / "Not approved in time" for attention, otherwise the status name. */
export function useStatusText() {
  const { t } = useI18n()
  const f = useFormat()
  return (d: Pick<Downtime, 'status' | 'attention_reason' | 'reviewer'>, full = false) => {
    if (isReviewing(d)) return t('status.review')
    if (d.status !== 'attention') return f.status(d.status)
    const why = t(d.attention_reason === 'unapproved' ? 'attention.unapproved' : 'attention.declined')
    return full ? `${t('status.attention')} · ${why}` : why
  }
}

export function StatusPill({ d, full }: { d: Pick<Downtime, 'status' | 'attention_reason' | 'reviewer'>; full?: boolean }) {
  const text = useStatusText()
  return (
    <span className={`st inline-flex items-center gap-[0.4375rem] text-[0.875rem] font-[500] whitespace-nowrap text-(--ink2) [transition:color_0.2s]
      [.st-attention&]:text-(--acc) [.st-attention_&]:text-(--acc) [.st-started&]:text-(--ink)
      [.st-finished&]:text-(--mute) [.st-cancelled&]:text-(--mute) [.st-postponed&]:text-(--mute)
      [.st-draft&]:text-(--mute) [.st-review&]:text-(--ink) st-${isReviewing(d) ? 'review' : d.status}`} data-status={d.status}>
      <i className="sdot [transition:background_0.2s,box-shadow_0.2s] motion-reduce:animate-none! w-2 h-2 rounded-[50%] inline-block flex-none bg-(--mute) [.st-pending_&]:[background:none]
        [.st-pending_&]:[box-shadow:inset_0_0_0_1.5px_var(--acc)] [.st-attention_&]:bg-(--acc)
        [.st-approved_&]:bg-(--ok) [.st-started_&]:bg-(--acc)
        [.st-started_&]:[animation:dt-pulse_2s_ease-in-out_infinite] [.st-draft_&]:[background:none]
        [.st-draft_&]:[box-shadow:inset_0_0_0_1.5px_var(--mute)] [.st-review_&]:bg-transparent
        [.st-review_&]:[box-shadow:inset_0_0_0_2px_var(--ink)] [.st-finished_&]:bg-(--line2)
        [.st-cancelled_&]:bg-(--line2) [.st-postponed_&]:bg-(--line2)" aria-hidden="true" />
      {text(d, full)}
    </span>
  )
}
/** Kept for older call sites. */
export const StatusBadge = StatusPill

export function SevDot({ color }: { color?: string }) {
  return <i className="sev w-[0.5625rem] h-[0.5625rem] rounded-[2px] bg-(--c) inline-block flex-none [transition:background_0.2s]
    [.sev-seg_button.on_&]:[box-shadow:0_0_0_1.5px_var(--bg)]
    [.sev-seg_button[aria-checked=true]_&]:[box-shadow:0_0_0_1.5px_var(--bg)] [.apfacts_&]:me-1 [.sys-names_&]:w-1
    [.sys-names_&]:h-4 [.detail_.systems_&]:self-stretch [.detail_.systems_&]:w-1 [.detail_.systems_&]:h-auto
    [.detail_.systems_&]:rounded-[2px]" style={{ '--c': color || '#a8a29e' } as React.CSSProperties} aria-hidden="true" />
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
  return <q className="quote [quotes:none] relative block [width:fit-content] [max-width:min(100%,_60ch)] ps-3.5 text-(--ink)
    leading-[1.5] wrap-anywhere text-pretty [&::before]:content-[''] [&::before]:absolute
    [&::before]:[inset-block:0.1875rem] [&::before]:start-[0] [&::before]:w-[0.1875rem] [&::before]:rounded-[1rem]
    [&::before]:bg-(--line2) [&::after]:[content:none] [&>bdi]:block [&>bdi]:text-left [&>bdi]:whitespace-pre-line
    [[dir=rtl]_&>bdi]:text-right [&>small]:block [.note_&]:mt-1.5 [.deck_.need-txt_&]:mt-1
    [.deck_.need-txt_&]:text-[0.90625rem] [.deck_&::before]:bg-(--acc) [.deck_&>bdi]:[display:-webkit-box]
    [.deck_&>bdi]:[-webkit-box-orient:vertical] [.deck_&>bdi]:[-webkit-line-clamp:2] [.deck_&>bdi]:overflow-hidden
    [.attn_&::before]:bg-(--acc) [.a-t_&]:mt-0.5 [.a-t_&]:text-(--mute)
    [.a-t_&]:text-[0.875rem]">{by && <small><bdi>{by}</bdi></small>}<bdi>{children}</bdi></q>
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty [animation:dt-enter_var(--t-page)_var(--ease-enter)] py-12 px-0 text-(--mute) text-center grid gap-3 [justify-items:center]">{children}</div>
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
    <div className={`${noticeStyles} load-err flex flex-wrap [gap:0.25rem_1rem] justify-between [margin-block:1rem] text-(--ink)
      [border-inline-start:0.1875rem_solid_var(--acc)]
      [@media(min-width:61.25em)]:[.home-two>&]:[grid-column:1_/_-1] [@media(min-width:61.25em)]:[.home-two>&]:mt-0`} role="alert">
      <span>{q.data === undefined ? text ?? t('load.failed') : t('load.stale', { time: `${f.day(at)} ${f.hm(at)}` })}</span>
      <button type="button" className={textButton} disabled={q.isFetching} onClick={() => void q.refetch()}>{t('load.retry')}</button>
    </div>
  )
}

/**
 * A list that may scroll inside itself (the page's CSS decides when). While it does, it takes
 * the keyboard, and `data-more` lets the edge fade to show there is more below.
 */
export function Scroller({ className, label, children }: { className?: string; label: string; children: ReactNode }) {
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
    <div ref={ref} role="group" aria-label={label} className={cn(`scroller [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-sec>&]:[flex:0_1_auto]
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-sec>&]:min-h-0
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-sec>&]:relative
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-sec>&]:overflow-y-auto
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-sec>&]:p-2
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-sec>&]:-m-2
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-sec>&]:[scrollbar-width:thin]
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[&[data-more]]:[mask-image:linear-gradient(to_bottom,_#000_calc(100%_-_2rem),_transparent)]
      focus-visible:[outline:2px_solid_var(--acc)] focus-visible:[outline-offset:2px]
      focus-visible:rounded-[0.25rem]`, className)} onScroll={measure}>
      <div ref={inner}>{children}</div>
    </div>
  )
}

export function Skel({ h = 64, className }: { h?: number; className?: string }) {
  return <div className={cn('skel motion-reduce:animate-none! bg-(--soft) rounded-(--r) [animation:dt-pulse_1.6s_ease-in-out_infinite]', className)} style={{ height: `${h / 16}rem` }} />
}

export { Sheet, SheetClose } from './ui/sheet'
export { Menu, type MenuItem } from './ui/dropdown-menu'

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
        <button type="button" className={`${textButton} sm`} aria-controls={id} aria-expanded={open} onClick={() => {
          // Folding a long text back up: bring its start back into view, below the sticky header.
          const under = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
          if (open && ref.current && ref.current.getBoundingClientRect().top < under) ref.current.scrollIntoView({ block: 'start' })
          if (ref.current) animateHeight(ref.current, () => setOpen(!open))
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
      <div className="biglist-bar [.wsum_&_.search]:[flex:1_1_8.75rem] flex flex-wrap items-center [gap:0.5rem_0.75rem] mb-2
        [&_.search]:[flex:1_1_12.5rem] [&_[role=status]]:text-[0.84375rem]
        [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.scroller_&]:sticky
        [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.scroller_&]:top-0
        [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.scroller_&]:z-[1]
        [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.scroller_&]:bg-(--bg)
        [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.scroller_&]:pb-2
        [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.scroller_&]:m-0">
        <label className={searchField}>
          <span className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{label}</span>
          <SearchIcon />
          <Input type="search" placeholder={label} value={query} onChange={(e) => { setQuery(e.target.value); setPage(0) }} />
        </label>
        <span role="status" className="muted text-(--mute) num">
          {matches.length ? t('detail.range', { start: start + 1, end: start + visible.length, total: matches.length }) : t('detail.noMatches')}
        </span>
        {last > 0 && (
          <span className="pager inline-flex gap-1 [&_.icon]:border [&_.icon]:border-(--line2)">
            <button type="button" className={iconButton} aria-label={t('detail.prev')} disabled={!current} onClick={() => setPage(current - 1)}><span aria-hidden="true">‹</span></button>
            <button type="button" className={iconButton} aria-label={t('detail.next')} disabled={current === last} onClick={() => setPage(current + 1)}><span aria-hidden="true">›</span></button>
          </span>
        )}
      </div>
      <Travel position={current}>{children(visible)}</Travel>
    </div>
  )
}

export { errorText } from '@/lib/errors'

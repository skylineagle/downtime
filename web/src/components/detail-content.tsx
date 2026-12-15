import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Measure rendered lines so short text stays simple even as width and language change. */
export function ExpandableText({ text, className }: { text: string; className?: string }) {
  const { t } = useI18n()
  const ref = useRef<HTMLParagraphElement>(null)
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const [clipped, setClipped] = useState(false)
  useLayoutEffect(() => {
    const node = ref.current!
    if (expanded) return
    const measure = () => setClipped(node.scrollHeight > node.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [text, expanded])
  return (
    <div className={cn('min-w-0 wrap-anywhere', className)}>
      <p ref={ref} id={id} className={cn('scroll-mt-20 whitespace-pre-wrap', !expanded && 'line-clamp-3')}>{text}</p>
      {(clipped || expanded) && (
        <button type="button" className="py-1 text-xs font-semibold text-accent-foreground hover:underline"
          aria-controls={id} aria-expanded={expanded} onClick={() => {
            if (expanded && ref.current && ref.current.getBoundingClientRect().top < 64) {
              ref.current.scrollIntoView({ block: 'start' })
            }
            setExpanded(!expanded)
          }}>
          {t(expanded ? 'detail.less' : 'detail.more')}
        </button>
      )}
    </div>
  )
}

/** Keep short lists unchanged. Search the entire list, including items off the current page. */
export function DetailList<T>({ items, label, searchText, children, size = 5 }: {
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
  const matches = term ? items.filter(item => searchText(item).toLowerCase().includes(term)) : items
  const last = Math.max(0, Math.ceil(matches.length / size) - 1)
  const current = Math.min(page, last)
  const start = current * size
  const visible = matches.slice(start, start + size)
  return (
    <div role="group" aria-label={label} className="min-w-0">
      <Input type="search" aria-label={label} placeholder={label} value={query} className="mb-2 bg-card"
        onChange={event => { setQuery(event.target.value); setPage(0) }} />
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span role="status" className="tabular-nums">
          {matches.length ? t('detail.range', { start: start + 1, end: start + visible.length, total: matches.length }) : t('detail.noMatches')}
        </span>
        {last > 0 && (
          <span className="flex gap-1">
            <Button type="button" variant="outline" size="icon-sm" aria-label={t('detail.prev')} disabled={!current}
              onClick={() => setPage(current - 1)}><ChevronLeft className="rtl:rotate-180" /></Button>
            <Button type="button" variant="outline" size="icon-sm" aria-label={t('detail.next')} disabled={current === last}
              onClick={() => setPage(current + 1)}><ChevronRight className="rtl:rotate-180" /></Button>
          </span>
        )}
      </div>
      {children(visible)}
    </div>
  )
}

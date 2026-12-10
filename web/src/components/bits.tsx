import type { ReactNode } from 'react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useFormat } from '@/lib/i18n'
import type { Downtime, Severity, Status } from '@/lib/pb'
import { cn } from '@/lib/utils'

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
}

export function UserAvatar({ name, className }: { name?: string; className?: string }) {
  return (
    <Avatar className={cn('size-8', className)}>
      <AvatarFallback className="bg-accent text-[11px] font-bold text-accent-foreground">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}

export const STATUS_CLASS: Record<Status, string> = {
  draft: 'bg-stone-100 text-stone-600 border border-dashed border-stone-300 dark:bg-stone-500/10 dark:text-stone-300 dark:border-stone-600',
  pending: 'bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200',
  approved: 'bg-green-100 text-green-900 dark:bg-green-400/15 dark:text-green-200',
  attention: 'bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-200',
  started: 'bg-orange-100 text-orange-900 dark:bg-orange-400/15 dark:text-orange-200',
  finished: 'bg-stone-200 text-stone-700 dark:bg-stone-500/20 dark:text-stone-300',
  postponed: 'bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200',
  cancelled: 'bg-stone-100 text-stone-500 line-through dark:bg-stone-600/20 dark:text-stone-400',
}

export function Chip({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', className)}>
      {children}
    </span>
  )
}

export function StatusBadge({ d }: { d: Pick<Downtime, 'status' | 'attention_reason'> }) {
  const f = useFormat()
  return (
    <Chip className={STATUS_CLASS[d.status]}>
      {d.status === 'started' && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
      {f.status(d.status)}
    </Chip>
  )
}

export function SeverityLabel({ s, className }: { s?: Severity; className?: string }) {
  const f = useFormat()
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground', className)}>
      <span className="size-2 rounded-full" style={{ background: s?.color || '#a8a29e' }} />
      {f.severity(s)}
    </span>
  )
}

export function PageHeader({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

export function SectionCard({ title, action, className, children }: { title?: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('rounded-3xl border bg-card p-6', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex-1 font-bold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Empty({ title, hint, icon }: { title: string; hint?: string; icon?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed p-10 text-center">
      {icon && <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** Best human message from a PocketBase error. */
export { errorText } from '@/lib/errors'

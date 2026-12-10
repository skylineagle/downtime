import { AlertTriangle, CalendarX2, Hourglass, Play, Search } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Chip, Empty, SeverityLabel, StatusBadge } from '@/components/bits'
import { AttentionActions } from '@/components/downtime-actions'
import { MyDecision } from '@/components/my-decision'
import { Tabs, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs'
import { SlidingNumber } from '@/components/animate-ui/primitives/texts/sliding-number'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { isAdmin, seesAll, useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, approvers, participants, type Downtime } from '@/lib/pb'
import { useDowntimes } from '@/lib/queries'
import { cn } from '@/lib/utils'

type TabKey = 'upcoming' | 'started' | 'past' | 'drafts' | 'all'

function inTab(d: Downtime, tab: TabKey, now: number) {
  const end = d.end ? new Date(d.end).getTime() : Infinity
  switch (tab) {
    case 'upcoming':
      return ['pending', 'approved', 'attention', 'postponed'].includes(d.status) && (end > now || d.status === 'attention')
    case 'started':
      return d.status === 'started'
    case 'past':
      return d.status === 'finished' || d.status === 'cancelled' || (d.status !== 'draft' && end <= now && d.status !== 'attention')
    case 'drafts':
      return d.status === 'draft'
    default:
      return true
  }
}

export default function DashboardPage() {
  const user = useUser()
  const { t, tn } = useI18n()
  const { data = [], isLoading } = useDowntimes()
  const [tab, setTab] = useState<TabKey>('upcoming')
  const [system, setSystem] = useState('all')
  const [tag, setTag] = useState('all')
  const [q, setQ] = useState('')
  const admin = isAdmin(user)
  const staff = seesAll(user)
  const now = Date.now()

  const mine = data.filter((d) =>
    participants(d).some((p) => p.user === user?.id && p.kind === 'approve' && p.state === 'pending') &&
    ['pending', 'attention'].includes(d.status),
  )
  const attention = data.filter((d) => d.status === 'attention')
  const started = data.filter((d) => d.status === 'started')
  const waitingApprovers = data
    .filter((d) => d.status === 'pending')
    .reduce((n, d) => n + approvers(d).filter((p) => p.state === 'pending').length, 0)

  const systems = useMemo(() => {
    const m = new Map<string, string>()
    data.forEach((d) => affected(d).forEach((a) => a.expand?.target && m.set(a.target, a.expand.target.name)))
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [data])
  const tags = useMemo(() => {
    const m = new Map<string, string>()
    data.forEach((d) => d.expand?.tags?.forEach((tg) => m.set(tg.id, tg.name)))
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [data])

  const list = data
    .filter((d) => inTab(d, tab, now))
    .filter((d) => system === 'all' || affected(d).some((a) => a.target === system))
    .filter((d) => tag === 'all' || d.tags.includes(tag))
    .filter((d) => {
      const s = q.trim().toLowerCase()
      if (!s) return true
      return (
        d.name.toLowerCase().includes(s) ||
        affected(d).some((a) => a.expand?.target?.name.toLowerCase().includes(s)) ||
        (d.expand?.tags ?? []).some((tg) => tg.name.toLowerCase().includes(s))
      )
    })
    .sort((a, b) => {
      const sa = a.start ? new Date(a.start).getTime() : Infinity
      const sb = b.start ? new Date(b.start).getTime() : Infinity
      return tab === 'past' ? sb - sa : sa - sb
    })

  const hour = new Date().getHours()
  const first = user?.name?.split(' ')[0] ?? ''
  const greeting = t(hour < 12 ? 'dash.morning' : hour < 18 ? 'dash.afternoon' : 'dash.evening', { name: first })

  const tabs: TabKey[] = admin ? ['upcoming', 'started', 'past', 'drafts', 'all'] : ['upcoming', 'started', 'past', 'all']

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{greeting}</h1>
        <p className="mt-1 text-muted-foreground">
          {staff
            ? t('dash.summary', { started: started.length, attention: attention.length, pending: data.filter((d) => d.status === 'pending').length })
            : mine.length
              ? tn('dash.mySummary', mine.length)
              : t('dash.myNone')}
        </p>
      </div>

      {staff && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat icon={<Play className="size-4" />} tone="bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300" n={started.length} label={t('dash.stat.started')} />
          <Stat icon={<Hourglass className="size-4" />} tone="bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300" n={waitingApprovers} label={t('dash.stat.waiting')} />
          <Stat
            icon={<AlertTriangle className="size-4" />}
            tone="bg-red-100 text-red-700 dark:bg-red-400/15 dark:text-red-300"
            n={attention.length}
            label={t('dash.stat.attention')}
            className={attention.length ? 'border-red-200 dark:border-red-900' : ''}
          />
        </div>
      )}

      {admin && attention.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">{t('dash.attentionTitle')}</h2>
          <AnimatePresence initial={false}>
            {attention.map((d) => (
              <motion.div key={d.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }}>
                <AttentionCard d={d} />
              </motion.div>
            ))}
          </AnimatePresence>
        </section>
      )}

      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">{t('dash.yourApproval')}</h2>
          {mine.map((d) => (
            <MyApprovalCard key={d.id} d={d} />
          ))}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
            <TabsList className="h-10 rounded-full [&_[data-slot=tabs-highlight]]:rounded-full">
              {tabs.map((k) => (
                <TabsTrigger key={k} value={k} className="rounded-full px-4">
                  {t(`dash.tab.${k}`)}
                  {k === 'started' && started.length > 0 && <span className="ms-1 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{started.length}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex w-full flex-wrap items-center gap-2 sm:ms-auto sm:w-auto">
            {systems.length > 0 && (
              <Select value={system} onValueChange={setSystem}>
                <SelectTrigger className="w-auto min-w-36 rounded-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('dash.allSystems')}</SelectItem>
                  {systems.map(([id, name]) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {tags.length > 0 && (
              <Select value={tag} onValueChange={setTag}>
                <SelectTrigger className="w-auto min-w-32 rounded-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('dash.allTags')}</SelectItem>
                  {tags.map(([id, name]) => (
                    <SelectItem key={id} value={id}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="rounded-full ps-9" placeholder={t('dash.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-32 rounded-3xl" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <Empty icon={<CalendarX2 className="size-5" />} title={t('dash.empty')} hint={admin ? t('dash.emptyHint') : undefined} />
        ) : (
          <motion.div layout className="grid gap-3">
            <AnimatePresence initial={false}>
              {list.map((d, i) => (
                <motion.div key={d.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.03 } }} exit={{ opacity: 0 }}>
                  <DowntimeCard d={d} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </section>
    </div>
  )
}

function Stat({ icon, tone, n, label, className }: { icon: ReactNode; tone: string; n: number; label: string; className?: string }) {
  return (
    <div className={cn('flex items-center gap-3 rounded-3xl border bg-card p-4', className)}>
      <span className={cn('grid size-10 place-items-center rounded-2xl', tone)}>{icon}</span>
      <div>
        <div className="text-2xl font-bold tabular-nums">
          <SlidingNumber number={n} />
        </div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  )
}

function AttentionCard({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const f = useFormat()
  const aps = approvers(d)
  const declined = aps.filter((p) => p.state === 'rejected')
  return (
    <div className="rounded-3xl border border-red-200 bg-card px-6 py-5 dark:border-red-900">
      <div className="flex flex-wrap items-center gap-2">
        <Link to={`/downtimes/${d.id}`} className="font-semibold hover:underline">
          {d.name}
        </Link>
        <Chip className="bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-200">
          {t(d.attention_reason === 'unapproved' ? 'attention.unapproved' : 'attention.declined')}
        </Chip>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {d.attention_reason === 'unapproved' ? (
          t('dash.unapprovedText', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })
        ) : (
          <>
            {declined.map((p) => (
              <span key={p.id} className="me-2">
                <b className="text-foreground">{t('dash.declinedBy', { who: p.expand?.user?.name ?? '' })}</b>
                {p.reason ? `: “${p.reason}”` : ''}
              </span>
            ))}
          </>
        )}
        {' · '}
        {f.range(d.start, d.end)}
      </p>
      <div className="mt-3">
        <AttentionActions d={d} />
      </div>
    </div>
  )
}

function MyApprovalCard({ d }: { d: Downtime }) {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const me = participants(d).find((p) => p.user === user?.id && p.kind === 'approve')!
  const worst = affected(d)[0]
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-orange-200 bg-accent/60 px-6 py-5 dark:border-orange-900">
      <div className="min-w-0 flex-1">
        <Link to={`/downtimes/${d.id}`} className="font-semibold hover:underline">
          {d.name}
        </Link>
        <p className="text-sm text-muted-foreground">
          {f.range(d.start, d.end)} · {t('dash.requestedBy', { name: d.expand?.creator?.name ?? '' })}
          {worst && (
            <>
              {' · '}
              <b className="text-foreground">{worst.expand?.target?.name}</b> {f.severity(worst.expand?.severity)}
            </>
          )}
        </p>
      </div>
      <MyDecision p={me} />
    </div>
  )
}

export function DowntimeCard({ d }: { d: Downtime }) {
  const { t, tn } = useI18n()
  const f = useFormat()
  const aps = approvers(d)
  const ok = aps.filter((p) => p.state === 'approved').length
  const declined = aps.filter((p) => p.state === 'rejected').length
  const now = Date.now()
  const rel =
    d.status === 'started' ? t('dash.endsRel', { rel: f.relative(d.end) }) : d.start && new Date(d.start).getTime() > now ? t('dash.startsRel', { rel: f.relative(d.start) }) : ''
  return (
    <Link to={`/downtimes/${d.id}`} className="block rounded-3xl border bg-card px-6 py-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{d.name}</h3>
        <StatusBadge d={d} />
        {declined > 0 && d.status !== 'attention' && <Chip className="bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-200">{t('dash.declinedCount', { n: declined })}</Chip>}
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {f.range(d.start, d.end)}
        {rel && ` · ${rel}`}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        {affected(d).map((a) => (
          <span key={a.id} className="flex items-center gap-2 text-sm">
            {a.expand?.target?.name}
            <SeverityLabel s={a.expand?.severity} />
          </span>
        ))}
        {aps.length > 0 && (
          <span className="ms-auto flex items-center gap-2">
            <span className="flex h-1.5 w-24 overflow-hidden rounded-full bg-muted">
              <motion.span
                className={cn('h-full rounded-full', declined ? 'bg-destructive' : 'bg-success')}
                initial={{ width: 0 }}
                animate={{ width: `${((declined ? declined : ok) / aps.length) * 100}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              />
            </span>
            <span className="text-xs font-medium text-muted-foreground">{t('dash.approvedCount', { ok, of: aps.length })}</span>
          </span>
        )}
      </div>
      {(d.expand?.tags?.length ?? 0) > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {d.expand!.tags!.map((tg) => (
            <Chip key={tg.id} className="bg-muted text-foreground">
              {tg.name}
            </Chip>
          ))}
        </div>
      )}
      <span className="sr-only">{tn('common.people', participants(d).length)}</span>
    </Link>
  )
}

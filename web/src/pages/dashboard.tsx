import { AlertTriangle, ArrowRight, CalendarClock, CalendarX2, Hourglass, Play, Search } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Chip, Empty, SeverityLabel, StatusBadge } from '@/components/bits'
import { AttentionActions } from '@/components/downtime-actions'
import { MyDecision } from '@/components/my-decision'
import { Tabs, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs'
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

function startTime(d: Downtime) {
  return d.start ? new Date(d.start).getTime() : Infinity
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
  const reduceMotion = useReducedMotion()

  const mine = data.filter((d) =>
    participants(d).some((p) => p.user === user?.id && p.kind === 'approve' && p.state === 'pending') &&
    ['pending', 'attention'].includes(d.status),
  )
  const attention = data.filter((d) => d.status === 'attention')
  const started = data.filter((d) => d.status === 'started')
  const pending = data.filter((d) => d.status === 'pending')
  const waitingApprovers = pending
    .reduce((n, d) => n + approvers(d).filter((p) => p.state === 'pending').length, 0)
  const next = data
    .filter((d) => d.start && startTime(d) > now && inTab(d, 'upcoming', now))
    .sort((a, b) => startTime(a) - startTime(b))[0]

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
    .sort((a, b) => tab === 'past' ? startTime(b) - startTime(a) : startTime(a) - startTime(b))

  const hour = new Date().getHours()
  const first = user?.name?.split(' ')[0] ?? ''
  const greeting = t(hour < 12 ? 'dash.morning' : hour < 18 ? 'dash.afternoon' : 'dash.evening', { name: first })

  const tabs: TabKey[] = admin ? ['upcoming', 'started', 'past', 'drafts', 'all'] : ['upcoming', 'started', 'past', 'all']

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{greeting}</h1>
        <p className="mt-1 text-muted-foreground">
          {staff
            ? t('dash.summary', { started: started.length, attention: attention.length, pending: pending.length })
            : mine.length
              ? tn('dash.mySummary', mine.length)
              : t('dash.myNone')}
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-40 rounded-3xl motion-reduce:animate-none" />
      ) : (next || staff) && (
        <div className={cn('grid gap-3', next && staff && 'md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]')}>
          {next && <NextWindow d={next} />}
          {staff && (
            <div className={cn('grid gap-2 sm:grid-cols-3', next && 'md:grid-cols-1')}>
              <Stat icon={<Play className="size-4" />} n={started.length} label={t('dash.stat.started')} />
              <Stat icon={<Hourglass className="size-4" />} n={waitingApprovers} label={t('dash.stat.waiting')} />
              <Stat
                icon={<AlertTriangle className="size-4" />}
                n={attention.length}
                label={t('dash.stat.attention')}
                className={attention.length ? 'border-red-200 dark:border-red-900' : ''}
              />
            </div>
          )}
        </div>
      )}

      {admin && attention.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">{t('dash.attentionTitle')}</h2>
          <AnimatePresence initial={false}>
            {attention.map((d) => (
              <motion.div key={d.id} layout={!reduceMotion} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, scale: 0.98 }}>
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

      <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-5" aria-labelledby="dashboard-timeline">
        <h2 id="dashboard-timeline" className="text-xl font-bold tracking-tight">{t('pulse.timeline')}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)} className="max-w-full">
            <TabsList aria-label={t('pulse.timeline')} className="h-auto min-h-10 max-w-full flex-wrap rounded-2xl [&_[data-slot=tabs-highlight]]:rounded-full">
              {tabs.map((k) => (
                <TabsTrigger key={k} value={k} className="min-h-8 rounded-full px-2.5 sm:px-4">
                  {t(`dash.tab.${k}`)}
                  {k === 'started' && started.length > 0 && <span className="ms-1 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">{started.length}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex w-full flex-wrap items-center gap-2 sm:ms-auto sm:w-auto">
            {systems.length > 0 && (
              <Select value={system} onValueChange={setSystem}>
                <SelectTrigger aria-label={t('dash.allSystems')} className="w-auto min-w-36">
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
                <SelectTrigger aria-label={t('dash.allTags')} className="w-auto min-w-32">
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
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" aria-label={t('dash.searchPh')} className="rounded-xl ps-11" placeholder={t('dash.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 rounded-2xl motion-reduce:animate-none" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <Empty icon={<CalendarX2 className="size-5" />} title={t('dash.empty')} hint={admin ? t('dash.emptyHint') : undefined} />
        ) : (
          <ol role="list" className="divide-y">
            {list.map((d) => (
              <li key={d.id} className="group relative before:pointer-events-none before:absolute before:start-[0.78125rem] before:top-5 before:-bottom-5 before:w-px before:bg-border last:before:hidden">
                <DowntimeCard d={d} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

function NextWindow({ d }: { d: Downtime }) {
  const { t, lang } = useI18n()
  const f = useFormat()
  const reduceMotion = useReducedMotion()
  const aps = approvers(d)
  const responded = aps.filter((p) => p.state === 'approved' || p.state === 'rejected').length
  const ratio = aps.length ? responded / aps.length : 0
  const percent = new Intl.NumberFormat(lang, { style: 'percent' }).format(ratio)
  const circumference = 2 * Math.PI * 45

  return (
    <section aria-labelledby="dashboard-next" className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-3xl border bg-card bg-linear-to-br from-card to-accent p-4 sm:p-5">
      {aps.length ? (
        <div aria-hidden="true" className="relative grid size-24 shrink-0 place-items-center sm:size-28">
          <svg viewBox="0 0 104 104" className="absolute inset-0 size-full text-primary rtl:-scale-x-100" fill="none" strokeWidth="7">
            <circle cx="52" cy="52" r="45" className="stroke-primary/15" />
            <g transform="rotate(-90 52 52)">
              <motion.circle
                cx="52"
                cy="52"
                r="45"
                stroke="currentColor"
                strokeLinecap={responded ? 'round' : 'butt'}
                strokeDasharray={circumference}
                initial={reduceMotion ? false : { strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: circumference * (1 - ratio) }}
                transition={{ duration: reduceMotion ? 0 : 0.48, ease: 'easeOut' }}
              />
            </g>
          </svg>
          <div className="relative text-center">
            <div className="text-2xl leading-none font-extrabold tracking-tight tabular-nums">{percent}</div>
            <div className="mt-1 text-[11px] font-medium text-muted-foreground">{t('pulse.responded')}</div>
          </div>
        </div>
      ) : (
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-primary">
          <CalendarClock className="size-5" />
        </span>
      )}
      <div className="min-w-40 flex-1">
        <h2 id="dashboard-next" className="text-xs font-bold tracking-wide text-primary uppercase">{t('pulse.next')}</h2>
        <h3 className="mt-1 text-xl leading-tight font-bold tracking-tight break-words"><bdi>{d.name}</bdi></h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <StatusBadge d={d} />
          <span className="text-xs text-muted-foreground">{f.range(d.start, d.end)}</span>
        </div>
        <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">
          {aps.length ? t('pulse.count', { n: responded, total: aps.length }) : t('detail.noApprovers')}
        </p>
        <Link to={`/downtimes/${d.id}`} aria-describedby="dashboard-next" className="mt-1 inline-flex min-h-8 items-center gap-1.5 rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          {t('pulse.view')}
          <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
        </Link>
      </div>
    </section>
  )
}

function Stat({ icon, n, label, className }: { icon: ReactNode; n: number; label: string; className?: string }) {
  return (
    <div className={cn('flex min-h-12 items-center gap-3 rounded-2xl border bg-card px-3 py-2', className)}>
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent text-primary">{icon}</span>
      <span className="text-xl font-bold tabular-nums">{n}</span>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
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
    <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-violet-200 bg-accent/60 px-6 py-5 dark:border-violet-900">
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
  const declined = aps.filter((p) => p.state === 'rejected').length
  const responded = aps.filter((p) => p.state === 'approved').length + declined
  const systems = affected(d)
  const tags = d.expand?.tags ?? []
  const now = Date.now()
  const rel =
    d.status === 'started' ? t('dash.endsRel', { rel: f.relative(d.end) }) : d.start && startTime(d) > now ? t('dash.startsRel', { rel: f.relative(d.start) }) : ''
  return (
    <Link to={`/downtimes/${d.id}`} className="relative grid gap-x-4 gap-y-2 rounded-xl py-3 pe-2 ps-7 transition-colors hover:bg-accent/60 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none md:grid-cols-[12rem_minmax(0,1fr)]">
      <span aria-hidden="true" className="absolute start-2 top-4 size-2.5 rounded-full border-2 border-primary bg-card group-first:bg-primary" />
      <div className="text-xs tabular-nums">
        {d.start && d.end ? (
          <div className="flex items-end gap-2">
            <time dateTime={new Date(d.start).toISOString()}>
              <span className="sr-only">{t('form.starts')} </span>
              <span className="block whitespace-nowrap text-muted-foreground">{f.date(d.start, 'EEE d MMM')}</span>
              <bdi dir="ltr" className="block text-lg/6 font-semibold">{f.date(d.start, 'HH:mm')}</bdi>
            </time>
            <ArrowRight aria-hidden="true" className="mb-1 size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
            <time dateTime={new Date(d.end).toISOString()}>
              <span className="sr-only">{t('form.ends')} </span>
              <span className="block whitespace-nowrap text-muted-foreground">{f.date(d.end, 'EEE d MMM')}</span>
              <bdi dir="ltr" className="block text-lg/6 font-semibold">{f.date(d.end, 'HH:mm')}</bdi>
            </time>
          </div>
        ) : (
          <p className="font-semibold">{t('common.tbd')}</p>
        )}
        {rel && <p className="mt-0.5 text-muted-foreground">{rel}</p>}
      </div>
      <div className="min-w-0 [&_.animate-pulse]:motion-reduce:animate-none">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 flex-1 text-sm font-semibold break-words"><bdi>{d.name}</bdi></h3>
          <StatusBadge d={d} />
          {declined > 0 && d.status !== 'attention' && <Chip className="bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-200">{t('dash.declinedCount', { n: declined })}</Chip>}
        </div>
        {(systems.length > 0 || aps.length > 0 || tags.length > 0) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {systems.map((a) => (
              <span key={a.id} className="flex flex-wrap items-center gap-x-2 text-xs">
                <bdi>{a.expand?.target?.name}</bdi>
                <SeverityLabel s={a.expand?.severity} />
              </span>
            ))}
            {tags.map((tag) => (
              <Chip key={tag.id} className="bg-muted text-foreground"><bdi>{tag.name}</bdi></Chip>
            ))}
            {aps.length > 0 && (
              <span className="text-xs font-medium text-muted-foreground">{t('pulse.count', { n: responded, total: aps.length })}</span>
            )}
          </div>
        )}
      </div>
      <span className="sr-only">{tn('common.people', participants(d).length)}</span>
    </Link>
  )
}

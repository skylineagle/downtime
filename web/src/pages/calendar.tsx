import { addDays, addWeeks, isSameDay, startOfWeek } from 'date-fns'
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Empty, PageHeader } from '@/components/bits'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/animate-ui/components/radix/tooltip'
import { Button } from '@/components/ui/button'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, type Downtime, type Status } from '@/lib/pb'
import { useDowntimes } from '@/lib/queries'
import { cn } from '@/lib/utils'

const BAR: Partial<Record<Status, string>> = {
  pending: 'bg-amber-200 border-amber-400 border-dashed text-amber-950 dark:bg-amber-400/25 dark:text-amber-100',
  attention: 'bg-red-200 border-red-400 text-red-950 dark:bg-red-400/25 dark:text-red-100',
  approved: 'bg-green-200 border-green-500 text-green-950 dark:bg-green-400/25 dark:text-green-100',
  started: 'bg-orange-300 border-orange-500 text-orange-950 dark:bg-orange-400/35 dark:text-orange-50',
  finished: 'bg-stone-200 border-stone-300 text-stone-600 dark:bg-stone-500/20 dark:text-stone-300',
}
const LABEL_W = 170
const DAY = 86400000

export default function CalendarPage() {
  const { t } = useI18n()
  const f = useFormat()
  const { data = [] } = useDowntimes()
  const [offset, setOffset] = useState(0)
  const weekStart = addWeeks(startOfWeek(new Date(), { weekStartsOn: 0 }), offset)
  const weekEnd = addDays(weekStart, 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const now = new Date()

  // Downtimes touching this week, grouped by affected system.
  const rows = useMemo(() => {
    const m = new Map<string, { name: string; items: Downtime[] }>()
    for (const d of data) {
      if (!d.start || ['cancelled', 'draft', 'postponed'].includes(d.status)) continue
      const s = new Date(d.start)
      const e = new Date(d.end)
      if (e <= weekStart || s >= weekEnd) continue
      for (const a of affected(d)) {
        const row = m.get(a.target) ?? { name: a.expand?.target?.name ?? '', items: [] }
        row.items.push(d)
        m.set(a.target, row)
      }
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [data, weekStart.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps

  const overlaps = useMemo(() => {
    const out: { target: string; a: Downtime; b: Downtime }[] = []
    for (const r of rows) {
      const live = r.items.filter((d) => d.status !== 'finished')
      for (let i = 0; i < live.length; i++)
        for (let j = i + 1; j < live.length; j++) {
          const a = live[i], b = live[j]
          if (new Date(a.start) < new Date(b.end) && new Date(b.start) < new Date(a.end)) out.push({ target: r.name, a, b })
        }
    }
    return out
  }, [rows])

  const pos = (d: Date) => Math.min(Math.max((d.getTime() - weekStart.getTime()) / (7 * DAY), 0), 1)

  return (
    <div className="space-y-6">
      <PageHeader title={t('cal.title')} subtitle={t('cal.week', { from: f.date(weekStart, 'd MMM'), to: f.date(addDays(weekStart, 6), 'd MMM yyyy') })}>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="rounded-full" onClick={() => setOffset((o) => o - 1)} aria-label={t('cal.prev')}>
            <ChevronLeft className="rtl:rotate-180" />
          </Button>
          <Button variant="outline" className="rounded-full" onClick={() => setOffset(0)}>
            {t('cal.today')}
          </Button>
          <Button variant="outline" size="icon" className="rounded-full" onClick={() => setOffset((o) => o + 1)} aria-label={t('cal.next')}>
            <ChevronRight className="rtl:rotate-180" />
          </Button>
        </div>
      </PageHeader>

      <div className="overflow-x-auto rounded-3xl border bg-card">
        <div className="min-w-[860px]">
          <div className="grid border-b text-xs font-semibold text-muted-foreground" style={{ gridTemplateColumns: `${LABEL_W}px repeat(7, minmax(0,1fr))` }}>
            <div className="p-3">{t('cal.system')}</div>
            {days.map((d) => (
              <div key={d.toISOString()} className={cn('border-s p-3', isSameDay(d, now) && 'text-primary')}>
                {f.date(d, 'EEE d')}
              </div>
            ))}
          </div>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={weekStart.toISOString()} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }}>
              {rows.length === 0 && <div className="p-8"><Empty title={t('cal.empty')} /></div>}
              {rows.map((r) => {
                // Stack overlapping bars in lanes.
                const lanes: Downtime[][] = []
                for (const d of [...r.items].sort((a, b) => a.start.localeCompare(b.start))) {
                  const lane = lanes.find((l) => new Date(l[l.length - 1].end) <= new Date(d.start))
                  if (lane) lane.push(d)
                  else lanes.push([d])
                }
                return (
                  <div key={r.name} className="relative grid border-b last:border-0" style={{ gridTemplateColumns: `${LABEL_W}px repeat(7, minmax(0,1fr))`, height: Math.max(56, lanes.length * 36 + 20) }}>
                    <div className="flex items-center p-3 text-sm font-medium">{r.name}</div>
                    {days.map((d) => (
                      <div key={d.toISOString()} className={cn('border-s', isSameDay(d, now) && 'bg-accent/40')} />
                    ))}
                    {lanes.map((lane, li) =>
                      lane.map((d) => {
                        const s = pos(new Date(d.start))
                        const e = pos(new Date(d.end))
                        return (
                          <Tooltip key={d.id + li}>
                            <TooltipTrigger asChild>
                              <Link
                                to={`/downtimes/${d.id}`}
                                className={cn('absolute h-7 truncate rounded-lg border px-2 text-xs leading-7 font-semibold transition hover:brightness-95', BAR[d.status] ?? BAR.finished)}
                                style={{
                                  insetInlineStart: `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${s})`,
                                  width: `max(64px, calc((100% - ${LABEL_W}px) * ${e - s}))`,
                                  top: 10 + li * 36,
                                }}
                              >
                                {d.name}
                              </Link>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="font-semibold">{d.name}</p>
                              <p>{f.range(d.start, d.end)} · {f.status(d.status)}</p>
                            </TooltipContent>
                          </Tooltip>
                        )
                      }),
                    )}
                    {now >= weekStart && now < weekEnd && (
                      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-red-500" style={{ insetInlineStart: `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${pos(now)})` }} />
                    )}
                  </div>
                )
              })}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {overlaps.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <p className="flex items-center gap-2 font-bold">
            <AlertTriangle className="size-4" /> {t('cal.overlaps')}
          </p>
          {overlaps.map((o, i) => (
            <p key={i}>{t('cal.overlapLine', { target: o.target, a: o.a.name, b: o.b.name })}</p>
          ))}
        </div>
      )}
    </div>
  )
}

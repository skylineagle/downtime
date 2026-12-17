import { addDays, addMonths, addWeeks, endOfMonth, endOfWeek, isSameDay, startOfMonth, startOfWeek } from 'date-fns'
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { Empty, PageHeader } from '@/components/bits'
import { Button } from '@/components/ui/button'
import FullCalendar from '@fullcalendar/react'
import dayGrid from '@fullcalendar/daygrid'
import hebrew from '@fullcalendar/core/locales/he'
import { useNavigate } from 'react-router'
import './calendar.css'

const wide = window.matchMedia('(min-width: 48rem)')
function subscribe(listener: () => void) {
  wide.addEventListener('change', listener)
  return () => wide.removeEventListener('change', listener)
}
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, type Downtime, type Status } from '@/lib/pb'
import { useDowntimes } from '@/lib/queries'
import { cn } from '@/lib/utils'

const DOT: Partial<Record<Status, string>> = {
  pending: 'bg-amber-500',
  attention: 'bg-red-500',
  approved: 'bg-emerald-500',
  started: 'bg-primary',
}

type View = 'week' | 'month'
const VIEW_KEY = 'downtime.calendar.view'
const overlapsRange = (d: Downtime, from: Date, to: Date) => new Date(d.start) < to && new Date(d.end) > from

export default function CalendarPage() {
  const { t, locale, dir } = useI18n()
  const f = useFormat()
  const { data = [] } = useDowntimes()
  const [selected, setSelected] = useState(() => new Date())
  const [view, setViewState] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'month' ? 'month' : 'week'))
  const setView = (v: View) => { setViewState(v); localStorage.setItem(VIEW_KEY, v) }
  const month = view === 'month'
  const weekStart = startOfWeek(selected, { weekStartsOn: 0 })
  const weekEnd = addDays(weekStart, 7)
  const monthStart = startOfMonth(selected)
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 })
  const gridEnd = addDays(endOfWeek(endOfMonth(selected), { weekStartsOn: 0 }), 1)
  const rangeStart = month ? gridStart : weekStart
  const rangeEnd = month ? gridEnd : weekEnd
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const now = new Date()

  // Downtimes touching this week, grouped by affected system.
  const rows = useMemo(() => {
    const m = new Map<string, { name: string; items: Downtime[] }>()
    for (const d of data) {
      if (!d.start || ['cancelled', 'draft', 'postponed'].includes(d.status)) continue
      const s = new Date(d.start)
      const e = new Date(d.end)
      if (e <= rangeStart || s >= rangeEnd) continue
      for (const a of affected(d)) {
        const row = m.get(a.target) ?? { name: a.expand?.target?.name ?? '', items: [] }
        row.items.push(d)
        m.set(a.target, row)
      }
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [data, rangeStart.getTime(), rangeEnd.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps

  const overlaps = useMemo(() => {
    const out: { target: string; a: Downtime; b: Downtime }[] = []
    for (const r of rows) {
      const live = r.items.filter((d) => d.status !== 'finished')
      for (let i = 0; i < live.length; i++)
        for (let j = i + 1; j < live.length; j++) {
          const a = live[i], b = live[j]
          if (new Date(a.start) < new Date(b.end) && new Date(b.start) < new Date(a.end)) {
            // In month view only report overlaps that fall inside the month itself.
            const from = new Date(Math.max(+new Date(a.start), +new Date(b.start)))
            const to = new Date(Math.min(+new Date(a.end), +new Date(b.end)))
            if (month && !(from < addDays(endOfMonth(selected), 1) && to > monthStart)) continue
            out.push({ target: r.name, a, b })
          }
        }
    }
    return out
  }, [rows, month, monthStart.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps

  const events = [...new Map(rows.flatMap(row => row.items.map(item => [item.id, item] as const))).values()]
    .sort((a, b) => a.start.localeCompare(b.start))
  const onDay = (day: Date) => events.filter(d => overlapsRange(d, day, addDays(day, 1)))
  const overlapOnDay = (day: Date) => overlaps.some(o =>
    overlapsRange(o.a, day, addDays(day, 1)) && overlapsRange(o.b, day, addDays(day, 1)))
  const desktop = useSyncExternalStore(subscribe, () => wide.matches)
  const navigate = useNavigate()
  const step = (n: number) => setSelected(month ? addMonths(selected, n) : addWeeks(selected, n))

  return (
    <div className="space-y-6">
      <PageHeader title={t('cal.title')} subtitle={month ? f.date(monthStart, 'MMMM yyyy') : t('cal.week', { from: f.date(weekStart, 'd MMM'), to: f.date(addDays(weekStart, 6), 'd MMM yyyy') })}>
        <div className="flex items-center gap-2">
          <div role="group" className="flex rounded-full border p-0.5 text-sm font-medium">
            {(['week', 'month'] as const).map(v => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                className="rounded-full px-3 py-1 text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground">
                {t(v === 'week' ? 'cal.viewWeek' : 'cal.viewMonth')}
              </button>
            ))}
          </div>
          <Button variant="outline" size="icon" className="rounded-full" onClick={() => step(-1)} aria-label={t(month ? 'cal.prevMonth' : 'cal.prev')}>
            <ChevronLeft className="rtl:rotate-180" />
          </Button>
          <Button variant="outline" className="rounded-full" onClick={() => setSelected(now)}>
            {t('cal.today')}
          </Button>
          <Button variant="outline" size="icon" className="rounded-full" onClick={() => step(1)} aria-label={t(month ? 'cal.nextMonth' : 'cal.next')}>
            <ChevronRight className="rtl:rotate-180" />
          </Button>
        </div>
      </PageHeader>

      {desktop ? (
        <section className="schedule-calendar overflow-hidden rounded-2xl border bg-card">
          <FullCalendar
            key={view + rangeStart.toISOString() + dir}
            plugins={[dayGrid]} initialView={month ? 'dayGridMonth' : 'dayGridWeek'}
            initialDate={selected} headerToolbar={false} firstDay={0} fixedWeekCount={false}
            locale={dir === 'rtl' ? hebrew : 'en'} direction={dir} height="auto"
            dayHeaderFormat={{ weekday: 'short', ...(!month && { day: 'numeric' }) }}
            dayMaxEvents={month ? 3 : false}
            moreLinkContent={({ num }) => t('cal.more', { n: num })}
            dayCellClassNames={({ date }) => overlapOnDay(date) ? ['conflict'] : []}
            events={events.map(d => ({
              id: d.id, title: d.name, start: new Date(d.start), end: new Date(d.end),
              url: `/downtimes/${d.id}`, classNames: [`status-${d.status}`], extendedProps: { downtime: d },
            }))}
            eventClick={({ event, jsEvent }) => {
              jsEvent.preventDefault()
              navigate(event.url)
            }}
            eventDidMount={({ el, event }) => el.setAttribute('aria-label', event.title)}
            eventContent={({ event, isStart }) => {
              const d: Downtime = event.extendedProps.downtime
              return <div className="min-w-0 p-1.5 text-xs" title={d.name + ' · ' + f.range(d.start, d.end)}>
                <div dir="ltr" className="truncate font-medium tabular-nums rtl:text-right">
                  {isStart ? f.date(d.start, 'HH:mm') : '…'} – {f.date(d.end, 'HH:mm')}
                </div>
                <div className={cn('font-semibold', month ? 'truncate' : 'wrap-anywhere')}>{d.name}</div>
                {!month && <div className="mt-1 text-muted-foreground">{f.status(d.status)}</div>}
              </div>
            }}
          />
          {!events.length && <div className="border-t p-5"><Empty title={t(month ? 'cal.emptyMonth' : 'cal.empty')} /></div>}
        </section>
      ) : month ? (
          <div className="space-y-4 md:hidden">
            <div className="rounded-2xl border bg-card p-3">
              <Calendar mode="single" selected={selected} month={selected} onMonthChange={m => setSelected(m)}
                onSelect={day => day && setSelected(day)} locale={locale} dir={dir} weekStartsOn={0}
                modifiers={{ busy: day => onDay(day).length > 0 }}
                modifiersClassNames={{ busy: 'relative after:absolute after:bottom-1 after:start-1/2 after:size-1 after:-translate-x-1/2 rtl:after:translate-x-1/2 after:rounded-full after:bg-primary' }}
                className="mx-auto bg-card" />
            </div>
            <section className="overflow-hidden rounded-2xl border bg-card shadow-xs">
              <h2 className="border-b bg-muted/50 px-5 py-2.5 text-sm font-semibold">{f.date(selected, 'EEEE, d MMM')}</h2>
              {onDay(selected).length === 0
                ? <div className="p-6"><Empty title={t('cal.emptyDay')} /></div>
                : onDay(selected).map(d => <EventRow key={d.id} d={d} />)}
            </section>
          </div>
      ) : (
        <section className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-xs">
          <div className="grid grid-cols-7 border-b p-2">
            {days.map(day => (
              <button key={day.toISOString()} type="button" aria-pressed={isSameDay(day, selected)}
                onClick={() => setSelected(day)}
                className="flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium text-muted-foreground hover:bg-muted aria-pressed:bg-muted">
                {f.date(day, 'EEE')}
                <span className={cn('grid size-8 place-items-center rounded-full text-base font-semibold text-foreground',
                  isSameDay(day, now) && 'ring-1 ring-primary', isSameDay(day, selected) && 'bg-primary text-primary-foreground')}>
                  {f.date(day, 'd')}
                </span>
                <span className={cn('size-1 rounded-full', events.some(d => new Date(d.start) < addDays(day, 1) && new Date(d.end) > day) && 'bg-primary')} />
              </button>
            ))}
          </div>
          {events.length === 0 && <div className="p-8"><Empty title={t('cal.empty')} /></div>}
          {days.map(day => {
            const items = events.filter(d => isSameDay(day, new Date(d.start)) || (isSameDay(day, weekStart) && new Date(d.start) < day))
            if (!items.length) return null
            return (
              <div key={day.toISOString()}>
                <h2 className={cn('border-b bg-muted/50 px-5 py-2.5 text-sm font-semibold', isSameDay(day, selected) && 'text-primary')}>
                  {f.date(day, 'EEEE, d MMM')}
                </h2>
                {items.map(d => <EventRow key={d.id} d={d} />)}
              </div>
            )
          })}
        </section>
      )}

      {overlaps.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <p className="flex items-center gap-2 font-bold">
            <AlertTriangle className="size-4" /> {t(month ? 'cal.overlapsMonth' : 'cal.overlaps')}
          </p>
          {overlaps.map((o, i) => (
            <p key={i}>{t('cal.overlapLine', { target: o.target, a: o.a.name, b: o.b.name })}</p>
          ))}
        </div>
      )}
    </div>
  )
}

function EventRow({ d }: { d: Downtime }) {
  const f = useFormat()
  return (
    <Link to={`/downtimes/${d.id}`} aria-label={d.name}
      className="grid gap-2 border-b px-5 py-4 transition-colors hover:bg-muted/60 sm:grid-cols-[8rem_1fr_auto] sm:items-center">
      <span className="text-sm tabular-nums" dir="ltr">
        {isSameDay(new Date(d.start), new Date(d.end)) ? f.date(d.start, 'HH:mm') + ' – ' + f.date(d.end, 'HH:mm') : f.range(d.start, d.end)}
      </span>
      <span className="min-w-0 wrap-anywhere font-semibold">
        {d.name}
        <span className="mt-1 block text-sm font-normal text-muted-foreground">
          {affected(d).map(a => a.expand?.target?.name).filter(Boolean).join(' · ')}
        </span>
      </span>
      <span className="flex items-center gap-2 text-xs font-medium">
        <span className={cn('size-2 rounded-full', DOT[d.status] ?? 'bg-muted-foreground')} />
        {f.status(d.status)}
      </span>
    </Link>
  )
}

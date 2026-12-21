import { iconButton, segmentedControl, segmentedIndicator, pageHeading } from '@/components/ui/control-styles'
import { Button } from '@/components/ui/button'
import { SlidingIndicator } from '@/components/ui/sliding-indicator'
import { Travel } from '@/components/ui/travel'
import { addDays, addMilliseconds, addMonths, addWeeks, isSameDay, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import FullCalendar from '@fullcalendar/react'
import dayGrid from '@fullcalendar/daygrid'
import hebrew from '@fullcalendar/core/locales/he'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { LoadError, Num, SevDot } from '@/components/bits'
import { openEgg } from '@/eggs/stage/stage-store'
import { usePresses } from '@/eggs/triggers/use-presses'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, type Downtime } from '@/lib/pb'
import { useDowntimes, useSeverities } from '@/lib/queries'

type View = 'week' | 'month'
const VIEW_KEY = 'downtime.calendar.view'
const HIDDEN = ['draft', 'cancelled']

/** Color of the most severe system (highest order). */
function sevColor(d: Downtime) {
  const sev = affected(d).map((a) => a.expand?.severity).filter(Boolean).sort((a, b) => b!.order - a!.order)[0]
  return sev?.color ?? 'var(--mute)'
}

/** The last day it runs on. Ending at exactly midnight doesn't reach into the next day. */
function lastDay(d: Downtime) {
  const start = new Date(d.start)
  const end = d.end ? addMilliseconds(new Date(d.end), -1) : start
  return startOfDay(end > start ? end : start)
}

/** A bar in the month grid, or with `on` a full line in that day's list. */
function Ev({ d, on }: { d: Downtime; on?: Date }) {
  const { t } = useI18n()
  const f = useFormat()
  const a = affected(d)
  const top = [...a].sort((x, y) => (y.expand?.severity?.order ?? 0) - (x.expand?.severity?.order ?? 0))[0]?.expand?.severity
  const systems = a.map((x) => x.expand?.target?.name).filter(Boolean).join(', ')
  const oneDay = isSameDay(new Date(d.start), lastDay(d))
  const continued = on && new Date(d.start) < startOfDay(on)
  const label = [d.name, f.range(d.start, d.end), f.status(d.status), f.severity(top)].filter(Boolean).join(', ')
  return (
    <span className="evw" style={{ '--c': sevColor(d) } as CSSProperties}>
      <Link to={`/downtimes/${d.id}`} className={`ev block text-[0.78125rem] leading-[1.35] py-[0.1875rem] px-1.5 rounded-[0.25rem] bg-(--soft)
        [border-inline-start:0.1875rem_solid_var(--c)] whitespace-nowrap overflow-hidden text-ellipsis
        [transition:background_0.15s,opacity_0.12s] active:opacity-[0.7] text-(--ink) hover:bg-(--hover)! [&_bdi]:text-(--mute)
        [&.st-draft:not(:focus-visible)]:[background:none]
        [&.st-draft:not(:focus-visible)]:[outline:1px_dashed_var(--mute)]
        [&.st-draft:not(:focus-visible)]:[outline-offset:-1px] [&.st-cancelled]:text-(--mute)
        [&.st-finished]:text-(--mute) focus-visible:[outline-offset:-2px] [&.st-attention]:text-(--acc)
        [.daylist_&]:text-[0.9375rem] [.daylist_&]:py-[0.5625rem] [.daylist_&]:px-3 [.daylist_&]:mb-1.5
        [.daylist_&]:whitespace-normal [.daylist_&]:bg-(--panel) [.daylist_&]:border [.daylist_&]:border-(--line)
        [.daylist_&]:[border-inline-start:0.1875rem_solid_var(--c)] [.week_&]:text-[0.9375rem] [.week_&]:py-[0.5625rem]
        [.week_&]:px-3 [.week_&]:mb-1.5 [.week_&]:whitespace-normal [.week_&]:bg-(--panel) [.week_&]:border
        [.week_&]:border-(--line) [.week_&]:[border-inline-start:0.1875rem_solid_var(--c)] [.daylist_&_small]:block
        [.daylist_&_small]:text-[0.8125rem] [.daylist_&_small]:mt-[2px] [.week_&_small]:block
        [.week_&_small]:text-[0.8125rem] [.week_&_small]:mt-[2px] st-${d.status}`} title={d.name} aria-label={label}>
        {on ? (oneDay ? <Num>{f.hm(d.start)}–{f.hm(d.end)}</Num> : <span className="ev-span">{f.range(d.start, d.end)}</span>) : <Num>{f.hm(d.start)}</Num>}{' '}
        <span className="ev-n [.ev.st-cancelled_&]:line-through [:is(.daylist,.week)_&]:font-[600]">{d.name}</span>
        {on && <small className="muted text-(--mute)">{[continued && t('cal.continues', { day: f.day(d.start) }), f.status(d.status), systems].filter(Boolean).join(' · ')}</small>}
      </Link>
    </span>
  )
}

export default function CalendarPage() {
  const { t, tn, dir } = useI18n()
  const f = useFormat()
  const downtimes = useDowntimes()
  const { data = [] } = downtimes
  const known = !!downtimes.data
  const { data: severities = [] } = useSeverities()
  const [view, setViewState] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'week' ? 'week' : 'month'))
  const setView = (v: View) => { setViewState(v); localStorage.setItem(VIEW_KEY, v) }
  const [anchor, setAnchor] = useState(() => new Date())
  const [day, setDay] = useState(() => new Date())
  const month = view === 'month'
  const weekStartsOn = dir === 'rtl' ? 0 : 1
  const now = new Date()

  const monthStart = startOfMonth(anchor)
  const weekStart = startOfWeek(anchor, { weekStartsOn })
  const rangeStart = month ? monthStart : weekStart
  const rangeEnd = month ? addMonths(monthStart, 1) : addDays(weekStart, 7)

  const visible = useMemo(() => data.filter((d) => d.start).sort((a, b) => a.start.localeCompare(b.start)), [data])
  const runsOn = (date: Date) => visible.filter((d) => new Date(d.start) < addDays(startOfDay(date), 1) && lastDay(d) >= startOfDay(date))

  const overlaps = useMemo(() => {
    const live = visible.filter((d) => !HIDDEN.includes(d.status) && d.status !== 'postponed'
      && new Date(d.start) < rangeEnd && new Date(d.end) > rangeStart)
    const out: string[] = []
    live.forEach((a, i) => live.slice(i + 1).forEach((b) => {
      const shared = affected(a).find((x) => affected(b).some((y) => y.target === x.target))
      if (shared && new Date(a.start) < new Date(b.end) && new Date(b.start) < new Date(a.end))
        out.push(t('cal.overlapLine', { target: shared.expand?.target?.name ?? '', a: a.name, b: b.name }))
    }))
    return out
  }, [visible, rangeStart.getTime(), rangeEnd.getTime(), t]) // eslint-disable-line react-hooks/exhaustive-deps

  const step = (n: number) => {
    const next = month ? addMonths(anchor, n) : addWeeks(anchor, n)
    setAnchor(next)
    if (month) setDay(startOfMonth(next))
  }
  const fidget = usePresses({ count: 5, within: 3000, onReached: () => openEgg('freeze') })
  const today = () => { setAnchor(now); setDay(now); fidget() }
  const label = month
    ? f.date(monthStart, 'MMMM yyyy')
    : t('cal.week', { from: f.date(weekStart, 'd MMM'), to: f.date(addDays(weekStart, 6), 'd MMM yyyy') })
  const anyInRange = visible.some((d) => new Date(d.start) < rangeEnd && lastDay(d) >= rangeStart)
  const dayList = runsOn(day)

  return (
    <div className="page cal">
      <header className={pageHeading}><h1>{t('cal.title')}</h1></header>
      <div className="calbar flex justify-between items-center flex-wrap gap-3 mb-4 [@media(max-width:43.75em)]:flex-col-reverse
        [@media(max-width:43.75em)]:items-stretch [@media(max-width:43.75em)]:[&_.seg]:flex
        [@media(max-width:43.75em)]:[&_.seg_button]:flex-1 [@media(max-width:43.75em)]:[&_.seg_button]:justify-center">
        <div className="mnav flex items-center gap-1 [&_.icon]:border [&_.icon]:border-(--line2) [@media(max-width:43.75em)]:grid
          [@media(max-width:43.75em)]:grid-cols-[auto_1fr_auto_auto] [@media(max-width:43.75em)]:gap-1.5
          [@media(max-width:43.75em)]:[&_.prev]:[grid-column:1] [@media(max-width:43.75em)]:[&_.prev]:[grid-row:1]
          [@media(max-width:43.75em)]:[&_.next]:[grid-column:3] [@media(max-width:43.75em)]:[&_.next]:[grid-row:1]">
          <button type="button" className={iconButton} onClick={() => step(-1)} aria-label={t(month ? 'cal.prevMonth' : 'cal.prev')}><span aria-hidden="true">‹</span></button>
          <button type="button" className={iconButton} onClick={() => step(1)} aria-label={t(month ? 'cal.nextMonth' : 'cal.next')}><span aria-hidden="true">›</span></button>
          <b className="cal-l font-[600] text-[1.0625rem] [margin-inline:0.625rem_0.75rem] [@media(max-width:43.75em)]:text-center
            [@media(max-width:43.75em)]:text-[1rem] [@media(max-width:43.75em)]:m-0
            [@media(max-width:43.75em)]:[grid-column:2] [@media(max-width:43.75em)]:[grid-row:1]" aria-live="polite"><Travel position={rangeStart.getTime()}>{label}</Travel></b>
          <Button type="button" size="sm" onClick={today}>{t('cal.today')}</Button>
        </div>
        <div className={segmentedControl} role="group">
          {(['month', 'week'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
              {t(v === 'week' ? 'cal.viewWeek' : 'cal.viewMonth')}
            </button>
          ))}
          <SlidingIndicator active={view} className={segmentedIndicator} />
        </div>
      </div>

      <LoadError q={downtimes} />
      {overlaps.length > 0 && (
        <p className="ovl-note [animation:dt-enter_var(--t-page)_var(--ease-enter)] text-[0.875rem] text-(--acc) mb-3 [&::before]:content-['⚠_']">
          {t(month ? 'cal.overlapsMonth' : 'cal.overlaps')}: {overlaps.map((o, i) => <span key={i}>{i > 0 && '; '}<span>{o}</span></span>)}
        </p>
      )}

      {month ? (
        <>
          <div className="fc-month">
            <Travel key="month" position={monthStart.getTime()}>
            <FullCalendar
              key={monthStart.toISOString() + dir}
              plugins={[dayGrid]} initialView="dayGridMonth" initialDate={monthStart}
              headerToolbar={false} firstDay={weekStartsOn} fixedWeekCount={false} showNonCurrentDates={false}
              locale={dir === 'rtl' ? hebrew : 'en'} direction={dir} height="auto"
              dayHeaderFormat={{ weekday: 'short' }} dayMaxEvents={3}
              moreLinkContent={({ num }) => t('cal.more', { n: num })}
              moreLinkClick={({ date }) => { setDay(date); return 'none' as never }}
              dayCellClassNames={({ date }) => (isSameDay(date, day) ? ['sel'] : [])}
              dayCellDidMount={({ el, date }) => { el.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('a')) setDay(date) }) }}
              dayCellContent={({ date }) => (
                <button type="button" className="dn num" aria-pressed={isSameDay(date, day)} onClick={() => setDay(date)}
                  aria-label={[f.longDay(date), known && tn('cal.count', runsOn(date).length)].filter(Boolean).join(', ')}>
                  {date.getDate()}
                </button>
              )}
              events={visible.map((d) => ({ id: d.id, start: startOfDay(new Date(d.start)), end: addDays(lastDay(d), 1), allDay: true, extendedProps: { d } }))}
              eventContent={({ event }) => <Ev d={event.extendedProps.d} />}
            />
            </Travel>
          </div>
          <section className="daylist mt-5" aria-live="polite">
            <h2 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]">{f.day(day)}</h2>
            <div key={day.toDateString()} className="[animation:dt-fade_0.18s_ease-out]">
              {dayList.length ? dayList.map((d) => <Ev key={d.id} d={d} on={day} />) : known && <p className="muted text-(--mute)">{t('cal.emptyDay')}</p>}
            </div>
          </section>
          {known && !anyInRange && <p className="cal-empty [animation:dt-enter_var(--t-page)_var(--ease-enter)] mt-4 text-center muted text-(--mute)">{t('cal.emptyMonth')}</p>}
        </>
      ) : (
        <>
          <Travel key="week" position={weekStart.getTime()}>
          <ol className="week [border-top:1px_solid_var(--line)] [&>li]:grid [&>li]:grid-cols-[8em_1fr] [&>li]:gap-4 [&>li]:py-3
            [&>li]:px-0 [&>li]:[border-bottom:1px_solid_var(--line)] [&>li]:[align-items:start]
            [@media(max-width:43.75em)]:[&>li]:grid-cols-[1fr] [@media(max-width:43.75em)]:[&>li]:gap-1">
            {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((wd) => {
              const list = runsOn(wd)
              return (
                <li key={wd.toISOString()} className={isSameDay(wd, now) ? 'today' : ''}>
                  <span className="wdl [.week_&]:pt-2 [.week_&]:text-[0.9375rem] [.week_&_b]:font-[600] [.week_&_.num]:text-(--mute)
                    [.week>li.today_&_b]:text-(--acc) [@media(max-width:43.75em)]:[.week_&]:pt-0"><b>{f.date(wd, 'EEE')}</b> <Num>{f.date(wd, 'd MMM')}</Num></span>
                  <div>{list.length ? list.map((d) => <Ev key={d.id} d={d} on={wd} />) : <span className="none [.week_&]:text-(--mute) [.week_&]:block [.week_&]:pt-2 [@media(max-width:43.75em)]:[.week_&]:hidden">—</span>}</div>
                </li>
              )
            })}
          </ol>
          </Travel>
          {known && !anyInRange && <p className="cal-empty [animation:dt-enter_var(--t-page)_var(--ease-enter)] mt-4 text-center muted text-(--mute)">{t('cal.empty')}</p>}
        </>
      )}

      <div className="legend flex flex-wrap gap-4 mt-5 text-[0.8125rem] text-(--mute) [&_span]:inline-flex [&_span]:items-center [&_span]:gap-1.5">
        {severities.map((s) => <span key={s.id}><SevDot color={s.color} /> {f.severity(s)}</span>)}
        <span className="lg-d [&::before]:content-[''] [&::before]:w-3.5 [&::before]:h-2.5 [&::before]:[outline:1px_dashed_var(--mute)] [&::before]:rounded-[2px]">{f.status('draft')}</span>
        <span className="lg-c line-through">{f.status('cancelled')}</span>
      </div>
    </div>
  )
}

import { addDays, addMilliseconds, addMonths, addWeeks, isSameDay, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import FullCalendar from '@fullcalendar/react'
import dayGrid from '@fullcalendar/daygrid'
import hebrew from '@fullcalendar/core/locales/he'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { LoadError, Num, SevDot } from '@/components/bits'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, type Downtime } from '@/lib/pb'
import { useDowntimes, useSeverities } from '@/lib/queries'
import './calendar.css'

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
      <Link to={`/downtimes/${d.id}`} className={`ev st-${d.status}`} title={d.name} aria-label={label}>
        {on ? (oneDay ? <Num>{f.hm(d.start)}–{f.hm(d.end)}</Num> : <span className="ev-span">{f.range(d.start, d.end)}</span>) : <Num>{f.hm(d.start)}</Num>}{' '}
        <span className="ev-n">{d.name}</span>
        {on && <small className="muted">{[continued && t('cal.continues', { day: f.day(d.start) }), f.status(d.status), systems].filter(Boolean).join(' · ')}</small>}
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
  const today = () => { setAnchor(now); setDay(now) }
  const label = month
    ? f.date(monthStart, 'MMMM yyyy')
    : t('cal.week', { from: f.date(weekStart, 'd MMM'), to: f.date(addDays(weekStart, 6), 'd MMM yyyy') })
  const anyInRange = visible.some((d) => new Date(d.start) < rangeEnd && lastDay(d) >= rangeStart)
  const dayList = runsOn(day)

  return (
    <div className="page cal">
      <header className="pagehead"><h1>{t('cal.title')}</h1></header>
      <div className="calbar">
        <div className="mnav">
          <button type="button" className="icon" onClick={() => step(-1)} aria-label={t(month ? 'cal.prevMonth' : 'cal.prev')}><span aria-hidden="true">‹</span></button>
          <button type="button" className="icon" onClick={() => step(1)} aria-label={t(month ? 'cal.nextMonth' : 'cal.next')}><span aria-hidden="true">›</span></button>
          <b className="cal-l" aria-live="polite">{label}</b>
          <button type="button" className="btn sm" onClick={today}>{t('cal.today')}</button>
        </div>
        <div className="seg" role="group">
          {(['month', 'week'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
              {t(v === 'week' ? 'cal.viewWeek' : 'cal.viewMonth')}
            </button>
          ))}
        </div>
      </div>

      <LoadError q={downtimes} />
      {overlaps.length > 0 && (
        <p className="ovl-note">
          {t(month ? 'cal.overlapsMonth' : 'cal.overlaps')}: {overlaps.map((o, i) => <span key={i}>{i > 0 && '; '}<span>{o}</span></span>)}
        </p>
      )}

      {month ? (
        <>
          <div className="fc-month">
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
          </div>
          <section className="daylist" aria-live="polite">
            <h2 className="sec-h">{f.day(day)}</h2>
            {dayList.length ? dayList.map((d) => <Ev key={d.id} d={d} on={day} />) : known && <p className="muted">{t('cal.emptyDay')}</p>}
          </section>
          {known && !anyInRange && <p className="cal-empty muted">{t('cal.emptyMonth')}</p>}
        </>
      ) : (
        <>
          <ol className="week">
            {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((wd) => {
              const list = runsOn(wd)
              return (
                <li key={wd.toISOString()} className={isSameDay(wd, now) ? 'today' : ''}>
                  <span className="wdl"><b>{f.date(wd, 'EEE')}</b> <Num>{f.date(wd, 'd MMM')}</Num></span>
                  <div>{list.length ? list.map((d) => <Ev key={d.id} d={d} on={wd} />) : <span className="none">—</span>}</div>
                </li>
              )
            })}
          </ol>
          {known && !anyInRange && <p className="cal-empty muted">{t('cal.empty')}</p>}
        </>
      )}

      <div className="legend">
        {severities.map((s) => <span key={s.id}><SevDot color={s.color} /> {f.severity(s)}</span>)}
        <span className="lg-d">{f.status('draft')}</span>
        <span className="lg-c">{f.status('cancelled')}</span>
      </div>
    </div>
  )
}

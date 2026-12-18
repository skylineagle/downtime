import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { LoadError, SearchIcon, Skel, StatusPill } from '@/components/bits'
import { When } from '@/components/downtime-view'
import { NeedsYou } from '@/components/needs-you'
import { useNow } from '@/hooks/use-now'
import { isAdmin, useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import './dashboard.css'
import { affected, approvers, type Downtime } from '@/lib/pb'
import { useDowntimes } from '@/lib/queries'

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

const startTime = (d: Downtime) => (d.start ? new Date(d.start).getTime() : Infinity)

export default function DashboardPage() {
  const user = useUser()
  const { t } = useI18n()
  const downtimes = useDowntimes()
  const { data = [] } = downtimes
  const known = !!downtimes.data // counts and "all clear" need an answer from the server
  const [tab, setTab] = useState<TabKey>('upcoming')
  const [system, setSystem] = useState('')
  const [tag, setTag] = useState('')
  const [q, setQ] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const admin = isAdmin(user)
  const now = useNow(...data.map((d) => d.end))

  const count = (s: Downtime['status']) => data.filter((d) => d.status === s).length
  const stats = [['started', count('started')], ['attention', count('attention')], ['pending', count('pending')]] as const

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

  const searching = !!q.trim()
  const list = data
    .filter((d) => searching || inTab(d, tab, now))
    .filter((d) => !system || affected(d).some((a) => a.target === system))
    .filter((d) => !tag || d.tags.includes(tag))
    .filter((d) => {
      const s = q.trim().toLowerCase()
      if (!s) return true
      return [d.name, d.expand?.creator?.name, ...affected(d).map((a) => a.expand?.target?.name), ...(d.expand?.tags ?? []).map((x) => x.name)]
        .join(' ').toLowerCase().includes(s)
    })
    .sort((a, b) => (tab === 'past' && !searching ? startTime(b) - startTime(a) : startTime(a) - startTime(b)))

  const side = user?.role !== 'viewer' // viewers are never asked for anything
  const hour = new Date().getHours()
  const first = user?.name?.split(' ')[0] ?? ''
  const greeting = t(hour < 12 ? 'dash.morning' : hour < 18 ? 'dash.afternoon' : 'dash.evening', { name: first })
  const tabs: TabKey[] = admin ? ['upcoming', 'started', 'past', 'drafts', 'all'] : ['upcoming', 'started', 'past', 'all']

  const showStat = (k: 'started' | 'attention' | 'pending') => {
    setQ('')
    setTab(k === 'started' ? 'started' : 'upcoming')
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  let empty
  if (searching) empty = <><p>{t('x.noMatch', { q: q.trim() })}</p><button className="link" onClick={() => setQ('')}>{t('x.clearSearch')}</button></>
  else if (system || tag) empty = <><p>{t('dash.empty')}</p><button className="link" onClick={() => { setSystem(''); setTag('') }}>{t('x.clearFilters')}</button></>
  else empty = <><p>{t(`x.empty.${tab}`)}</p>{admin && tab !== 'past' && <Link className="btn" to="/downtimes/new">+ {t('nav.plan')}</Link>}</>

  return (
    <div className={`page home ${side ? 'home-two' : ''}`}>
      <header className="greet">
        <h1>{greeting}</h1>
        <p className="summary">
          {stats.map(([k, n], i) => (
            <span key={k} className="contents">
              {i > 0 && <span className="sep" aria-hidden="true">·</span>}
              <button type="button" className={`stat ${n ? '' : 'zero'}`} disabled={!known} onClick={() => showStat(k)}>
                <b className="num">{known ? n : '–'}</b> {t(`x.stat.${k}`)}
              </button>
            </span>
          ))}
        </p>
      </header>

      <LoadError q={downtimes} text={t('load.schedule')} />

      <label className="search home-search">
        <span className="sr">{t('common.search')}</span>
        <SearchIcon />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('dash.searchPh')} aria-label={t('dash.searchPh')} autoComplete="off" />
      </label>

      {/* Where it sits above the list, it makes way for search results. Hidden, not unmounted: the deck keeps its place. */}
      {side && (
        <div className={`needs-slot ${searching ? 'off' : ''}`}>
          {known ? <NeedsYou data={data} now={now} /> : downtimes.isPending && <div className="needs"><Skel h={232} /></div>}
        </div>
      )}

      <section className="list" aria-labelledby="list-h">
        <h2 className="sec-h" id="list-h">{t('nav.downtimes')}</h2>
        <div className="tools">
          {systems.length > 0 && (
            <select className={`fsel ${system ? 'set' : ''}`} aria-label={t('dash.allSystems')} value={system} onChange={(e) => setSystem(e.target.value)}>
              <option value="">{t('dash.allSystems')}</option>
              {systems.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
          {tags.length > 0 && (
            <select className={`fsel ${tag ? 'set' : ''}`} aria-label={t('dash.allTags')} value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">{t('dash.allTags')}</option>
              {tags.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </div>
        <div className="list-body" ref={listRef}>
        <div className="tabs" role="tablist" aria-label={t('nav.downtimes')}>
          {tabs.map((k) => (
            <button key={k} type="button" role="tab" className="tab" aria-selected={!searching && tab === k}
              onClick={() => { setTab(k); setQ('') }}>
              {t(`dash.tab.${k}`)}
            </button>
          ))}
        </div>
        {searching && (
          <p className="searching" role="status">
            {t('x.searchAll', { n: list.length })} <button className="link sm" onClick={() => setQ('')}>{t('x.clearSearch')}</button>
          </p>
        )}
        {downtimes.isPending ? (
          <div className="mt-3 grid gap-2">{[0, 1, 2].map((i) => <Skel key={i} h={58} />)}</div>
        ) : list.length ? (
          <ol className="rows">{list.map((d) => <Row key={d.id} d={d} />)}</ol>
        ) : known && (
          <div className="empty">{empty}</div>
        )}
        </div>
      </section>
    </div>
  )
}

export function Row({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const f = useFormat()
  const aps = approvers(d)
  const ok = aps.filter((p) => p.state === 'approved').length
  const no = aps.filter((p) => p.state === 'rejected').length
  const now = Date.now()
  const meta: React.ReactNode[] = []
  if (aps.length && !['draft', 'cancelled', 'finished'].includes(d.status)) meta.push(t('dash.approvedCount', { ok, of: aps.length }))
  if (no && !['cancelled', 'finished'].includes(d.status)) meta.push(<span className="neg">{t('dash.declinedCount', { n: no })}</span>)
  if (d.status === 'started') meta.push(t('dash.endsRel', { rel: f.relative(d.end) }))
  else if (d.start && startTime(d) > now && !['cancelled', 'draft', 'postponed'].includes(d.status)) meta.push(t('dash.startsRel', { rel: f.relative(d.start) }))
  const systems = affected(d)
  const sys = systems.length > 1
    ? t('dash.systemCount', { n: systems.length })
    : systems[0]?.expand?.target?.name
  return (
    <li>
      <Link to={`/downtimes/${d.id}`} className={`row st-${d.status}`}>
        <span className="r-main">
          <b className="r-name"><bdi>{d.name}</bdi></b>
          <span className="r-when"><When d={d} />{sys && <><span className="sep">·</span><bdi>{sys}</bdi></>}</span>
        </span>
        <span className="r-side">
          <StatusPill d={d} />
          {meta.length > 0 && (
            <span className="r-meta">
              {meta.map((m, i) => <span key={i}>{i > 0 && ' · '}{m}</span>)}
            </span>
          )}
        </span>
      </Link>
    </li>
  )
}

import { textButton, searchField, listRow, filterSelect } from '@/components/ui/control-styles'
import { Input, Select } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { AnimatedNumber } from '@/components/ui/animated-number'
import { SlidingIndicator } from '@/components/ui/sliding-indicator'
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { LoadError, SearchIcon, Skel, StatusPill } from '@/components/bits'
import { When } from '@/components/downtime-view'
import { NeedsYou } from '@/components/needs-you'
import { callIntern } from '@/eggs/intern/call-intern'
import { INTERN_WORDS } from '@/eggs/intern/words'
import { openEgg } from '@/eggs/stage/stage-store'
import { eggFor } from '@/eggs/triggers/secret-search'
import { useDiscover } from '@/eggs/use-discover'
import { useNow } from '@/hooks/use-now'
import { useCanCreate } from '@/hooks/use-can-create'
import { isAdmin, useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { firstName } from '@/lib/names'
import { affected, approvers, type Downtime } from '@/lib/pb'
import { useDowntimes } from '@/lib/queries'
import { isRequester, isReviewing, isSentBack } from '@/lib/requests'

type TabKey = 'requests' | 'upcoming' | 'started' | 'past' | 'drafts' | 'all'

function inTab(d: Downtime, tab: TabKey, now: number) {
  const end = d.end ? new Date(d.end).getTime() : Infinity
  switch (tab) {
    case 'upcoming':
      return ['pending', 'approved', 'attention', 'postponed'].includes(d.status) && (end > now || d.status === 'attention')
    case 'started':
      return d.status === 'started'
    case 'past':
      return d.status === 'finished' || d.status === 'cancelled' || (d.status !== 'draft' && end <= now && d.status !== 'attention')
    case 'requests':
      return isReviewing(d)
    case 'drafts':
      return d.status === 'draft'
    default:
      return true
  }
}

const startTime = (d: Downtime) => (d.start ? new Date(d.start).getTime() : Infinity)

const twoColumns = `home-two [@media(min-width:61.25em)]:max-w-none [@media(min-width:61.25em)]:grid
  [@media(min-width:61.25em)]:items-center
  [@media(min-width:61.25em)]:grid-cols-[minmax(0,_1fr)_auto_clamp(3rem,_5vw,_4.5rem)_clamp(21.25rem,_34%,_30rem)]
  [@media(min-width:61.25em)]:grid-rows-[auto_auto_auto_auto_1fr] [@media(min-width:61.25em)]:[&_.fsel]:max-w-37.5`

export default function DashboardPage() {
  const user = useUser()
  const { t, lang } = useI18n()
  const discover = useDiscover()
  const downtimes = useDowntimes()
  const { data = [] } = downtimes
  const known = !!downtimes.data // counts and "all clear" need an answer from the server
  const [tab, setTab] = useState<TabKey>('upcoming')
  const [system, setSystem] = useState('')
  const [tag, setTag] = useState('')
  const [q, setQ] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const admin = isAdmin(user)
  const { canCreate } = useCanCreate()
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
    .filter((d) => searching || tab !== 'drafts' || (admin ? !isReviewing(d) : isRequester(d, user)))
    .filter((d) => !system || affected(d).some((a) => a.target === system))
    .filter((d) => !tag || d.tags.includes(tag))
    .filter((d) => {
      const s = q.trim().toLowerCase()
      if (!s) return true
      return [d.name, d.expand?.creator?.name, ...affected(d).map((a) => a.expand?.target?.name), ...(d.expand?.tags ?? []).map((x) => x.name)]
        .join(' ').toLowerCase().includes(s)
    })
    .sort((a, b) => (tab === 'past' && !searching ? startTime(b) - startTime(a) : startTime(a) - startTime(b)))

  const side = user?.role !== 'viewer' || data.some((d) =>
    approvers(d).some((p) => p.user === user.id) || (isSentBack(d) && isRequester(d, user)))
  const hour = new Date().getHours()
  const first = firstName(user?.name)
  const greeting = t(hour < 12 ? 'dash.morning' : hour < 18 ? 'dash.afternoon' : 'dash.evening', { name: first })
  const openRequests = admin ? data.filter(isReviewing).length : 0
  const showRequests = openRequests > 0 || tab === 'requests'
  const showDrafts = admin || tab === 'drafts' || data.some((d) => d.status === 'draft' && isRequester(d, user))
  const tabs: TabKey[] = [
    ...(showRequests ? ['requests' as const] : []), 'upcoming', 'started', 'past', ...(showDrafts ? ['drafts' as const] : []), 'all',
  ]

  const showStat = (k: 'started' | 'attention' | 'pending') => {
    setQ('')
    setTab(k === 'started' ? 'started' : 'upcoming')
    listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const answerSearch = (event: KeyboardEvent<HTMLElement>) => {
    const egg = event.key === 'Enter' && eggFor(q)
    if (!egg || (list.length && egg !== 'intern')) return
    event.preventDefault()
    if (egg !== 'intern') return openEgg(egg)
    if (callIntern(event.currentTarget, INTERN_WORDS[lang])) void discover('intern')
  }

  let empty
  if (searching) empty = <><p>{t('x.noMatch', { q: q.trim() })}</p><button className={textButton} onClick={() => setQ('')}>{t('x.clearSearch')}</button></>
  else if (system || tag) empty = <><p>{t('dash.empty')}</p><button className={textButton} onClick={() => { setSystem(''); setTag('') }}>{t('x.clearFilters')}</button></>
  else empty = <><p>{t(`x.empty.${tab}`)}</p>{tab !== 'past' && tab !== 'requests' && canCreate && <Button asChild><Link to="/downtimes/new">+ {t(admin ? 'nav.plan' : 'nav.request')}</Link></Button>}</>

  return (
    <div className={`page home ${side ? twoColumns : ''}`}>
      <header className="greet [&_h1]:[font:var(--h1)] [&_h1]:tracking-[var(--h1ls)] [&_h1]:text-balance [&_h1]:wrap-anywhere
        [@media(max-width:47.5em)]:[&_h1]:text-[1.5625rem]
        [@media(min-width:61.25em)]:[.home-two>&]:[grid-column:1_/_-1] [@media(min-width:61.25em)]:[.home-two>&]:mb-9">
        <h1>{greeting}</h1>
        <p className="summary mt-2.5 text-(--mute) flex flex-wrap items-center gap-y-1">
          {stats.map(([k, n], i) => (
            <span key={k} className="contents">
              {i > 0 && <span className="sep text-(--line2) mx-[0.375rem]" aria-hidden="true">·</span>}
              <button type="button" className={`stat text-(--ink2) rounded-[0.25rem] [transition:color_0.15s] [&_b]:font-[600] [&_b]:text-(--ink)
                hover:text-(--ink) hover:underline hover:underline-offset-[0.1875rem] hover:decoration-(--line2)
                [&.zero]:text-(--mute) [&.zero]:font-[400] [&.zero_b]:text-(--mute) [&.zero_b]:font-[400] ${n ? '' : 'zero'}`} disabled={!known} onClick={() => showStat(k)}>
                <b className="num">{known ? <AnimatedNumber value={n} /> : '–'}</b> {t(`x.stat.${k}`)}
              </button>
            </span>
          ))}
        </p>
      </header>

      <LoadError q={downtimes} text={t('load.schedule')} />

      <label className={`${searchField} home-search mt-6 [@media(min-width:61.25em)]:[.home-two>&]:[grid-area:4_/_1] [@media(min-width:61.25em)]:[.home-two>&]:m-0`}>
        <span className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{t('common.search')}</span>
        <SearchIcon />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={answerSearch} placeholder={t('dash.searchPh')} aria-label={t('dash.searchPh')} autoComplete="off" />
      </label>

      {/* Where it sits above the list, it makes way for search results. Hidden, not unmounted: the deck keeps its place. */}
      {side && (
        <div className={`needs-slot [@media(max-width:61.1875em)]:[&.off]:hidden [@media(max-width:61.1875em)]:[animation:dt-fade_0.18s_ease-out] [@media(min-width:61.25em)]:[grid-area:3_/_4_/_6_/_5]
          [@media(min-width:61.25em)]:[align-self:start] [@media(min-width:61.25em)]:sticky
          [@media(min-width:61.25em)]:[top:calc(var(--shell-h)_+_0.5rem)] [@media(min-width:61.25em)]:min-w-0
          [@media(min-width:61.25em)]:[&_.needs]:m-0 ${searching ? 'off' : ''}`}>
          {known ? <NeedsYou data={data} now={now} /> : downtimes.isPending && <div className="needs mt-8 [container:needs_/_inline-size]"><Skel h={232} /></div>}
        </div>
      )}

      <section className="list mt-12 [@media(min-width:61.25em)]:[.home-two>&]:contents
        [@media(min-width:61.25em)]:[.home-two>&>.sec-h]:[grid-area:3_/_1_/_4_/_3]
        [@media(min-width:61.25em)]:[.home-two>&>.sec-h]:min-h-8.5
        [@media(min-width:61.25em)]:[.home-two>&>.sec-h]:[margin:0_0_0.5rem]
        [@media(min-width:61.25em)]:[.home-two>&>.sec-h]:flex
        [@media(min-width:61.25em)]:[.home-two>&>.sec-h]:items-center
        [@media(min-width:61.25em)]:[.home-two>&>.tools]:[grid-area:4_/_2]
        [@media(min-width:61.25em)]:[.home-two>&>.tools]:flex-nowrap
        [@media(min-width:61.25em)]:[.home-two>&>.tools]:m-0
        [@media(min-width:61.25em)]:[.home-two>&>.tools:not(:empty)]:ms-2 [&_.r-when]:whitespace-nowrap
        [&_.r-when]:overflow-hidden [&_.r-when]:text-ellipsis" aria-labelledby="list-h">
        <h2 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]" id="list-h">{t('nav.downtimes')}</h2>
        <div className="tools flex gap-2 items-center mb-2 flex-wrap">
          {systems.length > 0 && (
            <Select className={`${filterSelect} ${system ? 'set' : ''}`} aria-label={t('dash.allSystems')} value={system} onChange={(e) => setSystem(e.target.value)}>
              <option value="">{t('dash.allSystems')}</option>
              {systems.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </Select>
          )}
          {tags.length > 0 && (
            <Select className={`${filterSelect} ${tag ? 'set' : ''}`} aria-label={t('dash.allTags')} value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">{t('dash.allTags')}</option>
              {tags.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </Select>
          )}
        </div>
        <div className="list-body [@media(min-width:61.25em)]:[.home-two>.list>&]:[grid-area:5_/_1_/_6_/_3]
          [@media(min-width:61.25em)]:[.home-two>.list>&]:[align-self:start]
          [@media(min-width:61.25em)]:[.home-two>.list>&]:min-w-0
          [@media(min-width:61.25em)]:[.home-two>.list>&]:[scroll-margin-top:7.5rem]" ref={listRef}>
        <div className="tabs relative flex gap-5.5 [border-bottom:1px_solid_var(--line)] overflow-x-auto [scrollbar-width:none] mt-2" role="tablist" aria-label={t('nav.downtimes')}>
          {tabs.map((k) => (
            <button key={k} type="button" role="tab" className="tab py-2.5 px-0 text-(--mute) text-[0.9375rem] [border-bottom:2px_solid_transparent] mb-[-1px] whitespace-nowrap
              [transition:color_0.15s] hover:text-(--ink) [&[aria-selected=true]]:text-(--ink) [&[aria-selected=true]]:font-[500]" aria-selected={!searching && tab === k}
              onClick={() => { setTab(k); setQ('') }}>
              {t(`dash.tab.${k}`)}{k === 'requests' && <span className="ms-1.5 font-[500] text-(--mute) tabular-nums"><AnimatedNumber value={openRequests} /></span>}
            </button>
          ))}
          <SlidingIndicator active={searching ? '' : tab} className="[border-bottom:2px_solid_var(--ink)]" />
        </div>
        {searching && (
          <p className="searching text-[0.875rem] text-(--mute) [padding:0.75rem_0_0]" role="status">
            {t('x.searchAll', { n: list.length })} <button className={`${textButton} sm`} onClick={() => setQ('')}>{t('x.clearSearch')}</button>
          </p>
        )}
        {downtimes.isPending ? (
          <div className="mt-3 grid gap-2">{[0, 1, 2].map((i) => <Skel key={i} h={58} />)}</div>
        ) : list.length ? (
          <ol key={[searching ? 'search' : tab, system, tag].join()} className="rows [--travel-from:0.35] [animation:dt-travel_0.18s_ease-out]">{list.map((d) => <Row key={d.id} d={d} />)}</ol>
        ) : known && (
          <div className="empty [animation:dt-enter_var(--t-page)_var(--ease-enter)] py-12 px-0 text-(--mute) text-center grid gap-3 [justify-items:center]">{empty}</div>
        )}
        </div>
      </section>
    </div>
  )
}

export function Row({ d }: { d: Downtime }) {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const aps = approvers(d)
  const ok = aps.filter((p) => p.state === 'approved').length
  const no = aps.filter((p) => p.state === 'rejected').length
  const now = Date.now()
  const meta: React.ReactNode[] = []
  if (isReviewing(d)) meta.push(d.reviewer === user?.id ? t('req.waitingForYou') : t('req.waitingFor', { name: firstName(d.expand?.reviewer?.name) }))
  if (isSentBack(d)) meta.push(t('req.sentBackBy', { name: firstName(d.expand?.reviewed_by?.name) }))
  if (aps.length && !['draft', 'cancelled', 'finished'].includes(d.status)) meta.push(t('dash.approvedCount', { ok, of: aps.length }))
  if (no && !['cancelled', 'finished'].includes(d.status)) meta.push(<span className="neg text-(--danger)">{t('dash.declinedCount', { n: no })}</span>)
  if (d.status === 'started') meta.push(t('dash.endsRel', { rel: f.relative(d.end) }))
  else if (d.start && startTime(d) > now && !['cancelled', 'draft', 'postponed'].includes(d.status)) meta.push(t('dash.startsRel', { rel: f.relative(d.start) }))
  const systems = affected(d)
  const sys = systems.length > 1
    ? t('dash.systemCount', { n: systems.length })
    : systems[0]?.expand?.target?.name
  return (
    <li>
      <Link to={`/downtimes/${d.id}`} className={`${listRow} st-${d.status}`}>
        <span className="flex flex-col min-w-0 gap-[1px]">
          <b className="r-name font-[500] wrap-anywhere [.st-cancelled_&]:line-through [.st-cancelled_&]:decoration-(--mute) [.st-cancelled_&]:text-(--mute)"><bdi>{d.name}</bdi></b>
          <span className="r-when text-(--mute) text-[0.875rem] [&_.sep]:mx-[0.25rem] [.groups_.rows_&]:whitespace-nowrap
            [.groups_.rows_&]:overflow-hidden [.groups_.rows_&]:text-ellipsis"><When d={d} />{sys && <><span className="sep text-(--line2) mx-[0.375rem]">·</span><bdi>{sys}</bdi></>}
            {isReviewing(d) && !isRequester(d, user) && <><span className="sep text-(--line2) mx-[0.375rem]">·</span>{t('req.requestedBy', { name: firstName(d.expand?.creator?.name) })}</>}</span>
        </span>
        <span className="r-side text-end flex flex-col items-end gap-[2px] text-[0.875rem] [@media(max-width:43.75em)]:flex-row
          [@media(max-width:43.75em)]:flex-wrap [@media(max-width:43.75em)]:items-center
          [@media(max-width:43.75em)]:[gap:2px_0.625rem] [@media(max-width:43.75em)]:text-start">
          <StatusPill d={d} />
          {meta.length > 0 && (
            <span className="text-mute text-[0.84375rem]">
              {meta.map((m, i) => <span key={i}>{i > 0 && ' · '}{m}</span>)}
            </span>
          )}
        </span>
      </Link>
    </li>
  )
}

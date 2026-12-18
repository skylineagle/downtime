import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { LoadError, Num, SearchIcon, Skel, StatusPill } from '@/components/bits'
import { useNow } from '@/hooks/use-now'
import { isAdmin, useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, approvers, participants, type Downtime, type Participant } from '@/lib/pb'
import { addReason, decide, undoDecision, useDowntimes } from '@/lib/queries'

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
const systemsOf = (d: Downtime) => affected(d).map((a) => a.expand?.target?.name).filter(Boolean).join(', ')

/** "Sat 19 Dec · 22:00–02:00", or "Date to be decided". */
export function When({ d }: { d: Pick<Downtime, 'start' | 'end'> }) {
  const { t } = useI18n()
  const f = useFormat()
  if (!d.start) return <>{t('common.tbd')}</>
  return <>{f.day(d.start)} · <Num>{f.hm(d.start)}–{f.hm(d.end)}</Num></>
}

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
  const listRef = useRef<HTMLElement>(null)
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
    <div className="page home">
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

      {/* Hidden, not unmounted: answers just given keep their Undo. */}
      {known && <div hidden={searching}><NeedsYou data={data} now={now} /></div>}

      <section className="list" ref={listRef} aria-labelledby="list-h">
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
  else if (d.start && startTime(d) > now && !['cancelled', 'draft'].includes(d.status)) meta.push(t('dash.startsRel', { rel: f.relative(d.start) }))
  const sys = systemsOf(d)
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

/* ------------------------------------------------------------------ needs you */

type Done = Record<string, 'approved' | 'rejected'>

function NeedsYou({ data, now }: { data: Downtime[]; now: number }) {
  const user = useUser()
  const { t } = useI18n()
  const admin = isAdmin(user)
  const qc = useQueryClient()
  const [done, setDone] = useState<Done>({})
  const [busy, setBusy] = useState<Record<string, boolean>>({})
  // Bumped on undo so the card starts fresh (no leftover decline reason).
  const [round, setRound] = useState<Record<string, number>>({})
  // Cards answered here stay on screen (with Undo) even after the list refreshes.
  const [kept, setKept] = useState<Record<string, Downtime>>({})

  if (user?.role === 'viewer') return null

  const mine = (d: Downtime) => participants(d).find((p) => p.user === user?.id && p.kind === 'approve')
  const waiting = data.filter((d) => ['pending', 'attention'].includes(d.status) && mine(d)?.state === 'pending' && !(d.end && new Date(d.end).getTime() <= now))
  const ids = new Set(waiting.map((d) => d.id))
  const asked = [...waiting, ...Object.values(kept).filter((d) => !ids.has(d.id))]
  const attention = admin ? data.filter((d) => d.status === 'attention') : []
  const total = attention.length + asked.length

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    qc.invalidateQueries({ queryKey: ['activity'] })
  }
  const forget = (id: string) => setDone((x) => { const n = { ...x }; delete n[id]; return n })
  const working = async (id: string, fn: () => Promise<unknown>) => {
    setBusy((b) => ({ ...b, [id]: true }))
    try {
      await fn()
      return true
    } catch {
      toast.error(t('common.error'))
      return false
    } finally {
      setBusy((b) => { const n = { ...b }; delete n[id]; return n })
    }
  }

  const answer = async (d: Downtime, p: Participant, decision: 'approved' | 'rejected') => {
    setKept((k) => ({ ...k, [d.id]: d }))
    setDone((x) => ({ ...x, [d.id]: decision }))
    if (!(await working(d.id, () => decide(p.id, decision)))) return forget(d.id)
    refresh()
    toast.success(t(decision === 'approved' ? 'act.approved' : 'act.declined'), {
      id: `decide-${d.id}`,
      action: { label: t('x.undo'), onClick: () => void undo(d, p) },
    })
  }
  const undo = async (d: Downtime, p: Participant) => {
    toast.dismiss(`decide-${d.id}`)
    if (!(await working(d.id, () => undoDecision(p.id)))) return
    forget(d.id)
    setRound((r) => ({ ...r, [d.id]: (r[d.id] ?? 0) + 1 }))
    refresh()
    toast.success(t('x.undone'))
  }

  if (!total) {
    return (
      <section className="needs">
        <h2 className="sec-h">{t('x.needsYou')}</h2>
        <p className="allclear">{t('x.allClear')}</p>
      </section>
    )
  }

  return (
    <section className="needs" aria-labelledby="needs-h">
      <h2 className="sec-h" id="needs-h">{t('x.needsYou')} <span className="count">{total}</span></h2>
      <ul className="cards">
        {attention.map((d) => <AttentionCard key={d.id} d={d} ended={!!d.end && new Date(d.end).getTime() <= now} />)}
        {asked.map((d) => {
          const p = mine(d) ?? participants(kept[d.id] ?? d).find((x) => x.user === user?.id && x.kind === 'approve')
          if (!p) return null
          return <AskCard key={`${d.id}-${round[d.id] ?? 0}`} d={d} done={done[d.id]} onAnswer={(v) => answer(d, p, v)} busy={!!busy[d.id]} onUndo={() => void undo(d, p)} p={p} />
        })}
      </ul>
    </section>
  )
}

function AttentionCard({ d, ended }: { d: Downtime; ended: boolean }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const aps = approvers(d)
  const who = aps.filter((p) => p.state === 'rejected').map((p) => p.expand?.user?.name).filter(Boolean).join(', ')
  return (
    <li className="need attn-card">
      <div className="need-txt">
        <span className="need-k acc">{t('dash.attentionTitle')}</span>
        <Link to={`/downtimes/${d.id}`} className="need-name"><bdi>{d.name}</bdi></Link>
        <span className="muted">
          {ended ? t('attn.endedShort') : d.attention_reason === 'unapproved'
            ? t('dash.unapprovedText', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })
            : t('dash.declinedBy', { who })}
          {' · '}<When d={d} />
        </span>
      </div>
      <div className="need-act">
        <button type="button" className="btn primary" onClick={() => navigate(`/downtimes/${d.id}`)}>{t('x.resolve')}</button>
      </div>
    </li>
  )
}

function AskCard({ d, p, done, busy, onAnswer, onUndo }: {
  d: Downtime
  p: Participant
  done?: 'approved' | 'rejected'
  busy: boolean
  onAnswer: (v: 'approved' | 'rejected') => void
  onUndo: () => void
}) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [reason, setReason] = useState('')
  const [sent, setSent] = useState(false)
  const reasonRef = useRef<HTMLInputElement>(null)
  const by = d.expand?.creator?.name?.split(' ')[0] ?? ''
  const sys = systemsOf(d)

  useEffect(() => {
    if (done === 'rejected') reasonRef.current?.focus()
  }, [done])

  const sendReason = async (e: FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) return
    try {
      await addReason(p.id, reason.trim())
      setSent(true)
      toast.success(t('ap.reasonSaved'))
      qc.invalidateQueries({ queryKey: ['activity'] })
    } catch {
      toast.error(t('common.error'))
    }
  }

  return (
    <li className={`need ${done ? 'is-done' : ''}`}>
      <div className="need-txt">
        <span className="need-k">{t('x.askedYou', { name: by })}</span>
        <Link to={`/downtimes/${d.id}`} className="need-name"><bdi>{d.name}</bdi></Link>
        <span className="muted"><When d={d} />{sys && <> · <bdi>{sys}</bdi></>}</span>
        {d.meaning?.trim() && <span className="need-m">{d.meaning}</span>}
        {done === 'rejected' && (sent
          ? <p className="hint">{t('ap.reasonSaved')}</p>
          : (
            <form className="reason" onSubmit={sendReason}>
              <input ref={reasonRef} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('x.whyPh', { name: by })} aria-label={t('ap.reasonLabel')} />
              <button className="btn" disabled={!reason.trim()}>{t('ap.reasonSend')}</button>
            </form>
          ))}
      </div>
      <div className="need-act">
        {done ? (
          <>
            <span className={`done-l ${done === 'rejected' ? 'neg' : ''}`} role="status">
              {done === 'approved' ? `✓ ${t('x.youApproved')}` : t('x.youDeclined')}
            </span>
            <button type="button" className="link" disabled={busy} onClick={onUndo}>{t('x.undo')}</button>
          </>
        ) : (
          <>
            <button type="button" className="btn primary" disabled={busy} onClick={() => onAnswer('approved')}>{t('act.approve')}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => onAnswer('rejected')}>{t('act.decline')}</button>
            <Link to={`/downtimes/${d.id}`} className="link sm">{t('x.details')}</Link>
          </>
        )}
      </div>
    </li>
  )
}

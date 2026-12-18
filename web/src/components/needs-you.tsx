import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ActionSheets, useAttentionChoices, type SheetKind } from '@/components/downtime-actions'
import { systemsOf, When } from '@/components/downtime-view'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { isAdmin, useUser } from '@/lib/auth'
import { errorText } from '@/lib/errors'
import { useI18n } from '@/lib/i18n'
import { approvers, participants, windowEnded, type Downtime, type Participant } from '@/lib/pb'
import { addReason, decide, undoDecision } from '@/lib/queries'
import './needs-you.css'

type Item = { key: string; d: Downtime; p?: Participant } // p: my own pending approval; without it, an admin decision

/* ------------------------------------------------------------------ motion */

const PEEK = 10 // px of each card showing under the one in front
const DEPTH = 3 // cards drawn at once
/** side: where the front card leaves to, or comes back from. 1 = right, -1 = left. */
interface Place { depth: number; side: number }
const variants: Variants = {
  enter: ({ depth, side }: Place) => depth === 0
    ? { x: `${side * 40}%`, y: 0, scale: 1, rotate: side * 3, opacity: 0 }
    : { x: '0%', y: (depth + 1) * PEEK, scale: 1 - (depth + 1) * 0.035, rotate: 0, opacity: 0 },
  rest: ({ depth }: Place) => ({ x: '0%', y: depth * PEEK, scale: 1 - depth * 0.035, rotate: 0, opacity: 1 }),
  leave: ({ side }: Place) => ({ x: `${side * 40}%`, rotate: side * 3, opacity: 0, transition: { duration: 0.24, ease: [0.4, 0, 0.8, 0.6] } }),
}

/* ------------------------------------------------------------------ the deck */

/**
 * Everything waiting for this person, one card at a time. Answering sends the card off
 * and the next one comes up; Undo brings it back to the front.
 */
export function NeedsYou({ data, now }: { data: Downtime[]; now: number }) {
  const user = useUser()
  const { t, dir } = useI18n()
  const qc = useQueryClient()
  const [sheet, setSheet] = useState<{ kind: SheetKind; d: Downtime } | null>(null)
  // Approved here, but the list hasn't caught up yet.
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set())
  // Declined here: the card stays in front for an optional reason.
  const [declined, setDeclined] = useState<Item | null>(null)
  const [at, setAt] = useState<{ key: string; index: number }>({ key: '', index: 0 })
  const [wanted, setWanted] = useState('') // an undone card, to show once it is back
  const [side, setSide] = useState(1)
  const deck = useRef<HTMLUListElement>(null)
  const refocus = useRef(false)
  const changedAt = useRef(-Infinity) // when a card last came up by itself
  const browsed = useRef(true)

  const mine = (d: Downtime) => participants(d).find((p) => p.user === user?.id && p.kind === 'approve')
  const soonest = (a: Downtime, b: Downtime) => (a.start || '9').localeCompare(b.start || '9')
  const asked = data
    .filter((d) => ['pending', 'attention'].includes(d.status) && mine(d)?.state === 'pending' && !windowEnded(d, now))
    .sort(soonest).map((d): Item => ({ key: `ask-${d.id}`, d, p: mine(d) }))
  const held = isAdmin(user) ? data.filter((d) => d.status === 'attention').sort(soonest).map((d): Item => ({ key: `held-${d.id}`, d })) : []
  const waiting = [...held, ...asked].filter((x) => !sent.has(x.key) && x.key !== declined?.key)
  // Forget a sent answer once the list agrees, so the same downtime can ask again later.
  const settled = [...sent].filter((k) => !asked.some((x) => x.key === k))
  if (settled.length) setSent(new Set([...sent].filter((k) => !settled.includes(k))))

  const items = [...waiting]
  if (declined) items.splice(Math.min(at.index, items.length), 0, declined)
  const total = items.length
  const found = items.findIndex((x) => x.key === (items.some((y) => y.key === wanted) ? wanted : at.key))
  const index = found >= 0 ? found : Math.max(0, Math.min(at.index, total - 1))
  const front = items[index] as Item | undefined
  // Hold on to the card in front, so a refresh never swaps it under the pointer.
  if (front && (front.key !== at.key || index !== at.index)) setAt({ key: front.key, index })
  if (front && front.key === wanted) setWanted('')

  const frontKey = front?.key
  useEffect(() => {
    // Not after the arrows (or on load): there the pointer isn't on an answer button.
    if (!browsed.current) changedAt.current = performance.now()
    browsed.current = false
    if (refocus.current) deck.current?.querySelector<HTMLElement>('[data-front]:not([inert])')?.focus({ preventScroll: true })
    refocus.current = false
  }, [frontKey])

  if (user?.role === 'viewer') return null

  const flip = dir === 'rtl' ? -1 : 1
  const move = (to: 1 | -1) => {
    setSide(to * flip)
    refocus.current = !!deck.current?.contains(document.activeElement)
  }
  /** The second half of a double click must not answer the card that just came up. */
  const tooSoon = () => performance.now() - changedAt.current < 400
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    qc.invalidateQueries({ queryKey: ['activity'] })
  }
  const unsend = (key: string) => setSent((s) => new Set([...s].filter((k) => k !== key)))
  const failed = (e: unknown) => void toast.error(errorText(e, t('common.error')))

  const step = (by: 1 | -1) => {
    setSide(-by * flip)
    // Moving on from a declined card is the same as skipping the reason.
    const list = declined && front?.key === declined.key ? items.filter((x) => x.key !== declined.key) : items
    const i = list === items ? index + by : by === 1 ? index : index - 1
    setDeclined(null)
    if (list.length) {
      const j = (i + list.length) % list.length
      browsed.current = list[j].key !== frontKey
      setAt({ key: list[j].key, index: j })
    }
  }
  const answer = async (x: Item, decision: 'approved' | 'rejected') => {
    if (!x.p || tooSoon()) return
    const yes = decision === 'approved'
    if (yes) {
      move(1)
      setSent((s) => new Set(s).add(x.key))
    } else setDeclined(x)
    try {
      await decide(x.p.id, decision)
    } catch (e) {
      if (yes) unsend(x.key)
      else setDeclined(null)
      setWanted(x.key)
      return failed(e)
    }
    refresh()
    toast.success(t(yes ? 'act.approved' : 'act.declined'), {
      id: `decide-${x.d.id}`,
      description: x.d.name,
      action: { label: t('x.undo'), onClick: () => void undo(x, yes ? 1 : -1) },
    })
  }
  const undo = async (x: Item, from: 1 | -1) => {
    toast.dismiss(`decide-${x.d.id}`)
    try {
      await undoDecision(x.p!.id)
    } catch (e) {
      return failed(e)
    }
    setSide(from * flip)
    unsend(x.key)
    setDeclined((c) => (c?.key === x.key ? null : c))
    setWanted(x.key)
    refresh()
    toast.success(t('x.undone'))
  }
  const closeDeclined = () => {
    move(-1)
    setDeclined(null)
  }

  const shown = Array.from({ length: Math.min(DEPTH, total) }, (_, i) => items[(index + i) % total])

  return (
    <section className="needs" aria-labelledby="needs-h">
      <div className="deck-h">
        <h2 className="sec-h" id="needs-h">{t('x.needsYou')} {total > 0 && <span className="count">{total}</span>}</h2>
        {total > 1 && (
          <div className="deck-nav">
            <button type="button" className="icon" aria-label={t('deck.prev')} onClick={() => step(-1)}><span aria-hidden="true">‹</span></button>
            <span className="num" role="status">{t('deck.pos', { n: index + 1, total })}</span>
            <button type="button" className="icon" aria-label={t('deck.next')} onClick={() => step(1)}><span aria-hidden="true">›</span></button>
          </div>
        )}
      </div>
      <ul className="deck" ref={deck} style={{ paddingBottom: Math.max(0, Math.min(total, DEPTH) - 1) * PEEK }}>
        {total === 0 && <li className="allclear enter">{t('x.allClear')}</li>}
        <AnimatePresence initial={false} custom={{ depth: 0, side }}>
          {shown.map((x, depth) => (
            <motion.li key={x.key} className={`need ${x.p ? '' : 'attn-card'}`} style={{ zIndex: DEPTH - depth }}
              custom={{ depth, side }} variants={variants} initial="enter" animate="rest" exit="leave"
              transition={{ type: 'spring', duration: 0.5, bounce: 0.18 }}
              inert={depth > 0} data-front={depth === 0 ? '' : undefined} tabIndex={-1} aria-labelledby={`need-${x.key}`}>
              {x.p
                ? <AskCard d={x.d} p={x.p} declined={x.key === declined?.key} titleId={`need-${x.key}`}
                    onAnswer={(v) => void answer(x, v)} onUndo={() => void undo(x, -1)} onClose={closeDeclined} />
                : <HeldCard d={x.d} titleId={`need-${x.key}`} tooSoon={tooSoon} onSheet={(kind) => setSheet({ kind, d: x.d })} />}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {sheet && <ActionSheets d={data.find((d) => d.id === sheet.d.id) ?? sheet.d} open={sheet.kind} onClose={() => setSheet(null)} />}
    </section>
  )
}

/* ------------------------------------------------------------------ cards */

function HeldCard({ d, titleId, tooSoon, onSheet }: { d: Downtime; titleId: string; tooSoon: () => boolean; onSheet: (k: SheetKind) => void }) {
  const { t } = useI18n()
  const { choices, busy, ended } = useAttentionChoices(d, onSheet)
  const aps = approvers(d)
  const no = aps.filter((p) => p.state === 'rejected')
  const why = no.find((p) => p.reason)?.reason
  return (
    <>
      <div className="need-txt">
        <span className="need-k acc">{t('dash.attentionTitle')}</span>
        <Link to={`/downtimes/${d.id}`} className="need-name" id={titleId}><bdi>{d.name}</bdi></Link>
        <span className="muted"><When d={d} /></span>
        <span className="need-m">
          {ended ? t('attn.endedShort') : d.attention_reason === 'unapproved'
            ? t('dash.unapprovedText', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })
            : t('dash.declinedBy', { who: no.map((p) => p.expand?.user?.name).filter(Boolean).join(', ') })}
          {!ended && why && <>: <q dir="auto">{why}</q></>}
        </span>
      </div>
      <div className="need-act">
        {choices.map((c, i) => (
          <Act key={c.key} icon={c.key} label={c.label} desc={c.desc} disabled={busy}
            tone={i === 0 ? 'main' : c.key === 'cancel' ? 'no' : undefined} onClick={() => { if (!tooSoon()) c.on() }} />
        ))}
      </div>
    </>
  )
}

function AskCard({ d, p, declined, titleId, onAnswer, onUndo, onClose }: {
  d: Downtime
  p: Participant
  declined: boolean
  titleId: string
  onAnswer: (v: 'approved' | 'rejected') => void
  onUndo: () => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const by = d.expand?.creator?.name?.split(' ')[0] ?? ''
  const sys = systemsOf(d)

  useEffect(() => {
    if (declined) field.current?.focus({ preventScroll: true })
  }, [declined])

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) return
    setSaving(true)
    try {
      await addReason(p.id, reason.trim())
      toast.success(t('ap.reasonSaved'))
      qc.invalidateQueries({ queryKey: ['downtimes'] })
      qc.invalidateQueries({ queryKey: ['activity'] })
      onClose()
    } catch (err) {
      toast.error(errorText(err, t('common.error')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="need-txt">
        {declined
          ? <span className="need-k neg" role="status">{t('x.youDeclined')} · <button type="button" className="link" onClick={onUndo}>{t('x.undo')}</button></span>
          : <span className="need-k">{t('x.askedYou', { name: by })}</span>}
        <Link to={`/downtimes/${d.id}`} className="need-name" id={titleId}><bdi>{d.name}</bdi></Link>
        <span className="muted"><When d={d} />{sys && <> · <bdi>{sys}</bdi></>}</span>
        {!declined && d.meaning?.trim() && <span className="need-m">{d.meaning}</span>}
      </div>
      {declined ? (
        <form className="need-why" onSubmit={send}>
          <input ref={field} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('x.whyPh', { name: by })} aria-label={t('ap.reasonLabel')} />
          <button className="btn primary" disabled={saving || !reason.trim()}>{t('ap.reasonSend')}</button>
          <button type="button" className="btn ghost" onClick={onClose}>{t('deck.skipReason')}</button>
        </form>
      ) : (
        <div className="need-act">
          <Act icon="approve" tone="yes" label={t('act.approve')} desc={t('deck.approve')} onClick={() => onAnswer('approved')} />
          <Act icon="decline" tone="no" label={t('act.decline')} desc={t('deck.decline')} onClick={() => onAnswer('rejected')} />
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ one-click button */

const ICONS = {
  approve: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  decline: <path d="m7 7 10 10M17 7 7 17" />,
  go: <path d="M8 5.5v13l10.5-6.5z" />,
  reschedule: <><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M10 15h5m-2-2 2 2-2 2" /></>,
  remind: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5h4" />,
  swap: <path d="M4 8.5h14m-3.5-3.5L18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19" />,
  cancel: <><circle cx="12" cy="12" r="8" /><path d="m6.5 6.5 11 11" /></>,
} satisfies Record<string, ReactNode>

/**
 * A round icon button. The tooltip says what it does in words; on touch screens, which
 * have no hover, the label is printed under the icon instead.
 */
function Act({ icon, label, desc, tone, disabled, onClick }: {
  icon: keyof typeof ICONS
  label: string
  desc: string
  tone?: 'yes' | 'no' | 'main'
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className={`act ${tone ? `act-${tone}` : ''}`} aria-label={label} aria-disabled={disabled || undefined}
          onClick={() => { if (!disabled) onClick() }}>
          <span className="act-i"><svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[icon]}</svg></span>
          <span className="act-l" aria-hidden="true">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent sideOffset={6} className="tip"><b>{label}</b><span>{desc}</span></TooltipContent>
    </Tooltip>
  )
}

import { useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { AnimatePresence, motion, useIsPresent, usePresenceData, useReducedMotion, type Variants } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ActionSheets, useAttentionChoices, type SheetKind } from '@/components/downtime-actions'
import { Quote } from '@/components/bits'
import { systemsOf, When } from '@/components/downtime-view'
import { Icon, type IconName } from '@/components/icons'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { isAdmin, useUser } from '@/lib/auth'
import { errorText } from '@/lib/errors'
import { useI18n } from '@/lib/i18n'
import { approvers, participants, windowEnded, type Downtime, type MailReply, type Participant } from '@/lib/pb'
import { addReason, decide, handleReply, undoDecision, useMailReplies } from '@/lib/queries'
import './needs-you.css'

// p: my own pending approval. mail: an approver's emailed answer for an admin to read. Neither: an admin decision.
type Item = { key: string; d: Downtime; p?: Participant; mail?: { from: Participant; replies: MailReply[] } }
type Meaning = 'approved' | 'rejected' | 'dismissed'

/* ------------------------------------------------------------------ motion */

const PEEK = 10 // px of each card showing under the one in front
const DEPTH = 3 // cards drawn at once
const OUT = [0.23, 1, 0.32, 1] as const // strong ease-out
// A handled card fills with its outcome, starting at the pressed button, then lifts away.
const FILL = 0.24
const LIFT_AT = 0.34
const LIFT = 0.22
/** The next card takes no answers until the one above it is out of the way. */
const SETTLED = (LIFT_AT + LIFT * 0.75) * 1000

type Outcome = Meaning | 'go' | 'moved' | 'swapped' | 'cancelled'
/** Why the front card changed: browsing slides sideways, everything else moves up and down. */
type Move = { by: 'handled' | 'undo' } | { by: 'browse'; side: number; from?: string; to: string }
/** Reaches cards that already left too, so they can say how they ended. */
interface Deal { move: Move; outcome: (x: Item) => Outcome | null }

const place = (depth: number) => ({ x: '0%', y: depth * PEEK, scale: 1 - depth * 0.035, rotate: 0, opacity: 1 })
const cardVariants = (x: Item, depth: number): Variants => ({
  enter: ({ move }: Deal) => {
    if (move.by === 'browse' && move.to === x.key) return { ...place(0), x: `${move.side * 40}%`, rotate: move.side * 3, opacity: 0 }
    if (move.by === 'undo' && depth === 0) return { ...place(0), y: -32, opacity: 0 } // back down the way it left
    return { ...place(depth + 1), opacity: 0 }
  },
  rest: place(depth),
  leave: ({ move, outcome }: Deal) => {
    if (outcome(x)) return { y: -32, scale: 0.97, opacity: 0, transition: { delay: LIFT_AT, duration: LIFT, ease: OUT } }
    if (move.by === 'browse' && move.from === x.key) return { x: `${-move.side * 40}%`, rotate: -move.side * 3, opacity: 0, transition: { duration: 0.22, ease: OUT } }
    return { opacity: 0, transition: { duration: 0.16, ease: OUT } }
  },
})

/* ------------------------------------------------------------------ the deck */

/**
 * Everything waiting for this person, one card at a time. Answering sends the card off
 * and the next one comes up; Undo brings it back to the front.
 */
export function NeedsYou({ data, now }: { data: Downtime[]; now: number }) {
  const user = useUser()
  const { t, dir } = useI18n()
  const qc = useQueryClient()
  const { data: replies = [] } = useMailReplies(isAdmin(user))
  const [sheet, setSheet] = useState<{ kind: SheetKind | null; d: Downtime } | null>(null)
  // Answered here, but the list hasn't caught up yet.
  const [sent, setSent] = useState<ReadonlyMap<string, Meaning>>(new Map())
  // Declined here: the card stays in front for an optional reason.
  const [declined, setDeclined] = useState<Item | null>(null)
  const [at, setAt] = useState<{ key: string; index: number }>({ key: '', index: 0 })
  const [wanted, setWanted] = useState('') // an undone card, to show once it is back
  const [last, setLast] = useState<Move>({ by: 'handled' })
  const [height, setHeight] = useState<number>()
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
  // One card per person: what they wrote last can change what they wrote before.
  const mails = data
    .filter((d) => ['pending', 'approved', 'attention', 'started'].includes(d.status) && !windowEnded(d, now))
    .sort(soonest).flatMap((d) => approvers(d).flatMap((from): Item[] => {
      const own = replies.filter((r) => r.participant === from.id)
      return own.length ? [{ key: `mail-${own[own.length - 1].id}`, d, mail: { from, replies: own } }] : []
    }))
  const waiting = [...mails, ...held, ...asked].filter((x) => !sent.has(x.key) && x.key !== declined?.key)
  // Forget a sent answer once the list agrees, so the same downtime can ask again later.
  const catching = [...sent].filter(([k]) => [...asked, ...mails].some((x) => x.key === k))
  if (catching.length < sent.size) setSent(new Map(catching))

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
  // The list below glides up when a shorter card, or nothing, is left.
  useLayoutEffect(() => {
    const ul = deck.current
    if (!ul) return
    const watch = new ResizeObserver(() => setHeight(ul.offsetHeight))
    watch.observe(ul)
    return () => watch.disconnect()
  }, [])

  if (user?.role === 'viewer') return null

  const flip = dir === 'rtl' ? -1 : 1
  const handled = () => {
    setLast({ by: 'handled' })
    refocus.current = !!deck.current?.contains(document.activeElement)
  }
  /** The second half of a double click must not answer the card that just came up. */
  const tooSoon = () => performance.now() - changedAt.current < SETTLED
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    qc.invalidateQueries({ queryKey: ['activity'] })
    qc.invalidateQueries({ queryKey: ['mail_replies'] })
  }
  const unsend = (key: string) => setSent((s) => new Map([...s].filter(([k]) => k !== key)))
  const failed = (e: unknown) => void toast.error(errorText(e, t('common.error')))

  /** The decline itself is already saved. */
  const skipReason = () => {
    if (declined) setSent((m) => new Map(m).set(declined.key, 'rejected'))
    setDeclined(null)
  }
  const step = (by: 1 | -1) => {
    // Moving on from a declined card is the same as skipping the reason.
    const list = declined && front?.key === declined.key ? items.filter((x) => x.key !== declined.key) : items
    const i = list === items ? index + by : by === 1 ? index : index - 1
    skipReason()
    if (list.length) {
      const j = (i + list.length) % list.length
      browsed.current = list[j].key !== frontKey
      setLast({ by: 'browse', side: by * flip, from: front?.key, to: list[j].key })
      setAt({ key: list[j].key, index: j })
    }
  }
  const answer = async (x: Item, decision: 'approved' | 'rejected') => {
    if (!x.p || tooSoon()) return
    const yes = decision === 'approved'
    if (yes) {
      handled()
      setSent((m) => new Map(m).set(x.key, 'approved'))
    } else setDeclined(x)
    try {
      await decide(x.p.id, decision)
    } catch (e) {
      setLast({ by: 'undo' })
      unsend(x.key)
      setDeclined((c) => (c?.key === x.key ? null : c))
      setWanted(x.key)
      return failed(e)
    }
    refresh()
    toast.success(t(yes ? 'act.approved' : 'act.declined'), {
      id: `decide-${x.d.id}`,
      description: x.d.name,
      action: { label: t('x.undo'), onClick: () => void undo(x) },
    })
  }
  const undo = async (x: Item) => {
    toast.dismiss(`decide-${x.d.id}`)
    try {
      await undoDecision(x.p!.id)
    } catch (e) {
      return failed(e)
    }
    setLast({ by: 'undo' })
    unsend(x.key)
    setDeclined((c) => (c?.key === x.key ? null : c))
    setWanted(x.key)
    refresh()
    toast.success(t('x.undone'))
  }
  /** An admin says what an emailed reply means. */
  const file = async (x: Item, meaning: Meaning) => {
    if (!x.mail || tooSoon()) return
    const id = x.mail.replies[x.mail.replies.length - 1].id
    const back = () => {
      setLast({ by: 'undo' })
      unsend(x.key)
      setWanted(x.key)
      refresh()
    }
    handled()
    setSent((m) => new Map(m).set(x.key, meaning))
    try {
      await handleReply(id, meaning)
    } catch (e) {
      back()
      return failed(e)
    }
    refresh()
    toast.success(t(meaning === 'dismissed' ? 'mail.putAway' : 'x.recorded'), {
      id: `reply-${id}`,
      description: x.d.name,
      action: {
        label: t('x.undo'),
        onClick: () => {
          toast.dismiss(`reply-${id}`)
          void handleReply(id, 'reopen').then(() => { back(); toast.success(t('mail.back')) }, failed)
        },
      },
    })
  }
  const closeDeclined = () => {
    handled()
    skipReason()
  }
  // Read from the latest list, so it is also right when a colleague got there first.
  const outcome = (x: Item): Outcome | null => {
    if (x.mail) return sent.get(x.key) ?? null
    const d = data.find((y) => y.id === x.d.id)
    if (x.p) {
      const answer = sent.get(x.key) ?? (d && mine(d)?.state)
      if (answer === 'approved' || answer === 'rejected') return answer
    }
    if (!d || waiting.some((y) => y.key === x.key)) return null
    if (d.status === 'cancelled') return 'cancelled'
    if (d.status === 'postponed' || d.start !== x.d.start || d.end !== x.d.end) return 'moved'
    if (x.p) return null
    if (d.status === 'approved' || d.status === 'started') return 'go'
    return d.status === 'pending' ? 'swapped' : null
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
      <div className="deck-box" style={{ height }}>
        <ul className="deck" ref={deck} style={{ paddingBottom: Math.max(0, Math.min(total, DEPTH) - 1) * PEEK }}>
          <AnimatePresence initial={false} custom={{ move: last, outcome } satisfies Deal}>
            {total === 0 && (
              <motion.li key="clear" className="allclear" tabIndex={-1} data-front="" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ delay: LIFT_AT, duration: 0.28, ease: OUT }}>
                <Icon name="approve" />{t('x.allClear')}
              </motion.li>
            )}
            {shown.map((x, depth) => (
              <Card key={x.key} x={x} depth={depth} move={last}>
                {x.p
                  ? <AskCard d={x.d} p={x.p} declined={x.key === declined?.key} titleId={`need-${x.key}`}
                      onAnswer={(v) => void answer(x, v)} onUndo={() => void undo(x)} onClose={closeDeclined} />
                  : x.mail ? <MailCard d={x.d} mail={x.mail} titleId={`need-${x.key}`} onFile={(v) => void file(x, v)} />
                  : <HeldCard d={x.d} titleId={`need-${x.key}`} tooSoon={tooSoon} onAct={() => setLast({ by: 'handled' })} onSheet={(kind) => setSheet({ kind, d: x.d })} />}
              </Card>
            ))}
          </AnimatePresence>
        </ul>
      </div>
      {sheet && <ActionSheets d={data.find((d) => d.id === sheet.d.id) ?? sheet.d} open={sheet.kind} onClose={() => setSheet({ ...sheet, kind: null })} />}
    </section>
  )
}

/* ------------------------------------------------------------------ cards */

const OUTCOMES = {
  approved: { icon: 'approve', tone: 'yes' },
  rejected: { icon: 'decline', tone: 'no' },
  dismissed: { icon: 'mailOff', tone: '' },
  go: { icon: 'go', tone: 'yes' },
  moved: { icon: 'reschedule', tone: '' },
  swapped: { icon: 'swap', tone: '' },
  cancelled: { icon: 'cancel', tone: 'no' },
} as const satisfies Record<Outcome, { icon: IconName; tone: string }>

function Card({ x, depth, move, children }: { x: Item; depth: number; move: Move; children: ReactNode }) {
  const { t } = useI18n()
  const still = useReducedMotion()
  const here = useIsPresent()
  const deal = usePresenceData() as Deal | undefined
  const [from, setFrom] = useState('85% 50%') // the pressed button, as a spot on the card
  const ended = here ? null : deal?.outcome(x)
  const away = !here && (ended || depth === 0)

  const press = (target: EventTarget, card: HTMLElement) => {
    const button = target instanceof Element && target.closest('.act-i, .act')
    if (!button) return
    const b = (button.querySelector('.act-i') ?? button).getBoundingClientRect(), c = card.getBoundingClientRect()
    setFrom(`${b.left + b.width / 2 - c.left}px ${b.top + b.height / 2 - c.top}px`)
  }

  return (
    <motion.li className={`need ${x.p || x.mail ? '' : 'attn-card'} ${x.mail ? 'mail-card' : ''}`} style={{ zIndex: away ? DEPTH + 1 : DEPTH - depth }}
      custom={deal} variants={cardVariants(x, depth)} initial="enter" animate="rest" exit="leave"
      // The stack moves up as the handled card lifts off it, not while it is still covered.
      transition={{ type: 'spring', duration: 0.45, bounce: 0.12, delay: move.by === 'handled' ? LIFT_AT : 0 }}
      onClickCapture={(e) => press(e.target, e.currentTarget)}
      inert={depth > 0 || !here} data-front={depth === 0 ? '' : undefined} tabIndex={-1} aria-labelledby={`need-${x.key}`}>
      {children}
      {ended && (
        <motion.div className={`need-done ${OUTCOMES[ended].tone}`} aria-hidden="true"
          initial={still ? { opacity: 0 } : { clipPath: `circle(1.4rem at ${from})` }}
          animate={still ? { opacity: 1 } : { clipPath: `circle(150% at ${from})` }}
          transition={{ duration: FILL, ease: OUT }}>
          <Icon name={OUTCOMES[ended].icon} />
          <b>{t(`done.${ended}`)}</b>
        </motion.div>
      )}
    </motion.li>
  )
}

function MailCard({ d, mail, titleId, onFile }: {
  d: Downtime
  mail: NonNullable<Item['mail']>
  titleId: string
  onFile: (v: Meaning) => void
}) {
  const { t } = useI18n()
  const { from, replies } = mail
  const last = replies[replies.length - 1]
  const person = from.expand?.user
  return (
    <>
      <div className="need-txt">
        <span className="need-k">{t('mail.replied', { name: `\u2068${person?.name || last.from_email}\u2069` })}</span>
        <Link to={`/downtimes/${d.id}`} className="need-name" id={titleId}><bdi>{d.name}</bdi></Link>
        <span className="muted"><When d={d} /></span>
        {/* The whole email can be read here; a long one scrolls. */}
        <div className="mail-text" tabIndex={0} role="group" aria-label={t('mail.replied', { name: person?.name || last.from_email })}>
          {replies.map((r) => <Quote key={r.id}>{r.text || r.subject || t('mail.empty')}</Quote>)}
        </div>
        {last.outdated && <span className="mail-note acc">{t('mail.outdated')}</span>}
        {from.state !== 'pending' && from.state && <span className="mail-note">{t('mail.already', { answer: t(`pstate.${from.state}`) })}</span>}
        {last.from_email !== person?.email?.toLowerCase() && <span className="mail-note">{t('mail.from', { email: `\u2068${last.from_email}\u2069` })}</span>}
      </div>
      <div className="need-act">
        <Act icon="approve" tone="yes" label={t('mail.yes')} desc={t('mail.yesText')} onClick={() => onFile('approved')} />
        <Act icon="decline" tone="no" label={t('mail.no')} desc={t('mail.noText')} onClick={() => onFile('rejected')} />
        <Act icon="mailOff" label={t('mail.other')} desc={t('mail.otherText')} onClick={() => onFile('dismissed')} />
      </div>
    </>
  )
}

function HeldCard({ d, titleId, tooSoon, onAct, onSheet }: {
  d: Downtime
  titleId: string
  tooSoon: () => boolean
  onAct: () => void
  onSheet: (k: SheetKind) => void
}) {
  const { t } = useI18n()
  const { choices, busy, ended } = useAttentionChoices(d, onSheet)
  const aps = approvers(d)
  const no = aps.filter((p) => p.state === 'rejected')
  const why = no.find((p) => p.reason)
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
        </span>
        {!ended && why && <Quote by={no.length > 1 ? why.expand?.user?.name : undefined}>{why.reason!}</Quote>}
      </div>
      <div className="need-act">
        {choices.map((c, i) => (
          <Act key={c.key} icon={c.key} label={c.label} desc={c.desc} disabled={busy}
            tone={i === 0 ? 'main' : c.key === 'cancel' ? 'no' : undefined} onClick={() => { if (!tooSoon()) { onAct(); c.on() } }} />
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

/**
 * A round icon button. The tooltip says what it does in words; on touch screens, which
 * have no hover, the label is printed under the icon instead.
 */
function Act({ icon, label, desc, tone, disabled, onClick }: {
  icon: IconName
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
          <span className="act-i"><Icon name={icon} /></span>
          <span className="act-l" aria-hidden="true">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent sideOffset={6} className="tip"><b>{label}</b><span>{desc}</span></TooltipContent>
    </Tooltip>
  )
}

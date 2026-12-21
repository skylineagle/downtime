import { textButton, iconButton } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { AnimatedNumber } from '@/components/ui/animated-number'
import { useIsMutating, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { AnimatePresence, motion, useIsPresent, usePresenceData, useReducedMotion, type Variants } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ActionSheets, useAttentionChoices, type SheetKind } from '@/components/downtime-actions'
import { Quote } from '@/components/bits'
import { BusyIcon } from '@/components/busy-icon'
import { systemsOf, When } from '@/components/downtime-view'
import { Icon, type IconName } from '@/components/icons'
import { AllClear } from '@/eggs/uptime/all-clear'
import { RequestCard, type RequestCardProps } from '@/components/request-card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { isAdmin, useUser } from '@/lib/auth'
import { errorText } from '@/lib/errors'
import { useI18n } from '@/lib/i18n'
import { easeEnter as OUT } from '@/lib/motion'
import { firstName } from '@/lib/names'
import { approvers, participants, windowEnded, type Downtime, type MailReply, type Participant } from '@/lib/pb'
import { isRequester, isReviewing, isSentBack } from '@/lib/requests'
import { addReason, decide, handleReply, undoDecision, useMailReplies } from '@/lib/queries'
import { toastArrived, useToastArriving } from '@/lib/toast-arrival'
import { undoToast } from '@/lib/undo-toast'

// p: my own pending approval. mail: an approver's emailed answer for an admin to read. Neither: an admin decision.
type Item = { key: string; d: Downtime; p?: Participant; mail?: { from: Participant; replies: MailReply[] }; request?: RequestCardProps['kind'] }
type Meaning = 'approved' | 'rejected' | 'dismissed'

/* ------------------------------------------------------------------ motion */

const PEEK = 10 // px of each card showing under the one in front
const DEPTH = 3 // cards drawn at once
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
export function NeedsYou({ data: latest, now }: { data: Downtime[]; now: number }) {
  const user = useUser()
  const { t, dir } = useI18n()
  const qc = useQueryClient()
  const { data: latestReplies } = useMailReplies(isAdmin(user))
  const [sheet, setSheet] = useState<{ kind: SheetKind | null; d: Downtime } | null>(null)
  const [answering, setAnswering] = useState<{ key: string; meaning: Meaning } | null>(null)
  const mutating = useIsMutating() > 0
  const toastArriving = useToastArriving()
  const holdCards = !!answering || mutating || toastArriving || !!sheet?.kind
  const [dealt, setDealt] = useState({ data: latest, replies: latestReplies })
  if (!holdCards && (dealt.data !== latest || dealt.replies !== latestReplies)) setDealt({ data: latest, replies: latestReplies })
  const { data, replies = [] } = dealt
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
  const requests = data
    .filter((d) => (isReviewing(d) ? d.reviewer === user?.id && isAdmin(user) : isSentBack(d) && isRequester(d, user)))
    .sort(soonest).map((d): Item => ({ key: `request-${d.id}-${d.reviewed_at ?? ''}`, d, request: isReviewing(d) ? 'review' : 'sentBack' }))
  // One card per person: what they wrote last can change what they wrote before.
  const mails = data
    .filter((d) => ['pending', 'approved', 'attention', 'started'].includes(d.status) && !windowEnded(d, now))
    .sort(soonest).flatMap((d) => approvers(d).flatMap((from): Item[] => {
      const own = replies.filter((r) => r.participant === from.id)
      return own.length ? [{ key: `mail-${own[own.length - 1].id}`, d, mail: { from, replies: own } }] : []
    }))
  const waiting = [...mails, ...held, ...requests, ...asked].filter((x) => !sent.has(x.key) && x.key !== declined?.key)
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

  const leave = async (x: Item, meaning: Meaning) => {
    await toastArrived()
    handled()
    setSent((m) => new Map(m).set(x.key, meaning))
  }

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
    if (!x.p || answering || tooSoon()) return
    const yes = decision === 'approved'
    if (!yes) setDeclined(x)
    setAnswering({ key: x.key, meaning: decision })
    try {
      await decide(x.p.id, decision)
    } catch (e) {
      setAnswering(null)
      setDeclined((c) => (c?.key === x.key ? null : c))
      return failed(e)
    }
    refresh()
    undoToast(t(yes ? 'act.approved' : 'act.declined'), { label: t('x.undo'), description: x.d.name, onUndo: () => void undo(x) })
    if (yes) await leave(x, 'approved')
    setAnswering(null)
  }
  const undo = async (x: Item) => {
    try {
      await undoDecision(x.p!.id)
    } catch (e) {
      return failed(e)
    }
    await toastArrived()
    setLast({ by: 'undo' })
    unsend(x.key)
    setDeclined((c) => (c?.key === x.key ? null : c))
    setWanted(x.key)
    refresh()
    toast.success(t('x.undone'))
  }
  /** An admin says what an emailed reply means. */
  const file = async (x: Item, meaning: Meaning) => {
    if (!x.mail || answering || tooSoon()) return
    const id = x.mail.replies[x.mail.replies.length - 1].id
    const back = () => {
      setLast({ by: 'undo' })
      unsend(x.key)
      setWanted(x.key)
      refresh()
    }
    setAnswering({ key: x.key, meaning })
    try {
      await handleReply(id, meaning)
    } catch (e) {
      setAnswering(null)
      return failed(e)
    }
    refresh()
    undoToast(t(meaning === 'dismissed' ? 'mail.putAway' : 'x.recorded'), {
      label: t('x.undo'),
      description: x.d.name,
      onUndo: () => void handleReply(id, 'reopen').then(toastArrived).then(() => { back(); toast.success(t('mail.back')) }, failed),
    })
    await leave(x, meaning)
    setAnswering(null)
  }
  const closeDeclined = () => {
    handled()
    skipReason()
  }
  const pendingOn = (x: Item) => answering?.key === x.key ? answering.meaning : undefined
  // Read from the latest list, so it is also right when a colleague got there first.
  const outcome = (x: Item): Outcome | null => {
    if (x.mail) return sent.get(x.key) ?? null
    if (x.request) return null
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
    <section className="needs mt-8 [container:needs_/_inline-size]" aria-labelledby="needs-h">
      <div className="deck-h flex items-center justify-between gap-4 min-h-8.5 mb-2 [&_.sec-h]:m-0">
        <h2 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]" id="needs-h">{t('x.needsYou')} {total > 0 && <span className="count font-[500] text-(--mute) tabular-nums ms-1 [.sec-h_&]:text-(--mute) [.sec-h_&]:font-[500] [.sec-h_&]:ms-1"><AnimatedNumber value={total} /></span>}</h2>
        {total > 1 && (
          <div className="deck-nav flex items-center gap-[2px] text-[0.875rem] text-(--mute) [&_.icon]:text-[1.375rem]
            [&_.icon]:leading-[1] [&_.icon]:text-(--ink2) [&_.num]:min-w-[4.5em] [&_.num]:text-center">
            <button type="button" className={iconButton} aria-label={t('deck.prev')} onClick={() => step(-1)}><span aria-hidden="true">‹</span></button>
            <span className="num" role="status">{t('deck.pos', { n: index + 1, total })}</span>
            <button type="button" className={iconButton} aria-label={t('deck.next')} onClick={() => step(1)}><span aria-hidden="true">›</span></button>
          </div>
        )}
      </div>
      <div className="deck-box [transition:height_0.26s_var(--ease-enter)]" style={{ height }}>
        <ul className="deck grid [&>*]:[grid-area:1_/_1] [&>*]:min-w-0 [&_.need-k]:block [&_.need-name]:text-[1.1875rem]
          [&_.need-name]:leading-[1.35] [&_.need-name]:[align-self:start] [&_.need-name]:[display:-webkit-box]
          [&_.need-name]:[-webkit-box-orient:vertical] [&_.need-name]:[-webkit-line-clamp:2]
          [&_.need-name]:overflow-hidden [&_.need-m]:[display:-webkit-box] [&_.need-m]:[-webkit-box-orient:vertical]
          [&_.need-m]:[-webkit-line-clamp:2] [&_.need-m]:overflow-hidden [&_.need-m]:wrap-anywhere [&_.need-act]:gap-2.5
          [&_.need-act]:flex-nowrap [@media(hover:none)]:[&_.need-act]:[align-items:start]
          [@container_needs_(max-width:38.75rem)]:[&_.need-act]:justify-start" ref={deck} style={{ paddingBottom: Math.max(0, Math.min(total, DEPTH) - 1) * PEEK }}>
          <AnimatePresence initial={false} custom={{ move: last, outcome } satisfies Deal}>
            {total === 0 && (
              <motion.li key="clear" className="allclear text-(--mute) py-4 px-5 [border:1px_dashed_var(--line2)] rounded-(--rl) [.deck>&]:[align-self:start]
                [.deck>&]:outline-none [.deck>&]:flex [.deck>&]:items-center [.deck>&]:gap-2.5 [&_svg]:w-5 [&_svg]:h-5
                [&_svg]:flex-none [&_svg]:text-(--ok)" tabIndex={-1} data-front="" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ delay: LIFT_AT, duration: 0.28, ease: OUT }}>
                <AllClear />
              </motion.li>
            )}
            {shown.map((x, depth) => (
              <Card key={x.key} x={x} depth={depth} move={last}>
                {x.p
                  ? <AskCard d={x.d} p={x.p} declined={x.key === declined?.key} pending={pendingOn(x)} titleId={`need-${x.key}`}
                      onAnswer={(v) => void answer(x, v)} onUndo={() => void undo(x)} onClose={closeDeclined} />
                  : x.mail ? <MailCard d={x.d} mail={x.mail} pending={pendingOn(x)} titleId={`need-${x.key}`} onFile={(v) => void file(x, v)} />
                  : x.request ? <RequestCard d={x.d} kind={x.request} titleId={`need-${x.key}`} />
                  : <HeldCard d={x.d} titleId={`need-${x.key}`} tooSoon={tooSoon} onAct={() => setLast({ by: 'handled' })} onSheet={(kind) => setSheet({ kind, d: x.d })} />}
              </Card>
            ))}
          </AnimatePresence>
        </ul>
      </div>
      {sheet && <ActionSheets d={latest.find((d) => d.id === sheet.d.id) ?? sheet.d} open={sheet.kind} onClose={() => setSheet({ ...sheet, kind: null })} />}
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
    <motion.li className={`need grid grid-cols-[1fr_auto] [gap:0.75rem_1.5rem] items-center py-4.5 px-5 border border-(--line)
      rounded-(--rl) bg-(--panel) [transition:border-color_0.15s,_opacity_0.2s,_background_0.2s] [&_b]:font-[600]
      [&_b]:text-[1.03125rem] [&_b]:wrap-anywhere [&_.muted]:text-[0.90625rem]
      [@media(max-width:43.75em)]:grid-cols-[1fr] [@media(max-width:43.75em)]:p-4 [.deck>&]:relative
      [.deck>&]:min-h-37 [.deck>&]:[transform-origin:50%_100%] [.deck>&]:[align-content:center] [.deck>&]:py-5
      [.deck>&]:px-6 [.deck>&]:[box-shadow:0_1px_2px_#1812080a,_0_0.625rem_1.5rem_-1.125rem_#18120840]
      [.dark_.deck>&]:[box-shadow:0_0.625rem_1.5rem_-1rem_#000a] [.deck>&:focus]:outline-none
      [.deck>&:focus-visible]:[outline:2px_solid_var(--acc)] [.deck>&:focus-visible]:[outline-offset:2px]
      [@container_needs_(max-width:38.75rem)]:[.deck>&]:grid-cols-[minmax(0,_1fr)]
      [@container_needs_(max-width:38.75rem)]:[.deck>&]:min-h-58
      [@container_needs_(max-width:38.75rem)]:[.deck>&]:p-4.5
      [@container_needs_(max-width:38.75rem)]:[.deck>&]:[align-content:space-between] ${x.p || x.mail || x.request ? '' : 'attn-card [.need&]:[border-color:color-mix(in_srgb,_var(--acc)_40%,_var(--line))]'} ${x.mail ? 'mail-card' : ''}`} style={{ zIndex: away ? DEPTH + 1 : DEPTH - depth }}
      custom={deal} variants={cardVariants(x, depth)} initial="enter" animate="rest" exit="leave"
      // The stack moves up as the handled card lifts off it, not while it is still covered.
      transition={{ type: 'spring', duration: 0.45, bounce: 0.12, delay: move.by === 'handled' ? LIFT_AT : 0 }}
      onClickCapture={(e) => press(e.target, e.currentTarget)}
      inert={depth > 0 || !here} data-front={depth === 0 ? '' : undefined} tabIndex={-1} aria-labelledby={`need-${x.key}`}>
      {children}
      {ended && (
        <motion.div className={`need-done absolute inset-[-1px] [border-radius:inherit] flex items-center justify-center gap-2.5 bg-(--soft)
          text-(--ink) text-[1.1875rem] [&.yes]:[background:color-mix(in_srgb,_var(--ok)_14%,_var(--panel))]
          [&.yes]:[color:color-mix(in_srgb,_var(--ok)_80%,_var(--ink))]
          [&.no]:[background:color-mix(in_srgb,_var(--danger)_9%,_var(--panel))] [&.no]:text-(--danger) [&_svg]:w-6.5
          [&_svg]:h-6.5 [&_svg]:[fill:none] [&_svg]:[stroke:currentColor] [&_svg]:[stroke-width:2]
          [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] ${OUTCOMES[ended].tone}`} aria-hidden="true"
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

function MailCard({ d, mail, pending, titleId, onFile }: {
  d: Downtime
  pending?: Meaning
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
      <div className="need-txt flex flex-col gap-[2px] min-w-0">
        <span className="need-k text-[0.8125rem] font-[500] text-(--mute)">{t('mail.replied', { name: `\u2068${person?.name || last.from_email}\u2069` })}</span>
        <Link to={`/downtimes/${d.id}`} className="need-name font-[600] text-[1.03125rem] wrap-anywhere hover:underline hover:underline-offset-[0.1875rem] hover:decoration-(--line2)" id={titleId}><bdi>{d.name}</bdi></Link>
        <span className="muted text-(--mute)"><When d={d} /></span>
        {/* The whole email can be read here; a long one scrolls. */}
        <div className="mail-text max-h-38 overflow-y-auto rounded-[0.25rem] focus-visible:outline-offset-2 [.deck_&_.quote>bdi]:block" tabIndex={0} role="group" aria-label={t('mail.replied', { name: person?.name || last.from_email })}>
          {replies.map((r) => <Quote key={r.id}>{r.text || r.subject || t('mail.empty')}</Quote>)}
        </div>
        {last.outdated && <span className="mail-note acc block mt-1 text-[0.875rem] wrap-anywhere text-(--acc)">{t('mail.outdated')}</span>}
        {from.state !== 'pending' && from.state && <span className="mail-note block mt-1 text-[0.875rem] wrap-anywhere text-(--ink2)">{t('mail.already', { answer: t(`pstate.${from.state}`) })}</span>}
        {last.from_email !== person?.email?.toLowerCase() && <span className="mail-note block mt-1 text-[0.875rem] wrap-anywhere text-(--ink2)">{t('mail.from', { email: `\u2068${last.from_email}\u2069` })}</span>}
      </div>
      <div className="need-act flex gap-2 items-center justify-end flex-wrap [@media(max-width:43.75em)]:justify-start">
        <Act icon="approve" tone="yes" label={t('mail.yes')} desc={t('mail.yesText')} busy={pending === 'approved'} disabled={!!pending} onClick={() => onFile('approved')} />
        <Act icon="decline" tone="no" label={t('mail.no')} desc={t('mail.noText')} busy={pending === 'rejected'} disabled={!!pending} onClick={() => onFile('rejected')} />
        <Act icon="mailOff" label={t('mail.other')} desc={t('mail.otherText')} busy={pending === 'dismissed'} disabled={!!pending} onClick={() => onFile('dismissed')} />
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
      <div className="need-txt flex flex-col gap-[2px] min-w-0">
        <span className="need-k text-[0.8125rem] font-[500] text-(--mute) acc text-(--acc) [.need-k&]:text-(--acc)">{t('dash.attentionTitle')}</span>
        <Link to={`/downtimes/${d.id}`} className="need-name font-[600] text-[1.03125rem] wrap-anywhere hover:underline hover:underline-offset-[0.1875rem] hover:decoration-(--line2)" id={titleId}><bdi>{d.name}</bdi></Link>
        <span className="muted text-(--mute)"><When d={d} /></span>
        <span className="need-m text-[0.90625rem] text-(--ink2) mt-1.5 max-w-[60ch]">
          {ended ? t('attn.endedShort') : d.attention_reason === 'unapproved'
            ? t('dash.unapprovedText', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })
            : t('dash.declinedBy', { who: no.map((p) => p.expand?.user?.name).filter(Boolean).join(', ') })}
        </span>
        {!ended && why && <Quote by={no.length > 1 ? why.expand?.user?.name : undefined}>{why.reason!}</Quote>}
      </div>
      <div className="need-act flex gap-2 items-center justify-end flex-wrap [@media(max-width:43.75em)]:justify-start">
        {choices.map((c, i) => (
          <Act key={c.key} icon={c.key} label={c.label} desc={c.desc} busy={busy === c.key} disabled={!!busy}
            tone={i === 0 ? 'main' : c.key === 'cancel' ? 'no' : undefined} onClick={() => { if (!tooSoon()) { onAct(); c.on() } }} />
        ))}
      </div>
    </>
  )
}

function AskCard({ d, p, declined, pending, titleId, onAnswer, onUndo, onClose }: {
  d: Downtime
  p: Participant
  declined: boolean
  pending?: Meaning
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
  const by = firstName(d.expand?.creator?.name)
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
      await toastArrived()
      onClose()
    } catch (err) {
      toast.error(errorText(err, t('common.error')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="need-txt flex flex-col gap-[2px] min-w-0">
        {declined
          ? <span className="need-k text-[0.8125rem] font-[500] text-(--mute) neg text-(--danger)" role="status">{t('x.youDeclined')} · <button type="button" className={textButton} onClick={onUndo}>{t('x.undo')}</button></span>
          : <span className="need-k text-[0.8125rem] font-[500] text-(--mute)">{t('x.askedYou', { name: by })}</span>}
        <Link to={`/downtimes/${d.id}`} className="need-name font-[600] text-[1.03125rem] wrap-anywhere hover:underline hover:underline-offset-[0.1875rem] hover:decoration-(--line2)" id={titleId}><bdi>{d.name}</bdi></Link>
        <span className="muted text-(--mute)"><When d={d} />{sys && <> · <bdi>{sys}</bdi></>}</span>
        {!declined && d.meaning?.trim() && <span className="need-m text-[0.90625rem] text-(--ink2) mt-1.5 max-w-[60ch]">{d.meaning}</span>}
      </div>
      {declined ? (
        <form className="need-why [animation:dt-enter_var(--t-page)_var(--ease-enter)] [grid-column:1_/_-1] flex gap-2 [&_input]:flex-1 [&_input]:min-w-0
          [@container_needs_(max-width:38.75rem)]:flex-wrap [@container_needs_(max-width:38.75rem)]:[&_input]:basis-full" onSubmit={send}>
          <Input ref={field} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('x.whyPh', { name: by })} aria-label={t('ap.reasonLabel')} />
          <Button variant="default" busy={saving} disabled={!reason.trim()}>{t('ap.reasonSend')}</Button>
          <Button type="button" variant="ghost" onClick={onClose}>{t('deck.skipReason')}</Button>
        </form>
      ) : (
        <div className="need-act flex gap-2 items-center justify-end flex-wrap [@media(max-width:43.75em)]:justify-start">
          <Act icon="approve" tone="yes" label={t('act.approve')} desc={t('deck.approve')} busy={pending === 'approved'} disabled={!!pending} onClick={() => onAnswer('approved')} />
          <Act icon="decline" tone="no" label={t('act.decline')} desc={t('deck.decline')} busy={pending === 'rejected'} disabled={!!pending} onClick={() => onAnswer('rejected')} />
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
function Act({ icon, label, desc, tone, busy, disabled, onClick }: {
  icon: IconName
  label: string
  desc: string
  tone?: 'yes' | 'no' | 'main'
  busy?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className={`act grid [justify-items:center] gap-[0.3125rem] rounded-[0.875rem] text-(--ink)
          [-webkit-tap-highlight-color:transparent] [&_svg]:w-5.5 [&_svg]:h-5.5 [&_svg]:[fill:none]
          [&_svg]:[stroke:currentColor] [&_svg]:[stroke-width:1.8] [&_svg]:[stroke-linecap:round]
          [&_svg]:[stroke-linejoin:round] focus-visible:outline-none [transition:opacity_0.15s] [&[aria-disabled]:not([aria-busy])]:opacity-[0.5]
          [&[aria-disabled]]:cursor-default [@media(hover:none)]:w-18.5 [@media(hover:none)]:[align-content:start] ${tone ? `act-${tone}` : ''}`} aria-label={label} aria-busy={busy || undefined} aria-disabled={disabled || undefined}
          onClick={() => { if (!disabled) onClick() }}>
          <span className="act-i grid place-items-center w-11.5 h-11.5 rounded-[50%] border border-(--line2) bg-(--panel)
            [transition:transform_0.16s_var(--ease-enter),_background_0.15s,_border-color_0.15s,_color_0.15s]
            [.act:focus-visible_&]:[outline:2px_solid_var(--acc)] [.act:focus-visible_&]:[outline-offset:2px]
            [.act:active:not([aria-disabled])_&]:[transform:scale(0.96)] [.act-yes_&]:bg-(--ok) [.act-yes_&]:border-(--ok)
            [.act-yes_&]:text-(--btn-ink) [.act-main_&]:bg-(--btn) [.act-main_&]:border-(--btn)
            [.act-main_&]:text-(--btn-ink) [.act-no_&]:text-(--danger)
            [@media(hover:hover)]:[.act:hover:not([aria-disabled])_&]:[transform:scale(1.07)]
            [@media(hover:hover)]:[.act:hover:not([aria-disabled])_&]:border-(--ink)
            [@media(hover:hover)]:[.act-yes:hover:not([aria-disabled])_&]:border-(--ok)
            [@media(hover:hover)]:[.act-no:hover:not([aria-disabled])_&]:bg-(--danger)
            [@media(hover:hover)]:[.act-no:hover:not([aria-disabled])_&]:border-(--danger)
            [@media(hover:hover)]:[.act-no:hover:not([aria-disabled])_&]:text-(--btn-ink)"><BusyIcon name={icon} busy={busy} /></span>
          <span className="act-l hidden text-[0.78125rem] leading-[1.2] text-(--ink2) text-center [@media(hover:none)]:block" aria-hidden="true">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent sideOffset={6} className="tip flex-col [align-items:flex-start]! [gap:1px]! text-[0.8125rem] leading-[1.4] py-[0.4375rem] px-[0.6875rem]
        [&_b]:font-[600] [&_span:not([role])]:opacity-[0.8]"><b>{label}</b><span>{desc}</span></TooltipContent>
    </Tooltip>
  )
}

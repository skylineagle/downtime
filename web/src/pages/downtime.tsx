import { textButton, disclosure, noticeStyles, overlapWarning, backLink } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Travel } from '@/components/ui/travel'
import { AnimatedNumber } from '@/components/ui/animated-number'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ClientResponseError } from 'pocketbase'
import { toast } from '@yusufceng1z/ding-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { LoadError, Menu, Num, Quote, Scroller, SevDot, Skel, useStatusText, type MenuItem } from '@/components/bits'
import { BusyIcon } from '@/components/busy-icon'
import { IconSwap } from '@/components/icon-swap'
import { Icon, type IconName } from '@/components/icons'
import { AttachmentList } from '@/components/attachments/attachment-list'
import { DowntimeContact } from '@/components/downtime-contact'
import { MyApproval } from '@/components/my-approval'
import { OwnerBar } from '@/components/owner-bar'
import { PersonRow } from '@/components/person-row'
import { RequestSteps } from '@/components/request-steps'
import { GroupedPeople, InformedChips, Prose, SystemsList } from '@/components/downtime-view'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ActionSheets, useAttentionChoices, type SheetKind } from '@/components/downtime-actions'
import { useNow } from '@/hooks/use-now'
import { usePublish } from '@/hooks/use-publish'
import { useRefreshDowntimes } from '@/hooks/use-refresh-downtimes'
import { isAdmin, useUser } from '@/lib/auth'
import { useNewest } from '@/hooks/use-newest'
import { useFormat, useI18n, type MessageKey } from '@/lib/i18n'
import { LIVE, affected, approvers, participants, pb, windowEnded, type Activity, type Downtime, type Participant, type Status } from '@/lib/pb'
import { fetchOverlaps, resend, useAction, useActivity, useDowntime } from '@/lib/queries'
import { canEdit, isRequest, isRequester, isReviewing } from '@/lib/requests'

const calendarDay = `cal-page block w-19 flex-none border border-(--line2) rounded-[0.75rem] overflow-hidden text-center
  whitespace-nowrap [&>i]:block [&>i]:py-1 [&>i]:px-0 [&>i]:[border-bottom:1px_solid_var(--line)]
  [&>i]:bg-(--soft) [&>i]:text-(--ink2) [&>i]:text-[0.8125rem] [&>i]:font-[600] [&>i]:[font-style:normal]
  [&>i]:leading-[1.35] [&>b]:block [&>b]:pt-[0.4375rem] [&>b]:text-[1.8125rem] [&>b]:font-[600] [&>b]:leading-[1]
  [&>b]:tabular-nums [&>small]:block [&>small]:[padding:0.125rem_0_0.375rem] [&>small]:text-(--mute)
  [&>small]:text-[0.8125rem] [&>small]:leading-[1.35]
  [button.no-date_&]:[transition:border-color_0.15s,_background_0.15s]
  [@media(hover:hover)]:[button.no-date:hover_&]:border-(--mute)
  [@media(hover:hover)]:[button.no-date:hover_&]:bg-(--soft) [.no-date_&]:w-14 [.no-date_&]:[border-style:dashed]
  [.no-date_&>i]:h-3.5 [.no-date_&>i]:p-0 [.no-date_&>i]:[border-bottom-style:dashed]
  [.no-date_&>i]:[background:none] [.no-date_&>b]:[padding:0.375rem_0_0.4375rem] [.no-date_&>b]:text-[1.375rem]
  [.no-date_&>b]:text-(--mute)`

const undated = `no-date flex items-center gap-4 text-(--ink2) text-pretty [button&]:[width:fit-content] [button&]:max-w-full
  [button&]:text-start [button&]:rounded-[0.75rem] [button&]:[transition:transform_0.12s_var(--ease-enter)] [button&:active]:[transform:scale(0.98)] [button&_.link]:whitespace-nowrap
  [@media(hover:hover)]:[button&:hover_.link]:text-(--ink)
  [@media(hover:hover)]:[button&:hover_.link]:decoration-(--ink)
  [button&:focus-visible]:[outline:2px_solid_var(--acc)] [button&:focus-visible]:[outline-offset:0.375rem]`


export default function DowntimePage() {
  const { id } = useParams()
  const q = useDowntime(id)
  const { data: d, isPending, error } = q
  const { t } = useI18n()
  if (isPending) return <div className="detail-page max-w-none grid gap-4"><Skel h={24} className="w-40" /><Skel h={140} /><Skel h={300} /></div>
  // Deleted, or no longer visible to this person. Any other failure says nothing about the record.
  const gone = error instanceof ClientResponseError && error.status === 404
  if (gone || !d) {
    return (
      <div className="page">
        <Link to="/" className={backLink}><span className="flip [[dir=rtl]_&]:inline-block [[dir=rtl]_&]:[transform:scaleX(-1)]">←</span> {t('detail.back')}</Link>
        {gone ? <p className="empty py-12 px-0 text-(--mute) text-center grid gap-3 [justify-items:center]">{t('x.gone')}</p> : <LoadError q={q} />}
      </div>
    )
  }
  return <Detail key={d.id} d={d} failed={<LoadError q={q} />} />
}

function Detail({ d, failed }: { d: Downtime; failed: ReactNode }) {
  const user = useUser()
  const admin = isAdmin(user)
  const { t } = useI18n()
  const f = useFormat()
  const [sheet, setSheet] = useState<SheetKind | null>(null)
  const [person, setPerson] = useState<Participant | null>(null)
  const { data: activity = [] } = useActivity(d.id)
  const contact = d.expand?.contact ?? d.expand?.creator
  const aps = approvers(d)
  const request = isRequest(d)
  const systems = affected(d)
  const cancelled = d.status === 'cancelled' ? activity.find((a) => a.type === 'cancelled') : undefined
  const open = (k: SheetKind, p: Participant | null = null) => {
    setPerson(p)
    setSheet(k)
  }

  const dated = !!d.start && d.status !== 'postponed'
  const targetIds = systems.map((a) => a.target)
  const overlapCheck = useQuery({
    queryKey: ['overlaps', d.id, d.start, d.end, targetIds.join(',')],
    enabled: !!d.start && targetIds.length > 0 && !['cancelled', 'finished', 'postponed'].includes(d.status),
    queryFn: () => fetchOverlaps(targetIds, d.start, d.end, d.id),
  })
  const overlaps = overlapCheck.data ?? []

  return (
    <div className="page detail-page max-w-none">
      <article className="detail [animation:dt-fade_0.18s_ease-out] [&_.back]:m-0 [&_.ico]:w-4.5 [&_.ico]:h-4.5 [&_.ico]:flex-none [&_.note]:m-0 [&_.note]:py-2
        [&_.note]:px-3.5 [&_.sec-h]:flex [&_.sec-h]:items-baseline [&_.sec-h]:gap-2 [&_.sec-h]:[margin:0_0_0.375rem]
        [&_.sec-h]:text-[1rem] [&_.sec-h]:font-[600] [&_.sec-h_.count]:m-0 [&_:is(.sys-sev,.sys-note)]:text-[0.875rem]
        [&_:is(.sys-sev,.sys-note)]:text-(--mute) [&_.ovl]:flex [&_.ovl]:gap-2 [&_.ovl]:[margin:0.5rem_0_0]
        [&_.ovl]:text-[0.875rem] [&_.ovl::before]:[content:none] [&_.ovl:hover]:underline [&_.people]:grid
        [&_.people]:gap-3.5 [&_.people]:border-0 [&_.people>li]:border-0 [&_.people>li]:min-w-0
        [&_.person]:grid-cols-[2rem_minmax(0,_1fr)_auto_auto] [&_.person]:[gap:0_0.6875rem] [&_.person]:p-0
        [&_.person]:items-center [&_.person>.av]:[grid-row:1_/_3] [&_.pm]:contents [&_.pm>b]:[grid-column:2]
        [&_.pm>b]:[grid-row:1] [&_.pm>b]:leading-[1.3] [&_.pm>small]:[grid-column:2_/_-1] [&_.pm>small]:[grid-row:2]
        [&_.pm>small]:text-[0.84375rem] [&_.pm>small]:leading-[1.4] [&_.pm>q]:[grid-column:2_/_-1]
        [&_.pm>q]:[grid-row:3] [&_.pm>q]:[justify-self:start] [&_.pm>q]:text-[0.875rem] [&_.pm>q]:leading-[1.4]
        [&_.pm>q]:[margin:0.25rem_0_0] [&_.ps-approved_.ico]:text-(--ok) [&_.ps-rejected_.ico]:text-(--danger)">
        <div className="d-bar flex flex-wrap items-center justify-between [gap:0.75rem_1.5rem] min-h-10 mb-5">
          <Link to="/" className={backLink}><span className="flip [[dir=rtl]_&]:inline-block [[dir=rtl]_&]:[transform:scaleX(-1)]">←</span> {t('detail.back')}</Link>
          <div className="d-head-acts flex flex-wrap gap-2 items-center empty:hidden [&_.btn:not(.primary,.ghost)]:bg-(--soft)
            [&_.btn:not(.primary,.ghost)]:border-transparent
            [@media(hover:hover)]:[&_.btn:not(.primary,.ghost):hover:not(:disabled)]:bg-(--hover)
            [@media(max-width:47.4375em)]:[flex:1_1_auto]">
            {admin ? <AdminBar d={d} onSheet={open} /> : canEdit(d, user) && <OwnerBar d={d} onDelete={() => open('delete')} />}
          </div>
        </div>
        {failed}

        {/* In reading order. On a wide screen the approvals move beside the rest, level with the contact. */}
        <div className="d-grid grid grid-cols-[minmax(0,_1fr)] gap-9
          [@media(min-width:62.5em)]:grid-cols-[minmax(0,_1fr)_clamp(20.5rem,_27%,_24rem)]
          [@media(min-width:62.5em)]:grid-rows-[auto_1fr]
          [@media(min-width:62.5em)]:[gap:2.125rem_clamp(2.5rem,_12vw_-_4.5rem,_7rem)]
          [@media(min-width:62.5em)]:[&:has(>.d-people:empty)]:grid-cols-[minmax(0,_1fr)]">
          <div className="d-story grid gap-8 [align-content:start] min-w-0 [&>*]:min-w-0 [@media(min-width:62.5em)]:[grid-area:1_/_1]">
            <header className="d-head">
              {contact && <DowntimeContact contact={contact} subject={d.name} requested={request && contact.id === d.creator} />}
              <h1 className="d-title font-[600] leading-[1.2] tracking-[var(--h1ls)] text-balance wrap-anywhere m-0 text-[1.75rem]
                [@media(min-width:47.5em)]:text-[2.125rem] [@media(min-width:47.5em)]:leading-[1.15] [.wsum_&]:m-0"><bdi>{d.name}</bdi></h1>
              <div className="d-key grid gap-5.5 mt-4.5 [@media(min-width:47.5em)]:flex [@media(min-width:47.5em)]:items-center
                [@media(min-width:47.5em)]:[gap:1.5rem_clamp(2rem,_4vw,_3.25rem)] [@media(min-width:47.5em)]:mt-6">
                <div className="d-when max-w-88 [@media(min-width:47.5em)]:[flex:0_0_20.5rem] [@media(min-width:47.5em)]:[&:has(.no-date)]:[flex:0_1_auto] [.wsum_&]:m-0" role="group" aria-label={t('x.when')}>
                  {/* A postponed downtime's old times no longer mean anything. */}
                  <Travel position={dated ? Date.parse(d.start) + Date.parse(d.end) : Infinity}>
                    {dated ? <Window start={d.start} end={d.end} rollback={d.rollback_minutes ?? 0} />
                      : <NoDate postponed={d.status === 'postponed'} onPick={admin && d.status === 'postponed' ? () => open('reschedule') : undefined} />}
                  </Travel>
                </div>
                <div className="d-side grid gap-3.5 [justify-items:start] min-w-0">
                  <BigStatus d={d} />
                  <Tags d={d} />
                </div>
              </div>
            </header>

            {d.status === 'draft' && !request && <p className={noticeStyles}>{t(admin ? 'detail.draftNote' : 'req.draftNote')}</p>}
            {d.override && ['approved', 'started'].includes(d.status) && <p className={noticeStyles}>{t(aps.some((p) => p.state === 'rejected') ? 'detail.overridden' : 'attn.overriddenMissing')}</p>}
            {cancelled && (
              <div className={noticeStyles}>
                {t(cancelled.data?.quiet ? 'ev.cancelledQuiet' : 'ev.cancelled', { actor: cancelled.expand?.actor?.name ?? t('ev.system') })}
                {cancelled.text && <Quote>{cancelled.text}</Quote>}
              </div>
            )}
            {admin && d.status === 'attention' && <AttentionPanel d={d} onSheet={open} />}

            <Prose purpose={d.purpose} meaning={d.meaning} clamp="line-clamp-6" />
          </div>

          <div className="d-people grid gap-8 [align-content:start] min-w-0 empty:hidden [&>*]:min-w-0
            [@media(min-width:47.5em)_and_(max-width:62.4375em)]:[&_.people]:grid-cols-[repeat(2,_minmax(0,_1fr))]
            [@media(min-width:47.5em)_and_(max-width:62.4375em)]:[&_.people]:gap-x-12
            [@media(min-width:62.5em)]:[grid-area:1_/_2_/_3_/_3] [@media(min-width:62.5em)_and_(min-height:37.5em)]:sticky
            [@media(min-width:62.5em)_and_(min-height:37.5em)]:[top:calc(var(--shell-h)_+_1rem)]
            [@media(min-width:62.5em)_and_(min-height:37.5em)]:[align-self:start]
            [@media(min-width:62.5em)_and_(min-height:37.5em)]:flex
            [@media(min-width:62.5em)_and_(min-height:37.5em)]:flex-col
            [@media(min-width:62.5em)_and_(min-height:37.5em)]:[max-height:calc(100dvh_-_var(--shell-h)_-_6.5rem)]
            [@media(min-width:62.5em)_and_(min-height:37.5em)]:[&>*]:flex-none">
            {request ? (
              <RequestSteps d={d} onSendBack={() => open('sendBack')}><Approvals d={d} titled={false} onRecord={(p) => open('record', p)} /></RequestSteps>
            ) : <Approvals d={d} onRecord={(p) => open('record', p)} />}
            <Informed d={d} />
          </div>

          <div className="d-more grid gap-8 [align-content:start] min-w-0 [&>*]:min-w-0 [@media(min-width:62.5em)]:[grid-area:2_/_1]">
            {systems.length > 0 && (
              <section className="d-sys">
                <Fold title={t('detail.whatsAffected')} count={systems.length} preview={<SystemNames systems={systems} />}>
                  <SystemsList size={20} rows={systems.map((a) => ({
                    key: a.id, name: a.expand?.target?.name ?? '', color: a.expand?.severity?.color, severity: f.severity(a.expand?.severity), note: a.note,
                    search: [a.expand?.target?.name, a.note, a.expand?.severity?.name_en, a.expand?.severity?.name_he].join(' '),
                  }))} />
                </Fold>
                {/* Clashes stay in sight while the list is folded. */}
                <LoadError q={overlapCheck} text={t('load.overlaps')} />
                {overlaps.map((o) => (
                  <Link key={o.id + o.target} to={`/downtimes/${o.id}`} className={overlapWarning}>
                    <Icon name="warn" />{t('detail.overlap', { target: systems.find((a) => a.target === o.target)?.expand?.target?.name ?? '', name: o.name, when: f.day(o.start) })}
                  </Link>
                ))}
              </section>
            )}
            <AttachmentList downtimeId={d.id} />
            <ActivityFeed d={d} activity={activity} />
          </div>
        </div>
      </article>
      <ActionSheets d={d} open={sheet} person={person} onClose={() => setSheet(null)} />
    </div>
  )
}

/* ------------------------------------------------------------------ the top */

const STATUS_ICON: Record<Status, IconName> = {
  draft: 'edit', pending: 'clock', approved: 'approve', attention: 'warn', started: 'go', finished: 'flag', postponed: 'calendar', cancelled: 'decline',
}

/** A section that opens on request: its heading and count, and a short preview while it is closed. */
function Fold({ title, count, preview, children }: { title: string; count: number; preview?: ReactNode; children: ReactNode }) {
  return (
    <details className={`fold ${disclosure} [&>summary]:flex [&>summary]:flex-wrap [&>summary]:items-center
      [&>summary]:[gap:0.25rem_0.5rem] [&>summary]:[width:fit-content] [&>summary]:max-w-full
      [&>summary]:[padding-block:0.25rem] [&>summary]:rounded-[0.375rem] [&>summary]:cursor-pointer
      [&>summary]:[list-style:none] [&>summary::-webkit-details-marker]:hidden
      [&>summary:focus-visible]:[outline:2px_solid_var(--acc)] [&>summary:focus-visible]:[outline-offset:0.25rem]
      [.detail_&_.sec-h]:m-0 [&>summary>.ico]:me-2.5 [&>summary>.ico]:w-4 [&>summary>.ico]:h-4
      [&>summary>.ico]:text-(--mute) [&>summary>.ico]:[transition:transform_0.2s_var(--ease-enter),_color_0.15s]
      [&>summary:hover>.ico]:text-(--ink) [&[open]>summary>.ico]:[transform:rotate(180deg)]
      [@media(prefers-reduced-motion:reduce)]:[&>summary>.ico]:[transition:none]`}>
      <summary>
        <h2 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]">{title} <span className="count font-[500] text-(--mute) tabular-nums ms-1 [.sec-h_&]:text-(--mute) [.sec-h_&]:font-[500] [.sec-h_&]:ms-1">{count}</span></h2>
        <Icon name="chevron" />
        {preview}
      </summary>
      <div className="fold-in pt-2.5 [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-informed_&]:max-h-52
        [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-informed_&]:overflow-y-auto
        [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-informed_&]:[scrollbar-width:thin]">{children}</div>
    </details>
  )
}

const NAMES = 5

/** The affected systems in one line: each name with the colour of its severity. */
function SystemNames({ systems }: { systems: ReturnType<typeof affected> }) {
  return (
    <span className="sys-names flex flex-wrap [gap:0.125rem_1.125rem] min-w-0 text-(--mute) text-[0.9375rem] [&>span]:flex
      [&>span]:items-center [&>span]:gap-2 [&>span]:min-w-0 [&>span]:max-w-72 [&_bdi]:overflow-hidden
      [&_bdi]:text-ellipsis [&_bdi]:whitespace-nowrap [.fold[open]_&]:hidden
      [@media(max-width:47.4375em)]:[flex:1_0_100%]">
      {systems.slice(0, NAMES).map((a) => <span key={a.id}><SevDot color={a.expand?.severity?.color} /><bdi>{a.expand?.target?.name}</bdi></span>)}
      {systems.length > NAMES && <span dir="ltr">+{systems.length - NAMES}</span>}
    </span>
  )
}

/** The status, with the one fact that goes with it. */
function BigStatus({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const f = useFormat()
  const why = useStatusText()
  const reviewing = isReviewing(d)
  const aps = approvers(d)
  const more = d.status === 'pending' && aps.length ? t('detail.ofCount', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })
    : d.status === 'attention' ? why(d)
    : d.status === 'started' && d.end && new Date(d.end).getTime() > Date.now() ? t('dash.endsRel', { rel: f.relative(d.end) })
    : ''
  return (
    <p className={`big-st inline-flex items-center [gap:0.1875rem_0.5rem] max-w-full [padding:0.375rem_0.875rem_0.375rem_0.6875rem]
      rounded-[1.125rem] bg-(--soft) text-(--ink2) text-[1.0625rem] leading-[1.375rem]
      [transition:background_0.3s_var(--ease-enter),color_0.2s,box-shadow_0.3s_var(--ease-enter)]
      [[dir=rtl]_&]:[padding-inline:0.6875rem_0.875rem] [&_b]:font-[650] [&_.ico]:[stroke-width:2.3]
      [&>b~span]:ps-[0.5625rem]
      [&>b~span]:[border-inline-start:1px_solid_color-mix(in_srgb,_currentColor_55%,_transparent)]
      [&>b~span]:leading-[1.15] [&>b~span]:font-[500] [&.is-pending]:bg-(--acc-soft) [&.is-pending]:text-(--acc)
      [&.is-pending]:[box-shadow:inset_0_0_0_1.5px_var(--acc)] [&.is-approved]:bg-(--ok) [&.is-approved]:text-(--bg)
      [&.is-attention]:bg-(--acc) [&.is-attention]:text-(--bg) [&.is-started]:bg-(--ink) [&.is-started]:text-(--bg)
      [&.is-review]:bg-(--panel) [&.is-review]:text-(--ink) [&.is-review]:[box-shadow:inset_0_0_0_1.5px_var(--ink)]
      is-${reviewing ? 'review' : d.status}`} data-status={d.status}>
      <IconSwap name={reviewing ? 'review' : STATUS_ICON[d.status]} /><b key={reviewing ? 'review' : d.status} className="[animation:dt-enter_0.24s_var(--ease-enter)]">{reviewing ? t('status.review') : f.status(d.status)}</b>{more && <>{' '}<span>{more}</span></>}
    </p>
  )
}

function Tags({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const tags = d.expand?.tags ?? []
  if (!tags.length) return null
  return (
    <dl className="d-tags flex flex-wrap text-(--mute) text-[0.9375rem] wrap-anywhere [&_dd]:min-w-0
          [&_dd_+_dd::before]:content-['·'] [&_dd_+_dd::before]:mx-[0.4375rem]">
      <dt className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{t('form.tags')}</dt>
      {tags.map((tg) => <dd key={tg.id} ><bdi>{tg.name}</bdi></dd>)}
    </dl>
  )
}

/** [Sat 19] ── 8h ──> [Sun 20], each with its time below; how soon it is and the rollback time sit in between. */
function Window({ start, end, rollback }: { start: string; end: string; rollback: number }) {
  const { t } = useI18n()
  const f = useFormat()
  const stop = new Date(end).getTime()
  return (
    <span className="win grid grid-cols-[auto_minmax(0,_1fr)_auto] items-center gap-3.5">
      <CalendarPage at={start} label={t('form.starts')} />
      <span className="win-mid grid [justify-items:center] gap-[0.4375rem] min-w-0 text-center leading-[1.25] [&_small]:text-(--mute)
        [&_small]:text-[0.875rem] [&_b]:font-[600]">
        <small>{f.soon(start)}</small>
        {end && <>
          <i className="win-line relative w-full h-[0.5625rem] [&::before]:content-[''] [&::before]:absolute
            [&::before]:[inset:0.25rem_0_auto] [&::before]:h-[1px] [&::before]:bg-(--line2) [&::after]:content-['']
            [&::after]:absolute [&::after]:end-[1px] [&::after]:top-[0.0625rem] [&::after]:w-[0.4375rem]
            [&::after]:h-[0.4375rem] [&::after]:border-solid [&::after]:border-(--mute) [&::after]:[border-width:1.5px_1.5px_0_0]
            [&::after]:[transform:rotate(45deg)] [[dir=rtl]_&::after]:[transform:rotate(-135deg)]" />
          <b>{f.duration((stop - new Date(start).getTime()) / 60000)}</b>
          {rollback > 0 && (
            <small className="win-back" title={t('detail.rollbackBy', { time: f.hm(new Date(stop - rollback * 60000)) })}>
              {t('detail.rollbackTime', { time: f.duration(rollback) })}
            </small>
          )}
        </>}
      </span>
      {end && <CalendarPage at={end} label={t('form.ends')} />}
    </span>
  )
}

/** An empty calendar page. For someone who can set the date, all of it opens the form. */
function NoDate({ postponed, onPick }: { postponed: boolean; onPick?: () => void }) {
  const { t } = useI18n()
  const page = <span className={calendarDay} aria-hidden="true"><i /><b>?</b></span>
  const note = t(postponed ? 'x.postponedNote' : 'common.tbd')
  if (!onPick) return <p className={undated}>{page}{note}</p>
  return (
    <button type="button" className={undated} onClick={onPick}>
      {page}<span>{note} <span className={textButton}>{t('x.pickDate')}</span></span>
    </button>
  )
}

function CalendarPage({ at, label }: { at: string; label: string }) {
  const f = useFormat()
  const { weekday, day, month } = f.page(at)
  return (
    <span className="win-end [&:first-child_.cal-page>i]:bg-(--ink) [&:first-child_.cal-page>i]:text-(--bg)
      [&:first-child_.cal-page>i]:border-(--ink) grid [justify-items:center] gap-2 text-[1.3125rem] font-[600]
      leading-[1]">
      <span className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{label} </span>
      <span className={calendarDay}><i>{weekday}</i> <b>{day}</b> <small>{month}</small></span>{' '}
      <Num>{f.hm(at)}</Num>
    </span>
  )
}

/* ------------------------------------------------------------------ admin actions */

function AdminBar({ d, onSheet }: { d: Downtime; onSheet: (k: SheetKind) => void }) {
  const { t, tn } = useI18n()
  const navigate = useNavigate()
  const { publish, publishing } = usePublish(d)
  const refresh = useRefreshDowntimes()
  const { run, busy: acting } = useAction()
  const busy = publishing ? 'publish' : acting
  const s = d.status
  const live = LIVE.includes(s)
  const now = useNow(d.end)
  const waiting = windowEnded(d, now) ? 0 : approvers(d).filter((p) => p.state === 'pending').length

  const send = async (ids?: string[]) => {
    await run('send', async () => {
      const r = await resend(d.id, ids)
      toast.success(tn('act.remindSent', r.sent))
      refresh()
    })
  }
  const edit = () => navigate(`/downtimes/${d.id}/edit`)
  const dup = () => navigate(`/downtimes/new?copy=${d.id}`)

  const vis: { key?: string; icon: IconName; label: string; on: () => void; primary?: boolean }[] = []
  if (s === 'draft' && !isReviewing(d)) vis.push({ key: 'publish', icon: 'send', label: t('act.publish'), on: () => void publish(), primary: true })
  if (s === 'draft') vis.push({ icon: 'edit', label: t('common.edit'), on: edit })
  if (s === 'postponed') vis.push({ icon: 'calendar', label: t('x.pickDate'), on: () => onSheet('reschedule'), primary: true }, { icon: 'edit', label: t('common.edit'), on: edit })
  if (live || s === 'started') vis.push({ icon: 'edit', label: t('common.edit'), on: edit })
  if (s === 'pending' && waiting) vis.push({ key: 'send', icon: 'remind', label: t('act.remindAll'), on: () => send() })
  if (['finished', 'cancelled'].includes(s)) vis.push({ icon: 'copy', label: t('act.duplicate'), on: dup })

  const sendingFromMenu = busy === 'send' && !vis.some((action) => action.key === 'send')

  const more: MenuItem[] = []
  if (live && waiting) more.push({ label: t('act.record'), onSelect: () => onSheet('record') })
  if (live) {
    more.push(
      { label: t('act.sendAgain'), onSelect: () => send(participants(d).map((p) => p.id)) },
      { label: t('act.reschedule'), onSelect: () => onSheet('reschedule') },
      { label: t('act.postpone'), onSelect: () => onSheet('postpone') },
      { label: t('act.swap'), onSelect: () => onSheet('swap') },
    )
  }
  if (!['finished', 'cancelled'].includes(s)) more.push({ label: t('act.duplicate'), onSelect: dup })
  const danger: MenuItem[] = []
  if (live || s === 'postponed' || s === 'draft') danger.push({ label: t('act.cancelDowntime'), onSelect: () => onSheet('cancel'), danger: true })
  if (s !== 'started') danger.push({ label: t('act.delete'), onSelect: () => onSheet('delete'), danger: true })
  if (more.length && danger.length) danger[0] = { ...danger[0], sep: true }

  return (
    <div className="adminbar [@media(max-width:43.75em)]:[&_.btn]:[flex:0_1_auto] flex gap-2 flex-wrap items-center
      [@media(max-width:47.4375em)]:gap-1.5 [@media(max-width:47.4375em)]:[&_.btn]:px-[0.625rem]">
      {vis.map((b) => (
        <Button key={b.label} type="button" variant={b.primary ? 'default' : 'outline'} onClick={b.on} busy={busy === b.key} disabled={!!busy}><Icon name={b.icon} />{b.label}</Button>
      ))}
      {more.length + danger.length > 0 && (
        <Menu align="start" items={[...more, ...danger]}
          trigger={<button type="button" className={`${textButton} more-btn inline-flex items-center gap-1.5 min-h-9.5 [margin-inline:0.625rem_0.125rem]
            text-[0.9375rem] [.detail_&_.ico]:w-[0.9375rem] [.detail_&_.ico]:h-[0.9375rem]
            [.detail_&_.ico]:[transition:transform_0.2s_var(--ease-enter)]
            [&[data-state=open]_.ico]:[transform:rotate(180deg)]
            [@media(prefers-reduced-motion:reduce)]:[.detail_&_.ico]:[transition:none]`}>{t('act.more')}<BusyIcon name="chevron" busy={sendingFromMenu} /></button>} />
      )}
    </div>
  )
}

/** What went wrong in large words, the reason given, then one suggested way on and the others as links. */
function AttentionPanel({ d, onSheet }: { d: Downtime; onSheet: (k: SheetKind) => void }) {
  const { t } = useI18n()
  const { choices, busy, ended, rejected } = useAttentionChoices(d, onSheet)
  const aps = approvers(d)
  const no = aps.filter((p) => p.state === 'rejected')
  const title = ended
    ? rejected ? t('attn.endedDeclined') : t('attn.ended', { ok: aps.filter((p) => p.state === 'approved').length, of: aps.length })
    : d.attention_reason === 'unapproved' || !no.length ? t('detail.attentionUnapproved')
    : t('dash.declinedBy', { who: no.map((p) => `\u2068${p.expand?.user?.name || p.expand?.user?.email || ''}\u2069`).join(', ') })
  const main = choices.find((c) => c.key === 'reschedule')
  const ordered = [...(main ? [main] : []), ...choices.filter((c) => c !== main)]
  return (
    <section className="attn [animation:dt-enter_var(--t-page)_var(--ease-enter)] grid gap-2.5 [.detail_&_h2]:flex [.detail_&_h2]:gap-2 [.detail_&_h2]:text-(--acc)
      [.detail_&_h2]:[font:600_1.375rem/1.3_var(--sans)] [.detail_&_h2]:wrap-anywhere [.detail_&_h2]:text-balance
      [.detail_&_h2_.ico]:w-5.5 [.detail_&_h2_.ico]:h-5.5 [.detail_&_h2_.ico]:mt-[0.2rem]
      [.detail_&_h2_.ico]:[stroke-width:2.2] [.detail_&_h2_span]:min-w-0" aria-labelledby="attn-h">
      <h2 id="attn-h"><Icon name="warn" /><span>{title}</span></h2>
      {!ended && no.filter((p) => p.reason).map((p) => <Quote key={p.id} by={no.length > 1 ? p.expand?.user?.name : undefined}>{p.reason!}</Quote>)}
      <div className="choices flex flex-wrap items-center [gap:0.25rem_1.25rem] mt-1.5">
        {ordered.map((c) => (
          <Tooltip key={c.key}>
            <TooltipTrigger asChild>
              {c === main ? (
                <Button type="button" className="choice bg-(--acc) border-(--acc) text-(--bg)
                  hover:[&:not(:disabled)]:bg-(--acc) hover:[&:not(:disabled)]:border-(--acc)
                  hover:[&:not(:disabled)]:[filter:brightness(1.1)]" onClick={c.on} busy={busy === c.key} disabled={!!busy}>
                  <Icon name={c.key} />{c.label}
                </Button>
              ) : (
                <button type="button" className={`choice min-h-10 ${textButton} ${c.key === 'cancel' ? 'danger' : ''}`} onClick={c.on} aria-busy={busy === c.key || undefined} disabled={!!busy}>
                  {c.label}{busy === c.key && <Spinner className="inline-block size-3.5 ms-1.5 align-[-0.125rem]" />}
                </button>
              )}
            </TooltipTrigger>
            <TooltipContent sideOffset={6}>{c.desc}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ people */

/** Approvers, people who came from a group fold into one expandable row. */
function Approvals({ d, titled = true, onRecord }: { d: Downtime; titled?: boolean; onRecord: (p: Participant) => void }) {
  const user = useUser()
  const { t } = useI18n()
  const priority = (p: Participant) => (p.state === 'rejected' ? 0 : p.state === 'approved' ? 2 : 1)
  const aps = approvers(d).sort((a, b) => priority(a) - priority(b))
  const ok = aps.filter((p) => p.state === 'approved').length
  const mine = aps.find((p) => p.user === user?.id)
  const others = aps.filter((p) => p !== mine)
  if (!aps.length) return null
  return (
    <section className="d-sec [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-people>&]:[flex:0_1_auto]
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-people>&]:min-h-36
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-people>&]:flex
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[.d-people>&]:flex-col
      [@media(min-width:62.5em)_and_(min-height:37.5em)]:[&>*]:flex-none" aria-label={t('detail.approvals')}>
      {titled && <h2 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]">{t('detail.approvals')} <span className="count font-[500] text-(--mute) tabular-nums ms-1 [.sec-h_&]:text-(--mute) [.sec-h_&]:font-[500] [.sec-h_&]:ms-1"><AnimatedNumber value={ok} text={`${ok}/${aps.length}`} /></span></h2>}
      <ApprovalBar ok={ok} no={aps.filter((p) => p.state === 'rejected').length} total={aps.length} />
      {mine && <MyApproval p={mine} d={d} />}
      {others.length > 0 && <Scroller label={t('detail.approvals')}><GroupedPeople size={20} openUpTo={6} people={others} keyOf={(p) => p.id} groupOf={(p) => p.group_name || undefined}
        searchOf={(p) => [p.expand?.user?.name, p.expand?.user?.email].join(' ')}
        renderPerson={(p) => <PersonRow p={p} d={d} onRecord={onRecord} />}
        groupNote={(ms) => t('x.groupProgress', { ok: ms.filter((x) => x.state === 'approved').length, of: ms.length })} /></Scroller>}
    </section>
  )
}

/** The count above it, drawn: approved, declined, still waiting. One block per person while they fit. */
function ApprovalBar({ ok, no, total }: { ok: number; no: number; total: number }) {
  const parts = total <= 16
    ? Array.from({ length: total }, (_, i) => ({ tone: i < ok ? 'ok' : i < ok + no ? 'no' : '', n: 1 }))
    : [{ tone: 'ok', n: ok }, { tone: 'no', n: no }, { tone: '', n: total - ok - no }].filter((x) => x.n)
  return <div className="ap-bar flex gap-[0.1875rem] h-1.5 [margin:0.5rem_0_0.875rem] [&_i]:flex-[1_1_0] [&_i]:bg-(--line2)
    [&_i]:[transition:background_0.35s_var(--ease-enter),flex-grow_0.35s_var(--ease-enter)] [&_i]:rounded-[2px] [&_.ok]:bg-(--ok) [&_.no]:bg-(--danger)" aria-hidden="true">{parts.map((x, i) => <i key={i} className={x.tone} style={{ flexGrow: x.n }} />)}</div>
}

function Informed({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const inf = participants(d).filter((p) => p.kind === 'inform')
  if (!inf.length) return null
  return (
    <section className="d-informed">
      <Fold title={t('detail.informed')} count={inf.length}>
        <InformedChips size={24} people={inf.map((p) => ({ key: p.id, name: p.expand?.user?.name ?? '', email: p.expand?.user?.email, group: p.group_name || undefined }))} />
      </Fold>
    </section>
  )
}

/* ------------------------------------------------------------------ activity */

const EVENT_ICONS: Record<string, IconName> = {
  review_requested: 'review', review_withdrawn: 'undo', sent_back: 'rollback',
  comment: 'comment', created: 'plus', drafted: 'edit', published: 'send', edited: 'edit', approved: 'approve', approved_all: 'approve',
  declined: 'decline', decline_reason: 'comment', recorded: 'edit', recorded_how: 'comment', reminded: 'remind', postponed: 'reschedule',
  rescheduled: 'reschedule', cancelled: 'cancel', attention: 'warn', override: 'go', override_undone: 'undo', undone: 'undo',
  started: 'go', finished: 'approve', participant_added: 'person', participant_removed: 'minus',
}
const EVENT_TONES: Record<string, string> = { approved: 'ok', approved_all: 'ok', finished: 'ok', declined: 'no', cancelled: 'no', attention: 'warn' }
const FEED = 40
const arrived = `[interpolate-size:allow-keywords] rounded-(--r) [animation:dt-arrive_0.28s_var(--ease-enter),dt-flash_1.6s_ease-out]`

function ActivityFeed({ d, activity }: { d: Downtime; activity: Activity[] }) {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const [limit, setLimit] = useState(FEED)
  const [text, setText] = useState('')
  const { run, busy } = useAction()
  const isNew = useNewest(activity[0]?.created)

  const post = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || !user) return
    const ok = await run('post', () => pb.collection('activity').create({ downtime: d.id, type: 'comment', actor: user.id, text: text.trim() }))
    if (ok) {
      setText('')
      qc.invalidateQueries({ queryKey: ['activity', d.id] })
    }
  }

  const describe = (a: Activity) => {
    const actor = a.expand?.actor?.name ?? t('ev.system')
    const subject = a.expand?.subject?.name ?? ''
    const data = (a.data ?? {}) as Record<string, unknown>
    const when = (x: unknown[]) => `${f.day(String(x[0]))} ${f.hm(String(x[0]))}`
    if (a.type === 'comment') return <b>{actor}</b>
    if (a.type === 'edited' && Array.isArray(data.to)) return t('ev.editedTime', { actor, when: when(data.to) })
    if (a.type === 'rescheduled' && Array.isArray(data.to)) return t('ev.rescheduled', { actor, when: when(data.to) })
    if (a.type === 'recorded') return t('ev.recorded', { actor, subject, answer: t(data.decision === 'approved' ? 'pstate.approved' : 'pstate.rejected') })
    if (a.type === 'cancelled' && data.quiet) return t('ev.cancelledQuiet', { actor })
    if (a.type === 'undone') {
      const answer = t(data.decision === 'approved' ? 'pstate.approved' : 'pstate.rejected')
      return a.actor === a.subject ? t('ev.undone', { subject, answer }) : t('ev.undoneBy', { actor, subject, answer })
    }
    if (a.type === 'recorded_how' && data.how === 'email') return t('mail.replied', { name: `\u2068${data.from || subject}\u2069` })
    if (a.type === 'recorded_how') return t('ev.recorded_how', { how: t(`how.${String(data.how || 'other')}` as MessageKey) })
    return t(`ev.${a.type}` as MessageKey, { actor, subject })
  }

  // Planning adds people one by one; several in a row by the same person read as one event.
  const rows: { a: Activity; added: string[] }[] = []
  for (const a of activity) {
    const last = rows.at(-1)
    const name = a.type === 'participant_added' ? a.expand?.subject?.name ?? '' : ''
    if (name && last?.added.length && last.a.actor === a.actor && f.day(last.a.created) === f.day(a.created)) last.added.push(name)
    else rows.push({ a, added: name ? [name] : [] })
  }

  const days: { day: string; items: typeof rows }[] = []
  for (const e of rows.slice(0, limit)) {
    const day = f.day(e.a.created)
    if (days.at(-1)?.day === day) days.at(-1)!.items.push(e)
    else days.push({ day, items: [e] })
  }

  return (
    <section className="d-activity" aria-labelledby="act-h">
        <h2 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]" id="act-h">{t('detail.activity')} {activity.length > 0 && <span className="count font-[500] text-(--mute) tabular-nums ms-1 [.sec-h_&]:text-(--mute) [.sec-h_&]:font-[500] [.sec-h_&]:ms-1">{activity.length}</span>}</h2>
        {user?.role !== 'viewer' || isRequester(d, user) || participants(d).some((p) => p.user === user?.id) ? (
          <form className="comment relative flex items-center [margin:0.625rem_0_0.75rem] [&_input]:w-full [&_input]:min-w-0 [&_input]:h-11
            [&_input]:[padding-inline:1rem_3rem] [&_input]:rounded-(--pill) [&_.btn]:absolute [&_.btn]:end-[0.375rem]
            [&_.btn]:w-8 [&_.btn]:min-h-8 [&_.btn]:p-0 [&_.btn]:rounded-[50%] [&_input:not(:focus)]:bg-(--soft)
            [&_input:not(:focus)]:border-transparent" onSubmit={post}>
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('detail.commentPh')} aria-label={t('detail.commentPh')} />
            <Button type="submit" variant="default" aria-label={t('detail.post')} busy={busy === 'post'} disabled={!text.trim()}>
              <Icon name="send" />
            </Button>
          </form>
        ) : null}
        <div className="feed [&_h3]:text-[0.84375rem] [&_h3]:font-[600] [&_h3]:text-(--mute) [&_h3]:[padding:0.5rem_0_0.125rem]
          [&_li]:grid [&_li]:grid-cols-[auto_minmax(0,_1fr)_auto] [&_li]:gap-2.5 [&_li]:py-[0.3125rem] [&_li]:px-0
          [&_li]:text-[0.9375rem] [&_li]:leading-[1.4] [.detail_&_li_.ico]:w-4 [.detail_&_li_.ico]:h-4
          [.detail_&_li_.ico]:mt-[0.15625rem] [.detail_&_li_.ico]:text-(--mute) [.detail_&_.ok_.ico]:text-(--ok)
          [.detail_&_.no_.ico]:text-(--danger) [&_time]:text-(--mute) [&_time]:text-[0.84375rem]
          [@media(min-width:47.5em)]:[&>section]:grid
          [@media(min-width:47.5em)]:[&>section]:grid-cols-[7.5rem_minmax(0,_1fr)]
          [@media(min-width:47.5em)]:[&>section]:[padding-block:0.375rem]
          [@media(min-width:47.5em)]:[&_h3]:[padding:0.4rem_0_0]
          [@media(min-width:47.5em)]:[&_li]:grid-cols-[2.75rem_auto_minmax(0,_1fr)]
          [@media(min-width:47.5em)]:[&_li_time]:[order:-1] [@media(min-width:47.5em)]:[&_li_time]:leading-[1.5rem]">
          {days.map(({ day, items }) => (
            <section key={items[0].a.id} aria-label={day}>
              <h3>{day}</h3>
              <ol>
                {items.map(({ a, added }) => (
                  <li key={a.id} className={`${EVENT_TONES[a.type] ?? ''} ${isNew(a.created) ? arrived : ''}`}>
                    <Icon name={EVENT_ICONS[a.type] ?? 'edit'} />
                    <span className="a-t wrap-anywhere [&_small]:block [&_small]:[width:fit-content] [&_small]:max-w-full [&_small]:text-[0.875rem] [&_small]:whitespace-pre-wrap">
                      {added.length > 1 ? t('ev.addedMany', { actor: a.expand?.actor?.name ?? t('ev.system'), n: added.length }) : describe(a)}
                      {added.length > 1 && <small>{added.map((n) => `\u2068${n}\u2069`).join(', ')}</small>}
                      {a.text && (a.type === 'comment' ? <small dir="auto">{a.text}</small> : <Quote>{a.text}</Quote>)}
                    </span>
                    <time dateTime={a.created}><Num>{f.hm(a.created)}</Num></time>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {limit < rows.length && <button type="button" className={`${textButton} sm more-link mt-2`} onClick={() => setLimit(limit + FEED)}>{t('detail.older')}</button>}
        </div>
    </section>
  )
}

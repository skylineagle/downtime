import { DetailList, ExpandableText } from '@/components/detail-content'
import { MilestoneStamp } from '@/components/milestone'
import { celebrate } from '@/lib/celebrate'
import { Textarea } from '@/components/ui/textarea'
import { useAction } from '@/lib/queries'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle, ArrowLeft, CalendarDays, Check, ChevronDown, Clock, Copy, FileClock, Loader2, Mail, MoreHorizontal, Pencil, Phone, Send,
  Trash2, Undo2, Users, X, XCircle,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from '@yusufceng1z/ding-react'
import { errorText, SeverityLabel, StatusBadge, UserAvatar } from '@/components/bits'
import { AttentionActions, CancelDialog, RecordDialog, RescheduleDialog } from '@/components/downtime-actions'
import { MyDecision } from '@/components/my-decision'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { AvatarStack } from '@/components/kibo-ui/avatar-stack'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { isAdmin, useUser } from '@/lib/auth'
import { useFormat, useI18n, type MessageKey } from '@/lib/i18n'
import { affected, approvers, participants, pb, type Activity, type Downtime, type Participant } from '@/lib/pb'
import { fetchOverlaps, resend, useActivity, useDowntime } from '@/lib/queries'
import { cn } from '@/lib/utils'

export default function DowntimePage() {
  const { id } = useParams()
  const { data: d, isLoading, error } = useDowntime(id)
  const { t } = useI18n()
  if (isLoading) return <Skeleton className="h-96 rounded-3xl" />
  if (error || !d) return <p className="text-muted-foreground">{t('common.error')}</p>
  return <Detail key={d.id} d={d} />
}

function Detail({ d }: { d: Downtime }) {
  const user = useUser()
  const admin = isAdmin(user)
  const { t } = useI18n()
  const f = useFormat()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [dlg, setDlg] = useState<null | 'postpone' | 'cancel'>(null)
  const [publishing, setPublishing] = useState(false)
  const me = participants(d).find((p) => p.user === user?.id && p.kind === 'approve')
  const open = ['pending', 'approved', 'attention', 'postponed'].includes(d.status)
  const contactUser = d.expand?.contact ?? d.expand?.creator
  const minutes = d.start && d.end ? (new Date(d.end).getTime() - new Date(d.start).getTime()) / 60000 : 0
  const [allTags, setAllTags] = useState(false)
  const [allConflicts, setAllConflicts] = useState(false)
  const tags = d.expand?.tags ?? []
  const systems = affected(d)
  const hasPeople = participants(d).length > 0
  const targetIds = systems.map((a) => a.target)

  const { data: overlaps = [] } = useQuery({
    queryKey: ['overlaps', d.id, d.start, d.end, targetIds.join(',')],
    enabled: !!d.start && targetIds.length > 0 && !['cancelled', 'finished'].includes(d.status),
    queryFn: () => fetchOverlaps(targetIds, d.start, d.end, d.id),
  })
  const targetName = (id: string) => systems.find((a) => a.target === id)?.expand?.target?.name ?? ''

  const publish = async () => {
    setPublishing(true)
    try {
      await pb.collection('downtimes').update(d.id, { status: 'pending' })
      celebrate('plan', t('stamp.plan'), d.name)
      qc.invalidateQueries({ queryKey: ['downtimes'] })
    } catch (e) {
      toast.error(errorText(e, t('common.error')))
    } finally {
      setPublishing(false)
    }
  }
  const remove = async () => {
    if (!confirm(t('act.confirmDelete', { name: d.name }))) return
    await pb.collection('downtimes').delete(d.id)
    qc.invalidateQueries({ queryKey: ['downtimes'] })
    navigate('/')
  }

  return (
    <article className={cn('mx-auto space-y-5 wrap-anywhere', hasPeople ? 'max-w-5xl' : 'max-w-3xl')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4 rtl:rotate-180" /> {t('detail.back')}
        </Link>
        {admin && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {d.status === 'draft' && (
              <Button className="rounded-full" onClick={publish} disabled={publishing}>
                {publishing ? <Loader2 className="animate-spin" /> : <Send />} {t('act.publish')}
              </Button>
            )}
            {!['finished', 'cancelled'].includes(d.status) && (
              <Button asChild variant="outline" className="rounded-full">
                <Link to={`/downtimes/${d.id}/edit`}>
                  <Pencil /> {t('common.edit')}
                </Link>
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full" aria-label={t('act.more')}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {open && (
                  <DropdownMenuItem onSelect={() => setDlg('postpone')}>
                    <FileClock /> {t('act.postpone')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => navigate(`/downtimes/new?copy=${d.id}`)}>
                  <Copy /> {t('act.duplicate')}
                </DropdownMenuItem>
                {!['finished', 'cancelled'].includes(d.status) && (
                  <DropdownMenuItem onSelect={() => setDlg('cancel')}>
                    <XCircle /> {t('act.cancelDowntime')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={remove}>
                  <Trash2 /> {t('act.delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{d.name}</h1>
          <StatusBadge d={d} />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-2 font-semibold">
            <CalendarDays className="size-4 shrink-0 text-primary" />
            {f.range(d.start, d.end, true)}
          </span>
          {minutes > 0 && <span className="text-muted-foreground">{f.duration(minutes)}</span>}
          {!!d.rollback_minutes && (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground" title={d.end ? t('detail.rollbackBy', { time: f.date(new Date(new Date(d.end).getTime() - d.rollback_minutes * 60000), 'HH:mm') }) : undefined}>
              <Undo2 className="size-3.5 shrink-0" />
              {t('detail.rollback', { len: f.duration(d.rollback_minutes) })}
            </span>
          )}
          {d.start && new Date(d.start).getTime() > Date.now() && open && (
            <span className="text-accent-foreground">{t('dash.startsRel', { rel: f.relative(d.start) })}</span>
          )}
        </div>
        {(d.purpose?.trim() || d.meaning?.trim()) && (
          <div className={cn('grid gap-4 pt-1', d.purpose?.trim() && d.meaning?.trim() && 'sm:grid-cols-2 sm:gap-8')}>
            {(['purpose', 'meaning'] as const).map((k) => d[k]?.trim() && (
              <section key={k} className="min-w-0 max-w-prose">
                <h2 className="mb-1 text-xs font-bold text-muted-foreground">{t(k === 'purpose' ? 'detail.purpose' : 'detail.meaning')}</h2>
                <ExpandableText text={d[k]!} className="text-sm leading-relaxed" />
              </section>
            ))}
          </div>
        )}
        {contactUser && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="text-muted-foreground">{t('detail.contact')}</span>
            <UserAvatar name={contactUser.name} className="size-6" />
            <span className="font-medium">{contactUser.name}</span>
            {contactUser.email && (
              <a href={`mailto:${contactUser.email}?subject=${encodeURIComponent(d.name)}`} dir="ltr" className="inline-flex items-center gap-1 text-accent-foreground hover:underline">
                <Mail className="size-3.5" /> {contactUser.email}
              </a>
            )}
          </p>
        )}
        {(d.expand?.creator || !!d.expand?.tags?.length) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {d.expand.creator && <span>{t('detail.plannedBy', { name: d.expand.creator.name })}</span>}
            {(allTags ? tags : tags.slice(0, 4)).map(tag => <bdi key={tag.id}>#{tag.name}</bdi>)}
            {tags.length > 4 && <button className="text-accent-foreground" aria-expanded={allTags} onClick={() => setAllTags(!allTags)}>
              {allTags ? t('detail.fewer') : t('detail.moreItems', { n: tags.length - 4 })}
            </button>}
          </div>
        )}
      </header>

      {d.status === 'draft' && <Banner tone="muted">{t('detail.draftNote')}</Banner>}
      {d.status === 'attention' && (
        <Banner tone="red">
          <div className="space-y-3">
            <p className="font-medium">{t(d.attention_reason === 'unapproved' ? 'detail.attentionUnapproved' : 'detail.attentionDeclined')}</p>
            {admin && <AttentionActions d={d} />}
          </div>
        </Banner>
      )}
      {d.override && ['approved', 'started'].includes(d.status) && <Banner tone="muted">{t('detail.overridden')}</Banner>}
      {(allConflicts ? overlaps : overlaps.slice(0, 2)).map((o) => (
        <Banner key={o.id + o.target} tone="amber">
          {t('detail.overlap', { target: targetName(o.target), name: o.name, when: f.range(o.start, o.end) })}{' '}
          <Link className="underline" to={`/downtimes/${o.id}`}>
            →
          </Link>
        </Banner>
      ))}

      {overlaps.length > 2 && <button className="text-sm text-accent-foreground" aria-expanded={allConflicts} onClick={() => setAllConflicts(!allConflicts)}>
        {allConflicts ? t('detail.fewer') : t('detail.moreItems', { n: overlaps.length - 2 })}
      </button>}

      {me && open && d.status !== 'postponed' && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-s-4 border-primary bg-accent/50 px-4 py-3">
          <p className="font-semibold">{t('detail.canGoAhead')}</p>
          <MyDecision p={me} />
        </div>
      )}

      <div className={cn('grid grid-cols-1 items-start gap-y-6 border-t pt-6', hasPeople && 'lg:grid-cols-[minmax(0,1fr)_36%] lg:grid-rows-[auto_1fr] lg:gap-x-10')}>
        {systems.length > 0 && (
          <section className="border-b pb-4">
            <h2 className="mb-2 font-bold">{t('detail.whatsAffected')}</h2>
            <DetailList items={systems} label={t('detail.servicesSearch')}
              searchText={a => [a.expand?.target?.name, f.severity(a.expand?.severity), a.note].join(' ')}>
              {visible => <ul className="divide-y">
              {visible.map(a => (
                <li key={a.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{a.expand?.target?.name}</p>
                    {a.note && <ExpandableText className="mt-1 text-muted-foreground" text={a.note} />}
                  </div>
                  <SeverityLabel className="mt-0.5 max-w-[42%] shrink-0" s={a.expand?.severity} />
                </li>
              ))}
              </ul>}
            </DetailList>
          </section>
        )}
        {hasPeople && (
          <aside className="min-w-0 space-y-6 max-lg:border-b max-lg:pb-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-s lg:ps-7">
            <Approvals d={d} />
            <Informed d={d} />
          </aside>
        )}
        <ActivityFeed key={d.id} d={d} />
      </div>

      {dlg === 'postpone' && <RescheduleDialog d={d} mode="postpone" open onOpenChange={(v) => !v && setDlg(null)} />}
      {dlg === 'cancel' && <CancelDialog d={d} open onOpenChange={(v) => !v && setDlg(null)} />}
    </article>
  )
}

function Banner({ tone, children }: { tone: 'red' | 'amber' | 'muted'; children: React.ReactNode }) {
  const cls = {
    red: 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200',
    amber: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
    muted: 'border-muted-foreground/40 text-muted-foreground',
  }[tone]
  return (
    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className={cn('flex items-start gap-3 border-s-2 px-3 py-2 text-sm', cls)}>
      {tone !== 'muted' && <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
      <div className="min-w-0 flex-1">{children}</div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ approvals */

function Approvals({ d }: { d: Downtime }) {
  const user = useUser()
  const admin = isAdmin(user)
  const { t, tn } = useI18n()
  const f = useFormat()
  const [rec, setRec] = useState<Participant | null>(null)
  const { run, busy } = useAction()
  const priority = (p: Participant) => p.state === 'rejected' ? 0 : p.state === 'approved' ? 2 : 1
  const aps = approvers(d).sort((a, b) => priority(a) - priority(b))
  const ok = aps.filter((p) => p.state === 'approved').length
  const waiting = aps.filter((p) => p.state === 'pending')
  const canAct = admin && !['draft', 'finished', 'cancelled', 'postponed'].includes(d.status)

  const send = async (ids?: string[]) => {
    await run(ids?.[0] ?? 'all', async () => {
      const r = await resend(d.id, ids)
      const message = tn('act.remindSent', r.sent)
      if (r.sent > 0) toast.success(message)
      else toast.info(message)
    })
  }

  const line = (p: Participant) => {
    if (p.state === 'pending' || !p.state) {
      if (d.status === 'draft') return ''
      return [p.last_emailed && t('p.emailed', { rel: f.relative(p.last_emailed) }), !p.expand?.user?.last_seen && t('p.neverSignedIn')].filter(Boolean).join(' · ')
    }
    const via = p.via === 'manual' ? t('pvia.manual', { name: p.expand?.recorded_by?.name ?? '' }) : p.via ? t(`pvia.${p.via}` as MessageKey) : ''
    return [t(`pstate.${p.state}` as MessageKey), via, p.decided_at && f.relative(p.decided_at)].filter(Boolean).join(' · ')
  }

  if (!aps.length) return null
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">
          {t('detail.approvals')} <span className="ms-1 text-sm font-medium text-muted-foreground tabular-nums">{ok}/{aps.length}</span>
        </h2>
        {canAct && waiting.length > 0 && (
          <Button size="sm" variant="ghost" className="text-accent-foreground" onClick={() => send()} disabled={!!busy}>
            {busy === 'all' ? <Loader2 className="animate-spin" /> : <Mail />} {t('act.remindAll')}
          </Button>
        )}
      </div>
      <DetailList items={aps} label={t('detail.approversSearch')}
        searchText={p => [personSearch(p), t(`pstate.${p.state || 'pending'}`), p.reason].join(' ')}>
        {visible => <div className="divide-y">
        {visible.map((p) => (
          <div key={p.id} className="flex items-center gap-2.5 py-3">
            <div className="relative shrink-0">
              <UserAvatar name={p.expand?.user?.name} />
              <span className="absolute -end-1 -bottom-1 rounded-full bg-background p-0.5 [&>svg]:size-3.5">
                {p.state === 'approved' && <Check className="text-success" />}
                {p.state === 'rejected' && <X className="text-destructive" />}
                {p.state === 'pending' && <Clock className="text-warning" />}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{p.expand?.user?.name}</p>
              <p className="mt-0.5 text-xs text-pretty text-muted-foreground">{line(p)}</p>
              {p.state === 'rejected' && p.reason && <ExpandableText className="mt-0.5 text-xs text-destructive" text={`“${p.reason}”`} />}
            </div>
            {canAct && p.state === 'pending' && (
              <span className="flex gap-1">
                <Button size="icon-sm" variant="ghost" title={t('act.sendAgain')} onClick={() => send([p.id])} disabled={!!busy}>
                  {busy === p.id ? <Loader2 className="animate-spin" /> : <Mail />}
                </Button>
                <Button size="icon-sm" variant="ghost" title={t('act.record')} onClick={() => setRec(p)}>
                  <Phone />
                </Button>
              </span>
            )}
          </div>
        ))}
        </div>}
      </DetailList>
      <RecordDialog p={rec} open={!!rec} onOpenChange={(v) => !v && setRec(null)} />
    </section>
  )
}

/* ------------------------------------------------------------------ informed (groups collapse) */

function personSearch(p: Participant) {
  return [p.expand?.user?.name, p.expand?.user?.email, p.group_name].join(' ')
}

function Informed({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const inf = participants(d).filter((p) => p.kind === 'inform')
  const groups = new Map<string, Participant[]>()
  const single: Participant[] = []
  if (inf.length <= 6) {
    for (const person of inf) {
      if (!person.group_name) single.push(person)
      else {
        const members = groups.get(person.group_name) ?? []
        members.push(person)
        groups.set(person.group_name, members)
      }
    }
  }

  if (!inf.length) return null
  return (
    <section>
      <h2 className="mb-3 font-bold">{t('detail.informed')} <span className="ms-1 text-sm font-medium text-muted-foreground">{inf.length}</span></h2>
      {inf.length > 6 ? (
        <DetailList items={inf} label={t('detail.peopleSearch')} searchText={personSearch} size={6}>
          {visible => <ul className="space-y-2">
            {visible.map(p => (
              <li key={p.id} className="flex items-center gap-2 text-sm">
                <UserAvatar name={p.expand?.user?.name} className="size-6" />
                <div className="min-w-0">
                  <bdi>{p.expand?.user?.name}</bdi>
                  {p.group_name && <p className="text-xs text-muted-foreground">{p.group_name}</p>}
                </div>
              </li>
            ))}
          </ul>}
        </DetailList>
      ) : (
      <>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {[...groups.entries()].map(([g, ps]) => (
          <button
            key={g}
            aria-expanded={openGroup === g}
            onClick={() => setOpenGroup(openGroup === g ? null : g)}
            className={cn('flex items-center gap-2 py-1 text-sm transition', openGroup === g && 'text-accent-foreground')}
          >
            <AvatarStack size={24} className="-space-x-2 rtl:space-x-reverse">
              {ps.slice(0, 3).map((p) => (
                <UserAvatar key={p.id} name={p.expand?.user?.name} className="size-6 ring-2 ring-card" />
              ))}
            </AvatarStack>
            <Users className="size-3.5 text-muted-foreground" />
            {t('detail.groupExpand', { group: g, n: ps.length })}
            <ChevronDown className={cn('size-3.5 transition', openGroup === g && 'rotate-180')} />
          </button>
        ))}
        {single.map((p) => (
          <span key={p.id} className="flex min-w-0 items-center gap-2 text-sm">
            <UserAvatar name={p.expand?.user?.name} className="size-6" />
            {p.expand?.user?.name}
          </span>
        ))}
      </div>
      <AnimatePresence>
        {openGroup && groups.get(openGroup) && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 border-s-2 ps-3 text-sm">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">{t('detail.asOfAdded')}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {groups.get(openGroup)!.map((p) => (
                  <span key={p.id}>{p.expand?.user?.name}</span>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ activity + comments */

const DOT: Record<string, string> = {
  approved: 'bg-green-500', approved_all: 'bg-green-500', declined: 'bg-red-500', attention: 'bg-red-500', decline_reason: 'bg-red-400',
  handoff: 'bg-pink-600', recorded: 'bg-violet-500', override: 'bg-violet-500', started: 'bg-violet-500', comment: 'bg-sky-500', cancelled: 'bg-stone-500',
}

function ActivityFeed({ d }: { d: Downtime }) {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const { data = [], isSuccess } = useActivity(d.id)
  const [limit, setLimit] = useState(10)
  const [handoff, setHandoff] = useState('')
  const saved = data.find(a => a.type === 'handoff')
  const [text, setText] = useState('')
  const { run, busy } = useAction()

  const saveHandoff = async () => {
    await run('handoff', async () => {
      await pb.send(`/api/downtimes/${d.id}/handoff`, { method: 'POST', body: { text: handoff.trim() } })
      celebrate('handoff', t('stamp.handoff'), d.name)
      await qc.invalidateQueries({ queryKey: ['activity', d.id] })
    })
  }

  const post = async () => {
    if (!text.trim() || !user) return
    await run('run', async () => {
      await pb.collection('activity').create({ downtime: d.id, type: 'comment', actor: user.id, text: text.trim() })
      setText('')
      qc.invalidateQueries({ queryKey: ['activity', d.id] })
    })
  }

  const describe = (a: Activity) => {
    const actor = a.expand?.actor?.name ?? t('ev.system')
    const subject = a.expand?.subject?.name ?? ''
    const data = (a.data ?? {}) as Record<string, unknown>
    if (a.type === 'edited' && Array.isArray(data.to)) return t('ev.editedTime', { actor, when: f.range(String(data.to[0]), String(data.to[1])) })
    if (a.type === 'rescheduled' && Array.isArray(data.to)) return t('ev.rescheduled', { actor, when: f.range(String(data.to[0]), String(data.to[1])) })
    if (a.type === 'recorded') return t('ev.recorded', { actor, subject, answer: t(data.decision === 'approved' ? 'pstate.approved' : 'pstate.rejected') })
    if (a.type === 'recorded_how') return t('ev.recorded_how', { how: t(`how.${String(data.how || 'other')}` as MessageKey) })
    const key = `ev.${a.type}` as MessageKey
    return t(key, { actor, subject })
  }

  return (
    <section>
      <h2 className="mb-3 font-bold">{t('detail.activity')}</h2>
      {isSuccess && d.status === 'finished' && (saved || isAdmin(user)) && (
        <div className="mb-5 space-y-2 border-s-2 border-primary ps-4">
          {saved ? (
            <div className="flex items-start gap-4">
              <MilestoneStamp kind="handoff" animate={false} />
              <div className="min-w-0">
                <h3 className="font-bold">{t('handoff.title')}</h3>
                <ExpandableText className="mt-1 text-sm" text={saved.text ?? ''} />
              </div>
            </div>
          ) : (
            <>
              <label className="font-bold" htmlFor="handoff">{t('handoff.title')}</label>
              <p className="text-sm text-muted-foreground">{t('handoff.hint')}</p>
              <Textarea id="handoff" maxLength={2000} value={handoff} onChange={e => setHandoff(e.target.value)} />
              <Button disabled={!!busy || !handoff.trim()} onClick={saveHandoff}>{t('handoff.save')}</Button>
            </>
          )}
        </div>
      )}
      <div className="mb-4 flex gap-2">
        <Input aria-label={t('detail.commentPh')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && post()} placeholder={t('detail.commentPh')} />
        <Button variant="outline" onClick={post} disabled={!!busy || !text.trim()}>
          {busy && <Loader2 className="animate-spin" />} {t('detail.post')}
        </Button>
      </div>
      <ol className="ms-1 border-s text-sm">
        <AnimatePresence initial={false}>
          {data.slice(0, limit).map((a) => (
            <motion.li key={a.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="relative pb-4 ps-5 last:pb-0">
              <span className={cn('absolute top-1.5 -start-[4.5px] size-2 rounded-full ring-4 ring-background', DOT[a.type] ?? 'bg-stone-400')} />
              <div className="min-w-0 flex-1">
                <p>
                  <span className={a.type === 'comment' ? 'font-semibold' : ''}>{describe(a)}</span>{' '}
                  <span className="ms-1 text-xs text-muted-foreground">{f.relative(a.created)}</span>
                </p>
                {a.type !== 'handoff' && a.text && <ExpandableText className={cn('mt-1', a.type === 'comment' ? 'leading-relaxed' : 'text-muted-foreground')} text={a.text} />}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      {limit < data.length && <Button variant="ghost" size="sm" onClick={() => setLimit(limit + 10)}>{t('detail.older')}</Button>}
    </section>
  )
}

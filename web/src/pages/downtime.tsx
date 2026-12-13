import { MilestoneStamp } from '@/components/milestone'
import { celebrate } from '@/lib/celebrate'
import { Textarea } from '@/components/ui/textarea'
import { useAction } from '@/lib/queries'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle, ArrowLeft, Check, ChevronDown, Clock, Copy, FileClock, Loader2, Mail, MoreHorizontal, Pencil, Phone, Send,
  Trash2, Users, X, XCircle,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from '@yusufceng1z/ding-react'
import { Chip, errorText, SectionCard, SeverityLabel, StatusBadge, UserAvatar } from '@/components/bits'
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
  return <Detail d={d} />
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
  const minutes = d.start && d.end ? (new Date(d.end).getTime() - new Date(d.start).getTime()) / 60000 : 0
  const targetIds = affected(d).map((a) => a.target)

  const { data: overlaps = [] } = useQuery({
    queryKey: ['overlaps', d.id, d.start, d.end, targetIds.join(',')],
    enabled: !!d.start && targetIds.length > 0 && !['cancelled', 'finished'].includes(d.status),
    queryFn: () => fetchOverlaps(targetIds, d.start, d.end, d.id),
  })
  const targetName = (id: string) => affected(d).find((a) => a.target === id)?.expand?.target?.name ?? ''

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
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4 rtl:rotate-180" /> {t('detail.back')}
      </Link>

      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight">{d.name}</h1>
            <StatusBadge d={d} />
          </div>
          <p className="mt-1 text-muted-foreground">
            {f.range(d.start, d.end, true)}
            {minutes > 0 && ` (${f.duration(minutes)})`}
            {d.expand?.creator && ` · ${t('detail.plannedBy', { name: d.expand.creator.name })}`}
            {d.start && new Date(d.start).getTime() > Date.now() && open && ` · ${t('dash.startsRel', { rel: f.relative(d.start) })}`}
          </p>
          {(d.expand?.tags?.length ?? 0) > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {d.expand!.tags!.map((tg) => (
                <Chip key={tg.id} className="bg-muted text-foreground">
                  {tg.name}
                </Chip>
              ))}
            </div>
          )}
        </div>
        {admin && (
          <div className="flex items-center gap-2">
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
                <Button variant="outline" className="rounded-full" aria-label={t('act.more')}>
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
      {overlaps.map((o) => (
        <Banner key={o.id + o.target} tone="amber">
          {t('detail.overlap', { target: targetName(o.target), name: o.name, when: f.range(o.start, o.end) })}{' '}
          <Link className="underline" to={`/downtimes/${o.id}`}>
            →
          </Link>
        </Banner>
      ))}

      {me && open && d.status !== 'postponed' && (
        <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-violet-200 bg-accent/60 px-6 py-5 dark:border-violet-900">
          <p className="flex-1 font-semibold">{t('detail.canGoAhead')}</p>
          <MyDecision p={me} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <SectionCard title={t('detail.whatsAffected')}>
            <ul className="divide-y">
              {affected(d).map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{a.expand?.target?.name}</p>
                    {a.note && <p className="text-sm text-muted-foreground">{a.note}</p>}
                  </div>
                  <SeverityLabel s={a.expand?.severity} />
                </li>
              ))}
            </ul>
          </SectionCard>
          <SectionCard title={t('detail.details')}>
            {d.description ? (
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{d.description}</p>
            ) : (
              <p className="text-sm text-muted-foreground">{t('detail.noDetails')}</p>
            )}
          </SectionCard>
          <ActivityCard d={d} />
        </div>
        <div className="min-w-0 space-y-6">
          <ApprovalsCard d={d} />
          <InformedCard d={d} />
        </div>
      </div>

      {dlg === 'postpone' && <RescheduleDialog d={d} mode="postpone" open onOpenChange={(v) => !v && setDlg(null)} />}
      {dlg === 'cancel' && <CancelDialog d={d} open onOpenChange={(v) => !v && setDlg(null)} />}
    </div>
  )
}

function Banner({ tone, children }: { tone: 'red' | 'amber' | 'muted'; children: React.ReactNode }) {
  const cls = {
    red: 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200',
    amber: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
    muted: 'border-dashed bg-muted/50 text-muted-foreground',
  }[tone]
  return (
    <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className={cn('flex items-start gap-3 rounded-2xl border p-4 text-sm', cls)}>
      {tone !== 'muted' && <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
      <div className="min-w-0 flex-1">{children}</div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ approvals */

function ApprovalsCard({ d }: { d: Downtime }) {
  const user = useUser()
  const admin = isAdmin(user)
  const { t, tn } = useI18n()
  const f = useFormat()
  const [rec, setRec] = useState<Participant | null>(null)
  const { run, busy } = useAction()
  const aps = approvers(d)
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

  return (
    <SectionCard
      title={
        <>
          {t('detail.approvals')} {aps.length > 0 && <span className="font-normal text-muted-foreground">{ok}/{aps.length}</span>}
        </>
      }
      action={
        canAct && waiting.length > 0 ? (
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => send()} disabled={!!busy}>
            {busy === 'all' ? <Loader2 className="animate-spin" /> : <Mail />} {t('act.remindAll')}
          </Button>
        ) : null
      }
    >
      {aps.length === 0 && <p className="text-sm text-muted-foreground">{t('detail.noApprovers')}</p>}
      <div className="space-y-1">
        {aps.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-muted/60">
            <UserAvatar name={p.expand?.user?.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{p.expand?.user?.name}</p>
              <p className="truncate text-xs text-muted-foreground">{line(p)}</p>
              {p.state === 'rejected' && p.reason && <p className="mt-0.5 text-xs text-destructive">“{p.reason}”</p>}
            </div>
            {p.state === 'approved' && <Check className="size-4 text-success" />}
            {p.state === 'rejected' && <X className="size-4 text-destructive" />}
            {p.state === 'pending' && <Clock className="size-4 text-warning" />}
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
      </div>
      <RecordDialog p={rec} open={!!rec} onOpenChange={(v) => !v && setRec(null)} />
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ informed (groups collapse) */

function InformedCard({ d }: { d: Downtime }) {
  const { t } = useI18n()
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const inf = participants(d).filter((p) => p.kind === 'inform')
  const groups = new Map<string, Participant[]>()
  const single: Participant[] = []
  inf.forEach((p) => (p.group_name ? groups.set(p.group_name, [...(groups.get(p.group_name) ?? []), p]) : single.push(p)))

  return (
    <SectionCard title={t('detail.informed')}>
      {inf.length === 0 && <p className="text-sm text-muted-foreground">{t('detail.noInformed')}</p>}
      <div className="flex flex-wrap gap-2">
        {[...groups.entries()].map(([g, ps]) => (
          <button
            key={g}
            onClick={() => setOpenGroup(openGroup === g ? null : g)}
            className={cn('flex items-center gap-2 rounded-full bg-muted py-1 ps-1 pe-3 text-sm transition', openGroup === g && 'ring-2 ring-ring')}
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
          <span key={p.id} className="flex items-center gap-2 rounded-full bg-muted py-1 ps-1 pe-3 text-sm">
            <UserAvatar name={p.expand?.user?.name} className="size-6" />
            {p.expand?.user?.name}
          </span>
        ))}
      </div>
      <AnimatePresence>
        {openGroup && groups.get(openGroup) && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 rounded-2xl bg-muted/60 p-3 text-sm">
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
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ activity + comments */

const DOT: Record<string, string> = {
  approved: 'bg-green-500', approved_all: 'bg-green-500', declined: 'bg-red-500', attention: 'bg-red-500', decline_reason: 'bg-red-400',
  handoff: 'bg-pink-600', recorded: 'bg-violet-500', override: 'bg-violet-500', started: 'bg-violet-500', comment: 'bg-sky-500', cancelled: 'bg-stone-500',
}

function ActivityCard({ d }: { d: Downtime }) {
  const user = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const { data = [], isSuccess } = useActivity(d.id)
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
    <SectionCard title={t('detail.activity')}>
      {isSuccess && d.status === 'finished' && (saved || isAdmin(user)) && (
        <div className="mb-5 space-y-3 rounded-2xl bg-accent/60 p-4">
          {saved ? (
            <div className="flex items-start gap-4">
              <MilestoneStamp kind="handoff" animate={false} />
              <div className="min-w-0">
                <h3 className="font-bold">{t('handoff.title')}</h3>
                <p className="mt-1 text-sm whitespace-pre-wrap wrap-anywhere">{saved.text}</p>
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
        <Input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && post()} placeholder={t('detail.commentPh')} />
        <Button variant="outline" onClick={post} disabled={!!busy || !text.trim()}>
          {busy && <Loader2 className="animate-spin" />} {t('detail.post')}
        </Button>
      </div>
      <ol className="space-y-3 text-sm">
        <AnimatePresence initial={false}>
          {data.map((a) => (
            <motion.li key={a.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex gap-3">
              <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', DOT[a.type] ?? 'bg-stone-400')} />
              <div className="min-w-0 flex-1">
                <p>
                  <span className={a.type === 'comment' ? 'font-semibold' : ''}>{describe(a)}</span>{' '}
                  <span className="text-muted-foreground">· {f.relative(a.created)}</span>
                </p>
                {a.type !== 'handoff' && a.text && <p className={cn('mt-1 whitespace-pre-wrap', a.type === 'comment' ? 'rounded-2xl bg-muted px-3 py-2' : 'text-muted-foreground')}>{a.text}</p>}
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </SectionCard>
  )
}

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Loader2, Mail, Plus, Sparkles, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { DateTimeField } from '@/components/date-time'
import {
  CatalogCombobox, ensureUsers, PeopleChips, PeopleSearch, personFromUser, TagPicker, type CatalogItem, type PickedPerson,
} from '@/components/pickers'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, participants, pb, type Downtime } from '@/lib/pb'
import { useAction, fetchGroupSuggestions, fetchOverlaps, useDowntime, useGroups, useSeverities, useTags, useTargets } from '@/lib/queries'
import { cn } from '@/lib/utils'

interface AffectedRow {
  key: string
  id?: string // existing downtime_affected id
  target: string // name
  severity: string // severity id
  note: string
}

let uidSeq = 0
// crypto.randomUUID only exists in secure contexts (HTTPS/localhost), not on plain http://<ip>
const uid = () => `r${Date.now().toString(36)}${(uidSeq++).toString(36)}`
const newRow = (severity = ''): AffectedRow => ({ key: uid(), target: '', severity, note: '' })

async function upsertByName(collection: 'targets' | 'tags', names: string[], known: CatalogItem[]) {
  const ids = new Map(known.map((k) => [k.name.toLowerCase(), k.id]))
  for (const name of names) {
    if (!name || ids.has(name.toLowerCase())) continue
    const rec = await pb.collection(collection).create({ name })
    ids.set(name.toLowerCase(), rec.id)
  }
  return ids
}

function nextEvening() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(20, 0, 0, 0)
  return d
}

export default function DowntimeFormPage() {
  const { id } = useParams()
  const [search] = useSearchParams()
  const copyId = search.get('copy') ?? undefined
  const sourceId = id ?? copyId
  const { data: existing, isPending } = useDowntime(sourceId)
  const { data: severities, isPending: sevPending } = useSeverities()
  if ((sourceId && isPending) || sevPending) return <div className="flex justify-center py-24"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>
  const list = severities ?? []
  const defaultSeverity = list.find((s) => s.order === 30)?.id ?? list[0]?.id ?? ''
  // key: a fresh form (fresh initial state) per edited/copied downtime
  return <DowntimeForm key={`${id ?? ''}|${copyId ?? ''}`} id={id} copyId={copyId} existing={sourceId ? existing : undefined} defaultSeverity={defaultSeverity} />
}

function initialRows(existing: Downtime | undefined, copyId: string | undefined, defaultSeverity: string): AffectedRow[] {
  const aff = existing ? affected(existing) : []
  return aff.length
    ? aff.map((a) => ({ key: a.id, id: copyId ? undefined : a.id, target: a.expand?.target?.name ?? '', severity: a.severity, note: a.note ?? '' }))
    : [newRow(defaultSeverity)]
}

function pickPeople(existing: Downtime | undefined, kind: 'approve' | 'inform'): PickedPerson[] {
  if (!existing) return []
  return participants(existing)
    .filter((p) => p.kind === kind && p.expand?.user)
    .map((p) => personFromUser(p.expand!.user!, p.group_name || undefined))
}

function DowntimeForm({ id, copyId, existing, defaultSeverity }: { id?: string; copyId?: string; existing?: Downtime; defaultSeverity: string }) {
  const editing = !!id
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { t, tn } = useI18n()
  const f = useFormat()

  const { data: targets = [] } = useTargets()
  const { data: tags = [] } = useTags()
  const { data: severities = [] } = useSeverities()
  const { data: groups = [] } = useGroups()

  const [name, setName] = useState(existing?.name ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [start, setStart] = useState<Date | null>(() => (existing ? (existing.start ? new Date(existing.start) : null) : nextEvening()))
  const [end, setEnd] = useState<Date | null>(() =>
    existing ? (existing.end ? new Date(existing.end) : null) : new Date(nextEvening().getTime() + 2 * 3600_000),
  )
  const [rows, setRows] = useState<AffectedRow[]>(() => initialRows(existing, copyId, defaultSeverity))
  const [tagNames, setTagNames] = useState<string[]>(() => existing?.expand?.tags?.map((tg) => tg.name) ?? [])
  const [approvers, setApprovers] = useState<PickedPerson[]>(() => pickPeople(existing, 'approve'))
  const [informed, setInformed] = useState<PickedPerson[]>(() => pickPeople(existing, 'inform'))
  const { run, busy: saving } = useAction()

  const updateRow = (key: string, patch: Partial<AffectedRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  // Known target ids for suggestions and overlap checks.
  const targetIds = useMemo(() => {
    const byName = new Map(targets.map((x) => [x.name.toLowerCase(), x.id]))
    return rows.map((r) => byName.get(r.target.trim().toLowerCase())).filter(Boolean) as string[]
  }, [rows, targets])
  const tKey = targetIds.join(',')

  const { data: suggestions = [] } = useQuery({
    queryKey: ['suggest', tKey],
    enabled: targetIds.length > 0,
    queryFn: () => fetchGroupSuggestions(targetIds),
  })
  const startIso = start?.toISOString() ?? ''
  const endIso = end?.toISOString() ?? ''
  const { data: overlaps = [] } = useQuery({
    queryKey: ['overlaps', 'form', tKey, startIso, endIso, id ?? ''],
    enabled: targetIds.length > 0 && !!start && !!end && end > start,
    queryFn: () => fetchOverlaps(targetIds, startIso, endIso, id ?? ''),
  })

  // Someone in both lists only approves.
  const approverEmails = new Set(approvers.map((p) => p.email))
  const informedOnly = informed.filter((p) => !approverEmails.has(p.email))
  const taken = new Set([...approverEmails, ...informedOnly.map((p) => p.email)])

  const addTo = (list: 'approve' | 'inform', people: PickedPerson[]) => {
    const set = list === 'approve' ? setApprovers : setInformed
    set((cur) => {
      const seen = new Set(cur.map((p) => p.email))
      return [...cur, ...people.filter((p) => !seen.has(p.email))]
    })
  }

  const visibleSuggestions = suggestions.filter((s) => {
    const g = groups.find((x) => x.id === s.groupId)
    if (!g) return false
    const list = s.kind === 'approve' ? approvers : informed
    return !(g.expand?.members ?? []).every((m) => list.some((p) => p.email === m.email))
  })

  const minutes = start && end ? Math.round((end.getTime() - start.getTime()) / 60000) : 0
  const quick = (m: number | 'night') => {
    if (!start) return
    if (m === 'night') {
      const s = new Date(start)
      s.setHours(22, 0, 0, 0)
      const e = new Date(s)
      e.setDate(e.getDate() + 1)
      e.setHours(6, 0, 0, 0)
      setStart(s)
      setEnd(e)
    } else setEnd(new Date(start.getTime() + m * 60000))
  }

  async function save(asDraft: boolean, e?: FormEvent) {
    e?.preventDefault()
    if (!name.trim()) return toast.error(t('form.needName'))
    if (!start || !end || end <= start) return toast.error(t('form.needTimes'))
    const filled = rows.filter((r) => r.target.trim())
    if (filled.some((r) => !r.severity)) return toast.error(t('form.needSeverity'))
    await run(asDraft ? 'draft' : 'send', async () => {
      const [tIds, tagIds, userIds] = await Promise.all([
        upsertByName('targets', filled.map((r) => r.target.trim()), targets),
        upsertByName('tags', tagNames, tags),
        ensureUsers([...approvers, ...informedOnly]),
      ])
      const body = {
        name: name.trim(),
        description,
        start: start.toISOString(),
        end: end.toISOString(),
        tags: tagNames.map((n) => tagIds.get(n.toLowerCase())).filter(Boolean),
      }
      // New downtimes start as drafts so everything is in place before the first emails go out.
      const d = editing
        ? await pb.collection('downtimes').update<Downtime>(id!, body)
        : await pb.collection('downtimes').create<Downtime>({ ...body, status: 'draft' })

      const oldAff = editing ? affected(existing!) : []
      const keep = new Set(filled.map((r) => r.id).filter(Boolean))
      await Promise.all(oldAff.filter((a) => !keep.has(a.id)).map((a) => pb.collection('downtime_affected').delete(a.id)))
      for (const r of filled) {
        const data = { downtime: d.id, target: tIds.get(r.target.trim().toLowerCase()), severity: r.severity, note: r.note }
        if (r.id) await pb.collection('downtime_affected').update(r.id, data)
        else await pb.collection('downtime_affected').create(data)
      }

      // Participants: one row per person. A kind change is remove + add, so the right email goes out.
      const oldParts = editing ? participants(existing!) : []
      const wanted = new Map<string, { kind: 'approve' | 'inform'; group?: string }>()
      informedOnly.forEach((p) => wanted.set(userIds.get(p.email)!, { kind: 'inform', group: p.group }))
      approvers.forEach((p) => wanted.set(userIds.get(p.email)!, { kind: 'approve', group: p.group }))
      for (const p of oldParts) {
        const w = wanted.get(p.user)
        if (w && w.kind === p.kind) {
          wanted.delete(p.user)
          continue
        }
        await pb.collection('downtime_participants').delete(p.id)
      }
      for (const [user, w] of wanted) {
        await pb.collection('downtime_participants').create({ downtime: d.id, user, kind: w.kind, group_name: w.group ?? '' })
      }

      if (isDraft && !asDraft) await pb.collection('downtimes').update(d.id, { status: 'pending' })

      await qc.invalidateQueries()
      toast.success(editing ? t('common.saved') : asDraft ? t('form.drafted') : t('form.created'))
      navigate(`/downtimes/${d.id}`)
    })
  }

  const fresh = [...approvers, ...informedOnly].filter((p) => !p.userId).length
  const total = approvers.length + informedOnly.length
  const isDraft = !editing || existing?.status === 'draft'
  const targetName = (tid: string) => targets.find((x) => x.id === tid)?.name ?? ''

  return (
    <form onSubmit={(e) => save(false, e)} className="mx-auto max-w-3xl space-y-6">
      <Link to={editing ? `/downtimes/${id}` : '/'} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4 rtl:rotate-180" /> {t('common.back')}
      </Link>
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{t(editing ? 'form.editTitle' : copyId ? 'form.copyTitle' : 'form.newTitle')}</h1>
        <p className="mt-1 text-muted-foreground">{t('form.subtitle')}</p>
      </div>

      {/* 1. what and when */}
      <section className="space-y-4 rounded-3xl border bg-card p-6">
        <h2 className="font-bold">{t('form.s1')}</h2>
        <div className="space-y-2">
          <Label htmlFor="name">{t('form.name')}</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('form.namePh')} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>{t('form.starts')}</Label>
            <DateTimeField
              value={start}
              onChange={(s) => {
                const len = start && end ? end.getTime() - start.getTime() : 2 * 3600_000
                setStart(s)
                setEnd(new Date(s.getTime() + Math.max(len, 15 * 60000)))
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('form.ends')}</Label>
            <DateTimeField value={end} onChange={setEnd} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">{t('form.quick')}</span>
          {[30, 60, 120, 240].map((m) => (
            <button key={m} type="button" onClick={() => quick(m)} className={cn('rounded-full px-3 py-1 font-semibold transition', minutes === m ? 'bg-accent text-accent-foreground' : 'bg-muted hover:bg-secondary')}>
              {f.duration(m)}
            </button>
          ))}
          <button type="button" onClick={() => quick('night')} className="rounded-full bg-muted px-3 py-1 font-semibold hover:bg-secondary">
            {t('form.allNight')}
          </button>
          {minutes > 0 && <span className="ms-auto text-sm text-muted-foreground">{t('form.length', { len: f.duration(minutes) })}</span>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="desc">
            {t('form.details')} <span className="font-normal text-muted-foreground">{t('common.optional')}</span>
          </Label>
          <Textarea id="desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('form.detailsPh')} />
        </div>
        <div className="space-y-2">
          <Label>{t('form.tags')}</Label>
          <TagPicker items={tags} value={tagNames} onChange={setTagNames} />
        </div>
      </section>

      {/* 2. affected */}
      <section className="space-y-3 rounded-3xl border bg-card p-6">
        <h2 className="font-bold">{t('form.s2')}</h2>
        <p className="-mt-2 text-sm text-muted-foreground">{t('form.affectedHint')}</p>
        <AnimatePresence initial={false}>
          {rows.map((r) => (
            <motion.div key={r.key} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="space-y-2 rounded-2xl bg-muted/60 p-3">
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px_36px]">
                  <CatalogCombobox items={targets} value={r.target} onChange={(v) => updateRow(r.key, { target: v })} placeholder={t('form.systemPh')} />
                  <Select value={r.severity} onValueChange={(v) => updateRow(r.key, { severity: v })}>
                    <SelectTrigger className="w-full bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {severities.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          <span className="size-2 rounded-full" style={{ background: s.color }} />
                          {f.severity(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="ghost" size="icon" aria-label={t('common.remove')} disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                    <Trash2 />
                  </Button>
                </div>
                <Input className="bg-card" value={r.note} onChange={(e) => updateRow(r.key, { note: e.target.value })} placeholder={t('form.notePh')} />
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" className="rounded-full" onClick={() => setRows((rs) => [...rs, newRow(defaultSeverity)])}>
            <Plus /> {t('form.addAnother')}
          </Button>
          <span className="text-xs text-muted-foreground">{t('form.severityHint')}</span>
        </div>
        <AnimatePresence>
          {overlaps.map((o) => (
            <motion.div key={o.id + o.target} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{t('form.overlap', { target: targetName(o.target), name: o.name, when: f.range(o.start, o.end) })}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </section>

      {/* 3. people */}
      <section className="space-y-5 rounded-3xl border bg-card p-6">
        <h2 className="font-bold">{t('form.s3')}</h2>
        <p className="-mt-3 text-sm text-muted-foreground">{t('form.peopleHint')}</p>
        <AnimatePresence>
          {visibleSuggestions.length > 0 && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent/60 p-3 text-sm">
              <Sparkles className="size-4 text-primary" />
              <span>{t('form.suggest', { systems: rows.map((r) => r.target).filter(Boolean).join(', ') })}</span>
              {visibleSuggestions.map((s) => {
                const g = groups.find((x) => x.id === s.groupId)!
                return (
                  <button
                    key={s.groupId + s.kind}
                    type="button"
                    className="rounded-full bg-card px-3 py-1 font-medium shadow-sm transition hover:shadow"
                    onClick={() => addTo(s.kind, (g.expand?.members ?? []).map((u) => personFromUser(u, g.name)))}
                  >
                    + {g.name} <span className="text-muted-foreground">· {t(s.kind === 'approve' ? 'form.suggestApprove' : 'form.suggestInform')}</span>
                  </button>
                )
              })}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="space-y-2">
          <Label>{t('form.approvers')}</Label>
          <div className="flex flex-wrap items-center gap-1.5">
            <PeopleChips value={approvers} onChange={setApprovers} />
            <PeopleSearch label={t('form.addPerson')} taken={taken} onPick={(p) => addTo('approve', p)} />
          </div>
        </div>
        <div className="space-y-2">
          <Label>{t('form.informed')}</Label>
          <div className="flex flex-wrap items-center gap-1.5">
            <PeopleChips value={informedOnly} onChange={(v) => setInformed([...v, ...informed.filter((p) => approverEmails.has(p.email))])} />
            <PeopleSearch label={t('form.addPerson')} taken={taken} onPick={(p) => addTo('inform', p)} />
          </div>
          {informed.length !== informedOnly.length && <p className="text-xs text-muted-foreground">{t('form.bothLists')}</p>}
        </div>
      </section>

      <div className="flex items-center gap-3 rounded-3xl border bg-card p-5 text-sm">
        <Mail className="size-5 shrink-0 text-primary" />
        <p className="flex-1">
          {editing && existing?.status !== 'draft'
            ? t('form.summaryEdit')
            : total === 0
              ? t('form.summaryNone')
              : t('form.summary', { total: tn('common.people', total), approve: approvers.length, fresh, inform: informedOnly.length })}
        </p>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        {isDraft && (
          <Button type="button" variant="ghost" className="rounded-full" disabled={!!saving} onClick={() => save(true)}>
            {saving === 'draft' && <Loader2 className="animate-spin" />} {t('form.saveDraft')}
          </Button>
        )}
        <Button type="submit" size="lg" className="rounded-full px-6" disabled={!!saving}>
          {saving === 'send' && <Loader2 className="animate-spin" />} {editing && existing?.status !== 'draft' ? t('form.submitEdit') : t('form.submit')}
        </Button>
      </div>
    </form>
  )
}

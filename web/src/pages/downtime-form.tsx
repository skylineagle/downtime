<<<<<<< Updated upstream
=======
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Av, LoadError, Num, SevDot, Skel } from '@/components/bits'
import { Facts, GroupedPeople, InformedChips, Prose, SystemsList, WhenLine } from '@/components/downtime-view'
import {
  ensureUsers, PeopleChips, PeopleSheet, personFromUser, SystemCombo, TagInput, type CatalogItem, type PickedPerson,
} from '@/components/pickers'
import { useUser } from '@/lib/auth'
>>>>>>> Stashed changes
import { celebrate } from '@/lib/celebrate'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Loader2, Mail, Plus, Sparkles, Trash2, Undo2, UserRoundPen } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from '@yusufceng1z/ding-react'
import { UserAvatar } from '@/components/bits'
import { DateTimeField } from '@/components/date-time'
import {
  CatalogCombobox, ensureUsers, PeopleChips, PeopleSearch, personFromUser, TagPicker, type CatalogItem, type PickedPerson,
} from '@/components/pickers'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, participants, pb, type Downtime } from '@/lib/pb'
import { useAction, fetchGroupSuggestions, fetchOverlaps, useDowntime, useGroups, useSeverities, useTags, useTargets } from '@/lib/queries'
import { cn, normalizeEmail } from '@/lib/utils'

interface AffectedRow {
  key: string
  id?: string // existing downtime_affected id
  target: string // name
  severity: string // severity id
  note: string
}

const focusSteps = ['focus.details', 'focus.schedule', 'focus.impact', 'focus.people'] as const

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

function initialContact(existing: Downtime | undefined, me: ReturnType<typeof useUser>): PickedPerson | null {
  const u = existing ? existing.expand?.contact ?? existing.expand?.creator : me
  return u ? personFromUser(u) : null
}

const ROLLBACK_CHOICES = [15, 30, 60, 120]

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
  const me = useUser()
  const [purpose, setPurpose] = useState(existing?.purpose ?? '')
  const [meaning, setMeaning] = useState(existing?.meaning ?? '')
<<<<<<< Updated upstream
  const [rollback, setRollback] = useState(existing?.rollback_minutes ?? 0)
  const [contact, setContact] = useState<PickedPerson | null>(() => initialContact(existing, me))
  const [start, setStart] = useState<Date | null>(() => (existing ? (existing.start ? new Date(existing.start) : null) : nextEvening()))
  const [end, setEnd] = useState<Date | null>(() =>
    existing ? (existing.end ? new Date(existing.end) : null) : new Date(nextEvening().getTime() + 2 * 3600_000),
  )
=======
  const [reserve, setReserve] = useState(String(existing?.rollback_minutes ?? 0))
  const [contact, setContact] = useState<PickedPerson | null>(() => {
    const u = existing ? existing.expand?.contact ?? existing.expand?.creator : me
    return u ? personFromUser(u) : null
  })
  const [initialStart] = useState<Date>(() => {
    if (existing?.start && !copyId) return new Date(existing.start)
    const s = nextEvening()
    if (existing?.start) s.setHours(new Date(existing.start).getHours(), new Date(existing.start).getMinutes())
    return s
  })
  const [day, setDay] = useState(() => f.date(initialStart, 'yyyy-MM-dd'))
  const [time, setTime] = useState(() => f.hm(initialStart))
  const [duration, setDuration] = useState(() => {
    if (!existing?.start || !existing.end) return '120'
    return String(Math.round((Date.parse(existing.end) - Date.parse(existing.start)) / 60000))
  })
  const minutes = Number(duration)
  const rollback = Number(reserve)
  const localStart = new Date(`${day}T${time}`)
  // A local time in a daylight-saving gap is silently shifted forward by Date.
  const timesTyped = Number.isFinite(localStart.getTime()) && f.hm(localStart) === time && f.date(localStart, 'yyyy-MM-dd') === day
  // Keep the original instant on unrelated edits, including repeated times when DST ends.
  const sameStart = day === f.date(initialStart, 'yyyy-MM-dd') && time === f.hm(initialStart)
  const start = timesTyped && !sameStart ? localStart : initialStart
  const finish = new Date(start.getTime() + minutes * 60000)
  const validLength = Number.isInteger(minutes) && minutes > 0 && Number.isFinite(finish.getTime()) && finish.getFullYear() <= 9999
  const originalEnd = existing?.end && !copyId && sameStart ? new Date(existing.end) : null
  const keepEnd = originalEnd && Math.round((originalEnd.getTime() - start.getTime()) / 60000) === minutes
  const end = keepEnd ? originalEnd : validLength ? finish : start
  const validReserve = reserve !== '' && Number.isInteger(rollback) && rollback >= 0
>>>>>>> Stashed changes
  const [rows, setRows] = useState<AffectedRow[]>(() => initialRows(existing, copyId, defaultSeverity))
  const [tagNames, setTagNames] = useState<string[]>(() => existing?.expand?.tags?.map((tg) => tg.name) ?? [])
  const [approvers, setApprovers] = useState<PickedPerson[]>(() => pickPeople(existing, 'approve'))
  const [informed, setInformed] = useState<PickedPerson[]>(() => pickPeople(existing, 'inform'))
  const { run, busy: saving } = useAction()
  const [step, setStep] = useState(0)
  const [checked, setChecked] = useState<number[]>([])
  const [missing, setMissing] = useState({ start: false, end: false })
  const form = useRef<HTMLFormElement>(null)
  const previousStep = useRef(step)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (previousStep.current !== step) stepHeading.current?.focus({ preventScroll: true })
    previousStep.current = step
  }, [step])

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
  const approverEmails = new Set(approvers.map((p) => normalizeEmail(p.email)))
  const informedOnly = informed.filter((p) => !approverEmails.has(normalizeEmail(p.email)))
  const taken = new Set([...approverEmails, ...informedOnly.map((p) => normalizeEmail(p.email))])

  const addTo = (list: 'approve' | 'inform', people: PickedPerson[]) => {
    const set = list === 'approve' ? setApprovers : setInformed
    set((cur) => {
      const byEmail = new Map(cur.map((p) => [normalizeEmail(p.email), p]))
      for (const person of people) {
        const key = normalizeEmail(person.email)
        if (!byEmail.has(key)) byEmail.set(key, person)
      }
      return [...byEmail.values()]
    })
  }

<<<<<<< Updated upstream
  const visibleSuggestions = suggestions.filter((s) => {
    const g = groups.find((x) => x.id === s.groupId)
    if (!g) return false
    const list = s.kind === 'approve' ? approvers : informed
    return !(g.expand?.members ?? []).every((m) => list.some((p) => normalizeEmail(p.email) === normalizeEmail(m.email)))
  })

  const minutes = start && end ? Math.round((end.getTime() - start.getTime()) / 60000) : 0
  const quick = (m: number | 'night') => {
    if (!start) return
    setMissing({ start: false, end: false })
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

=======
>>>>>>> Stashed changes
  const filled = rows.filter((r) => r.target.trim())
  const nameError = !name.trim() ? 'form.needName' : undefined
  const scheduleError = !start || !end || missing.start || missing.end
    ? 'form.missingTimes' : end <= start ? 'form.needTimes' : undefined
  const needsTarget = (row: AffectedRow) => !!row.note.trim() && !row.target.trim()
<<<<<<< Updated upstream
  const impactError = rows.some(needsTarget) ? 'form.needTarget'
    : filled.some((r) => !r.severity) ? 'form.needSeverity' : undefined
  const errors = [nameError, scheduleError, impactError]
  const invalid = (index: number) => checked.includes(index) && !!errors[index]
=======
  const errors = {
    name: !name.trim() ? t('form.needName') : '',
    times: !timesTyped ? t('form.enterStart') : !validLength ? t('form.enterLength') : !validReserve ? t('form.enterReserve') : '',
    systems: rows.some(needsTarget) ? t('form.needTarget') : filled.some((r) => !r.severity) ? t('form.needSeverity') : '',
  }
  const isDraft = !editing || existing?.status === 'draft'
>>>>>>> Stashed changes

  function showError(index: number) {
    setChecked((previous) => previous.includes(index) ? previous : [...previous, index])
    if (!editing) setStep(index)
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  }

  function advance() {
    if (errors[step]) return showError(step)
    setStep(step + 1)
  }

  async function save(asDraft: boolean) {
    if (nameError) return showError(0)
    if (scheduleError || !start || !end) return showError(1)
    if (impactError) return showError(2)
    // Keep fast saves quiet. For slower operations show completed stages, not a timer.
    let progress = 0
    let notification: ReturnType<typeof toast.loading> | undefined
    const delay = window.setTimeout(() => {
      notification = toast.loading(t('form.saving'), { description: name.trim(), progress })
    }, 450)
    const report = (stage: number) => {
      progress = stage / 5
      if (notification !== undefined) toast.update(notification, { progress })
    }
    const saved = await run(asDraft ? 'draft' : 'send', async () => {
      const [tIds, tagIds, userIds] = await Promise.all([
        upsertByName('targets', filled.map((r) => r.target.trim()), targets),
        upsertByName('tags', tagNames, tags),
        ensureUsers([...approvers, ...informedOnly, ...(contact ? [contact] : [])]),
      ])
      report(1)
      const body = {
        name: name.trim(),
        purpose,
        meaning,
        rollback_minutes: rollback,
        contact: contact ? userIds.get(contact.email) ?? '' : '',
        start: start.toISOString(),
        end: end.toISOString(),
        tags: tagNames.map((n) => tagIds.get(n.toLowerCase())).filter(Boolean),
      }
      // New downtimes start as drafts so everything is in place before the first emails go out.
      const d = editing
        ? await pb.collection('downtimes').update<Downtime>(id!, body)
        : await pb.collection('downtimes').create<Downtime>({ ...body, status: 'draft' })

      report(2)
      const oldAff = editing ? affected(existing!) : []
      const keep = new Set(filled.map((r) => r.id).filter(Boolean))
      await Promise.all(oldAff.filter((a) => !keep.has(a.id)).map((a) => pb.collection('downtime_affected').delete(a.id)))
      for (const r of filled) {
        const data = { downtime: d.id, target: tIds.get(r.target.trim().toLowerCase()), severity: r.severity, note: r.note }
        if (r.id) await pb.collection('downtime_affected').update(r.id, data)
        else await pb.collection('downtime_affected').create(data)
      }

      report(3)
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

      report(4)
      if (isDraft && !asDraft) await pb.collection('downtimes').update(d.id, { status: 'pending' })

      await qc.invalidateQueries()
      navigate(`/downtimes/${d.id}`)
    })
    window.clearTimeout(delay)
    if (notification !== undefined) toast.dismiss(notification)
    if (!saved) return
    if (isDraft && !asDraft) celebrate('plan', t('stamp.plan'), name.trim())
    else toast.success(editing ? t('common.saved') : t('form.drafted'))
  }

  const fresh = [...approvers, ...informedOnly].filter((p) => !p.userId).length
  const total = approvers.length + informedOnly.length
<<<<<<< Updated upstream
  const isDraft = !editing || existing?.status === 'draft'
  const targetName = (tid: string) => targets.find((x) => x.id === tid)?.name ?? ''
=======
  const triedOn = (s: Step) => tried.has(s)
  const err = (k: keyof typeof errors, s: Step, idAttr: string) => triedOn(s) && errors[k] ? <p className="ferr" id={idAttr} role="alert">{errors[k]}</p> : null
  const title = t(editing ? 'form.editTitle' : copyId ? 'form.copyTitle' : 'form.newTitle')
  const back = editing ? `/downtimes/${id}` : copyId ? `/downtimes/${copyId}` : '/'
  const scheduleTime = (date: Date) => f.date(date, 'd MMM, HH:mm')
  const rbBy = scheduleTime(new Date(end.getTime() - (rollback <= minutes && validReserve ? rollback : 0) * 60000))
  const scheduleField = (label: string, invalid: boolean) => ({
    'aria-label': label,
    'aria-invalid': invalid,
    'aria-describedby': invalid ? 'time-error' : undefined,
    dir: 'ltr',
  })
  const nameBad = triedOn(0) && !!errors.name
  const timesBad = !!errors.times
  const peopleLine = editing && existing?.status !== 'draft' ? t('form.summaryEdit')
    : total === 0 ? t('form.summaryNone')
      : t('form.summary', { total: tn('common.people', total), approve: approvers.length, fresh, inform: informedOnly.length })
  // Editing: saving is always one click away. Planning: the actions come with the last step.
  const showFoot = editing || current === null || current === 3
  const sevOf = (sid: string) => severities.find((s) => s.id === sid)
>>>>>>> Stashed changes

  function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!editing && step < focusSteps.length - 1) advance()
    else void save(false)
  }

  function heading(index: number, editLabel: 'focus.schedule' | 'form.s1' | 'form.s2' | 'form.s3') {
    return (
      <h2 ref={editing ? undefined : stepHeading} tabIndex={editing ? undefined : -1} className={cn('font-bold', !editing && 'scroll-mt-24 text-xl')}>
        {t(editing ? editLabel : focusSteps[index])}
      </h2>
    )
  }

  const details = (
    <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-6">
      {heading(0, 'form.s1')}
      <div className="space-y-2">
        <Label htmlFor="name">{t('form.name')}</Label>
        <Input id="name" aria-invalid={invalid(0)} aria-describedby={invalid(0) ? 'name-error' : undefined} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('form.namePh')} required />
        {invalid(0) && <p id="name-error" role="alert" className="text-sm text-destructive">{t('form.needName')}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      <div className="space-y-2">
        <Label htmlFor="purpose">
          {t('form.purpose')} <span className="font-normal text-muted-foreground">{t('common.optional')}</span>
        </Label>
        <Textarea id="purpose" rows={2} className="min-h-20 sm:min-h-28" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={t('form.purposePh')} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="meaning">
          {t('form.meaning')} <span className="font-normal text-muted-foreground">{t('common.optional')}</span>
        </Label>
        <Textarea id="meaning" rows={2} className="min-h-20 sm:min-h-28" value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder={t('form.meaningPh')} />
      </div>
      </div>
      <div className="space-y-2">
        <Label>{t('form.tags')}</Label>
        <TagPicker items={tags} value={tagNames} onChange={setTagNames} />
      </div>
    </section>
  )

<<<<<<< Updated upstream
  const schedule = (
    <section className="space-y-4 rounded-3xl border bg-card p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        {heading(1, 'focus.schedule')}
        <span className="text-xs text-muted-foreground">{Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')}</span>
      </div>
      <div className="schedule-fields grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
        <div className="min-w-0 space-y-2 rounded-2xl bg-muted/60 p-3">
          <Label className="font-bold" htmlFor="starts">{t('form.starts')}</Label>
          <DateTimeField
            id="starts" label={t('form.starts')} empty={missing.start}
            onClear={() => setMissing({ ...missing, start: true })}
            invalid={invalid(1) && (!start || missing.start)}
            value={start}
            onChange={(s) => {
              setMissing({ start: false, end: false })
              const len = start && end ? end.getTime() - start.getTime() : 2 * 3600_000
              setStart(s)
              setEnd(new Date(s.getTime() + Math.max(len, 15 * 60000)))
            }}
          />
        </div>
        <ArrowRight aria-hidden className="size-6 justify-self-center rotate-90 text-primary sm:rotate-0 sm:rtl:rotate-180" />
        <div className="min-w-0 space-y-2 rounded-2xl bg-muted/60 p-3">
          <Label className="font-bold" htmlFor="ends">{t('form.ends')}</Label>
          <DateTimeField id="ends" label={t('form.ends')} empty={missing.end}
            onClear={() => setMissing({ ...missing, end: true })}
            invalid={invalid(1) && (!end || missing.end || scheduleError === 'form.needTimes')}
            value={end} onChange={(date) => { setMissing({ ...missing, end: false }); setEnd(date) }} />
        </div>
      </div>
      <div className="duration-options flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold">{t('form.quick')}</span>
        {!scheduleError && minutes > 0 && <span aria-live="polite" className="ms-auto text-sm font-bold text-accent-foreground">{t('form.length', { len: f.duration(minutes) })}</span>}
        <div className="flex w-full flex-wrap gap-2">
          {([30, 60, 120, 240, 'night'] as const).map(m => {
            const selected = !scheduleError && (m === 'night'
              ? start?.getHours() === 22 && start.getMinutes() === 0 && end?.getHours() === 6 && end.getMinutes() === 0 && minutes < 1440
              : minutes === m)
            return (
              <button key={m} type="button" aria-pressed={selected} onClick={() => quick(m)}
                className="inline-flex min-h-10 items-center justify-center gap-1 rounded-full bg-muted px-3 font-semibold transition-colors hover:bg-secondary aria-pressed:bg-foreground aria-pressed:text-background">
                {selected && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
                {m === 'night' ? t('form.allNight') : f.duration(m)}
              </button>
            )
          })}
        </div>
      </div>
      {invalid(1) && scheduleError && <p role="alert" id="time-error" className="text-sm text-destructive">{t(scheduleError)}</p>}
      <div className="space-y-2 border-t pt-3 max-sm:border-t-0 max-sm:pt-0">
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="rollback" className="gap-2"><Undo2 className="size-4 text-primary" /> {t('form.rollback')}</Label>
          <span id="rollback-hint" className="text-xs text-muted-foreground max-sm:sr-only">{t('form.rollbackHint')}</span>
          <span aria-hidden className="basis-full max-sm:hidden" />
          <div role="group" aria-label={t('form.rollback')} className="contents text-xs max-sm:hidden [&>button]:max-sm:hidden">
            {[0, ...ROLLBACK_CHOICES].map((m) => (
              <button key={m} type="button" aria-label={m ? t('detail.rollback', { len: f.duration(m) }) : undefined} aria-pressed={rollback === m} onClick={() => setRollback(m)} className={cn('rounded-full px-3 py-2 text-xs font-semibold transition', rollback === m ? 'bg-accent text-accent-foreground' : 'bg-muted hover:bg-secondary')}>
                {m ? f.duration(m) : t('form.rollbackNone')}
              </button>
=======
  const editSchedule = (
    <div className="schedule-sentence">
      <p>
        <span>{t('form.onDay')} <input id="starts" type="date" value={day} max="9999-12-31"
          {...scheduleField(t('form.startDate'), !day)} onChange={(e) => setDay(e.target.value)} /></span>{' '}
        <span>{t('form.atTime')} <input id="start-time" type="time" value={time}
          {...scheduleField(t('form.startTime'), !time || (!!day && !timesTyped))} onChange={(e) => setTime(e.target.value)} /></span>
        {t('form.scheduleFor')}{' '}
        <span><input id="duration" type="number" min={1} inputMode="numeric" value={duration}
          {...scheduleField(t('form.durationMinutes'), !validLength)} onChange={(e) => setDuration(e.target.value)} /> {t('form.durationUnit')}.</span>
      </p>
      <p>
        {t('form.rollbackTimeWillBe')}{' '}
        <span><input id="rollback" type="number" min={0} inputMode="numeric" value={reserve}
          {...scheduleField(t('form.rollbackCustom'), !validReserve)} onChange={(e) => setReserve(e.target.value)} /> {t('form.durationUnit')}.</span>
      </p>
      {timesBad ? <p className="ferr" id="time-error" role="alert">{errors.times}</p> : (
        <div className="schedule-result" aria-live="polite">
          <span>{t('form.ends')} <bdi className="num">{scheduleTime(end)}</bdi></span>
          {rollback > minutes ? <span className="warn">{t('form.rollbackTooLong')}</span>
            : rollback > 0 && <span>{t('form.rollbackBy', { time: rbBy })}</span>}
        </div>
      )}
    </div>
  )

  // Finished steps are drawn with the downtime page's own pieces, so the summary is what the page will show.
  const viewDetails = (
    <div className="wsum">
      <p className="d-title"><bdi>{name.trim() || t('form.untitled')}</bdi></p>
      <Prose purpose={purpose} meaning={meaning} as="h3" />
      <Facts contact={contact} tags={tagNames.map((n) => ({ key: n, name: n }))} />
    </div>
  )

  const viewSchedule = (
    <div className="wsum">
      <WhenLine start={start} end={end} rollback={rollback} />
    </div>
  )

  const editSystems = (
    <>
      <p className="hint lead-h">{t('form.affectedHint')}</p>
      <LoadError q={overlapCheck} text={t('load.overlaps')} />
      {rows.map((r) => {
        const tid = targetOf(r)
        const ov = tid ? overlaps.filter((o) => o.target === tid) : []
        const rowBad = triedOn(2) && needsTarget(r)
        const sevBad = triedOn(2) && !!r.target.trim() && !r.severity
        return (
          <div key={r.key} className={`sysrow ${rowBad ? 'bad' : ''}`}>
            <div className="sys-top">
              <div className="combo">
                <SystemCombo items={targets} value={r.target} onChange={(v) => updateRow(r.key, { target: v })}
                  placeholder={t('form.systemPh')} invalid={rowBad} autoOpen={openRow === r.key} />
              </div>
              <input className="sys-note" value={r.note} onChange={(e) => updateRow(r.key, { note: e.target.value })} placeholder={t('form.notePh')} aria-label={t('form.notePh')} />
              <button type="button" className="icon" aria-label={t('common.remove')} disabled={rows.length === 1 && !r.target && !r.note}
                onClick={() => setRows((rs) => (rs.length === 1 ? [newRow(defaultSeverity)] : rs.filter((x) => x.key !== r.key)))}>×</button>
            </div>
            <div className="seg sev-seg" role="radiogroup" aria-label={t('form.severity')} aria-invalid={sevBad || undefined}>
              {severities.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={r.severity === s.id} onClick={() => updateRow(r.key, { severity: s.id })}>
                  <SevDot color={s.color} /> {f.severity(s)}
                </button>
              ))}
            </div>
            {rowBad && <p className="ferr" role="alert">{t('form.needTarget')}</p>}
            {sevBad && <p className="ferr" role="alert">{t('form.needSeverity')}</p>}
            {ov.map((o) => (
              <p key={o.id} className="ovl">{t('form.overlap', { target: r.target, name: o.name, when: f.day(o.start) })}</p>
>>>>>>> Stashed changes
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs max-sm:ms-auto">
            <Input id="rollback" type="number" inputMode="numeric" min={0} step={5} aria-describedby="rollback-hint rollback-note"
              aria-label={t('form.rollbackCustom')} className="w-24 text-center"
              value={rollback || ''} placeholder="0"
              onChange={(e) => setRollback(Math.max(0, Math.round(Number(e.target.value) || 0)))} />
            <span className="text-muted-foreground">{t('form.minutes')}</span>
          </span>
        </div>
        <p id="rollback-note" aria-live="polite" className={cn('text-xs sm:text-sm empty:hidden', rollback > minutes && minutes > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground')}>
          {rollback > 0 && end && !scheduleError && minutes > 0 && (rollback > minutes
            ? t('form.rollbackTooLong')
            : t('form.rollbackBy', { time: f.date(new Date(end.getTime() - rollback * 60000), 'HH:mm') }))}
        </p>
      </div>
    </section>
  )

  const impact = (
    <section className="space-y-3 rounded-3xl border bg-card p-4 sm:p-6">
      {heading(2, 'form.s2')}
      <p className="-mt-2 text-sm text-muted-foreground">{t('form.affectedHint')}</p>
      <AnimatePresence initial={false}>
        {rows.map((r) => (
          <motion.div key={r.key} layout={!reduceMotion} initial={reduceMotion ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={reduceMotion ? undefined : { opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="space-y-2 rounded-2xl bg-muted/60 p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_44px] items-center gap-2 max-sm:[&>*:first-child]:col-span-2 sm:grid-cols-[minmax(0,1fr)_180px_44px]">
                <CatalogCombobox errorId={invalid(2) && needsTarget(r) ? `target-error-${r.key}` : undefined} items={targets} value={r.target} onChange={(v) => updateRow(r.key, { target: v })} placeholder={t('form.systemPh')} />
                <Select value={r.severity} onValueChange={(v) => updateRow(r.key, { severity: v })}>
                  <SelectTrigger aria-label={t('form.severity')} aria-invalid={invalid(2) && !!r.target.trim() && !r.severity} aria-describedby={invalid(2) && !!r.target.trim() && !r.severity ? `severity-error-${r.key}` : undefined} className="w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" align="start" className="rounded-2xl p-1.5">
                    {severities.map((s) => (
                      <SelectItem className="min-h-9 rounded-xl ps-3 pe-9" key={s.id} value={s.id}>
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
              {invalid(2) && needsTarget(r) && <p id={`target-error-${r.key}`} role="alert" className="text-sm text-destructive">{t('form.needTarget')}</p>}
              {invalid(2) && !!r.target.trim() && !r.severity && <p id={`severity-error-${r.key}`} role="alert" className="text-sm text-destructive">{t('form.needSeverity')}</p>}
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
          <motion.div key={o.id + o.target} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduceMotion ? undefined : { opacity: 0 }} className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>{t('form.overlap', { target: targetName(o.target), name: o.name, when: f.range(o.start, o.end) })}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </section>
  )

  const summary = (
    <div className={cn('flex items-center gap-3 rounded-3xl border p-5 text-sm', editing ? 'bg-card' : 'rounded-none border-0 border-t p-0 pt-2 text-xs')}>
      <Mail className="size-5 shrink-0 text-primary" />
      <p className="flex-1">
        {editing && existing?.status !== 'draft'
          ? t('form.summaryEdit')
          : total === 0
            ? t('form.summaryNone')
            : t('form.summary', { total: tn('common.people', total), approve: approvers.length, fresh, inform: informedOnly.length })}
      </p>
    </div>
  )

  const people = (
    <section className="space-y-3 rounded-3xl border bg-card p-4 sm:p-6">
      {heading(3, 'form.s3')}
      <div role="group" aria-labelledby="contact-label" aria-describedby="contact-hint" className="planner-contact flex flex-wrap items-center gap-x-2 gap-y-1 border-b pb-3 text-sm max-sm:border-b-0 max-sm:pb-0">
        <span id="contact-label" className="font-semibold">{t('form.contact')}</span>
        {contact ? (
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <UserAvatar name={contact.name} className="size-6 text-[10px]" />
            <span className="truncate font-medium">{contact.name}</span>
            {contact.name !== contact.email && <span className="truncate text-xs text-muted-foreground max-sm:hidden" dir="ltr">{contact.email}</span>}
          </span>
        ) : <span className="flex-1" />}
        <PeopleSearch single allowEmail withGroups={false} align="end" icon={<UserRoundPen />}
          label={t(contact ? 'form.contactChange' : 'form.contactPick')}
          taken={new Set(contact ? [contact.email] : [])}
          onPick={(people) => people[0] && setContact(people[0])} />
        <span id="contact-hint" className="basis-full text-xs text-muted-foreground max-sm:sr-only">{t('form.contactHint')}</span>
      </div>
      <p className="text-sm text-muted-foreground max-sm:text-xs">{t('form.peopleHint')}</p>
      <AnimatePresence>
        {visibleSuggestions.length > 0 && (
          <motion.div initial={reduceMotion ? false : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0 }} className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent/60 p-3 text-sm">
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
          <PeopleSearch label={t('form.addPerson')} taken={taken} allowEmail onPick={(p) => addTo('approve', p)} />
        </div>
      </div>
      <div className="space-y-2">
        <Label>{t('form.informed')}</Label>
        <div className="flex flex-wrap items-center gap-1.5">
          <PeopleChips value={informedOnly} onChange={(v) => setInformed([...v, ...informed.filter((p) => approverEmails.has(normalizeEmail(p.email)))])} />
          <PeopleSearch label={t('form.addPerson')} taken={taken} allowEmail onPick={(p) => addTo('inform', p)} />
        </div>
        {informed.length !== informedOnly.length && <p className="text-xs text-muted-foreground">{t('form.bothLists')}</p>}
      </div>
      {!editing && (
        <div className="planner-review space-y-1 rounded-2xl bg-accent/60 p-3">
          <h3 className="font-bold wrap-anywhere">{name.trim() || t('form.needName')}</h3>
          <p className="text-sm">{start && end && !scheduleError ? f.range(start.toISOString(), end.toISOString(), true) : t(scheduleError ?? 'form.needTimes')}</p>
          {filled.length > 0 && <p className="text-sm wrap-anywhere">{filled.map(row => row.target).join(' · ')}</p>}
          {summary}
        </div>
      )}
    </section>
  )

  return (
    <form ref={form} onSubmit={submit} noValidate className={cn('mx-auto max-w-3xl', editing ? 'space-y-6' : 'planner')}>
      <div className={editing ? 'space-y-4' : 'flex items-center gap-4'}>
        <h1 className="text-3xl font-extrabold tracking-tight">{t(editing ? 'form.editTitle' : copyId ? 'form.copyTitle' : 'form.newTitle')}</h1>
        <Link to={editing ? `/downtimes/${id}` : '/'} className="ms-auto text-sm text-muted-foreground hover:text-foreground">
          {t('common.cancel')}
        </Link>
        {editing && <p className="mt-1 text-muted-foreground">{t('form.subtitle')}</p>}
      </div>

      {editing ? (
        <>
          {details}
          {schedule}
          {impact}
          {people}
          {summary}
        </>
      ) : (
        <>
          <div>
            <div className="sr-only" role="progressbar" aria-label={t(focusSteps[step])} aria-valuemin={0} aria-valuemax={focusSteps.length} aria-valuenow={step + 1} />
            <ol className="grid grid-cols-4">
              {focusSteps.map((label, index) => (
                <li key={label} className="relative">
                  {index > 0 && <span aria-hidden className={cn('absolute end-[calc(50%+1rem)] top-3.5 h-0.5 w-[calc(100%-2rem)] sm:top-4', index <= step ? 'bg-primary' : 'bg-input')} />}
                  <button type="button" aria-current={index === step ? 'step' : undefined}
                    className={cn('relative flex w-full flex-col items-center gap-1 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground sm:text-sm', index === step && 'font-bold text-primary', invalid(index) && 'text-destructive')}
                    disabled={!!saving} onClick={() => setStep(index)}>
                    <span aria-hidden className={cn('grid size-7 place-items-center rounded-full border bg-background text-sm font-semibold sm:size-8',
                      index < step && 'border-primary text-primary', index === step && 'border-primary bg-primary text-primary-foreground ring-4 ring-primary/15',
                      invalid(index) && 'border-destructive bg-card text-destructive')}>
                      {invalid(index) ? '!' : index < step && !errors[index] ? '✓' : index + 1}
                    </span>
                    {t(label)}
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <motion.div className="planner-panel" key={step} initial={reduceMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
            {[details, schedule, impact, people][step]}
          </motion.div>
        </>
      )}

      <div className="planner-actions flex flex-wrap justify-end gap-3">
        {!editing && step > 0 && (
          <Button type="button" variant="outline" className="me-auto rounded-full" disabled={!!saving} onClick={() => setStep(step - 1)}>
            <ArrowLeft className="rtl:rotate-180" /> {t('common.back')}
          </Button>
        )}
        {isDraft && (
          <Button type="button" variant="ghost" className="rounded-full" disabled={!!saving} aria-label={t('form.saveDraft')} onClick={() => save(true)}>
            {saving === 'draft' && <Loader2 className="animate-spin" />} <span className="hidden sm:inline">{t('form.saveDraft')}</span><span className="sm:hidden">{t('focus.draft')}</span>
          </Button>
        )}
        {!editing && step < focusSteps.length - 1 ? (
          <Button type="submit" size="lg" className="rounded-full px-6" disabled={!!saving}>
            {t('focus.next')} <ArrowRight className="rtl:rotate-180" />
          </Button>
        ) : (
          <Button type="submit" size="lg" className="rounded-full px-6" disabled={!!saving}>
            {saving === 'send' && <Loader2 className="animate-spin" />} {editing && existing?.status !== 'draft' ? t('form.submitEdit') : t('form.submit')}
          </Button>
        )}
      </div>
    </form>
  )
}

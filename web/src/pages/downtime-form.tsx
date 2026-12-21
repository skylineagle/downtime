import { textButton, iconButton, fieldGroup, chipStyles, personRow, buttonRow, overlapWarning, backLink } from '@/components/ui/control-styles'
import { Input, Textarea } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { DrawnCheck } from '@/components/ui/drawn-check'
import { Collapse } from '@/components/ui/collapse'
import { FieldError } from '@/components/ui/field-error'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { AttachmentField } from '@/components/attachments/attachment-field'
import { FileGrid } from '@/components/attachments/file-grid'
import { FileTile } from '@/components/attachments/file-tile'
import { Av, LoadError, Num, SevDot, Skel } from '@/components/bits'
import { DurationPicker } from '@/components/duration-picker'
import { EditGate } from '@/components/edit-gate'
import { Icon } from '@/components/icons'
import { Facts, GroupedPeople, InformedChips, Prose, SystemsList, WhenLine } from '@/components/downtime-view'
import {
  ensureUsers, PeopleChips, PeopleList, PeopleSheet, personFromUser, SystemCombo, TagInput, type CatalogItem, type PickedPerson,
} from '@/components/pickers'
import { ReviewerPicker } from '@/components/reviewer-picker'
import { SentencePicker } from '@/components/sentence-picker'
import { useCanCreate } from '@/hooks/use-can-create'
import { useChangeDirection } from '@/hooks/use-change-direction'
import { uploadAttachment, useAttachments } from '@/lib/attachment-queries'
import { savedFile, type AttachmentFile } from '@/lib/attachments'
import { useNow } from '@/hooks/use-now'
import { isAdmin, useUser } from '@/lib/auth'
import { easeEnter } from '@/lib/motion'
import { shake } from '@/lib/shake'
import { celebrate } from '@/lib/celebrate'
import { useFormat, useI18n } from '@/lib/i18n'
import { firstName } from '@/lib/names'
import { affected, participants, pb, type Downtime } from '@/lib/pb'
import {
  fetchGroupSuggestions, fetchOverlaps, requestReview, useAction, useDowntime, useGroups, useSeverities, useTags, useTargets, useUsers,
} from '@/lib/queries'
import { canEdit, isReviewing } from '@/lib/requests'
import { normalizeEmail } from '@/lib/utils'

const stepSummary = `wsum [&_.sec-h]:mb-1.5 [&_.pm]:contents [&_.pm>b]:[grid-area:name] [&_.pm>small]:[grid-area:sub]
  [&_.ps-row-approved]:grid-cols-[1.75rem_auto_minmax(0,_1fr)_auto]
  [&_.ps-row-approved]:[grid-template-areas:'av_name_sub_st'] [&_.pm_small]:text-[0.8125rem] [&_.chip]:min-h-7
  [&_.chip]:text-[0.875rem] grid gap-4.5 min-w-0 [&>*]:min-w-0`

const stepBody = `wbody min-h-0 [overflow:hidden_auto] [overscroll-behavior:contain] [scroll-padding:0.75rem]
  [margin:0_-0.3125rem] [padding:0.875rem_0.3125rem_0.3125rem] [container-type:inline-size] [&>:last-child]:mb-0
  [&>.pair:last-child>.f:last-child]:mb-0 [@container(min-width:33.75rem)]:[&>.pair:last-child>.f]:mb-0`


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
  const user = useUser()
  const { data: existing, isPending } = useDowntime(sourceId)
  const { data: severities, isPending: sevPending } = useSeverities()
  const { canCreate, checking } = useCanCreate()
  if ((sourceId && isPending) || sevPending || (!id && checking)) return <div className="form max-w-[45rem] grid gap-4"><Skel h={36} className="w-64" /><Skel h={320} /></div>
  const list = severities ?? []
  const defaultSeverity = list.find((s) => s.order === 30)?.id ?? list[0]?.id ?? ''
  // key: a fresh form (fresh initial state) per edited/copied downtime
  return (
    <EditGate key={`${id ?? ''}|${copyId ?? ''}`} allowed={id ? !existing || canEdit(existing, user) : canCreate} fallback={id ? `/downtimes/${id}` : '/'}>
      <DowntimeForm id={id} copyId={copyId} existing={sourceId ? existing : undefined} defaultSeverity={defaultSeverity} />
    </EditGate>
  )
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
  const me = useUser()
  const requester = !isAdmin(me)
  const reviewing = !!existing && editing && isReviewing(existing)
  const { data: users = [] } = useUsers(requester)
  const admins = users.filter((u) => u.role === 'admin' && !u.disabled)
  const [pickedReviewer, setPickedReviewer] = useState((editing && existing?.reviewed_by) || '')
  const reviewer = admins.find((u) => u.id === pickedReviewer) ?? (admins.length === 1 ? admins[0] : undefined)
  const [reviewerMissing, setReviewerMissing] = useState(false)

  const { data: targets = [] } = useTargets()
  const { data: tags = [] } = useTags()
  const { data: severities = [] } = useSeverities()
  const { data: groups = [] } = useGroups()

  const [name, setName] = useState(existing ? existing.name + (copyId ? (t('app') === 'השבתות' ? ' (עותק)' : ' (copy)') : '') : '')
  const [purpose, setPurpose] = useState(existing?.purpose ?? '')
  const [meaning, setMeaning] = useState(existing?.meaning ?? '')
  const [rollback, setRollback] = useState(existing?.rollback_minutes ?? 0)
  const [contact, setContact] = useState<PickedPerson | null>(() => {
    const u = existing && !(requester && copyId) ? existing.expand?.contact ?? existing.expand?.creator : me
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
  const [minutes, setMinutes] = useState(() => {
    if (!existing?.start || !existing.end) return 120
    return Math.max(0, Math.round((Date.parse(existing.end) - Date.parse(existing.start)) / 60000))
  })
  const localStart = new Date(`${day}T${time}`)
  // A local time in a daylight-saving gap is silently shifted forward by Date.
  const timesTyped = Number.isFinite(localStart.getTime()) && f.hm(localStart) === time && f.date(localStart, 'yyyy-MM-dd') === day
  // Keep the original instant on unrelated edits, including repeated times when DST ends.
  const sameStart = day === f.date(initialStart, 'yyyy-MM-dd') && time === f.hm(initialStart)
  const start = timesTyped && !sameStart ? localStart : initialStart
  const finish = new Date(start.getTime() + minutes * 60000)
  const validLength = minutes > 0 && Number.isFinite(finish.getTime()) && finish.getFullYear() <= 9999
  const originalEnd = existing?.end && !copyId && sameStart ? new Date(existing.end) : null
  const keepEnd = originalEnd && Math.round((originalEnd.getTime() - start.getTime()) / 60000) === minutes
  const end = keepEnd ? originalEnd : validLength ? finish : start
  const [rows, setRows] = useState<AffectedRow[]>(() => initialRows(existing, copyId, defaultSeverity))
  const [tagNames, setTagNames] = useState<string[]>(() => existing?.expand?.tags?.map((tg) => tg.name) ?? [])
  const [approvers, setApprovers] = useState<PickedPerson[]>(() => pickPeople(existing, 'approve'))
  const [informed, setInformed] = useState<PickedPerson[]>(() => pickPeople(existing, 'inform'))
  const [picker, setPicker] = useState<null | 'contact'>(null)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const attachments = useAttachments(id)
  const [addedFiles, setAddedFiles] = useState<(AttachmentFile & { added: File })[]>([])
  const [removedFiles, setRemovedFiles] = useState<ReadonlySet<string>>(() => new Set())
  const savedFiles = attachments.data ?? []
  const files = [...savedFiles.filter((a) => !removedFiles.has(a.id)).map(savedFile), ...addedFiles]
  const addFiles = (picked: File[]) => setAddedFiles((cur) => [...cur, ...picked.map((file) => ({ key: uid(), name: file.name, size: file.size, added: file }))])
  const removeFile = (file: AttachmentFile) => {
    if (file.saved) setRemovedFiles((cur) => new Set(cur).add(file.key))
    else setAddedFiles((cur) => cur.filter((x) => x.key !== file.key))
  }
  const { run, busy: saving } = useAction()
  useEffect(() => {
    if (openRow) formRef.current?.querySelector(`[data-row="${openRow}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [openRow])
  const formRef = useRef<HTMLFormElement>(null)

  const updateRow = (key: string, patch: Partial<AffectedRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  // Known target ids for suggestions and overlap checks.
  const byName = useMemo(() => new Map(targets.map((x) => [x.name.toLowerCase(), x.id])), [targets])
  const targetOf = (r: AffectedRow) => byName.get(r.target.trim().toLowerCase())
  const targetIds = rows.map(targetOf).filter(Boolean) as string[]
  const tKey = targetIds.join(',')
  const startIso = start.toISOString()
  const endIso = end.toISOString()
  const overlapCheck = useQuery({
    queryKey: ['overlaps', 'form', tKey, startIso, endIso, id ?? ''],
    enabled: targetIds.length > 0 && timesTyped && end > start,
    queryFn: () => fetchOverlaps(targetIds, startIso, endIso, id ?? ''),
  })
  const overlaps = overlapCheck.data ?? []
  // Suggestions per chosen system: groups usually on it.
  const uniqueTargets = [...new Set(targetIds)]
  const suggestions = useQueries({
    queries: uniqueTargets.map((tid) => ({ queryKey: ['suggest', tid], queryFn: () => fetchGroupSuggestions([tid]) })),
  })

  // Someone in both lists only approves.
  const approverEmails = new Set(approvers.map((p) => normalizeEmail(p.email)))
  const informedOnly = informed.filter((p) => !approverEmails.has(normalizeEmail(p.email)))
  const taken = new Set([...approverEmails, ...informedOnly.map((p) => normalizeEmail(p.email))])
  const addTo = (list: 'approve' | 'inform', people: PickedPerson[]) => {
    const set = list === 'approve' ? setApprovers : setInformed
    set((cur) => {
      const m = new Map(cur.map((p) => [normalizeEmail(p.email), p]))
      for (const person of people) if (!m.has(normalizeEmail(person.email))) m.set(normalizeEmail(person.email), person)
      return [...m.values()]
    })
  }
  const inList = (list: PickedPerson[], gName: string, members: { email: string }[]) =>
    members.length > 0 && members.every((m) => list.some((p) => normalizeEmail(p.email) === normalizeEmail(m.email))) || list.some((p) => p.group === gName)

  const startPassed = useNow(start.toISOString()) >= start.getTime()
  const filled = rows.filter((r) => r.target.trim())
  const needsTarget = (row: AffectedRow) => !!row.note.trim() && !row.target.trim()
  const errors = {
    name: !name.trim() ? t('form.needName') : '',
    times: !timesTyped ? t('form.enterStart') : !validLength ? t('form.enterLength')
      : startPassed && (requester || reviewing) ? t('req.needFutureStart') : '',
    systems: rows.some(needsTarget) ? t('form.needTarget') : filled.some((r) => !r.severity) ? t('form.needSeverity') : '',
  }
  const isDraft = !editing || existing?.status === 'draft'

  /* ---------------------------------------------------------------- steps
   * The page is as tall as the screen and shows one step, so the buttons are always
   * there. Finished steps show their answer in the stepper. Editing an existing downtime
   * opens on an overview of all four, drawn like the downtime page.
   */
  const [current, setCurrent] = useState<Step | null>(editing ? null : 0)
  const direction = useChangeDirection(current ?? STEPS.length)
  const [done, setDone] = useState<Set<Step>>(() => new Set<Step>(editing ? STEPS : copyId ? [2] : []))
  const [tried, setTried] = useState<Set<Step>>(() => new Set())
  // What to focus once the opened step is on screen.
  const focusNext = useRef<{ step: Step; kind: 'heading' | 'error' } | null>(null)
  const [, setAttempt] = useState(0)
  const transition = (to: { step: Step; kind: 'heading' | 'error' }) => {
    focusNext.current = to
    setAttempt((n) => n + 1) // a second failed try on the same step must focus again
  }
  useLayoutEffect(() => {
    const to = focusNext.current
    if (!to) return
    focusNext.current = null
    const section = formRef.current?.querySelector<HTMLElement>(`[data-step="${to.step}"]`)
    const target = (to.kind === 'error' && section?.querySelector<HTMLElement>('[aria-invalid="true"]')) || section?.querySelector('h2')
    target?.focus({ preventScroll: true })
    if (to.kind !== 'error') return
    target?.scrollIntoView({ block: 'nearest' })
    shake(target)
  })

  const stepError = (s: Step) => [errors.name, errors.times, errors.systems, null][s]
  const valid = (s: Step) => !stepError(s)
  const fail = (s: Step) => {
    transition({ step: s, kind: 'error' })
    setTried((cur) => new Set(cur).add(s))
  }
  const stepTitle = (s: Step) => t(STEP_KEYS[s]).replace(/^\d+\.\s*/, '')

  /** Open step j. Moving forward checks every step on the way; the first one with a problem opens instead. */
  function go(j: Step) {
    if (j === current) return
    const nd = new Set(done)
    if (current !== null) {
      if (j > current) {
        if (!valid(current)) return fail(current)
        nd.add(current)
      } else if (!valid(current)) nd.delete(current)
    }
    for (const k of STEPS) {
      if (k >= j || nd.has(k)) continue
      if (!valid(k)) {
        setDone(nd)
        setCurrent(k)
        return fail(k)
      }
      nd.add(k)
    }
    nd.delete(j)
    transition({ step: j, kind: 'heading' })
    setDone(nd)
    setCurrent(j)
  }
  /** Where Next leads from the open step: the next unfinished step, else back to the review. */
  const nextOf = (c: Step) => STEPS.find((k) => k > c && !done.has(k)) ?? STEPS.find((k) => k !== c && !done.has(k))
  function next() {
    if (current === null) return
    const c = current
    if (!valid(c)) return fail(c)
    const k = nextOf(c)
    transition({ step: k ?? c, kind: 'heading' })
    setDone((cur) => new Set(cur).add(c))
    setCurrent(k ?? null)
  }

  async function save(asDraft: boolean) {
    const bad = STEPS.find((s) => !valid(s))
    if (bad !== undefined) {
      setDone((cur) => {
        const nd = new Set(cur)
        nd.delete(bad)
        return nd
      })
      setCurrent(bad)
      return fail(bad)
    }
    if (requester && !asDraft && !reviewer) {
      setReviewerMissing(true)
      return shake(formRef.current?.querySelector<HTMLElement>('#reviewer'))
    }
    // Keep fast saves quiet. For slower operations show completed stages, not a timer.
    let progress = 0
    let notification: ReturnType<typeof toast.loading> | undefined
    const delay = window.setTimeout(() => {
      notification = toast.loading(t('form.saving'), { description: name.trim(), progress })
    }, 450)
    const report = (stage: number) => {
      progress = stage / 6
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
      try {
        for (const file of addedFiles) {
          await uploadAttachment(d.id, file.added, me!.id)
          // A failed save of an existing downtime is retried on the same record.
          if (editing) removeFile(file)
        }
        // Only once every replacement is stored.
        for (const a of savedFiles.filter((x) => removedFiles.has(x.id))) {
          await pb.collection('downtime_attachments').delete(a.id)
        }
      } catch (error) {
        // A new downtime is created again on retry, so the half-saved one goes.
        if (!editing) await pb.collection('downtimes').delete(d.id)
        throw error
      }

      report(5)
      if (requester && reviewer && !asDraft) await requestReview(d.id, reviewer.id)
      else if (isDraft && !asDraft) await pb.collection('downtimes').update(d.id, { status: 'pending' })

      await qc.invalidateQueries()
      navigate(`/downtimes/${d.id}`, { replace: editing && requester })
    })
    window.clearTimeout(delay)
    if (!saved) return
    if (requester && !asDraft) celebrate('review', t('req.sentTo', { name: firstName(reviewer?.name) }), name.trim())
    else if (isDraft && !asDraft) celebrate('plan', t('stamp.plan'), name.trim())
    else toast.success((editing && !asDraft) || reviewing ? t('common.saved') : t('form.drafted'))
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    // Enter inside a step means "Next"; the send button, the last step or the review send.
    const viaSend = (e.nativeEvent as SubmitEvent).submitter?.hasAttribute('data-send')
    if (!viaSend && current !== null && current < 3) next()
    else void save(false)
  }

  const fresh = [...approvers, ...informedOnly].filter((p) => !p.userId).length
  const total = approvers.length + informedOnly.length
  const triedOn = (s: Step) => tried.has(s)
  const err = (k: keyof typeof errors, s: Step, idAttr: string) => triedOn(s) && errors[k] ? <FieldError id={idAttr}>{errors[k]}</FieldError> : null
  const title = t(requester ? (editing ? 'req.edit' : 'nav.request') : editing ? 'form.editTitle' : copyId ? 'form.copyTitle' : 'form.newTitle')
  const back = editing ? `/downtimes/${id}` : copyId ? `/downtimes/${copyId}` : '/'
  const typedDay = new Date(`${day}T00:00`)
  const scheduleTime = (date: Date) => f.date(date, 'EEE d MMM, HH:mm')
  const rollbackStart = scheduleTime(new Date(end.getTime() - rollback * 60000))
  const scheduleField = (label: string, invalid: boolean) => ({
    'aria-label': label,
    'aria-invalid': invalid,
    'aria-describedby': invalid ? 'time-error' : undefined,
    dir: 'ltr',
  })
  const nameBad = triedOn(0) && !!errors.name
  const timesBad = !!errors.times
  const requestLine = !reviewer ? t('req.summaryPick')
    : total ? tn('req.summary', total, { name: firstName(reviewer.name) }) : t('req.summaryNobody', { name: firstName(reviewer.name) })
  const peopleLine = requester ? requestLine : editing && existing?.status !== 'draft' ? t('form.summaryEdit')
    : total === 0 ? t('form.summaryNone')
      : t('form.summary', { total: tn('common.people', total), approve: approvers.length, fresh, inform: informedOnly.length })
  // Editing: saving is always one click away. Planning: the actions come with the last step.
  const showFoot = editing || current === null || current === 3
  const sendLabel = requester ? <><Icon name="send" />{t('req.send')}</>
    : editing && existing?.status !== 'draft' ? t('form.submitEdit') : t(reviewing ? 'act.publish' : 'form.submit')
  const sevOf = (sid: string) => severities.find((s) => s.id === sid)

  /* ---------------------------------------------------------------- step bodies */

  const editDetails = (
    <>
      <div className={`${fieldGroup} ${nameBad ? 'bad' : ''}`}>
        <label htmlFor="name">{t('form.name')}</label>
        <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('form.namePh')} required
          aria-invalid={nameBad || undefined} aria-describedby={nameBad ? 'name-error' : undefined} />
        {err('name', 0, 'name-error')}
      </div>
      <div className="pair grid [gap:0_1.5rem] [@container(min-width:33.75rem)]:grid-cols-[1fr_1fr]">
      <div className={fieldGroup}>
        <label htmlFor="purpose">{t('form.purpose')} <small>{t('common.optional')}</small></label>
        <Textarea id="purpose" rows={3} className="h-[3lh]" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={t('form.purposePh')} />
      </div>
      <div className={fieldGroup}>
        <label htmlFor="meaning">{t('form.meaning')} <small>{t('common.optional')}</small></label>
        <Textarea id="meaning" rows={3} className="h-[3lh]" value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder={t('form.meaningPh')} />
      </div>
      </div>
      <div className="pair grid [gap:0_1.5rem] [@container(min-width:33.75rem)]:grid-cols-[1fr_1fr]">
      <div className={fieldGroup}>
        <span id="contact-label">{t('form.contact')}</span>
        <div className="flex flex-wrap gap-1.5 items-center min-h-10" role="group" aria-labelledby="contact-label">
          {contact && <span className={`${chipStyles} solo-chip px-[0.75rem]`} title={contact.email}><bdi>{contact.name}</bdi></span>}
          {!requester && <button type="button" className={textButton} onClick={() => setPicker('contact')}>{t(contact ? 'form.contactChange' : 'form.contactPick')}</button>}
        </div>
        <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0">{t(requester ? 'req.contactHint' : 'form.contactHint')}</p>
      </div>
      <div className={fieldGroup}>
        <span>{t('form.tags')} <small>{t('common.optional')}</small></span>
        <TagInput items={tags} value={tagNames} onChange={setTagNames} />
      </div>
      </div>
      <LoadError q={attachments} />
      <AttachmentField files={files} onAdd={addFiles} onRemove={removeFile} />
    </>
  )

  const editSchedule = (
    <div className="schedule-sentence [--blank:color-mix(in_srgb,_var(--acc)_80%,_var(--ink))] grid gap-5 text-[1.25rem]
      leading-[3.125rem] [&_p]:m-0 [&_p>span]:whitespace-nowrap [&_.sentence-picker_input]:[grid-area:1_/_1_/_2_/_3]
      [&_.sentence-picker_input]:w-full [&_.sentence-picker_input]:min-h-0 [&_.sentence-picker_input]:p-0
      [&_.sentence-picker_input]:border-0 [&_.sentence-picker_input]:rounded-[0]
      [&_.sentence-picker_input]:[box-shadow:none] [&_.sentence-picker_input]:[background:none]
      [&_.sentence-picker_input]:[color:inherit] [&_.sentence-picker_input]:font-[700]
      [&_.sentence-picker_input]:leading-[1.75rem] [&_.sentence-picker_input]:tabular-nums
      [&_.sentence-picker_input]:opacity-[0] [&_.sentence-picker_input]:cursor-pointer
      [&_.sentence-picker_input::-webkit-calendar-picker-indicator]:hidden [&_select]:[grid-area:1_/_1_/_2_/_3]
      [&_select]:w-auto [&_select]:min-h-0 [&_select]:p-0 [&_select]:pe-5.5 [&_select]:border-0 [&_select]:rounded-[0]
      [&_select]:[background:none] [&_select]:[color:inherit] [&_select]:font-[700] [&_select]:leading-[1.75rem]
      [&_select]:tabular-nums [&_select]:[field-sizing:content] [&_select]:cursor-pointer
      [&_select:focus]:outline-none [&_select:focus]:[box-shadow:none] [&_option]:text-(--ink) [&_option]:bg-(--panel)
      [&_.ferr]:text-[0.9375rem] [&_.ferr]:leading-[1.5] [@media(max-height:45em)]:gap-2.5
      [@media(max-height:45em)]:leading-[2.5rem]">
      <p>
        <span>{t('form.onDay')} <SentencePicker id="starts" type="date" value={day} max="9999-12-31"
          text={Number.isFinite(typedDay.getTime()) ? f.date(typedDay, 'EEE d MMM') : ''}
          {...scheduleField(t('form.startDate'), !day)} onChange={(e) => setDay(e.target.value)} /></span>{' '}
        <span>{t('form.atTime')} <SentencePicker id="start-time" type="time" value={time} text={time}
          {...scheduleField(t('form.startTime'), !time || (!!day && !timesTyped))} onChange={(e) => setTime(e.target.value)} />{t('form.scheduleFor').slice(0, 1)}</span>
        {t('form.scheduleFor').slice(1)}{' '}
        <span><DurationPicker id="duration" label={t('form.duration')} minutes={minutes} onChange={setMinutes}
          invalid={!validLength} describedBy={validLength ? undefined : 'time-error'} />.</span>{' '}
        {t('form.rollbackTimeWillBe')}{' '}
        <span><DurationPicker id="rollback" label={t('form.rollback')} minutes={rollback} onChange={setRollback} />.</span>
      </p>
      {timesBad ? <FieldError id="time-error">{errors.times}</FieldError> : (
        <div className="schedule-result grid gap-[0.1875rem] py-3.5 px-[0.8125rem] rounded-(--r) bg-(--soft) text-[0.9375rem]
          leading-[1.5] [&_strong]:font-[700] [&_strong]:text-(--acc) num" aria-live="polite">
          <span><bdi>{scheduleTime(start)}</bdi> <span className="flip [[dir=rtl]_&]:inline-block [[dir=rtl]_&]:[transform:scaleX(-1)]">→</span> <bdi>{scheduleTime(end)}</bdi></span>
          <span>{t('form.totalLength', { len: f.duration(minutes) })}{rollback > 0 && rollback < minutes && <> · {t('form.workLength', { len: f.duration(minutes - rollback) })}</>}</span>
          {rollback > 0 && <strong>{rollback > minutes ? t('form.rollbackTooLong') : t('form.startRollbackBy', { time: rollbackStart })}</strong>}
        </div>
      )}
    </div>
  )

  // Finished steps are drawn with the downtime page's own pieces, so the summary is what the page will show.
  const viewDetails = (
    <div className={stepSummary}>
      <p className="d-title font-[600] leading-[1.2] tracking-[var(--h1ls)] text-balance wrap-anywhere m-0 text-[1.75rem]
        [@media(min-width:47.5em)]:text-[2.125rem] [@media(min-width:47.5em)]:leading-[1.15] [.wsum_&]:m-0"><bdi>{name.trim() || t('form.untitled')}</bdi></p>
      <Prose purpose={purpose} meaning={meaning} as="h3" />
      <Facts contact={contact} tags={tagNames.map((n) => ({ key: n, name: n }))} />
      {files.length > 0 && <FileGrid>{files.map((file) => <FileTile key={file.key} file={file} />)}</FileGrid>}
    </div>
  )

  const viewSchedule = (
    <div className={stepSummary}>
      <WhenLine start={start} end={end} rollback={rollback} />
    </div>
  )

  const editSystems = (
    <>
      <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0 lead-h [.hint&]:[margin:0_0_1.25rem]">{t('form.affectedHint')}</p>
      <LoadError q={overlapCheck} text={t('load.overlaps')} />
      <AnimatePresence initial={false} mode="popLayout">
      {rows.map((r) => {
        const tid = targetOf(r)
        const ov = tid ? overlaps.filter((o) => o.target === tid) : []
        const rowBad = triedOn(2) && needsTarget(r)
        const sevBad = triedOn(2) && !!r.target.trim() && !r.severity
        return (
          <motion.div key={r.key} data-row={r.key} layout="position" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.14, ease: easeEnter } }} transition={{ duration: 0.24, ease: easeEnter }}
            className={`sysrow grid gap-2.5 p-4 border border-(--line) rounded-(--rl) mb-2.5 bg-(--panel) [&_.ovl]:m-0
            [@container(min-width:33.75rem)]:py-3 [@container(min-width:33.75rem)]:px-3.5
            [transition:border-color_0.15s] ${rowBad ? 'bad' : ''}`}>
            <div className="sys-top flex gap-1.5 items-center grid grid-cols-[minmax(0,_1fr)_auto] [&_.sys-note]:[grid-column:1_/_-1]
              [&_.sys-note]:[grid-row:2] [@container(min-width:33.75rem)]:grid-cols-[minmax(0,_1fr)_minmax(0,_1fr)_auto]
              [@container(min-width:33.75rem)]:[&_.sys-note]:[grid-column:2]
              [@container(min-width:33.75rem)]:[&_.sys-note]:[grid-row:1]">
              <div className="combo [.sys-top_&]:flex-1 [.sys-top_&]:min-w-0">
                <SystemCombo items={targets} value={r.target} onChange={(v) => updateRow(r.key, { target: v })}
                  placeholder={t('form.systemPh')} invalid={rowBad} autoOpen={openRow === r.key} />
              </div>
              <Input className="sys-note [&::before]:content-['·_']" value={r.note} onChange={(e) => updateRow(r.key, { note: e.target.value })} placeholder={t('form.notePh')} aria-label={t('form.notePh')} />
              <button type="button" className={iconButton} aria-label={t('common.remove')} disabled={rows.length === 1 && !r.target && !r.note}
                onClick={() => setRows((rs) => (rs.length === 1 ? [newRow(defaultSeverity)] : rs.filter((x) => x.key !== r.key)))}>×</button>
            </div>
            <div className="seg sev-seg inline-flex flex-wrap gap-1.5 rounded-(--r)" role="radiogroup" aria-label={t('form.severity')} aria-invalid={sevBad || undefined}>
              {severities.map((s) => (
                <button key={s.id} type="button" role="radio"
                  className="inline-flex items-center gap-1.5 rounded-(--pill) border border-(--line2) px-3 py-[0.3125rem]
                    text-[0.875rem] text-(--ink2) [transition:background_0.18s,color_0.18s,border-color_0.18s,transform_0.12s_var(--ease-enter)]
                    active:[transform:scale(0.96)]
                    aria-checked:bg-(--ink) aria-checked:text-(--bg) aria-checked:border-(--ink)
                    [&:hover:not(.on)]:bg-(--soft) [&:hover:not(.on)]:text-(--ink)"
                  aria-checked={r.severity === s.id} onClick={() => updateRow(r.key, { severity: s.id })}>
                  <SevDot color={s.color} /> {f.severity(s)}
                </button>
              ))}
            </div>
            {rowBad && <FieldError>{t('form.needTarget')}</FieldError>}
            {sevBad && <FieldError>{t('form.needSeverity')}</FieldError>}
            {ov.map((o) => (
              <p key={o.id} className={overlapWarning}>{t('form.overlap', { target: r.target, name: o.name, when: f.day(o.start) })}</p>
            ))}
          </motion.div>
        )
      })}
      </AnimatePresence>
      <motion.div layout="position" transition={{ duration: 0.24, ease: easeEnter }}>
      <Button type="button" onClick={() => { const r = newRow(defaultSeverity); setRows((rs) => [...rs, r]); setOpenRow(r.key) }}>
        + {filled.length ? t('form.addAnother') : t('x.addSystem')}
      </Button>
      <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0 [@media(max-height:45em)]:[.wiz-page_&]:hidden">{t('form.severityHint')}</p>
      </motion.div>
    </>
  )

  const clashes = filled.flatMap((r) => overlaps.filter((o) => o.target === targetOf(r))
    .map((o) => t('form.overlap', { target: r.target.trim(), name: o.name, when: f.day(o.start) })))

  const viewSystems = (
    <div className={stepSummary}>
      {filled.length === 0 ? <p className="muted text-(--mute)">{t('form.noSystems')}</p> : (
        <div>
          <LoadError q={overlapCheck} text={t('load.overlaps')} />
          {clashes.map((text, i) => <p key={i} className={overlapWarning}>{text}</p>)}
          <SystemsList rows={filled.map((r) => ({
            key: r.key, name: r.target.trim(), color: sevOf(r.severity)?.color, severity: f.severity(sevOf(r.severity)), note: r.note.trim(),
          }))} />
        </div>
      )}
    </div>
  )

  const editPeople = (
    <>
      <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0 lead-h [.hint&]:[margin:0_0_1.25rem]">{t('form.peopleHint')}</p>
      <AnimatePresence initial={false}>
      {uniqueTargets.map((tid, i) => {
        const list = (suggestions[i]?.data ?? [])
          .map((s) => groups.find((g) => g.id === s.groupId))
          .filter((g, j, all) => g && all.findIndex((x) => x?.id === g.id) === j)
          .filter((g) => !inList(approvers, g!.name, g!.expand?.members ?? []) && !inList(informed, g!.name, g!.expand?.members ?? []))
        if (!list.length) return null
        const sysName = targets.find((x) => x.id === tid)?.name ?? ''
        return (
          <Collapse key={tid}>
          <div className="sugg bg-(--soft) rounded-(--r) py-2.5 px-3.5 text-[0.9375rem] mb-3 flex flex-wrap [gap:0.375rem_0.875rem] items-center">
            <span className="muted text-(--mute)">{t('form.suggest', { systems: sysName })}</span>
            {list.map((g) => {
              const people = (g!.expand?.members ?? []).map((u) => personFromUser(u, g!.name))
              return (
                <span key={g!.id} className="schip inline-flex gap-2 items-baseline font-[500] [&_.link]:font-[400]">
                  <bdi>{t('pp.group', { name: g!.name, n: people.length })}</bdi>
                  <button type="button" className={`${textButton} sm`} onClick={() => { addTo('approve', people); toast.success(t('x.added', { name: g!.name, list: t('form.approvers') })) }}>+ {t('x.toApprove')}</button>
                  <button type="button" className={`${textButton} sm`} onClick={() => { addTo('inform', people); toast.success(t('x.added', { name: g!.name, list: t('form.informed') })) }}>+ {t('x.toInform')}</button>
                </span>
              )
            })}
          </div>
          </Collapse>
        )
      })}
      </AnimatePresence>
      <div className="pair grid [gap:0_1.5rem] [@container(min-width:33.75rem)]:grid-cols-[1fr_1fr]">
      <div className={fieldGroup}>
        <span>{t('form.approvers')}</span>
        <PeopleList dropdown autoFocus={false} taken={taken} onPick={(p) => addPeople('approve', p)}
          renderChips={(input) => <PeopleChips value={approvers} onChange={setApprovers} trailing={input} />} />
      </div>
      <div className={fieldGroup}>
        <span>{t('form.informed')}</span>
        <PeopleList dropdown autoFocus={false} taken={taken} onPick={(p) => addPeople('inform', p)}
          renderChips={(input) => <PeopleChips value={informedOnly} trailing={input}
          onChange={(v) => setInformed([...v, ...informed.filter((p) => approverEmails.has(normalizeEmail(p.email)))])} />} />
        <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0">{t('form.bothLists')}</p>
      </div>
      </div>
    </>
  )

  const addPeople = (list: 'approve' | 'inform', people: PickedPerson[]) => addTo(list, people)

  const viewPeople = (
    <div className={stepSummary}>
      {total === 0 ? <p className="muted text-(--mute)">{t('form.noPeople')}</p> : (
        <>
          {approvers.length > 0 && (
            <section>
              <h3 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]">{t('detail.approvals')} <span className="count font-[500] text-(--mute) tabular-nums ms-1 [.sec-h_&]:text-(--mute) [.sec-h_&]:font-[500] [.sec-h_&]:ms-1">{approvers.length}</span></h3>
              <GroupedPeople people={approvers} keyOf={(p) => p.email} groupOf={(p) => p.group} searchOf={(p) => [p.name, p.email].join(' ')}
                renderPerson={(p) => (
                  <li className={personRow}>
                    <Av name={p.name} />
                    <span className="pm flex flex-col min-w-0 [&_b]:font-[500] [&_b]:wrap-anywhere [&_small]:wrap-anywhere">
                      <b><bdi>{p.name || p.email}</bdi></b>
                      <small><bdi dir="ltr">{p.email}</bdi></small>
                    </span>
                  </li>
                )} />
            </section>
          )}
          {informedOnly.length > 0 && (
            <section>
              <h3 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]">{t('detail.informed')}</h3>
              <InformedChips people={informedOnly.map((p) => ({ key: p.email, name: p.name, email: p.email, group: p.group }))} />
            </section>
          )}
        </>
      )}
    </div>
  )

  const bodies: Record<Step, { edit: ReactNode; view: ReactNode }> = {
    0: { edit: editDetails, view: viewDetails },
    1: { edit: editSchedule, view: viewSchedule },
    2: { edit: editSystems, view: viewSystems },
    3: { edit: editPeople, view: viewPeople },
  }

  /** The answer in a few words, for the stepper. */
  const first = filled[0]?.target.trim()
  const brief: Record<Step, ReactNode> = {
    0: <bdi>{name.trim()}</bdi>,
    1: <>{f.day(start)} · <Num>{f.hm(start)}–{f.hm(end)}</Num></>,
    2: first ? <><bdi>{first}</bdi>{filled.length > 1 && <Num> +{filled.length - 1}</Num>}</> : t('form.noSystems'),
    3: total ? tn('common.people', total) : t('form.noPeople'),
  }
  const head = (s: Step, view: boolean) => (
    <div className="wstep-h flex items-center justify-between gap-3 flex-none [&_h2]:[font:var(--h2)] [&_h2]:outline-none
      [&_h2]:rounded-[0.25rem] [&_h2:focus-visible]:[outline:2px_solid_var(--ring)]
      [&_h2:focus-visible]:[outline-offset:0.1875rem] [.woverview_&]:mb-2.5
      [.woverview_&_h2]:[font:600_0.9375rem/1.4_var(--sans)] [.woverview_&_h2]:text-(--mute)
      [@media(max-width:47.5em)]:[&_h2]:text-[1.0625rem]">
      <h2 id={`step-h-${s}`} tabIndex={-1}>{stepTitle(s)}</h2>
      {!view && s === 1 && Number.isFinite(typedDay.getTime()) && <span className="text-[0.875rem] font-[600] text-mute">{f.date(typedDay, 'LLLL yyyy')}</span>}
      {view && (
        <button type="button" className={`${textButton} sm`} aria-label={t('form.editStepLabel', { step: stepTitle(s) })} onClick={() => go(s)}>
          {t('form.editStep')}
        </button>
      )}
    </div>
  )
  const advance = current === null ? null : nextOf(current) !== undefined ? t('form.next') : current < 3 || editing ? t('form.doneStep') : null

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="page form max-w-[45rem] wiz-page max-w-none [&_.f]:mb-5 [&_.hint.lead-h]:mb-3.5 [&_textarea]:[resize:none]
      [@media(max-width:47.5em)]:[&_.f]:mb-3.5 [@media(min-height:31.25em)]:flex-1
      [@media(min-height:31.25em)]:min-h-0 [@media(min-height:31.25em)]:flex [@media(min-height:31.25em)]:flex-col
      [@media(max-height:45em)]:[&_.f]:mb-3 [@media(max-height:45em)]:[&_.f_.hint:not(.warn):not([aria-live])]:hidden">
      {current !== null && current < 3 && <button type="submit" hidden />}
      <header className="wiz-head grid gap-1 mb-7 [&_.back]:m-0 [&_.back]:[justify-self:start] [&_h1]:[font:var(--h1)]
        [&_h1]:tracking-[var(--h1ls)] [@media(max-width:47.5em)]:grid-cols-[auto_1fr]
        [@media(max-width:47.5em)]:items-baseline [@media(max-width:47.5em)]:gap-3.5 [@media(max-width:47.5em)]:mb-3
        [@media(max-width:47.5em)]:[&_.back]:text-[0.875rem] [@media(max-width:47.5em)]:[&_h1]:text-[1.125rem]
        [@media(max-width:47.5em)]:[&_h1]:text-end [@media(max-width:47.5em)]:[&_h1]:overflow-hidden
        [@media(max-width:47.5em)]:[&_h1]:text-ellipsis [@media(max-width:47.5em)]:[&_h1]:whitespace-nowrap
        [@media(min-height:31.25em)]:flex-none [@media(max-height:45em)]:mb-3.5">
        <Link to={back} className={backLink}><span className="flip [[dir=rtl]_&]:inline-block [[dir=rtl]_&]:[transform:scaleX(-1)]">←</span> {editing || copyId ? t('common.back') : t('detail.back')}</Link>
        <h1>{title}</h1>
      </header>

      <div className="wiz grid grid-cols-[13rem_minmax(0,_1fr)] gap-13 min-h-0 [@media(max-width:47.5em)]:grid-cols-[minmax(0,_1fr)]
        [@media(max-width:47.5em)]:grid-rows-[auto_minmax(0,_1fr)] [@media(max-width:47.5em)]:gap-4
        [@media(min-height:31.25em)]:flex-1">
        <Stepper titles={STEPS.map(stepTitle)} brief={brief} current={current} done={done} onGo={go} />

        <div className="min-w-0 min-h-0 flex flex-col">
          {current === null ? (
            <div className={`${stepBody} woverview grid grid-cols-[1fr] [grid-auto-rows:max-content] gap-6 [align-items:start] pt-0
              [&_.wstep]:min-w-0 [&_.wstep]:pt-4 [&_.wstep]:[border-top:1px_solid_var(--line)] wopen
              [animation:wopen_0.24s_var(--ease-enter)]`}>
              {STEPS.map((s) => (
                <section key={s} data-step={s} className="wstep min-h-0 is-view" aria-labelledby={`step-h-${s}`}>
                  {head(s, true)}
                  {bodies[s].view}
                </section>
              ))}
            </div>
          ) : (
            <section key={current} data-step={current} className="wstep min-h-0 is-edit [.wstep&]:flex [.wstep&]:flex-col [.wstep&]:[flex:0_1_auto]
              [@media(min-width:61.3125em)]:[.wstep&]:[min-height:min(25rem,_52vh)] wopen
              [--travel-y:0.625rem] [@media(max-width:47.5em)]:[--travel-y:0rem] [@media(max-width:47.5em)]:[--travel-x:1rem]
              [animation:dt-travel_0.24s_var(--ease-enter)]" style={{ '--travel': direction } as CSSProperties} aria-labelledby={`step-h-${current}`}>
              {head(current, false)}
              <div className={`${stepBody} [flex:1_1_auto]`}>{bodies[current].edit}</div>
            </section>
          )}

          <footer className="formfoot flex-none mt-4.5 pt-4 [border-top:1px_solid_var(--line)] grid gap-2.5 text-[0.9375rem] [&_.summary]:m-0
            [&_.summary]:text-[0.9375rem] [&_.summary]:text-(--ink2) [&_.summary]:block [&_.btns]:m-0 [&_.ovl]:m-0
            [@media(max-width:47.5em)]:mt-auto [@media(max-width:47.5em)]:pt-3
            [@media(max-width:47.5em)]:[&_.btns_.btn]:flex-[1_1_0] [@media(max-width:47.5em)]:[&_.btns_.btn]:px-[0.625rem]
            [@media(max-width:47.5em)]:[&_.btns_.btn.ghost]:[flex:0_1_auto]
            [@media(max-width:47.5em)]:[&_.btns_[data-send]]:[flex:1_0_100%] [@media(max-height:45em)]:mt-2.5
            [@media(max-height:45em)]:pt-3">
            {/* Changing the times can cause an overlap while the systems are out of view. */}
            {current !== null && current !== 2 && clashes.length > 0 && (
              <p className={overlapWarning} role="status">{clashes[0]}{clashes.length > 1 && <Num> +{clashes.length - 1}</Num>}</p>
            )}
            {showFoot && requester && (
              <ReviewerPicker admins={admins} value={reviewer?.id ?? ''} invalid={reviewerMissing && !reviewer} onChange={setPickedReviewer} />
            )}
            {showFoot && <p className="summary mt-2.5 text-(--mute) flex flex-wrap items-center gap-y-1" aria-live="polite">{peopleLine}</p>}
            {current !== null && triedOn(current) && !valid(current) && <p className="neg [animation:dt-enter_var(--t-page)_var(--ease-enter)] text-(--danger)" role="alert">{t('x.fixErrors')}</p>}
            <div className={buttonRow}>
              {showFoot && (
                <Button type="submit" data-send variant="default" busy={saving === 'send'} disabled={!!saving}>
                  {sendLabel}
                </Button>
              )}
              {advance && <Button type="button" className="wnext" variant={showFoot ? 'outline' : 'default'} onClick={next}>{advance}</Button>}
              {showFoot && isDraft && (
                <Button type="button" busy={saving === 'draft'} disabled={!!saving} onClick={() => save(true)}>{t(reviewing ? 'form.submitEdit' : requester ? 'req.saveDraft' : 'form.saveDraft')}</Button>
              )}
              {current !== null && current > 0 && <Button type="button" variant="ghost" onClick={() => go((current - 1) as Step)}>{t('form.prev')}</Button>}
              {showFoot && <Button asChild variant="ghost" className="wcancel [@media(max-width:47.5em)]:[.formfoot_&]:hidden"><Link to={back}>{t('common.cancel')}</Link></Button>}
            </div>
          </footer>
        </div>
      </div>

      <PeopleSheet open={picker === 'contact'} onOpenChange={(v) => !v && setPicker(null)} title={t('form.contact')}
        taken={new Set(contact ? [contact.email] : [])} withGroups={false} single onPick={(p) => p[0] && setContact(p[0])} />
    </form>
  )
}

/* ------------------------------------------------------------------ steps + motion */

type Step = 0 | 1 | 2 | 3
const STEPS: Step[] = [0, 1, 2, 3]
const STEP_KEYS = ['form.s1', 'form.s2', 'form.s3', 'form.s4'] as const

/**
 * Side stepper (inline-start, so it flips in Hebrew) with the answer under each finished
 * step. On small screens it becomes a compact four-part progress bar at the top.
 * Every step can be opened from here.
 */
function Stepper({ titles, brief, current, done, onGo }: { titles: string[]; brief: Record<Step, ReactNode>; current: Step | null; done: Set<Step>; onGo: (s: Step) => void }) {
  const { t } = useI18n()
  return (
    <nav className="stepper [&_ol]:grid [&_ol]:gap-2.5 [&_.st]:block [&_.st]:relative [&_.st]:min-w-0 [&_.st]:whitespace-normal
      [&_.st_button]:relative [&_.st_button]:z-[1] [&_.st_button]:flex [&_.st_button]:gap-2.5
      [&_.st_button]:items-start [&_.st_button]:w-full [&_.st_button]:text-start [&_.st_button]:py-1
      [&_.st_button]:px-0 [&_.st_button]:rounded-(--r) [&_.st_button]:text-(--mute) [&_.st_button]:text-[0.9375rem]
      [&_.st_button]:leading-[1.5rem] [&_.st_button]:[transition:color_0.2s_ease] [&_.st_button:hover]:text-(--ink)
      [&_.st-current_button]:text-(--ink) [&_.st-current_button]:font-[600] [&_.st-done_button]:text-(--ink2)
      [&_.st:not(:last-child)::after]:content-[''] [&_.st:not(:last-child)::after]:absolute
      [&_.st:not(:last-child)::after]:start-[0.70312rem] [&_.st:not(:last-child)::after]:top-8
      [&_.st:not(:last-child)::after]:bottom-[-0.625rem] [&_.st:not(:last-child)::after]:w-[1.5px]
      [&_.st:not(:last-child)::after]:[background:linear-gradient(var(--ink2),var(--ink2))_top/100%_0%_no-repeat_var(--line2)]
      [&_.st:not(:last-child)::after]:[transition:background-size_0.35s_var(--ease-enter)]
      [&_.st.st-done:not(:last-child)::after]:[background-size:100%_100%] [@media(max-width:47.5em)]:[&_ol]:grid
      [@media(max-width:47.5em)]:[&_ol]:grid-cols-[repeat(4,_minmax(0,_1fr))]
      [@media(max-width:47.5em)]:[&_ol]:gap-1.5 [@media(max-width:47.5em)]:[&_.st_button]:flex-col
      [@media(max-width:47.5em)]:[&_.st_button]:items-stretch [@media(max-width:47.5em)]:[&_.st_button]:gap-1.5
      [@media(max-width:47.5em)]:[&_.st_button]:py-1 [@media(max-width:47.5em)]:[&_.st_button]:px-0
      [@media(max-width:47.5em)]:[&_.st_button]:text-[0.8125rem]
      [@media(max-width:47.5em)]:[&_.st_button]:leading-[1.25] [@media(max-width:47.5em)]:[&_.st_button]:rounded-[0]
      [@media(max-width:47.5em)]:[&_.st::after]:[display:none]! [@media(min-height:31.25em)]:[.wiz-page_&]:min-h-0" aria-label={t('form.steps')}>
      <ol>
        {STEPS.map((s) => {
          const state = current === s ? 'current' : done.has(s) ? 'done' : 'todo'
          return (
            <li key={s} className={`st items-center gap-[0.4375rem] text-[0.875rem] text-(--ink2) font-[500] st-${state}`}>
              <button type="button" onClick={() => onGo(s)} aria-current={state === 'current' ? 'step' : undefined}>
                <span className="st-dot [.stepper_&]:w-6 [.stepper_&]:h-6 [.stepper_&]:rounded-[50%] [.stepper_&]:flex-none [.stepper_&]:grid
                  [.stepper_&]:place-items-center [.stepper_&]:text-[0.8125rem] [.stepper_&]:font-[600] [.stepper_&]:tabular-nums
                  [.stepper_&]:bg-(--bg) [.stepper_&]:text-(--mute) [.stepper_&]:[box-shadow:inset_0_0_0_1.5px_var(--line2)]
                  [.stepper_&]:[transition:background-color_0.2s_ease,_color_0.2s_ease,_box-shadow_0.2s_ease]
                  [.stepper_.st-current_&]:bg-(--ink) [.stepper_.st-current_&]:text-(--bg)
                  [.stepper_.st-current_&]:[box-shadow:inset_0_0_0_1.5px_var(--ink)] [.stepper_.st-done_&]:bg-(--soft)
                  [.stepper_.st-done_&]:text-(--ink) [.stepper_.st-done_&]:[box-shadow:inset_0_0_0_1.5px_var(--soft)]
                  [@media(max-width:47.5em)]:[.stepper_.st_&]:w-auto [@media(max-width:47.5em)]:[.stepper_.st_&]:h-[0.1875rem]
                  [@media(max-width:47.5em)]:[.stepper_.st_&]:rounded-[2px] [@media(max-width:47.5em)]:[.stepper_.st_&]:text-[0px]
                  [@media(max-width:47.5em)]:[.stepper_.st_&]:[box-shadow:none]
                  [@media(max-width:47.5em)]:[.stepper_.st_&]:bg-(--line2)
                  [@media(max-width:47.5em)]:[.stepper_&_svg]:[display:none]!
                  [@media(max-width:47.5em)]:[.stepper_.st-done_&]:bg-(--ink2)
                  [@media(max-width:47.5em)]:[.stepper_.st-current_&]:bg-(--ink)" aria-hidden="true">{state === 'done' ? <DrawnCheck /> : s + 1}</span>
                <span className="st-l [.stepper_&]:min-w-0 [@media(max-width:47.5em)]:[.stepper_&]:text-balance">
                  {titles[s]}
                  <span className="sr-only">, {t(state === 'done' ? 'form.stepDone' : state === 'current' ? 'form.stepCurrent' : 'form.stepUpcoming')}</span>
                  {state === 'done' && <small className="st-b [.stepper_&]:[display:-webkit-box] [.stepper_&]:[-webkit-box-orient:vertical]
                    [.stepper_&]:[-webkit-line-clamp:2] [.stepper_&]:overflow-hidden [.stepper_&]:wrap-anywhere
                    [.stepper_&]:text-[0.84375rem] [.stepper_&]:font-[400] [.stepper_&]:leading-[1.4] [.stepper_&]:text-(--mute)
                    [.stepper_&]:[animation:dt-fade_0.2s_ease] [@media(max-width:47.5em)]:[.stepper_&]:[display:none]!">{brief[s]}</small>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { celebrate } from '@/lib/celebrate'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Loader2, Mail, Plus, Sparkles, Trash2, Undo2, UserRoundPen } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from '@yusufceng1z/ding-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Av, LoadError, Num, SevDot, Skel } from '@/components/bits'
import { DateTimeField, type TimeDraft } from '@/components/date-time'
import { Facts, GroupedPeople, InformedChips, Prose, SystemsList, WhenLine } from '@/components/downtime-view'
import {
  ensureUsers, PeopleChips, PeopleSheet, personFromUser, SystemCombo, TagInput, type CatalogItem, type PickedPerson,
} from '@/components/pickers'
import { useUser } from '@/lib/auth'
import { celebrate } from '@/lib/celebrate'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, participants, pb, type Downtime } from '@/lib/pb'
import { fetchGroupSuggestions, fetchOverlaps, useAction, useDowntime, useGroups, useSeverities, useTags, useTargets } from '@/lib/queries'
import { normalizeEmail } from '@/lib/utils'
import './downtime-form.css'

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
  if ((sourceId && isPending) || sevPending) return <div className="form grid gap-4"><Skel h={36} className="w-64" /><Skel h={320} /></div>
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

const QUICK = [30, 60, 120, 240]
const ROLLBACK = [0, 15, 30, 60]

function DowntimeForm({ id, copyId, existing, defaultSeverity }: { id?: string; copyId?: string; existing?: Downtime; defaultSeverity: string }) {
  const editing = !!id
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { t, tn } = useI18n()
  const f = useFormat()
  const me = useUser()

  const { data: targets = [] } = useTargets()
  const { data: tags = [] } = useTags()
  const { data: severities = [] } = useSeverities()
  const { data: groups = [] } = useGroups()

  const [name, setName] = useState(existing ? existing.name + (copyId ? (t('app') === 'השבתות' ? ' (עותק)' : ' (copy)') : '') : '')
  const [purpose, setPurpose] = useState(existing?.purpose ?? '')
  const [meaning, setMeaning] = useState(existing?.meaning ?? '')
  const [rollback, setRollback] = useState(existing?.rollback_minutes ?? 0)
  const [contact, setContact] = useState<PickedPerson | null>(() => {
    const u = existing ? existing.expand?.contact ?? existing.expand?.creator : me
    return u ? personFromUser(u) : null
  })
  const [start, setStart] = useState<Date>(() => {
    if (existing?.start && !copyId) return new Date(existing.start)
    const s = nextEvening()
    if (existing?.start) s.setHours(new Date(existing.start).getHours(), new Date(existing.start).getMinutes())
    return s
  })
  const [end, setEnd] = useState<Date>(() => {
    const len = existing?.start && existing.end ? new Date(existing.end).getTime() - new Date(existing.start).getTime() : 2 * 3600_000
    if (existing?.end && !copyId) return new Date(existing.end)
    return new Date(start.getTime() + len)
  })
  // What was typed when it isn't a date and time. start/end are stale until it is corrected.
  const [startDraft, setStartDraft] = useState<TimeDraft | null>(null)
  const [endDraft, setEndDraft] = useState<TimeDraft | null>(null)
  const timesTyped = !startDraft && !endDraft
  const [rows, setRows] = useState<AffectedRow[]>(() => initialRows(existing, copyId, defaultSeverity))
  const [tagNames, setTagNames] = useState<string[]>(() => existing?.expand?.tags?.map((tg) => tg.name) ?? [])
  const [approvers, setApprovers] = useState<PickedPerson[]>(() => pickPeople(existing, 'approve'))
  const [informed, setInformed] = useState<PickedPerson[]>(() => pickPeople(existing, 'inform'))
  const [picker, setPicker] = useState<null | 'approve' | 'inform' | 'contact'>(null)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const { run, busy: saving } = useAction()
  useEffect(() => {
    if (openRow) formRef.current?.querySelector('.sysrow:last-of-type')?.scrollIntoView({ block: 'nearest' })
  }, [openRow])
  const formRef = useRef<HTMLFormElement>(null)

  const setStartKeep = (s: Date) => {
    const len = end.getTime() - start.getTime()
    setStart(s)
    if (len > 0 && !endDraft) setEnd(new Date(s.getTime() + len))
  }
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

  const minutes = timesTyped ? Math.round((end.getTime() - start.getTime()) / 60000) : 0
  const visibleSuggestions = suggestions.filter((s) => {
    const g = groups.find((x) => x.id === s.groupId)
    if (!g) return false
    const list = s.kind === 'approve' ? approvers : informed
    return !(g.expand?.members ?? []).every((m) => list.some((p) => normalizeEmail(p.email) === normalizeEmail(m.email)))
  })

  const minutes = start && end ? Math.round((end.getTime() - start.getTime()) / 60000) : 0
  const quick = (m: number | 'night') => {
    setEndDraft(null)
    if (m === 'night') {
      setStartDraft(null)
      const s = new Date(start)
      s.setHours(22, 0, 0, 0)
      const e = new Date(s)
      e.setDate(e.getDate() + 1)
      e.setHours(6, 0, 0, 0)
      setStart(s)
      setEnd(e)
    } else setEnd(new Date(start.getTime() + m * 60000))
  }
  const night = start.getHours() === 22 && start.getMinutes() === 0 && end.getHours() === 6 && end.getMinutes() === 0 && minutes > 0 && minutes < 1440
  
  const filled = rows.filter((r) => r.target.trim())
  const needsTarget = (row: AffectedRow) => !!row.note.trim() && !row.target.trim()
  const errors = {
    name: !name.trim() ? t('form.needName') : '',
    times: !timesTyped ? t('form.badTime') : !(end > start) ? t('form.needTimes') : '',
    systems: rows.some(needsTarget) ? t('form.needTarget') : filled.some((r) => !r.severity) ? t('form.needSeverity') : '',
  }
  const isDraft = !editing || existing?.status === 'draft'

  /* ---------------------------------------------------------------- steps
   * The page is as tall as the screen and shows one step, so the buttons are always
   * there. Finished steps show their answer in the stepper. Editing an existing downtime
   * opens on an overview of all four, drawn like the downtime page.
   */
  const [current, setCurrent] = useState<Step | null>(editing ? null : 0)
  const [done, setDone] = useState<Set<Step>>(() => new Set<Step>(editing ? STEPS : copyId ? [2] : []))
  const [tried, setTried] = useState<Set<Step>>(() => new Set())
  // What to focus once the opened step is on screen.
  const focusNext = useRef<{ step: Step; kind: 'heading' | 'error' } | null>(null)
  const [, setAttempt] = useState(0)
  const transition = (to: { step: Step; kind: 'heading' | 'error' }) => {
    focusNext.current = to
    setAttempt((n) => n + 1) // a second failed try on the same step must focus again
  const impactError = rows.some(needsTarget) ? 'form.needTarget'
    : filled.some((r) => !r.severity) ? 'form.needSeverity' : undefined
  const errors = [nameError, scheduleError, impactError]
  const invalid = (index: number) => checked.includes(index) && !!errors[index]

  function showError(index: number) {
    setChecked((previous) => previous.includes(index) ? previous : [...previous, index])
    if (!editing) setStep(index)
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  }
  useLayoutEffect(() => {
    const to = focusNext.current
    if (!to) return
    focusNext.current = null
    const section = formRef.current?.querySelector<HTMLElement>(`[data-step="${to.step}"]`)
    const target = (to.kind === 'error' && section?.querySelector<HTMLElement>('[aria-invalid="true"]')) || section?.querySelector('h2')
    target?.focus({ preventScroll: true })
    if (to.kind === 'error') target?.scrollIntoView({ block: 'nearest' })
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
    else toast.success(editing && !asDraft ? t('common.saved') : t('form.drafted'))
  }

  const isDraft = !editing || existing?.status === 'draft'
  const targetName = (tid: string) => targets.find((x) => x.id === tid)?.name ?? ''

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
  const err = (k: keyof typeof errors, s: Step, idAttr: string) => triedOn(s) && errors[k] ? <p className="ferr" id={idAttr} role="alert">{errors[k]}</p> : null
  const title = t(editing ? 'form.editTitle' : copyId ? 'form.copyTitle' : 'form.newTitle')
  const back = editing ? `/downtimes/${id}` : copyId ? `/downtimes/${copyId}` : '/'
  const rbBy = rollback > 0 && minutes > 0 ? f.hm(new Date(end.getTime() - rollback * 60000)) : null
  const nameBad = triedOn(0) && !!errors.name
  const timesBad = !!errors.times
  const peopleLine = editing && existing?.status !== 'draft' ? t('form.summaryEdit')
    : total === 0 ? t('form.summaryNone')
      : t('form.summary', { total: tn('common.people', total), approve: approvers.length, fresh, inform: informedOnly.length })
  // Editing: saving is always one click away. Planning: the actions come with the last step.
  const showFoot = editing || current === null || current === 3
  const sevOf = (sid: string) => severities.find((s) => s.id === sid)

  /* ---------------------------------------------------------------- step bodies */

  const editDetails = (
    <>
      <div className={`f ${nameBad ? 'bad' : ''}`}>
        <label htmlFor="name">{t('form.name')}</label>
        <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('form.namePh')} required
          aria-invalid={nameBad || undefined} aria-describedby={nameBad ? 'name-error' : undefined} />
        {err('name', 0, 'name-error')}
      </div>
      <div className="pair">
      <div className="f">
        <label htmlFor="purpose">{t('form.purpose')} <small>{t('common.optional')}</small></label>
        <textarea id="purpose" rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={t('form.purposePh')} />
      </div>
      <div className="f">
        <label htmlFor="meaning">{t('form.meaning')} <small>{t('common.optional')}</small></label>
        <textarea id="meaning" rows={2} value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder={t('form.meaningPh')} />
      </div>
      </div>
      <div className="pair">
      <div className="f">
        <span id="contact-label">{t('form.contact')}</span>
        <div className="inline-row" role="group" aria-labelledby="contact-label">
          {contact && <span className="chip solo-chip" title={contact.email}><bdi>{contact.name}</bdi></span>}
          <button type="button" className="link" onClick={() => setPicker('contact')}>{t(contact ? 'form.contactChange' : 'form.contactPick')}</button>
        </div>
        <p className="hint">{t('form.contactHint')}</p>
      </div>
      <div className="f">
        <span>{t('form.tags')} <small>{t('common.optional')}</small></span>
        <TagInput items={tags} value={tagNames} onChange={setTagNames} />
      </div>
      </div>
    </>
  )

  const editSchedule = (
    <>
      <div className="f2">
        <div className={`f ${timesBad && timesTyped ? 'bad' : ''}`}>
          <label htmlFor="starts">{t('form.starts')}</label>
          <DateTimeField id="starts" label={t('form.starts')} value={start} onChange={setStartKeep} draft={startDraft} onDraft={setStartDraft} describedBy={startDraft ? 'time-error' : undefined} />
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
        <div className={`f ${timesBad && timesTyped ? 'bad' : ''}`}>
          <label htmlFor="ends">{t('form.ends')}</label>
          <DateTimeField id="ends" label={t('form.ends')} value={end} onChange={setEnd} draft={endDraft} onDraft={setEndDraft}
            invalid={timesBad && timesTyped} describedBy={endDraft || (timesBad && timesTyped) ? 'time-error' : undefined} />
        </div>
      </div>
      {timesBad && <p className="ferr" id="time-error" role="alert">{errors.times}</p>}
      <div className="lenrow">
        <span className="lenv" aria-live="polite">{t('form.length', { len: minutes > 0 ? f.duration(minutes) : '—' })}</span>
        <span className="muted">{t('form.quick')}</span>
        {QUICK.map((m) => (
          <button key={m} type="button" className={`pill ${minutes === m ? 'on' : ''}`} aria-pressed={minutes === m} onClick={() => quick(m)}>
            <Num>{f.duration(m)}</Num>
          </button>
        ))}
        <button type="button" className={`pill ${night ? 'on' : ''}`} aria-pressed={night} onClick={() => quick('night')}>{t('form.allNight')}</button>
      </div>
      <div className="f">
        <span id="rb-label">{t('form.rollback')}</span>
        <div className="inline-row" role="group" aria-labelledby="rb-label">
          {ROLLBACK.map((m) => (
            <button key={m} type="button" className={`pill ${rollback === m ? 'on' : ''}`} aria-pressed={rollback === m} onClick={() => setRollback(m)}>
              {m ? <><Num>{m}</Num> {t('x.min')}</> : t('form.rollbackNone')}
            </button>
          ))}
          <input id="rollback" className="mini" type="number" min={0} step={5} inputMode="numeric" aria-label={t('form.rollbackCustom')}
            placeholder={t('x.other')} value={ROLLBACK.includes(rollback) ? '' : rollback}
            onChange={(e) => setRollback(Math.max(0, Math.round(Number(e.target.value) || 0)))} />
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
        <p className={`hint ${rollback > minutes && minutes > 0 ? 'warn' : ''}`} aria-live="polite">
          {rollback > minutes && minutes > 0 ? t('form.rollbackTooLong')
            : rbBy ? <>{t('form.rollbackBy', { time: '' }).replace(/\.$/, '')}<Num>{rbBy}</Num>.</> : t('form.rollbackHint')}
        </p>
      </div>
    </>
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
            ))}
          </div>
        )
      })}
      <button type="button" className="btn" onClick={() => { const r = newRow(defaultSeverity); setRows((rs) => [...rs, r]); setOpenRow(r.key) }}>
        + {filled.length ? t('form.addAnother') : t('x.addSystem')}
      </button>
      <p className="hint">{t('form.severityHint')}</p>
    </>
  )

  const clashes = filled.flatMap((r) => overlaps.filter((o) => o.target === targetOf(r))
    .map((o) => t('form.overlap', { target: r.target.trim(), name: o.name, when: f.day(o.start) })))

  const viewSystems = (
    <div className="wsum">
      {filled.length === 0 ? <p className="muted">{t('form.noSystems')}</p> : (
        <div>
          <LoadError q={overlapCheck} text={t('load.overlaps')} />
          {clashes.map((text, i) => <p key={i} className="ovl">{text}</p>)}
          <SystemsList rows={filled.map((r) => ({
            key: r.key, name: r.target.trim(), color: sevOf(r.severity)?.color, severity: f.severity(sevOf(r.severity)), note: r.note.trim(),
          }))} />
        </div>
      )}
    </div>
  )

  const editPeople = (
    <>
      <p className="hint lead-h">{t('form.peopleHint')}</p>
      {uniqueTargets.map((tid, i) => {
        const list = (suggestions[i]?.data ?? [])
          .map((s) => groups.find((g) => g.id === s.groupId))
          .filter((g, j, all) => g && all.findIndex((x) => x?.id === g.id) === j)
          .filter((g) => !inList(approvers, g!.name, g!.expand?.members ?? []) && !inList(informed, g!.name, g!.expand?.members ?? []))
        if (!list.length) return null
        const sysName = targets.find((x) => x.id === tid)?.name ?? ''
        return (
          <div key={tid} className="sugg">
            <span className="muted">{t('form.suggest', { systems: sysName })}</span>
            {list.map((g) => {
              const people = (g!.expand?.members ?? []).map((u) => personFromUser(u, g!.name))
              return (
                <span key={g!.id} className="schip">
                  <bdi>{t('pp.group', { name: g!.name, n: people.length })}</bdi>
                  <button type="button" className="link sm" onClick={() => { addTo('approve', people); toast.success(t('x.added', { name: g!.name, list: t('form.approvers') })) }}>+ {t('x.toApprove')}</button>
                  <button type="button" className="link sm" onClick={() => { addTo('inform', people); toast.success(t('x.added', { name: g!.name, list: t('form.informed') })) }}>+ {t('x.toInform')}</button>
                </span>
              )
            })}
          </div>
        )
      })}
      <div className="pair">
      <div className="f">
        <span>{t('form.approvers')}</span>
        <PeopleChips value={approvers} onChange={setApprovers} onAdd={() => setPicker('approve')} />
      </div>
      <div className="f">
        <span>{t('form.informed')}</span>
        <PeopleChips value={informedOnly} onAdd={() => setPicker('inform')}
          onChange={(v) => setInformed([...v, ...informed.filter((p) => approverEmails.has(normalizeEmail(p.email)))])} />
        <p className="hint">{t('form.bothLists')}</p>
      </div>
      </div>
    </>
  )

  const viewPeople = (
    <div className="wsum">
      {total === 0 ? <p className="muted">{t('form.noPeople')}</p> : (
        <>
          {approvers.length > 0 && (
            <section>
              <h3 className="sec-h">{t('detail.approvals')} <span className="count">{approvers.length}</span></h3>
              <GroupedPeople people={approvers} keyOf={(p) => p.email} groupOf={(p) => p.group} searchOf={(p) => [p.name, p.email].join(' ')}
                renderPerson={(p) => (
                  <li className="person">
                    <Av name={p.name} />
                    <span className="pm">
                      <b><bdi>{p.name || p.email}</bdi></b>
                      <small><bdi dir="ltr">{p.email}</bdi></small>
                    </span>
                  </li>
                )} />
            </section>
          )}
          {informedOnly.length > 0 && (
            <section>
              <h3 className="sec-h">{t('detail.informed')}</h3>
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
    <div className="wstep-h">
      <h2 id={`step-h-${s}`} tabIndex={-1}>{stepTitle(s)}</h2>
      {view && (
        <button type="button" className="link sm" aria-label={t('form.editStepLabel', { step: stepTitle(s) })} onClick={() => go(s)}>
          {t('form.editStep')}
        </button>
      )}
    </div>
  )
  const advance = current === null ? null : nextOf(current) !== undefined ? t('form.next') : current < 3 || editing ? t('form.doneStep') : null

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="page form wiz-page">
      {current !== null && current < 3 && <button type="submit" hidden />}
      <header className="wiz-head">
        <Link to={back} className="back"><span className="flip">←</span> {editing || copyId ? t('common.back') : t('detail.back')}</Link>
        <h1>{title}</h1>
      </header>

      <div className="wiz">
        <Stepper titles={STEPS.map(stepTitle)} brief={brief} current={current} done={done} onGo={go} />

        <div className="wiz-main">
          {current === null ? (
            <div className="wbody woverview wopen">
              {STEPS.map((s) => (
                <section key={s} data-step={s} className="wstep is-view" aria-labelledby={`step-h-${s}`}>
                  {head(s, true)}
                  {bodies[s].view}
                </section>
              ))}
            </div>
          ) : (
            <section key={current} data-step={current} className="wstep is-edit wopen" aria-labelledby={`step-h-${current}`}>
              {head(current, false)}
              <div className="wbody">{bodies[current].edit}</div>
            </section>
          )}

          <footer className="formfoot">
            {/* Changing the times can cause an overlap while the systems are out of view. */}
            {current !== null && current !== 2 && clashes.length > 0 && (
              <p className="ovl" role="status">{clashes[0]}{clashes.length > 1 && <Num> +{clashes.length - 1}</Num>}</p>
            )}
            {showFoot && <p className="summary" aria-live="polite">{peopleLine}</p>}
            {current !== null && triedOn(current) && !valid(current) && <p className="neg" role="alert">{t('x.fixErrors')}</p>}
            <div className="btns">
              {showFoot && (
                <button type="submit" data-send className="btn primary" disabled={!!saving}>
                  {editing && existing?.status !== 'draft' ? t('form.submitEdit') : t('form.submit')}
                </button>
              )}
              {advance && <button type="button" className={`btn wnext ${showFoot ? '' : 'primary'}`} onClick={next}>{advance}</button>}
              {showFoot && isDraft && (
                <button type="button" className="btn" disabled={!!saving} onClick={() => save(true)}>{t('form.saveDraft')}</button>
              )}
              {current !== null && current > 0 && <button type="button" className="btn ghost" onClick={() => go((current - 1) as Step)}>{t('form.prev')}</button>}
              {showFoot && <Link to={back} className="btn ghost wcancel">{t('common.cancel')}</Link>}
            </div>
          </footer>
        </div>
      </div>

      <PeopleSheet open={picker === 'approve' || picker === 'inform'} onOpenChange={(v) => !v && setPicker(null)}
        title={t(picker === 'inform' ? 'form.informed' : 'form.approvers')} taken={taken}
        onPick={(p) => {
          if (!picker || picker === 'contact') return
          addTo(picker, p)
          const label = p[0]?.group ?? p[0]?.name ?? ''
          toast.success(t('x.added', { name: label, list: t(picker === 'approve' ? 'form.approvers' : 'form.informed') }))
        }} />
      <PeopleSheet open={picker === 'contact'} onOpenChange={(v) => !v && setPicker(null)} title={t('form.contact')}
        taken={new Set(contact ? [contact.email] : [])} withGroups={false} single onPick={(p) => p[0] && setContact(p[0])} />
    </form>
  )
}

/* ------------------------------------------------------------------ steps + motion */

type Step = 0 | 1 | 2 | 3
const STEPS: Step[] = [0, 1, 2, 3]
const STEP_KEYS = ['form.s1', 'form.s2', 'form.s3', 'form.s4'] as const

function Check() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Side stepper (inline-start, so it flips in Hebrew) with the answer under each finished
 * step. On small screens it becomes a compact four-part progress bar at the top.
 * Every step can be opened from here.
 */
function Stepper({ titles, brief, current, done, onGo }: { titles: string[]; brief: Record<Step, ReactNode>; current: Step | null; done: Set<Step>; onGo: (s: Step) => void }) {
  const { t } = useI18n()
  return (
    <nav className="stepper" aria-label={t('form.steps')}>
      <ol>
        {STEPS.map((s) => {
          const state = current === s ? 'current' : done.has(s) ? 'done' : 'todo'
          return (
            <li key={s} className={`st st-${state}`}>
              <button type="button" onClick={() => onGo(s)} aria-current={state === 'current' ? 'step' : undefined}>
                <span className="st-dot" aria-hidden="true">{state === 'done' ? <Check /> : s + 1}</span>
                <span className="st-l">
                  {titles[s]}
                  <span className="sr-only">, {t(state === 'done' ? 'form.stepDone' : state === 'current' ? 'form.stepCurrent' : 'form.stepUpcoming')}</span>
                  {state === 'done' && <small className="st-b">{brief[s]}</small>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

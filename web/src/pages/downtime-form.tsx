import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Av, MoreText, Num, SevDot, Skel } from '@/components/bits'
import { DateTimeField } from '@/components/date-time'
import { Facts, SystemItem } from '@/components/downtime-view'
import {
  ensureUsers, PeopleChips, PeopleSheet, personFromUser, SystemCombo, TagInput, type CatalogItem, type PickedPerson,
} from '@/components/pickers'
import { useUser } from '@/lib/auth'
import { celebrate } from '@/lib/celebrate'
import { useFormat, useI18n } from '@/lib/i18n'
import { affected, participants, pb, type Downtime } from '@/lib/pb'
import { fetchGroupSuggestions, fetchOverlaps, useAction, useDowntime, useGroups, useSeverities, useTags, useTargets } from '@/lib/queries'
import './downtime-form.css'
import { normalizeEmail } from '@/lib/utils'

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
  const [rows, setRows] = useState<AffectedRow[]>(() => initialRows(existing, copyId, defaultSeverity))
  const [tagNames, setTagNames] = useState<string[]>(() => existing?.expand?.tags?.map((tg) => tg.name) ?? [])
  const [approvers, setApprovers] = useState<PickedPerson[]>(() => pickPeople(existing, 'approve'))
  const [informed, setInformed] = useState<PickedPerson[]>(() => pickPeople(existing, 'inform'))
  const [picker, setPicker] = useState<null | 'approve' | 'inform' | 'contact'>(null)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const { run, busy: saving } = useAction()
  const formRef = useRef<HTMLFormElement>(null)

  const setStartKeep = (s: Date) => {
    const len = end.getTime() - start.getTime()
    setStart(s)
    if (len > 0) setEnd(new Date(s.getTime() + len))
  }
  const updateRow = (key: string, patch: Partial<AffectedRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  // Known target ids for suggestions and overlap checks.
  const byName = useMemo(() => new Map(targets.map((x) => [x.name.toLowerCase(), x.id])), [targets])
  const targetOf = (r: AffectedRow) => byName.get(r.target.trim().toLowerCase())
  const targetIds = rows.map(targetOf).filter(Boolean) as string[]
  const tKey = targetIds.join(',')
  const startIso = start.toISOString()
  const endIso = end.toISOString()
  const { data: overlaps = [] } = useQuery({
    queryKey: ['overlaps', 'form', tKey, startIso, endIso, id ?? ''],
    enabled: targetIds.length > 0 && end > start,
    queryFn: () => fetchOverlaps(targetIds, startIso, endIso, id ?? ''),
  })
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

  const minutes = Math.round((end.getTime() - start.getTime()) / 60000)
  const quick = (m: number | 'night') => {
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
  const night = start.getHours() === 22 && start.getMinutes() === 0 && end.getHours() === 6 && end.getMinutes() === 0 && minutes > 0 && minutes < 1440

  const filled = rows.filter((r) => r.target.trim())
  const needsTarget = (row: AffectedRow) => !!row.note.trim() && !row.target.trim()
  const errors = {
    name: !name.trim() ? t('form.needName') : '',
    times: !(end > start) ? t('form.needTimes') : '',
    systems: rows.some(needsTarget) ? t('form.needTarget') : filled.some((r) => !r.severity) ? t('form.needSeverity') : '',
  }
  const isDraft = !editing || existing?.status === 'draft'

  /* ---------------------------------------------------------------- steps
   * One step is open at a time. A step finished with Next folds into a read-only
   * summary that looks like the downtime page. Editing an existing downtime opens
   * with every step folded ("review"), so changing one part is one click.
   */
  const [current, setCurrent] = useState<Step | null>(editing ? null : 0)
  const [done, setDone] = useState<Set<Step>>(() => new Set<Step>(editing ? STEPS : copyId ? [2] : []))
  const [tried, setTried] = useState<Set<Step>>(() => new Set())
  const [focusReq, setFocusReq] = useState<{ step: Step; kind: 'heading' | 'error' } | null>(null)
  const reduce = useReducedMotion() ?? false

  const stepError = (s: Step) => [errors.name, errors.times, errors.systems, null][s]
  const valid = (s: Step) => !stepError(s)
  const fail = (s: Step) => {
    setTried((cur) => new Set(cur).add(s))
    setFocusReq({ step: s, kind: 'error' })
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
    setDone(nd)
    setCurrent(j)
    setFocusReq({ step: j, kind: 'heading' })
  }
  /** Where Next leads from the open step: the next unfinished step, else back to the review. */
  const nextOf = (c: Step) => STEPS.find((k) => k > c && !done.has(k)) ?? STEPS.find((k) => k !== c && !done.has(k))
  function next() {
    if (current === null) return
    const c = current
    if (!valid(c)) return fail(c)
    const k = nextOf(c)
    setDone((cur) => new Set(cur).add(c))
    setCurrent(k ?? null)
    setFocusReq({ step: k ?? c, kind: 'heading' })
  }

  // Focus after the step is on screen: the first bad field, or the new step's heading.
  useEffect(() => {
    if (!focusReq) return
    let timer = 0
    const frame = requestAnimationFrame(() => {
      const root = formRef.current
      if (!root) return
      if (focusReq.kind === 'error') {
        const el = root.querySelector<HTMLElement>(`[data-step="${focusReq.step}"] [aria-invalid="true"]`)
        el?.focus({ preventScroll: true })
        // Let the step finish opening before measuring where the field is.
        timer = window.setTimeout(() => el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }), reduce ? 0 : DUR * 1000)
        return
      }
      const h = root.querySelector<HTMLElement>(`#step-h-${focusReq.step}`)
      h?.focus({ preventScroll: true })
      timer = window.setTimeout(() => {
        const sec = h?.closest('section')
        if (!sec) return
        const top = sec.getBoundingClientRect().top
        if (top < 0 || top > window.innerHeight * 0.55) sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
      }, reduce ? 0 : DUR * 1000)
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [focusReq, reduce])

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
      <div className="f">
        <label htmlFor="purpose">{t('form.purpose')} <small>{t('common.optional')}</small></label>
        <textarea id="purpose" rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={t('form.purposePh')} />
      </div>
      <div className="f">
        <label htmlFor="meaning">{t('form.meaning')} <small>{t('common.optional')}</small></label>
        <textarea id="meaning" rows={2} value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder={t('form.meaningPh')} />
      </div>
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
    </>
  )

  const editSchedule = (
    <>
      <div className="f2">
        <div className={`f ${timesBad ? 'bad' : ''}`}>
          <label htmlFor="starts">{t('form.starts')}</label>
          <DateTimeField id="starts" label={t('form.starts')} value={start} onChange={setStartKeep} />
        </div>
        <div className={`f ${timesBad ? 'bad' : ''}`}>
          <label htmlFor="ends">{t('form.ends')}</label>
          <DateTimeField id="ends" label={t('form.ends')} value={end} onChange={setEnd} invalid={timesBad} describedBy={timesBad ? 'time-error' : undefined} />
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
        </div>
        <p className={`hint ${rollback > minutes && minutes > 0 ? 'warn' : ''}`} aria-live="polite">
          {rollback > minutes && minutes > 0 ? t('form.rollbackTooLong')
            : rbBy ? <>{t('form.rollbackBy', { time: '' }).replace(/\.$/, '')}<Num>{rbBy}</Num>.</> : t('form.rollbackHint')}
        </p>
      </div>
    </>
  )

  const viewDetails = (
    <div className="wsum">
      <p className="s-title"><bdi>{name.trim() || t('form.untitled')}</bdi></p>
      {(purpose.trim() || meaning.trim()) && (
        <div className="prose-d">
          {purpose.trim() && <><h3 className="sec-h">{t('detail.purpose')}</h3><MoreText text={purpose} /></>}
          {meaning.trim() && <><h3 className="sec-h">{t('detail.meaning')}</h3><MoreText text={meaning} /></>}
        </div>
      )}
      <Facts contact={contact} hideRollback end={end} tags={tagNames.map((n) => ({ key: n, name: n }))} />
    </div>
  )

  const viewSchedule = (
    <div className="wsum">
      <div className="schedule-range">
        <div><Num>{f.hm(start)}</Num><span>{f.day(start)}</span></div>
        <span className="flip" aria-hidden="true">→</span>
        <div><Num>{f.hm(end)}</Num><span>{f.day(end)}</span></div>
        <span className="pill">{f.duration(minutes)}</span>
      </div>
      <Facts rollback={rollback} end={end} tags={[]} />
    </div>
  )

  const editSystems = (
    <>
      <p className="hint lead-h">{t('form.affectedHint')}</p>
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
            <input value={r.note} onChange={(e) => updateRow(r.key, { note: e.target.value })} placeholder={t('form.notePh')} aria-label={t('form.notePh')} />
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

  const viewSystems = (
    <div className="wsum">
      {filled.length === 0 ? <p className="muted">{t('form.noSystems')}</p> : (
        <>
          {filled.flatMap((r) => {
            const tid = targetOf(r)
            return tid ? overlaps.filter((o) => o.target === tid).map((o) => (
              <p key={r.key + o.id} className="ovl">{t('form.overlap', { target: r.target, name: o.name, when: f.day(o.start) })}</p>
            )) : []
          })}
          <ul className="systems">
            {filled.map((r) => (
              <SystemItem key={r.key} name={r.target.trim()} color={sevOf(r.severity)?.color} severity={f.severity(sevOf(r.severity))} note={r.note.trim()} />
            ))}
          </ul>
        </>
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
    </>
  )

  const viewPeople = (
    <div className="wsum">
      {total === 0 ? <p className="muted">{t('form.noPeople')}</p> : (
        <>
          {approvers.length > 0 && (
            <div className="wsum-part">
              <h3 className="sec-h">{t('detail.approvals')} <span className="count">{approvers.length}</span></h3>
              <ul className="people">
                {approvers.map((p) => (
                  <li key={p.email} className="person">
                    <Av name={p.name} />
                    <span className="pm">
                      <b><bdi>{p.name || p.email}</bdi></b>
                      <small>{p.group ? <><bdi>{p.group}</bdi> · </> : null}<span dir="ltr">{p.email}</span></small>
                    </span>
                    <span /><span />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {informedOnly.length > 0 && (
            <div className="wsum-part">
              <h3 className="sec-h">{t('detail.informed')}</h3>
              <ul className="chips">{informedOnly.map((p) => <li key={p.email} className="chip" title={p.email}><bdi>{p.name || p.email}</bdi></li>)}</ul>
            </div>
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

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="page form wiz-page">
      {current !== null && current < 3 && <button type="submit" hidden />}
      <Link to={back} className="back"><span className="flip">←</span> {editing || copyId ? t('common.back') : t('detail.back')}</Link>
      <header className="pagehead">
        <h1>{title}</h1>
        <p className="muted">{t('form.subtitle')}</p>
      </header>

      <div className="wiz">
        <Stepper titles={STEPS.map(stepTitle)} current={current} done={done} onGo={go} />

        <div className="wiz-main">
          {STEPS.map((s) => {
            const mode = current === s ? 'edit' : done.has(s) ? 'view' : null
            const bad = triedOn(s) && !valid(s)
            const nk = nextOf(s)
            const primary = nk !== undefined ? t('form.next') : s < 3 || editing ? t('form.doneStep') : null
            return (
              <AnimatePresence key={s} initial={false}>
                {mode && (
                  <motion.section key="step" data-step={s} className={`wstep ${mode === 'view' ? 'is-view' : 'is-edit'}`} aria-labelledby={`step-h-${s}`}
                    {...fold(reduce, 0.06)}>
                    <div className="wstep-h">
                      <h2 id={`step-h-${s}`} tabIndex={-1}>
                        <span className={`stepn ${mode === 'view' ? 'done' : ''}`} aria-hidden="true">{mode === 'view' ? <Check /> : s + 1}</span>
                        {stepTitle(s)}
                      </h2>
                      {mode === 'view' && (
                        <button type="button" className="link sm" aria-label={t('form.editStepLabel', { step: stepTitle(s) })} onClick={() => go(s)}>
                          {t('form.editStep')}
                        </button>
                      )}
                    </div>
                    <AnimatePresence initial={false}>
                      <Fold key={mode} reduce={reduce}>
                        <div className="wbody">{bodies[s][mode]}</div>
                      </Fold>
                    </AnimatePresence>
                    {mode === 'edit' && (primary || s > 0) && (
                      <div className="wacts">
                        {primary && <button type="button" className="btn primary" onClick={next}>{primary}</button>}
                        {s > 0 && <button type="button" className="btn ghost" onClick={() => go((s - 1) as Step)}>{t('form.prev')}</button>}
                        {bad && <span className="neg wacts-err" role="alert">{t('x.fixErrors')}</span>}
                      </div>
                    )}
                  </motion.section>
                )}
              </AnimatePresence>
            )
          })}

          {showFoot && (
            <footer className="formfoot enter">
              <p className="summary" aria-live="polite">{peopleLine}</p>
              <div className="btns">
                <button type="submit" data-send className="btn primary" disabled={!!saving}>
                  {editing && existing?.status !== 'draft' ? t('form.submitEdit') : t('form.submit')}
                </button>
                {isDraft && (
                  <button type="button" className="btn" disabled={!!saving} onClick={() => save(true)}>{t('form.saveDraft')}</button>
                )}
                <Link to={back} className="btn ghost">{t('common.cancel')}</Link>
              </div>
            </footer>
          )}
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

// The app's ease-out (see .enter / .pop in index.css). Everything in a step change
// shares it, so the fold, the new step and the stepper read as one motion.
const EASE = [0.2, 0.8, 0.2, 1] as const
const DUR = 0.26

/**
 * Height + opacity fold. Content is clipped only while it moves, so focus rings
 * and popovers are not cut off once it settles. With reduced motion: a short fade, no movement.
 */
function fold(reduce: boolean, delay = 0) {
  if (reduce) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.12 } },
      exit: { opacity: 0, transition: { duration: 0.08 } },
    }
  }
  return {
    initial: { height: 0, opacity: 0, y: 6, overflow: 'hidden' },
    animate: {
      height: 'auto', opacity: 1, y: 0,
      transition: { height: { duration: DUR, ease: EASE }, y: { duration: DUR, ease: EASE, delay }, opacity: { duration: 0.2, ease: EASE, delay } },
      transitionEnd: { overflow: 'visible' },
    },
    exit: {
      height: 0, opacity: 0, overflow: 'hidden',
      transition: { height: { duration: 0.22, ease: EASE }, opacity: { duration: 0.12, ease: EASE } },
    },
  }
}

/** A step body. While it leaves it is inert, so nothing in it can be clicked or read twice. */
function Fold({ reduce, children }: { reduce: boolean; children: ReactNode }) {
  const present = useIsPresent()
  return (
    <motion.div {...fold(reduce, 0.04)} inert={!present} aria-hidden={!present || undefined}>
      {children}
    </motion.div>
  )
}

function Check() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Side stepper (inline-start, so it flips in Hebrew). On small screens it becomes a
 * compact four-part progress bar at the top. Every step can be opened from here.
 */
function Stepper({ titles, current, done, onGo }: { titles: string[]; current: Step | null; done: Set<Step>; onGo: (s: Step) => void }) {
  const { t } = useI18n()
  const reached = current ?? 3
  return (
    <nav className="stepper" aria-label={t('form.steps')}>
      <p className="st-of" aria-hidden="true">{t('form.stepOf', { n: reached + 1, total: STEPS.length })}</p>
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
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      <span className="st-rail" aria-hidden="true">
        <motion.span className="st-fill" initial={false} animate={{ scaleY: reached / (STEPS.length - 1) }}
          transition={{ duration: DUR, ease: EASE }} />
      </span>
    </nav>
  )
}

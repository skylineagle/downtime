import { textButton, fieldGroup, searchField, pageHeading, personRow, buttonRow, avatarStyles, listRow, pickerBox, pickerList, backLink } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { SearchProgress } from '@/components/ui/search-progress'
import { Spinner } from '@/components/ui/spinner'
import { AnimatedNumber } from '@/components/ui/animated-number'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Av, Empty, LoadError, SearchIcon, Sheet, Skel } from '@/components/bits'
import { ensureUsers, PeopleSheet, useDebounced } from '@/components/pickers'
import { useFormat, useI18n } from '@/lib/i18n'
import { easeEnter } from '@/lib/motion'
import { linkOutlookGroup, searchOutlookGroups } from '@/lib/outlook-groups'
import { pb, type DirectoryGroup, type Group } from '@/lib/pb'
import { useAction, useGroups } from '@/lib/queries'

export default function GroupsPage() {
  const q = useGroups()
  const { data = [], isPending } = q
  const [params] = useSearchParams()
  const sel = params.get('g')
  const g = sel ? data.find((x) => x.id === sel) : undefined
  if (sel && isPending) return <Skel h={240} />
  if (g) return <GroupDetail key={g.id} g={g} />
  return <GroupList groups={data} loading={isPending} q={q} />
}

function GroupList({ groups, loading, q }: { groups: Group[]; loading: boolean; q: ReturnType<typeof useGroups> }) {
  const { t, tn } = useI18n()
  const f = useFormat()
  const [sheet, setSheet] = useState<null | 'new' | 'link'>(null)
  return (
    <div className="page groups [&_.f]:max-w-[26.25rem]">
      <header className={`${pageHeading} row-head flex justify-between items-end gap-4 flex-wrap [&_.btns]:m-0`}>
        <div><h1>{t('grp.title')}</h1><p className="muted text-(--mute)">{t('grp.subtitle')}</p></div>
        <div className={buttonRow}>
          <Button type="button" variant="default" onClick={() => setSheet('new')}>{t('grp.new')}</Button>
          <Button type="button" onClick={() => setSheet('link')}>{t('grp.link')}</Button>
        </div>
      </header>
      <LoadError q={q} />
      {loading ? <Skel h={160} /> : !q.data ? null : groups.length === 0 ? <Empty>{t('grp.empty')}</Empty> : (
        <ol className="rows [animation:dt-fade_0.18s_ease-out]">
          {groups.map((g) => {
            const members = g.expand?.members ?? []
            return (
              <li key={g.id}>
                <Link to={`/groups?g=${g.id}`} className={listRow}>
                  <span className="flex flex-col min-w-0 gap-[1px]">
                    <b className="r-name font-[500] wrap-anywhere [.st-cancelled_&]:line-through [.st-cancelled_&]:decoration-(--mute) [.st-cancelled_&]:text-(--mute)">{g.name}</b>
                    <span className="r-when text-(--mute) text-[0.875rem] [&_.sep]:mx-[0.25rem] [.groups_.rows_&]:whitespace-nowrap
                      [.groups_.rows_&]:overflow-hidden [.groups_.rows_&]:text-ellipsis">{members.slice(0, 6).map((m) => m.name).join(', ')}{members.length > 6 && ` +${members.length - 6}`}</span>
                  </span>
                  <span className="r-side text-end flex flex-col items-end gap-[2px] text-[0.875rem] [@media(max-width:43.75em)]:flex-row
                    [@media(max-width:43.75em)]:flex-wrap [@media(max-width:43.75em)]:items-center
                    [@media(max-width:43.75em)]:[gap:2px_0.625rem] [@media(max-width:43.75em)]:text-start">
                    <span>{tn('common.people', members.length)}</span>
                    {g.outlook_dn && <span className="text-mute text-[0.84375rem]">{t('grp.linked')}{g.synced_at && ` · ${t('grp.synced', { rel: f.relative(g.synced_at) })}`}</span>}
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      )}
      <NewGroupSheet open={sheet === 'new'} onClose={() => setSheet(null)} />
      <LinkSheet open={sheet === 'link'} onClose={() => setSheet(null)} />
    </div>
  )
}

function GroupDetail({ g }: { g: Group }) {
  const { t } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { run, busy } = useAction({ invalidate: [['groups']] })
  const [name, setName] = useState(g.name)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const members = g.expand?.members ?? []
  const linked = !!g.outlook_dn

  const saveName = () => {
    const n = name.trim()
    if (!n || n === g.name) return setName(g.name)
    void run('name', () => pb.collection('groups').update(g.id, { name: n }), t('common.saved'))
  }
  const setMembers = (ids: string[]) => run('members', () => pb.collection('groups').update(g.id, { members: ids }))
  const sync = async () => {
    const ok = await run('sync', async () => {
      await pb.send(`/api/groups/${g.id}/sync`, { method: 'POST' })
      await qc.invalidateQueries({ queryKey: ['groups'] })
    })
    if (ok) toast.success(t('grp.syncComplete'))
  }
  const remove = () => run('delete', async () => {
    await pb.collection('groups').delete(g.id)
    navigate('/groups')
    toast.success(t('x.deleted'))
  })

  return (
    <div className="page groups [animation:dt-enter_var(--t-page)_var(--ease-enter)] [&_.f]:max-w-[26.25rem]">
      <Link to="/groups" className={backLink}><span className="flip [[dir=rtl]_&]:inline-block [[dir=rtl]_&]:[transform:scaleX(-1)]">←</span> {t('grp.title')}</Link>
      <header className={pageHeading}>
        <h1>{g.name}</h1>
        {linked && <>
          <p className="muted text-(--mute)">
            {t('grp.linked')}{g.synced_at && ` · ${t('grp.synced', { rel: f.relative(g.synced_at) })}`} · {' '}
            <button type="button" className={textButton} disabled={busy === 'sync'} aria-busy={busy === 'sync' || undefined} onClick={sync}>{t('grp.syncNow')}</button>
            {busy === 'sync' && <Spinner className="inline-block size-3.5 ms-1.5 align-[-0.125rem]" />}
          </p>
          <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0">{t('grp.linkedText', { email: g.outlook_email ?? '' })}</p>
        </>}
      </header>
      <div className={fieldGroup}>
        <label htmlFor="gname">{t('grp.name')}</label>
        <Input id="gname" value={name} disabled={linked} onChange={(e) => setName(e.target.value)} onBlur={saveName}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()} />
      </div>
      <h2 className="sec-h [font:600_0.9375rem/1.4_var(--sans)] text-(--ink) [margin:0_0_0.75rem]">{t('grp.members')} <span className="count font-[500] text-(--mute) tabular-nums ms-1 [.sec-h_&]:text-(--mute) [.sec-h_&]:font-[500] [.sec-h_&]:ms-1"><AnimatedNumber value={members.length} /></span></h2>
      <ul className="people relative [border-top:1px_solid_var(--line)] [&>li]:[border-bottom:1px_solid_var(--line)]
        [.people_&]:[border-top:0] [.people_&]:ps-5 [.people_&>li:last-child]:[border-bottom:0]">
        <AnimatePresence initial={false} mode="popLayout">
        {members.map((m) => (
          <motion.li key={m.id} layout="position" className={personRow} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.14 } }} transition={{ duration: 0.24, ease: easeEnter }}>
            <Av name={m.name} />
            <span className="pm flex flex-col min-w-0 [&_b]:font-[500] [&_b]:wrap-anywhere [&_small]:wrap-anywhere"><b><bdi>{m.name || m.email}</bdi></b><small dir="ltr">{m.email}</small></span>
            <span />
            {linked ? <span /> : (
              <button type="button" className={`${textButton} sm`} disabled={busy === 'members'}
                onClick={() => setMembers(members.filter((x) => x.id !== m.id).map((x) => x.id))}>{t('common.remove')}</button>
            )}
          </motion.li>
        ))}
        </AnimatePresence>
      </ul>
      {!linked && <p className={buttonRow}><Button type="button" onClick={() => setAdding(true)}>+ {t('common.add')}</Button></p>}
      <p className="danger-zone mt-10 pt-5 [border-top:1px_solid_var(--line)]"><button type="button" className={`${textButton} danger`} onClick={() => setDeleting(true)}>{t('x.deleteGroup')}</button></p>

      <PeopleSheet open={adding} onOpenChange={setAdding} title={t('grp.members')} withGroups={false}
        taken={new Set(members.map((m) => m.email))}
        onPick={async (people) => {
          const ids = await ensureUsers(people)
          await setMembers([...members.map((m) => m.id), ...people.map((p) => ids.get(p.email)!).filter(Boolean)])
        }} />
      <Sheet open={deleting} onOpenChange={setDeleting} title={t('x.deleteGroup')}>
        <p className="muted text-(--mute)">{t('grp.confirmDelete', { name: g.name })}</p>
        <div className={buttonRow}>
          <Button type="button" variant="destructive" busy={busy === 'delete'} onClick={remove}>{t('common.delete')}</Button>
          <Button type="button" variant="ghost" onClick={() => setDeleting(false)}>{t('common.cancel')}</Button>
        </div>
      </Sheet>
    </div>
  )
}

function NewGroupSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { run, busy } = useAction()
  const [name, setName] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    void run('new', async () => {
      const rec = await pb.collection('groups').create<Group>({ name: name.trim(), members: [] })
      await qc.invalidateQueries({ queryKey: ['groups'] })
      setName('')
      onClose()
      navigate(`/groups?g=${rec.id}`)
    })
  }
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()} title={t('grp.new')}>
      <form onSubmit={submit}>
        <div className={fieldGroup}>
          <label htmlFor="new-gname">{t('grp.name')}</label>
          <Input id="new-gname" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </div>
        <div className={buttonRow}>
          <Button variant="default" busy={!!busy} disabled={!name.trim()}>{t('common.save')}</Button>
          <Button type="button" variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
        </div>
      </form>
    </Sheet>
  )
}

function LinkSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const dq = useDebounced(q).trim()
  const { run, busy } = useAction()
  const { data = [], isFetching } = useQuery({
    queryKey: ['dir-groups', dq],
    enabled: open && dq.length >= 2,
    queryFn: () => searchOutlookGroups(dq),
  })
  const link = (g: DirectoryGroup) => run(g.dn, async () => {
    const rec = await linkOutlookGroup(g.email)
    if (!rec) return void toast.error(t('grp.noGroups'))
    await qc.invalidateQueries({ queryKey: ['groups'] })
    onClose()
    navigate(`/groups?g=${rec.id}`)
  })
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()} title={t('grp.linkTitle')}>
      <p className="muted text-(--mute)">{t('grp.linkText')}</p>
      <div className="relative">
      <label className={searchField}>
        <span className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{t('grp.searchOutlook')}</span>
        <SearchIcon />
        <Input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('grp.searchOutlook')} />
      </label>
      <SearchProgress busy={isFetching} className="end-9" />
      </div>
      <div className={pickerBox}><ul className={pickerList} aria-busy={isFetching}>
        {!isFetching && dq.length >= 2 && data.length === 0 && <li className="muted text-(--mute)">{t('grp.noGroups')}</li>}
        {data.map((g) => (
          <li key={g.dn}>
            <button type="button" disabled={!!busy} onClick={() => link(g)}>
              <span className={avatarStyles}>#</span>
              <span className="pm flex flex-col min-w-0 [&_b]:font-[500] [&_b]:wrap-anywhere [&_small]:wrap-anywhere"><b>{g.name}</b><small dir="ltr">{g.email}</small></span>
              {busy === g.dn && <Spinner className="size-4 flex-none ms-auto" />}
            </button>
          </li>
        ))}
      </ul></div>
    </Sheet>
  )
}

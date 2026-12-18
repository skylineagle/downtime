import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Av, Empty, LoadError, SearchIcon, Sheet, Skel } from '@/components/bits'
import { ensureUsers, PeopleSheet, useDebounced } from '@/components/pickers'
import { useFormat, useI18n } from '@/lib/i18n'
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
    <div className="page groups">
      <header className="pagehead row-head">
        <div><h1>{t('grp.title')}</h1><p className="muted">{t('grp.subtitle')}</p></div>
        <div className="btns">
          <button type="button" className="btn primary" onClick={() => setSheet('new')}>{t('grp.new')}</button>
          <button type="button" className="btn" onClick={() => setSheet('link')}>{t('grp.link')}</button>
        </div>
      </header>
      <LoadError q={q} />
      {loading ? <Skel h={160} /> : !q.data ? null : groups.length === 0 ? <Empty>{t('grp.empty')}</Empty> : (
        <ol className="rows">
          {groups.map((g) => {
            const members = g.expand?.members ?? []
            return (
              <li key={g.id}>
                <Link to={`/groups?g=${g.id}`} className="row">
                  <span className="r-main">
                    <b className="r-name">{g.name}</b>
                    <span className="r-when">{members.slice(0, 6).map((m) => m.name).join(', ')}{members.length > 6 && ` +${members.length - 6}`}</span>
                  </span>
                  <span className="r-side">
                    <span>{tn('common.people', members.length)}</span>
                    {g.outlook_dn && <span className="r-meta">{t('grp.linked')}{g.synced_at && ` · ${t('grp.synced', { rel: f.relative(g.synced_at) })}`}</span>}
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
    <div className="page groups">
      <Link to="/groups" className="back"><span className="flip">←</span> {t('grp.title')}</Link>
      <header className="pagehead">
        <h1>{g.name}</h1>
        {linked && <>
          <p className="muted">
            {t('grp.linked')}{g.synced_at && ` · ${t('grp.synced', { rel: f.relative(g.synced_at) })}`} · {' '}
            <button type="button" className="link" disabled={busy === 'sync'} onClick={sync}>{t('grp.syncNow')}</button>
          </p>
          <p className="hint">{t('grp.linkedText', { email: g.outlook_email ?? '' })}</p>
        </>}
      </header>
      <div className="f">
        <label htmlFor="gname">{t('grp.name')}</label>
        <input id="gname" value={name} disabled={linked} onChange={(e) => setName(e.target.value)} onBlur={saveName}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()} />
      </div>
      <h2 className="sec-h">{t('grp.members')} <span className="count">{members.length}</span></h2>
      <ul className="people">
        {members.map((m) => (
          <li key={m.id} className="person">
            <Av name={m.name} />
            <span className="pm"><b><bdi>{m.name || m.email}</bdi></b><small dir="ltr">{m.email}</small></span>
            <span />
            {linked ? <span /> : (
              <button type="button" className="link sm" disabled={busy === 'members'}
                onClick={() => setMembers(members.filter((x) => x.id !== m.id).map((x) => x.id))}>{t('common.remove')}</button>
            )}
          </li>
        ))}
      </ul>
      {!linked && <p className="btns"><button type="button" className="btn" onClick={() => setAdding(true)}>+ {t('common.add')}</button></p>}
      <p className="danger-zone"><button type="button" className="link danger" onClick={() => setDeleting(true)}>{t('x.deleteGroup')}</button></p>

      <PeopleSheet open={adding} onOpenChange={setAdding} title={t('grp.members')} withGroups={false}
        taken={new Set(members.map((m) => m.email))}
        onPick={async (people) => {
          const ids = await ensureUsers(people)
          await setMembers([...members.map((m) => m.id), ...people.map((p) => ids.get(p.email)!).filter(Boolean)])
        }} />
      <Sheet open={deleting} onOpenChange={setDeleting} title={t('x.deleteGroup')}>
        <p className="muted">{t('grp.confirmDelete', { name: g.name })}</p>
        <div className="btns">
          <button type="button" className="btn danger-btn" disabled={busy === 'delete'} onClick={remove}>{t('common.delete')}</button>
          <button type="button" className="btn ghost" onClick={() => setDeleting(false)}>{t('common.cancel')}</button>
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
        <div className="f">
          <label htmlFor="new-gname">{t('grp.name')}</label>
          <input id="new-gname" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </div>
        <div className="btns">
          <button className="btn primary" disabled={!!busy || !name.trim()}>{t('common.save')}</button>
          <button type="button" className="btn ghost" onClick={onClose}>{t('common.cancel')}</button>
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
    queryFn: () => pb.send<DirectoryGroup[]>('/api/directory/groups', { query: { q: dq } }),
  })
  const link = (g: DirectoryGroup) => run(g.dn, async () => {
    const rec = await pb.collection('groups').create({ name: g.name, outlook_email: g.email, outlook_dn: g.dn })
    await pb.send(`/api/groups/${rec.id}/sync`, { method: 'POST' })
    await qc.invalidateQueries({ queryKey: ['groups'] })
    onClose()
    navigate(`/groups?g=${rec.id}`)
  })
  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()} title={t('grp.linkTitle')}>
      <p className="muted">{t('grp.linkText')}</p>
      <label className="search">
        <span className="sr">{t('grp.searchOutlook')}</span>
        <SearchIcon />
        <input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('grp.searchOutlook')} />
      </label>
      <div className="ppbox"><ul className="pplist" aria-busy={isFetching}>
        {!isFetching && dq.length >= 2 && data.length === 0 && <li className="muted">{t('grp.noGroups')}</li>}
        {data.map((g) => (
          <li key={g.dn}>
            <button type="button" disabled={!!busy} onClick={() => link(g)}>
              <span className="av">#</span>
              <span className="pm"><b>{g.name}</b><small dir="ltr">{g.email}</small></span>
            </button>
          </li>
        ))}
      </ul></div>
    </Sheet>
  )
}

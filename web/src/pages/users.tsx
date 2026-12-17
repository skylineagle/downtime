import { useMemo, useState } from 'react'
import { Av, SearchIcon, Skel } from '@/components/bits'
import { useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { pb, type Role, type User } from '@/lib/pb'
import { useAction, useUsers } from '@/lib/queries'

type SortKey = 'name' | 'role' | 'source' | 'last_seen'
const SIZES = [10, 25, 50, 100]
const sourceOf = (u: User) => (u.source === 'ad' ? 'ad' : u.password_set ? 'local' : 'directory')

export default function UsersPage() {
  const me = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const { data = [], isLoading } = useUsers()
  const [q, setQ] = useState('')
  const [role, setRole] = useState<'all' | Role>('all')
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'name', desc: false })
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(25)
  const { run, busy } = useAction({ invalidate: [['users']] })
  const update = (u: User, patch: Partial<User>) => run(u.id, () => pb.collection('users').update(u.id, patch), t('common.saved'))

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    const val = (u: User) => sort.key === 'source' ? sourceOf(u) : sort.key === 'last_seen' ? u.last_seen || '' : (u[sort.key] ?? '').toLowerCase()
    return data
      .filter((u) => role === 'all' || u.role === role)
      .filter((u) => !s || [u.name, u.email, u.department ?? ''].some((x) => x.toLowerCase().includes(s)))
      .sort((a, b) => val(a).localeCompare(val(b)) * (sort.desc ? -1 : 1))
  }, [data, q, role, sort])
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const cur = Math.min(page, pages - 1)
  const shown = rows.slice(cur * size, cur * size + size)

  const th = (k: SortKey, label: string) => {
    const on = sort.key === k
    return (
      <span key={k} role="columnheader" aria-sort={on ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
        <button type="button" onClick={() => setSort({ key: k, desc: on ? !sort.desc : false })}>
          {label}{on && <span aria-hidden="true">{sort.desc ? '↓' : '↑'}</span>}
        </button>
      </span>
    )
  }

  return (
    <div className="page users">
      <header className="pagehead"><h1>{t('usr.title')}</h1><p className="muted">{t('usr.subtitle')}</p></header>
      <div className="tools">
        <label className="search">
          <span className="sr">{t('common.search')}</span>
          <SearchIcon />
          <input type="search" value={q} placeholder={t('usr.searchPh')} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
        </label>
        <select className={`fsel ${role !== 'all' ? 'set' : ''}`} aria-label={t('usr.allRoles')} value={role}
          onChange={(e) => { setRole(e.target.value as 'all' | Role); setPage(0) }}>
          <option value="all">{t('usr.allRoles')}</option>
          {(['admin', 'user', 'viewer'] as const).map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
        </select>
      </div>
      {isLoading ? <Skel h={240} /> : (
        <div className="tbl" role="table" aria-label={t('usr.title')}>
          <div className="th" role="row">
            {th('name', t('usr.person'))}
            {th('role', t('usr.role'))}
            {th('source', t('usr.signIn'))}
            {th('last_seen', t('usr.lastSeen'))}
            <span />
          </div>
          {shown.length === 0 && <p className="muted empty-row">{t('grid.empty')}</p>}
          {shown.map((u) => {
            const self = u.id === me?.id
            return (
              <div key={u.id} className={`tr ${u.disabled ? 'off' : ''}`} role="row">
                <span className="person" role="cell">
                  <Av name={u.name} />
                  <span className="pm">
                    <b><bdi>{u.name || u.email}</bdi>{self && <> <small>({t('common.you')})</small></>}</b>
                    <small><span dir="ltr">{u.email}</span>{u.department && ` · ${u.department}`}</small>
                  </span>
                </span>
                <span role="cell">
                  {self ? <span title={t('usr.youCant')}>{t(`role.${u.role}`)}</span> : (
                    <select aria-label={t('usr.role')} value={u.role} disabled={busy === u.id} onChange={(e) => update(u, { role: e.target.value as Role })}>
                      {(['admin', 'user', 'viewer'] as const).map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
                    </select>
                  )}
                </span>
                <span role="cell" className="muted">{t(`usr.src.${sourceOf(u)}`)}</span>
                <span role="cell" className="muted">{u.last_seen ? f.relative(u.last_seen) : t('usr.never')}</span>
                <span role="cell" className="ta-end">
                  {!self && <>
                    {u.disabled && <small className="muted">{t('usr.disabled')} </small>}
                    <button type="button" className="link sm" disabled={busy === u.id} onClick={() => update(u, { disabled: !u.disabled })}>
                      {t(u.disabled ? 'usr.enable' : 'usr.disable')}
                    </button>
                  </>}
                </span>
              </div>
            )
          })}
          <div className="tfoot">
            <label className="muted">
              {t('grid.rowsPerPage')}{' '}
              <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0) }}>
                {SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <span className="muted">{t('grid.info', { from: rows.length ? cur * size + 1 : 0, to: cur * size + shown.length, count: rows.length })}</span>
            <span>
              <button type="button" className="icon" disabled={cur === 0} onClick={() => setPage(cur - 1)} aria-label={t('grid.prev')}><span className="flip">‹</span></button>
              <button type="button" className="icon" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} aria-label={t('grid.next')}><span className="flip">›</span></button>
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

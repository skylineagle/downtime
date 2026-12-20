import { textButton, iconButton, searchField, pageHeading, personRow, filterSelect } from '@/components/ui/control-styles'
import { Input, Select } from '@/components/ui/input'
import { useMemo, useState } from 'react'
import { Av, LoadError, SearchIcon, Skel } from '@/components/bits'
import { useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { pb, type Role, type User } from '@/lib/pb'
import { useAction, useUsers } from '@/lib/queries'

type SortKey = 'name' | 'role' | 'last_seen'
const SIZES = [10, 25, 50, 100]

export default function UsersPage() {
  const me = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const users = useUsers()
  const { data = [], isPending } = users
  const [q, setQ] = useState('')
  const [role, setRole] = useState<'all' | Role>('all')
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'name', desc: false })
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(25)
  const { run, busy } = useAction({ invalidate: [['users']] })
  const update = (u: User, patch: Partial<User>) => run(u.id, () => pb.collection('users').update(u.id, patch), t('common.saved'))

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    const val = (u: User) => sort.key === 'last_seen' ? u.last_seen || '' : (u[sort.key] ?? '').toLowerCase()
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
          {label}{on && <span aria-hidden="true" className={`inline-block [animation:dt-fade_0.15s_ease-out] [transition:transform_0.2s_var(--ease-enter)] ${sort.desc ? '[transform:rotate(180deg)]' : ''}`}>↑</span>}
        </button>
      </span>
    )
  }

  return (
    <div className="page users [&_.tools]:mb-4">
      <header className={pageHeading}><h1>{t('usr.title')}</h1><p className="muted text-(--mute)">{t('usr.subtitle')}</p></header>
      <div className="tools flex gap-2 items-center mb-2 flex-wrap">
        <label className={searchField}>
          <span className="sr absolute w-[1px] h-[1px] overflow-hidden [clip:rect(0_0_0_0)] whitespace-nowrap">{t('common.search')}</span>
          <SearchIcon />
          <Input type="search" value={q} placeholder={t('usr.searchPh')} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
        </label>
        <Select className={`${filterSelect} ${role !== 'all' ? 'set' : ''}`} aria-label={t('usr.allRoles')} value={role}
          onChange={(e) => { setRole(e.target.value as 'all' | Role); setPage(0) }}>
          <option value="all">{t('usr.allRoles')}</option>
          {(['admin', 'user', 'viewer'] as const).map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
        </Select>
      </div>
      <LoadError q={users} />
      {isPending ? <Skel h={240} /> : users.data && (
        <div className="tbl [border-top:1px_solid_var(--line)]" role="table" aria-label={t('usr.title')}>
          <div className="th grid grid-cols-[2.2fr_1fr_1fr_1fr] gap-4 items-center py-2.5 px-0 [border-bottom:1px_solid_var(--line)]
            text-[0.8125rem] text-(--mute) font-[500] [&_button]:[transition:color_0.15s] [&_button:hover]:text-(--ink) [&_button]:inline-flex [&_button]:gap-1 [&_button]:items-center
            [@media(max-width:43.75em)]:hidden" role="row">
            {th('name', t('usr.person'))}
            {th('role', t('usr.role'))}
            {th('last_seen', t('usr.lastSeen'))}
            <span />
          </div>
          {shown.length === 0 && <p className="muted text-(--mute) empty-row [animation:dt-fade_0.18s_ease-out] py-4 px-0 [border-bottom:1px_solid_var(--line)]">{t('grid.empty')}</p>}
          {shown.map((u) => {
            const self = u.id === me?.id
            return (
              <div key={[sort.key, sort.desc, role, cur, size, u.id].join()} className={`tr grid [--travel-from:0.35] [animation:dt-travel_0.18s_ease-out] grid-cols-[2.2fr_1fr_1fr_1fr] gap-4 items-center py-2.5 px-0 [border-bottom:1px_solid_var(--line)]
                [&_select]:[padding:0.25rem_1.875rem_0.25rem_0.5rem] [&_select]:w-auto [&_select]:min-h-8
                [[dir=rtl]_&_select]:[padding:0.25rem_0.5rem_0.25rem_1.875rem] [&_.av]:[transition:opacity_0.2s] [&_.pm_b]:[transition:color_0.2s] [&.off_.av]:opacity-[0.55]
                [&.off_.pm_b]:text-(--mute) [&_.person]:p-0 [&_.person]:grid-cols-[2rem_1fr]
                [@media(max-width:43.75em)]:grid-cols-[1fr_auto] [@media(max-width:43.75em)]:gap-y-1
                [@media(max-width:43.75em)]:[&>span:nth-child(3)]:text-[0.84375rem]
                [@media(max-width:43.75em)]:[&>span:nth-child(4)]:[grid-column:1_/_-1]
                [@media(max-width:43.75em)]:[&>span:nth-child(4)]:text-start ${u.disabled ? 'off' : ''}`} role="row">
                <span className={personRow} role="cell">
                  <Av name={u.name} />
                  <span className="pm flex flex-col min-w-0 [&_b]:font-[500] [&_b]:wrap-anywhere [&_small]:wrap-anywhere">
                    <b><bdi>{u.name || u.email}</bdi>{self && <> <small>({t('common.you')})</small></>}</b>
                    <small><span dir="ltr">{u.email}</span>{u.department && ` · ${u.department}`}</small>
                  </span>
                </span>
                <span role="cell">
                  {self ? <span title={t('usr.youCant')}>{t(`role.${u.role}`)}</span> : (
                    <Select aria-label={t('usr.role')} value={u.role} disabled={busy === u.id} onChange={(e) => update(u, { role: e.target.value as Role })}>
                      {(['admin', 'user', 'viewer'] as const).map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
                    </Select>
                  )}
                </span>
                <span role="cell" className="muted text-(--mute)">{u.last_seen ? f.relative(u.last_seen) : t('usr.never')}</span>
                <span role="cell" className="text-end">
                  {!self && <>
                    {u.disabled && <small className="muted text-(--mute)">{t('usr.disabled')} </small>}
                    <button type="button" className={`${textButton} sm`} disabled={busy === u.id} onClick={() => update(u, { disabled: !u.disabled })}>
                      {t(u.disabled ? 'usr.enable' : 'usr.disable')}
                    </button>
                  </>}
                </span>
              </div>
            )
          })}
          <div className="tfoot flex justify-between items-center py-3 px-0 text-[0.9375rem] gap-3 flex-wrap [&_select]:w-auto
            [&_select]:min-h-8 [&_select]:[padding-block:0.25rem]">
            <label className="muted text-(--mute)">
              {t('grid.rowsPerPage')}{' '}
              <Select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0) }}>
                {SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
            </label>
            <span className="muted text-(--mute)">{t('grid.info', { from: rows.length ? cur * size + 1 : 0, to: cur * size + shown.length, count: rows.length })}</span>
            <span>
              <button type="button" className={iconButton} disabled={cur === 0} onClick={() => setPage(cur - 1)} aria-label={t('grid.prev')}><span aria-hidden="true">‹</span></button>
              <button type="button" className={iconButton} disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} aria-label={t('grid.next')}><span aria-hidden="true">›</span></button>
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

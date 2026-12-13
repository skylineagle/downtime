import { useTable, type ColumnDef, type PaginationState, type SortingState } from '@tanstack/react-table'
import { Ban, MoreHorizontal, RotateCcw, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Chip, PageHeader, UserAvatar } from '@/components/bits'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu'
import { DataGrid, DataGridContainer, dataGridFeatures, type DataGridFeatures } from '@/components/reui/data-grid/data-grid'
import { DataGridColumnHeader } from '@/components/reui/data-grid/data-grid-column-header'
import { DataGridPagination } from '@/components/reui/data-grid/data-grid-pagination'
import { DataGridTable } from '@/components/reui/data-grid/data-grid-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useUser } from '@/lib/auth'
import { useFormat, useI18n } from '@/lib/i18n'
import { pb, type Role, type User } from '@/lib/pb'
import { useAction, useUsers } from '@/lib/queries'

export default function UsersPage() {
  const me = useUser()
  const { t } = useI18n()
  const f = useFormat()
  const { data = [], isLoading } = useUsers()
  const [q, setQ] = useState('')
  const [role, setRole] = useState<'all' | Role>('all')
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 25 })
  const [sorting, setSorting] = useState<SortingState>([{ id: 'name', desc: false }])

  const rows = useMemo(
    () =>
      data
        .filter((u) => role === 'all' || u.role === role)
        .filter((u) => {
          const s = q.trim().toLowerCase()
          return !s || u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s) || (u.department ?? '').toLowerCase().includes(s)
        }),
    [data, q, role],
  )

  const { run } = useAction({ invalidate: [['users']] })
  const update = (u: User, patch: Partial<User>) => run(u.id, () => pb.collection('users').update(u.id, patch), t('common.saved'))

  const columns = useMemo<ColumnDef<DataGridFeatures, User>[]>(
    () => [
      {
        id: 'name',
        accessorKey: 'name',
        header: ({ column }) => <DataGridColumnHeader title={t('usr.person')} column={column} />,
        cell: ({ row }) => {
          const u = row.original
          return (
            <div className="flex items-center gap-3">
              <UserAvatar name={u.name} />
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-medium">
                  {u.name}
                  {u.disabled && <Chip className="bg-stone-200 text-stone-700 dark:bg-stone-500/20 dark:text-stone-300">{t('usr.disabled')}</Chip>}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  <span dir="ltr">{u.email}</span>
                  {u.department ? ` · ${u.department}` : ''}
                </p>
              </div>
            </div>
          )
        },
        size: 340,
      },
      {
        id: 'role',
        accessorKey: 'role',
        header: ({ column }) => <DataGridColumnHeader title={t('usr.role')} column={column} />,
        cell: ({ row }) => {
          const u = row.original
          return (
            <Select value={u.role} disabled={u.id === me?.id} onValueChange={(v) => update(u, { role: v as Role })}>
              <SelectTrigger size="sm" className="w-32" title={u.id === me?.id ? t('usr.youCant') : undefined}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(['admin', 'viewer', 'user'] as const).map((r) => (
                  <SelectItem key={r} value={r}>
                    {t(`role.${r}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        },
        size: 150,
      },
      {
        id: 'source',
        accessorFn: (u) => (u.source === 'ad' ? 'ad' : u.password_set ? 'local' : 'directory'),
        header: ({ column }) => <DataGridColumnHeader title={t('usr.signIn')} column={column} />,
        cell: ({ row }) => {
          const u = row.original
          if (!u.last_seen) return <span className="text-muted-foreground">{t('usr.never')}</span>
          const src = row.getValue<'ad' | 'local' | 'directory'>('source')
          return t(`usr.src.${src}`)
        },
        size: 150,
      },
      {
        id: 'last_seen',
        accessorFn: (u) => u.last_seen || '',
        header: ({ column }) => <DataGridColumnHeader title={t('usr.lastSeen')} column={column} />,
        cell: ({ row }) => <span className="text-muted-foreground">{row.original.last_seen ? f.relative(row.original.last_seen) : '—'}</span>,
        size: 140,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const u = row.original
          if (u.id === me?.id) return null
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={t('act.more')}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => update(u, { disabled: !u.disabled })}>
                  {u.disabled ? <RotateCcw /> : <Ban />} {u.disabled ? t('usr.enable') : t('usr.disable')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
        size: 60,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, me?.id],
  )

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: rows,
    pageCount: Math.ceil(rows.length / pagination.pageSize),
    getRowId: (u: User) => u.id,
    state: { pagination, sorting },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
  })

  return (
    <div className="space-y-6">
      <PageHeader title={t('usr.title')} subtitle={t('usr.subtitle')}>
        <Select value={role} onValueChange={(v) => setRole(v as typeof role)}>
          <SelectTrigger className="w-36 rounded-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('usr.allRoles')}</SelectItem>
            {(['admin', 'viewer', 'user'] as const).map((r) => (
              <SelectItem key={r} value={r}>
                {t(`role.${r}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="rounded-full ps-9" placeholder={t('usr.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </PageHeader>
      <DataGrid
        table={table}
        recordCount={rows.length}
        isLoading={isLoading}
        tableLayout={{ headerBackground: false, rowBorder: true, rowRounded: false }}
        i18n={{
          labels: {
            rowsPerPage: t('grid.rowsPerPage'),
            paginationInfo: ({ from, to, count }) => t('grid.info', { from, to, count }),
            previousPage: t('grid.prev'),
            nextPage: t('grid.next'),
            goToPage: (n) => t('grid.page', { n }),
            empty: t('grid.empty'),
            loading: t('common.loading'),
            sortAscending: t('grid.asc'),
            sortDescending: t('grid.desc'),
          },
        }}
      >
        <div className="w-full space-y-2.5">
          <DataGridContainer className="overflow-x-auto rounded-3xl bg-card">
            <DataGridTable />
          </DataGridContainer>
          <DataGridPagination />
        </div>
      </DataGrid>
    </div>
  )
}

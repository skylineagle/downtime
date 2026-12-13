import { useAction } from '@/lib/queries'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { Link2, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, Users } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Chip, Empty, PageHeader, UserAvatar } from '@/components/bits'
import { ensureUsers, PeopleChips, PeopleSearch, personFromUser, useDebounced, type PickedPerson } from '@/components/pickers'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/animate-ui/components/radix/dialog'
import { AvatarStack } from '@/components/kibo-ui/avatar-stack'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useFormat, useI18n } from '@/lib/i18n'
import { pb, type DirectoryGroup, type Group } from '@/lib/pb'
import { useGroups } from '@/lib/queries'

export default function GroupsPage() {
  const { t } = useI18n()
  const { data = [], isLoading } = useGroups()
  const [edit, setEdit] = useState<Group | 'new' | null>(null)
  const [linking, setLinking] = useState(false)
  return (
    <div className="space-y-6">
      <PageHeader title={t('grp.title')} subtitle={t('grp.subtitle')}>
        <Button variant="outline" className="rounded-full" onClick={() => setLinking(true)}>
          <Link2 /> {t('grp.link')}
        </Button>
        <Button className="rounded-full" onClick={() => setEdit('new')}>
          <Plus /> {t('grp.new')}
        </Button>
      </PageHeader>
      {!isLoading && data.length === 0 && <Empty icon={<Users className="size-5" />} title={t('grp.empty')} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <AnimatePresence initial={false}>
          {data.map((g) => (
            <motion.div key={g.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
              <GroupCard g={g} onEdit={() => setEdit(g)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {edit && <GroupDialog group={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {linking && <LinkDialog onClose={() => setLinking(false)} />}
    </div>
  )
}

function GroupCard({ g, onEdit }: { g: Group; onEdit: () => void }) {
  const { t, tn } = useI18n()
  const f = useFormat()
  const qc = useQueryClient()
  const { run, busy: syncing } = useAction()
  const members = g.expand?.members ?? []
  const linked = !!g.outlook_dn

  const sync = async () => {
    const notification = toast.loading(t('grp.syncing'), { description: g.name, progress: 0 })
    const ok = await run('run', async () => {
      await pb.send(`/api/groups/${g.id}/sync`, { method: 'POST' })
      toast.update(notification, { progress: 0.5 })
      await qc.invalidateQueries({ queryKey: ['groups'] })
    })
    if (ok) {
      toast.update(notification, { type: 'success', title: t('grp.syncComplete'), progress: null })
    } else {
      toast.dismiss(notification)
    }
  }
  const remove = async () => {
    if (!confirm(t('grp.confirmDelete', { name: g.name }))) return
    await pb.collection('groups').delete(g.id)
    qc.invalidateQueries({ queryKey: ['groups'] })
  }

  return (
    <div className={`space-y-3 rounded-3xl border bg-card p-6 ${linked ? 'border-dashed' : ''}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="flex flex-wrap items-center gap-2 font-semibold">
            {g.name}
            {linked && <Chip className="bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200">{t('grp.linked')}</Chip>}
          </h3>
          <p className="text-xs text-muted-foreground">
            {tn('common.people', members.length)}
            {linked && g.synced_at && ` · ${t('grp.synced', { rel: f.relative(g.synced_at) })}`}
          </p>
        </div>
        {linked ? (
          <Button variant="ghost" size="icon-sm" title={t('grp.syncNow')} onClick={sync} disabled={!!syncing}>
            <RefreshCw className={syncing ? 'animate-spin' : ''} />
          </Button>
        ) : (
          <Button variant="ghost" size="icon-sm" title={t('common.edit')} onClick={onEdit}>
            <Pencil />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" title={t('common.delete')} onClick={remove}>
          <Trash2 />
        </Button>
      </div>
      {members.length > 0 && (
        <AvatarStack size={32} animate className="-space-x-2 rtl:space-x-reverse">
          {members.slice(0, 6).map((m) => (
            <UserAvatar key={m.id} name={m.name} className="size-8 ring-2 ring-card" />
          ))}
        </AvatarStack>
      )}
      <p className="text-sm text-muted-foreground">
        {linked ? t('grp.linkedText', { email: g.outlook_email ?? '' }) : members.slice(0, 4).map((m) => m.name).join(', ') + (members.length > 4 ? ` +${members.length - 4}` : '')}
      </p>
    </div>
  )
}

function GroupDialog({ group, onClose }: { group: Group | null; onClose: () => void }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [name, setName] = useState(group?.name ?? '')
  const [members, setMembers] = useState<PickedPerson[]>((group?.expand?.members ?? []).map((u) => personFromUser(u)))
  const { run, busy } = useAction()
  const save = async () => {
    if (!name.trim()) return
    await run('run', async () => {
      const ids = await ensureUsers(members)
      const body = { name: name.trim(), members: members.map((m) => ids.get(m.email)) }
      if (group) await pb.collection('groups').update(group.id, body)
      else await pb.collection('groups').create(body)
      qc.invalidateQueries({ queryKey: ['groups'] })
      onClose()
    })
  }
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{group ? group.name : t('grp.new')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="gname">{t('grp.name')}</Label>
          <Input id="gname" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>{t('grp.members')}</Label>
          <div className="flex flex-wrap items-center gap-1.5">
            <PeopleChips value={members} onChange={setMembers} />
            <PeopleSearch
              label={t('common.add')}
              withGroups={false}
              taken={new Set(members.map((m) => m.email))}
              onPick={(p) => setMembers((cur) => [...cur, ...p.filter((x) => !cur.some((c) => c.email === x.email))])}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={save} disabled={!!busy || !name.trim()}>
            {busy && <Loader2 className="animate-spin" />} {t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function LinkDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const { run, busy } = useAction()
  const { data = [], isFetching } = useQuery({
    queryKey: ['dir-groups', dq],
    enabled: dq.trim().length >= 2,
    queryFn: () => pb.send<DirectoryGroup[]>('/api/directory/groups', { query: { q: dq.trim() } }),
  })
  const link = async (g: DirectoryGroup) => {
    await run(g.dn, async () => {
      const rec = await pb.collection('groups').create({ name: g.name, outlook_email: g.email, outlook_dn: g.dn })
      await pb.send(`/api/groups/${rec.id}/sync`, { method: 'POST' })
      qc.invalidateQueries({ queryKey: ['groups'] })
      onClose()
    })
  }
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('grp.linkTitle')}</DialogTitle>
          <DialogDescription>{t('grp.linkText')}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="ps-9" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('grp.searchOutlook')} />
        </div>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {isFetching && <Loader2 className="mx-auto my-4 animate-spin text-muted-foreground" />}
          {!isFetching && dq.trim().length >= 2 && data.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">{t('grp.noGroups')}</p>}
          {data.map((g) => (
            <button key={g.dn} onClick={() => link(g)} disabled={!!busy} className="flex w-full items-center gap-3 rounded-2xl p-2 text-start hover:bg-muted">
              <span className="grid size-8 place-items-center rounded-full bg-accent text-accent-foreground">
                {busy === g.dn ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{g.name}</span>
                <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                  {g.email}
                </span>
              </span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

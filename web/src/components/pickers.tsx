import { fieldSurface } from '@/components/ui/field-styles'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronsUpDown, Mail, Plus, Users, X } from 'lucide-react'
import { useEffect, useState, type ClipboardEvent, type ReactNode } from 'react'
import { UserAvatar } from '@/components/bits'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/animate-ui/components/radix/popover'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { useI18n } from '@/lib/i18n'
import { pb, type DirectoryPerson, type Group, type User } from '@/lib/pb'
import { useGroups } from '@/lib/queries'
import { cn, normalizeEmail } from '@/lib/utils'

export function useDebounced<T>(value: T, ms = 200) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/* ------------------------------------------------------------ catalog (targets / tags) */

export interface CatalogItem {
  id: string
  name: string
}

/** Single-select combobox over a catalog collection; typing a new name offers "Add". */
export function CatalogCombobox({
  items, value, onChange, placeholder, className, errorId,
}: {
  items: CatalogItem[]
  value: string
  onChange: (name: string) => void
  placeholder: string
  errorId?: string
  className?: string
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const exists = items.some((i) => i.name.toLowerCase() === q.trim().toLowerCase())
  const pick = (name: string) => {
    onChange(name)
    setQ('')
    setOpen(false)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-invalid={!!errorId} aria-describedby={errorId} className={cn(fieldSurface, 'h-11 justify-between font-normal', !value && 'text-muted-foreground', className)}>
          <span className="truncate">{value || placeholder}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder={t('cat.searchPh')} value={q} onValueChange={setQ} />
          <CommandList>
            <CommandEmpty>{t('cat.nothing')}</CommandEmpty>
            {q.trim() && !exists && (
              <CommandGroup>
                <CommandItem value={`__add__${q}`} onSelect={() => pick(q.trim())}>
                  <Plus /> {t('cat.addNew', { name: q.trim() })}
                </CommandItem>
              </CommandGroup>
            )}
            {items.length > 0 && (
              <CommandGroup heading={t('cat.usedBefore')}>
                {items.map((i) => (
                  <CommandItem key={i.id} value={i.name} onSelect={() => pick(i.name)}>
                    <Check className={cn(value === i.name ? 'opacity-100' : 'opacity-0')} />
                    {i.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/** Multi-select chips for tags (names); new names are created on save. */
export function TagPicker({ items, value, onChange }: { items: CatalogItem[]; value: string[]; onChange: (names: string[]) => void }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const lower = value.map((v) => v.toLowerCase())
  const add = (name: string) => {
    if (!lower.includes(name.toLowerCase())) onChange([...value, name])
    setQ('')
  }
  const canAdd = q.trim() && !items.some((i) => i.name.toLowerCase() === q.trim().toLowerCase())
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((tag) => (
        <span key={tag} className="flex items-center gap-1 rounded-full bg-secondary py-1 ps-3 pe-1.5 text-sm">
          {tag}
          <button type="button" aria-label={t('common.remove')} className="rounded-full p-0.5 hover:bg-background" onClick={() => onChange(value.filter((v) => v !== tag))}>
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="rounded-full text-muted-foreground">
            <Plus /> {t('form.addTag')}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="start">
          <Command>
            <CommandInput placeholder={t('cat.searchPh')} value={q} onValueChange={setQ} />
            <CommandList>
              <CommandEmpty>{t('cat.nothing')}</CommandEmpty>
              {canAdd && (
                <CommandGroup>
                  <CommandItem value={`__add__${q}`} onSelect={() => add(q.trim())}>
                    <Plus /> {t('cat.addNew', { name: q.trim() })}
                  </CommandItem>
                </CommandGroup>
              )}
              <CommandGroup>
                {items.filter((i) => !lower.includes(i.name.toLowerCase())).map((i) => (
                  <CommandItem key={i.id} value={i.name} onSelect={() => add(i.name)}>
                    {i.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}

/* ------------------------------------------------------------ people (directory + groups) */

export interface PickedPerson {
  email: string
  name: string
  userId?: string
  emailOnly?: boolean
  group?: string // group they came from, shown as one chip
}

export const personFromUser = (u: User, group?: string): PickedPerson => ({ email: u.email, name: u.name, userId: u.id, group })

const emailAddress = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/

function isEmailAddress(email: string) {
  return email.length <= 254 && email.indexOf('@') <= 64 && emailAddress.test(email)
}

/** Chips for picked people; people who came from a group collapse into one expandable chip. */
export function PeopleChips({ value, onChange }: { value: PickedPerson[]; onChange: (v: PickedPerson[]) => void }) {
  const { t } = useI18n()
  const [open, setOpen] = useState<string | null>(null)
  const groups = new Map<string, PickedPerson[]>()
  const single: PickedPerson[] = []
  for (const p of value) {
    if (p.group) groups.set(p.group, [...(groups.get(p.group) ?? []), p])
    else single.push(p)
  }
  const remove = (emails: string[]) => onChange(value.filter((v) => !emails.includes(v.email)))
  return (
    <>
      {[...groups.entries()].map(([g, members]) => (
        <span key={`g-${g}`} className="flex items-center gap-1 rounded-full bg-muted py-1 ps-1 pe-1.5 text-sm">
          <button type="button" className="flex items-center gap-2" onClick={() => setOpen(open === g ? null : g)}>
            <span className="grid size-6 place-items-center rounded-full bg-accent text-accent-foreground">
              <Users className="size-3.5" />
            </span>
            {t('pp.group', { name: g, n: members.length })}
          </button>
          <button type="button" aria-label={t('common.remove')} className="rounded-full p-0.5 hover:bg-background" onClick={() => remove(members.map((m) => m.email))}>
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      {single.map((p) => (
        <PersonChip key={p.email} p={p} onRemove={() => remove([p.email])} />
      ))}
      {open && groups.get(open) && (
        <div className="flex w-full flex-wrap gap-1.5 rounded-2xl bg-muted/60 p-2">
          {groups.get(open)!.map((p) => (
            <PersonChip key={p.email} p={p} onRemove={() => remove([p.email])} />
          ))}
        </div>
      )}
    </>
  )
}

function PersonChip({ p, onRemove }: { p: PickedPerson; onRemove: () => void }) {
  const { t } = useI18n()
  return (
    <span className="flex items-center gap-2 rounded-full bg-muted py-1 ps-1 pe-1.5 text-sm">
      <UserAvatar name={p.name} className="size-6" />
      <span title={p.email}>{p.name || p.email}</span>
      {!p.userId && <span className="text-[10px] font-semibold text-primary">{t('common.new')}</span>}
      <button type="button" aria-label={t('common.remove')} className="rounded-full p-0.5 hover:bg-background" onClick={onRemove}>
        <X className="size-3.5" />
      </button>
    </span>
  )
}

/**
 * Search Outlook / AD (via the server) and app users, plus one-click groups.
 * People not yet in the app are created on save (ensureUsers).
 */
export function PeopleSearch({
  onPick, taken, label, withGroups = true, allowEmail = false, align = 'start', single = false, icon = <Plus />,
}: {
  onPick: (people: PickedPerson[]) => void
  taken: Set<string>
  label: string
  withGroups?: boolean
  allowEmail?: boolean
  align?: 'start' | 'end'
  /** Pick one person and close, instead of adding several. */
  single?: boolean
  icon?: ReactNode
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const { data: results = [], isFetching } = useQuery({
    queryKey: ['directory', dq],
    enabled: dq.trim().length >= 2,
    queryFn: () => pb.send<DirectoryPerson[]>('/api/directory/search', { query: { q: dq.trim() } }),
  })
  const { data: groups = [] } = useGroups()
  const filteredGroups = groups.filter((g: Group) => !q.trim() || g.name.toLowerCase().includes(q.trim().toLowerCase()))
  const takenEmails = new Set(Array.from(taken, normalizeEmail))
  const email = normalizeEmail(q)
  const invalidEmail = allowEmail && email.includes('@') && !isEmailAddress(email) && dq === q && !isFetching && !results.length
  const addByEmail = allowEmail && isEmailAddress(email) && dq === q && !isFetching &&
    !results.some((r) => normalizeEmail(r.email) === email)

  const pickEmail = (address: string) => {
    if (takenEmails.has(address)) return
    onPick([{ email: address, name: address, emailOnly: true }])
    setOpen(false)
    setQ('')
  }

  const pasteEmail = (event: ClipboardEvent<HTMLInputElement>) => {
    const address = normalizeEmail(event.clipboardData.getData('text'))
    if (!isEmailAddress(address)) return
    event.preventDefault()
    if (takenEmails.has(address)) {
      setQ(address)
      return
    }
    pickEmail(address)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="rounded-full">
          {icon} {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align={align}>
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={t('pp.searchPh')}
            value={q}
            onValueChange={setQ}
            aria-invalid={invalidEmail}
            aria-describedby={invalidEmail ? 'email-error' : undefined}
            className="aria-invalid:text-destructive"
            onPaste={allowEmail ? pasteEmail : undefined}
          />
          <CommandList>
            {invalidEmail && <p role="alert" id="email-error" className="p-3 text-sm text-destructive">{t('pp.invalidEmail')}</p>}
            {!invalidEmail && dq === q && dq.trim().length >= 2 && !isFetching && !addByEmail && results.length === 0 &&
              (!withGroups || filteredGroups.length === 0) && <CommandEmpty>{t('pp.noOne')}</CommandEmpty>}
            {addByEmail && (
              <CommandGroup>
                <CommandItem value={`email-${email}`} disabled={takenEmails.has(email)} onSelect={() => pickEmail(email)}>
                  <Mail />
                  <span className="min-w-0 flex-1 truncate" title={email}>
                    {t('pp.addByEmail', { email })}
                  </span>
                  {takenEmails.has(email) && <Check className="text-muted-foreground" />}
                </CommandItem>
              </CommandGroup>
            )}
            {results.length > 0 && (
              <CommandGroup heading={t('pp.people')}>
                {results.map((r) => (
                  <CommandItem
                    key={r.email}
                    value={r.email}
                    disabled={takenEmails.has(normalizeEmail(r.email))}
                    onSelect={() => {
                      onPick([{ email: r.email, name: r.name, userId: r.userId }])
                      if (single) setOpen(false)
                      setQ('')
                    }}
                  >
                    <UserAvatar name={r.name} className="size-7" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {r.name}{' '}
                        {r.source === 'directory' && <span className="text-[10px] font-semibold text-muted-foreground">{t('pp.notInApp')}</span>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground" dir="ltr">
                        {r.email}
                        {r.department ? ` · ${r.department}` : ''}
                      </p>
                    </div>
                    {takenEmails.has(normalizeEmail(r.email)) && <Check className="text-muted-foreground" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {withGroups && filteredGroups.length > 0 && (
              <CommandGroup heading={t('pp.groups')}>
                {filteredGroups.map((g) => (
                  <CommandItem
                    key={g.id}
                    value={`group-${g.id}`}
                    onSelect={() => {
                      onPick((g.expand?.members ?? []).map((u) => personFromUser(u, g.name)))
                      setOpen(false)
                      setQ('')
                    }}
                  >
                    <Users />
                    <span className="flex-1">{g.name}</span>
                    <span className="text-xs text-muted-foreground">{g.members.length}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {q.trim().length < 2 && (!withGroups || groups.length === 0) && (
              <div className="p-4 text-center text-sm text-muted-foreground">{t(allowEmail ? 'pp.startTypingOrPaste' : 'pp.startTyping')}</div>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/** Resolve picked people to user ids, creating app users as needed. */
export async function ensureUsers(people: PickedPerson[]): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  const missing = people.filter((p) => {
    if (p.userId) map.set(p.email, p.userId)
    return !p.userId
  })
  if (missing.length) {
    const res = await pb.send<{ users: Record<string, string> }>('/api/directory/ensure-users', {
      method: 'POST',
      body: { people: missing.map(({ email, name, emailOnly }) => ({ email, name, emailOnly })) },
    })
    for (const { email } of missing) {
      const id = res.users[normalizeEmail(email)]
      if (!id) throw new Error(`The account for ${email} could not be resolved`)
      map.set(email, id)
    }
  }
  return map
}

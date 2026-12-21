import { PickerChevron } from '@/components/picker-chevron'
import { buttonRow, avatarStyles, pickerBox, pickerList } from '@/components/ui/control-styles'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@yusufceng1z/ding-react'
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover'
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Sheet } from '@/components/bits'
import { Chip } from '@/components/chip'
import { ChipList } from '@/components/chip-list'
import { DrawnCheck } from '@/components/ui/drawn-check'
import { SearchProgress } from '@/components/ui/search-progress'
import { FieldError } from '@/components/ui/field-error'
import { isAdmin, useUser } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { firstName, initials } from '@/lib/names'
import { pb, type DirectoryPerson, type Group, type User } from '@/lib/pb'
import { linkOutlookGroup, searchOutlookGroups } from '@/lib/outlook-groups'
import { useAction, useGroups } from '@/lib/queries'
import { normalizeEmail } from '@/lib/utils'

const newPerson = `new text-(--acc) text-[0.6875rem] tracking-[0.04em] font-[600] uppercase [:lang(he)_&]:[text-transform:none]
  [:lang(he)_&]:tracking-[0] [:lang(he)_&]:text-[0.75rem]`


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

/** Pick a system used before, or type a new one. Filters as you type. */
export function SystemCombo({ items, value, onChange, placeholder, invalid, autoOpen }: {
  items: CatalogItem[]
  value: string
  onChange: (name: string) => void
  placeholder: string
  invalid?: boolean
  autoOpen?: boolean
}) {
  const { t, dir } = useI18n()
  const [open, setOpen] = useState(!!autoOpen)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const ql = q.trim().toLowerCase()
  const matches = items.filter((i) => !ql || i.name.toLowerCase().includes(ql))
  const exact = items.some((i) => i.name.toLowerCase() === ql)
  const options = [...matches.map((i) => i.name), ...(ql && !exact ? [`__new__${q.trim()}`] : [])]
  const pick = (name: string) => {
    onChange(name.startsWith('__new__') ? name.slice(7) : name)
    setQ('')
    setOpen(false)
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, options.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    if (e.key === 'Enter') { e.preventDefault(); if (options[active]) pick(options[active]) }
  }
  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); setQ(''); setActive(0) }}>
      <PopoverTrigger asChild>
        <button type="button" className={`field [.bad_&]:border-(--danger) w-full text-start border border-(--line2) rounded-(--r) py-[0.5625rem] px-3
          bg-(--field) min-h-10 flex justify-between items-center gap-2 font-[500] [&.ph]:text-(--mute) [&.ph]:font-[400]
          [&>span:last-child]:text-(--mute) [&>span:last-child]:text-[0.6875rem] [transition:border-color_0.15s] hover:border-(--mute)
          [&>span:last-child]:[transition:transform_0.2s_var(--ease-enter)] [&[data-state=open]>span:last-child]:[transform:rotate(180deg)] ${value ? '' : 'ph'}`} aria-invalid={invalid || undefined} aria-haspopup="listbox">
          <bdi className="min-w-0 truncate">{value || placeholder}</bdi>
          <span aria-hidden="true">▾</span>
        </button>
      </PopoverTrigger>
      <PopoverContent dir={dir}>
        <Input value={q} onChange={(e) => { setQ(e.target.value); setActive(0) }} onKeyDown={keys}
          placeholder={t('cat.searchPh')} aria-label={t('cat.searchPh')} autoComplete="off" autoFocus />
        <div className="pop-list [&_button:focus-visible]:[outline:2px_solid_var(--acc)] [&_button:focus-visible]:[outline-offset:-2px]
          grid gap-[1px] [&_button]:text-start [&_button]:py-[0.4375rem] [&_button]:px-2.5 [&_button]:rounded-[0.375rem]
          [&_button]:wrap-anywhere [&_button:hover]:bg-(--soft) [&_button:focus-visible]:bg-(--soft)
          [&_button[data-active=true]]:bg-(--soft) [&_button:active]:bg-(--hover)" role="listbox">
          {matches.length > 0 && <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('cat.usedBefore')}</p>}
          {options.map((o, i) => (
            <button key={o} type="button" role="option" aria-selected={o === value} data-active={i === active}
              className={o.startsWith('__new__') ? 'acc text-(--acc) [.need-k&]:text-(--acc)' : undefined} onClick={() => pick(o)} onMouseEnter={() => setActive(i)}>
              {o.startsWith('__new__') ? `+ ${t('cat.addNew', { name: o.slice(7) })}` : <bdi>{o}</bdi>}
            </button>
          ))}
          {!options.length && <p className="muted text-(--mute) pad p-2.5">{t('cat.nothing')}</p>}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Tags: chips plus a dashed input; Enter or picking a suggestion adds. */
export function TagInput({ items, value, onChange }: { items: CatalogItem[]; value: string[]; onChange: (names: string[]) => void }) {
  const { t } = useI18n()
  const [q, setQ] = useState('')
  const lower = value.map((v) => v.toLowerCase())
  const add = (raw: string) => {
    const name = raw.trim()
    if (name && !lower.includes(name.toLowerCase())) onChange([...value, name])
    setQ('')
  }
  return (
    <ChipList trailing={
      <>
        <Input className="taginput [width:9em]! [min-height:2rem]! py-1! px-3! [border-radius:var(--pill)]! [border-style:dashed]!" list="tag-options" value={q} placeholder={`+ ${t('form.addTag')}`} aria-label={t('form.addTag')}
          onChange={(e) => {
            const v = e.target.value
            // Picking from the datalist fills the whole value at once.
            if (items.some((i) => i.name === v)) add(v)
            else setQ(v)
          }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(q) } }}
          onBlur={() => q.trim() && add(q)} />
        <datalist id="tag-options">
          {items.filter((i) => !lower.includes(i.name.toLowerCase())).map((i) => <option key={i.id} value={i.name} />)}
        </datalist>
      </>
    }>
      {value.map((tag) => (
        <Chip key={tag} removeLabel={`${t('common.remove')} ${tag}`} onRemove={() => onChange(value.filter((v) => v !== tag))}>
          <bdi>{tag}</bdi>
        </Chip>
      ))}
    </ChipList>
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

export function isEmailAddress(email: string) {
  return email.length <= 254 && email.indexOf('@') <= 64 && emailAddress.test(email)
}

/** Chips for picked people; people who came from a group collapse into one chip. */
export function PeopleChips({ value, onChange, addLabel, onAdd, trailing }: {
  value: PickedPerson[]
  onChange: (v: PickedPerson[]) => void
  addLabel?: string
  onAdd?: () => void
  trailing?: ReactNode
}) {
  const { t } = useI18n()
  const groups = new Map<string, PickedPerson[]>()
  const single: PickedPerson[] = []
  for (const p of value) {
    if (p.group) groups.set(p.group, [...(groups.get(p.group) ?? []), p])
    else single.push(p)
  }
  const remove = (emails: string[]) => onChange(value.filter((v) => !emails.includes(v.email)))
  return (
    <ChipList trailing={trailing ?? (onAdd && <Button type="button" size="sm" onClick={onAdd}>+ {addLabel ?? t('form.addPerson')}</Button>)}>
      {[...groups.entries()].map(([g, members]) => (
        <Chip key={`g-${g}`} title={members.map((m) => m.name).join(', ')} removeLabel={`${t('common.remove')} ${g}`}
          onRemove={() => remove(members.map((m) => m.email))}>
          <bdi>{t('pp.group', { name: g, n: members.length })}</bdi>
        </Chip>
      ))}
      {single.map((p) => (
        <Chip key={p.email} title={p.email} removeLabel={`${t('common.remove')} ${p.name || p.email}`} onRemove={() => remove([p.email])}>
          <bdi>{p.name || p.email}</bdi>
          {!p.userId && <small className={newPerson}>{t('x.newToApp')}</small>}
        </Chip>
      ))}
    </ChipList>
  )
}

/**
 * Search Outlook / AD (via the server) and app users, plus groups, or paste an email.
 * Results render as a list; picking calls onPick (one person, or a whole group).
 */
export function PeopleList({ onPick, taken, withGroups = true, allowEmail = true, autoFocus = true, dropdown = false, placeholder, renderChips }: {
  onPick: (people: PickedPerson[]) => void
  taken: Set<string>
  withGroups?: boolean
  allowEmail?: boolean
  autoFocus?: boolean
  dropdown?: boolean
  placeholder?: string
  renderChips?: (input: ReactNode) => ReactNode
}) {
  const linksGroups = isAdmin(useUser()) && withGroups
  const [focused, setFocused] = useState(false)
  const { t } = useI18n()
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const input = useRef<HTMLInputElement>(null)
  const { data: results = [], isFetching } = useQuery({
    queryKey: ['directory', dq],
    enabled: dq.trim().length >= 2,
    queryFn: () => pb.send<DirectoryPerson[]>('/api/directory/search', { query: { q: dq.trim() } }),
  })
  const { data: groups = [] } = useGroups()
  const { data: directoryGroups = [], isFetching: isFetchingGroups } = useQuery({
    queryKey: ['dir-groups', dq.trim()],
    enabled: linksGroups && dq.trim().length >= 2,
    queryFn: () => searchOutlookGroups(dq.trim()),
  })
  const queryClient = useQueryClient()
  const { run, busy } = useAction()
  const ql = q.trim().toLowerCase()
  const shownGroups = withGroups ? groups.filter((g: Group) =>
    !ql || g.name.toLowerCase().includes(ql) || g.outlook_email?.startsWith(ql)) : []
  const newGroups = withGroups && ql.length >= 2
    ? directoryGroups.filter((d) => !groups.some((g) => g.outlook_dn === d.dn || g.outlook_email === d.email)) : []
  const takenEmails = new Set(Array.from(taken, normalizeEmail))
  const email = normalizeEmail(q)
  const isGroupEmail = [...shownGroups.map((g) => g.outlook_email), ...newGroups.map((g) => g.email)].includes(email)
  const settled = dq === q && !isFetching && !isFetchingGroups
  const addByEmail = allowEmail && isEmailAddress(email) && settled && !isGroupEmail && !results.some((r) => normalizeEmail(r.email) === email)
  const invalidEmail = allowEmail && email.includes('@') && !isEmailAddress(email) && settled && !results.length
  const app = results.filter((r) => r.source === 'app')
  const outlook = results.filter((r) => r.source !== 'app')

  const pick = (people: PickedPerson[]) => {
    onPick(people)
    setQ('')
    input.current?.focus()
  }
  const pickGroup = (group: Group) => {
    const members = group.expand?.members ?? []
    if (!members.length) return void toast.error(t('pp.emptyGroup', { name: group.name }))
    pick(members.map((member) => personFromUser(member, group.name)))
  }
  const addByAddress = (address: string) => {
    const pickPerson = () => pick([{ email: address, name: address, emailOnly: true }])
    if (!linksGroups) return pickPerson()
    if (busy) return
    void run(address, async () => {
      const group = await linkOutlookGroup(address)
      if (!group) return pickPerson()
      void queryClient.invalidateQueries({ queryKey: ['groups'] })
      pickGroup(group)
    })
  }
  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (!allowEmail) return
    const address = normalizeEmail(e.clipboardData.getData('text'))
    if (!isEmailAddress(address) || takenEmails.has(address)) return
    e.preventDefault()
    setQ(address)
    addByAddress(address)
  }
  const first = () => {
    if (addByEmail || isGroupEmail) return addByAddress(email)
    const r = results.find((x) => !takenEmails.has(normalizeEmail(x.email)))
    if (r) return pick([{ email: r.email, name: r.name, userId: r.userId }])
  }
  const row = (key: string, label: ReactNode, sub: ReactNode, onClick: () => void, disabled: boolean, mark: string) => (
    <li key={key}>
      <button type="button" disabled={disabled} onClick={onClick}>
        <span className={avatarStyles} aria-hidden="true">{mark}</span>
        <span className="pm flex flex-col min-w-0 [&_b]:font-[500] [&_b]:wrap-anywhere [&_small]:wrap-anywhere"><b>{label}</b><small>{sub}</small></span>
        {disabled && <span className="ms-auto muted text-(--mute)" aria-hidden="true"><DrawnCheck size="0.875rem" /></span>}
      </button>
    </li>
  )

  const open = dropdown && focused && ql.length >= 2
  const showResults = !dropdown || open
  const bareInput = (
    <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onPaste={paste}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); first() }
          if (e.key === 'Escape' && dropdown) { e.preventDefault(); setQ(''); input.current?.blur() }
        }}
        placeholder={placeholder ?? t('pp.searchPh')} aria-label={placeholder ?? t('pp.searchPh')} autoComplete="off"
        aria-invalid={invalidEmail || undefined} aria-describedby={invalidEmail ? 'pp-email-error' : undefined}
      className="w-full min-w-32 bg-transparent border-0 outline-none py-1 px-1.5 text-(--ink) placeholder:text-(--mute) placeholder:opacity-100" />
  )
  if (dropdown) return (
    <div className="relative" onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }}>
      <div data-open={open || undefined} onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('button, input')) { e.preventDefault(); input.current?.focus() } }}
        className="relative flex items-center gap-2 min-h-11 w-full rounded-(--r) border border-(--line2) bg-(--field) py-1 ps-1 pe-3 cursor-text
          [transition:border-color_0.15s,box-shadow_0.15s] hover:border-(--mute) focus-within:border-(--ink) focus-within:[box-shadow:0_0_0_1px_var(--ink)]
          [&_.chips]:gap-1 [&_.chips>li:last-child]:flex-1 [&_.chip]:min-h-7 [&_.chip]:bg-(--soft) [&_.chip]:border-transparent">
        <div className="flex-1 min-w-0">{renderChips ? renderChips(bareInput) : bareInput}</div>
        <SearchProgress busy={!!busy || (ql.length >= 2 && !settled)} className="end-9" />
        <span className="flex-none text-(--mute) [transition:transform_0.2s_var(--ease-enter)] [[data-open]_&]:[transform:rotate(180deg)]"><PickerChevron /></span>
      </div>
      {open && <div className={`${pickerBox} absolute inset-x-0 top-full mt-1.5! mx-0! z-50 bg-(--panel) border border-(--line) rounded-(--rl) p-2
        [box-shadow:0_1rem_2.5rem_-1rem_rgba(0,_0,_0,_0.28)] [animation:dt-pop_var(--t-pop)_var(--ease-enter)] [transform-origin:top]`} aria-live="polite">
                {invalidEmail && <FieldError id="pp-email-error" className="pad p-2.5">{t('pp.invalidEmail')}</FieldError>}
        {addByEmail && (
          <ul className={pickerList}>
            {row(`e-${email}`, t('pp.addByEmail', { email }), <span className={newPerson}>{t('pp.notInApp')}</span>,
              () => addByAddress(email), takenEmails.has(email), '@')}
          </ul>
        )}
        {app.length > 0 && <>
          <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('pp.people')}</p>
          <ul className={pickerList}>
            {app.map((r) => row(r.email, <bdi>{r.name}</bdi>, <span dir="ltr">{r.email}{r.department ? ` · ${r.department}` : ''}</span>,
              () => pick([{ email: r.email, name: r.name, userId: r.userId }]), takenEmails.has(normalizeEmail(r.email)), initials(r.name)))}
          </ul>
        </>}
        {shownGroups.length > 0 && <>
          <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('pp.groups')}</p>
          <ul className={pickerList}>
            {shownGroups.map((g) => {
              const members = g.expand?.members ?? []
              const all = members.length > 0 && members.every((m) => takenEmails.has(normalizeEmail(m.email)))
              return row(`g-${g.id}`, <bdi>{g.name}</bdi>, members.map((m) => firstName(m.name)).join(', ') || '—',
                () => pickGroup(g), all || !members.length, '#')
            })}
          </ul>
        </>}
        {newGroups.length > 0 && <>
          <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('pp.groupsFromOutlook')}</p>
          <ul className={pickerList}>
            {newGroups.map((g) => row(`dg-${g.dn}`, <bdi>{g.name}</bdi>,
              <><span dir="ltr">{g.email}</span> · <span className={newPerson}>{t('pp.notInApp')}</span></>,
              () => addByAddress(g.email), false, '#'))}
          </ul>
        </>}
        {outlook.length > 0 && <>
          <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('pp.fromOutlook')}</p>
          <ul className={pickerList}>
            {outlook.map((r) => row(r.email, <bdi>{r.name}</bdi>,
              <><span dir="ltr">{r.email}</span> · <span className={newPerson}>{t('pp.notInApp')}</span></>,
              () => pick([{ email: r.email, name: r.name, userId: r.userId }]), takenEmails.has(normalizeEmail(r.email)), initials(r.name)))}
          </ul>
        </>}
        {ql.length >= 2 && settled && !results.length && !addByEmail && !invalidEmail && !shownGroups.length && !newGroups.length && (
          <p className="muted text-(--mute) pad p-2.5">{t('pp.noOne')} {allowEmail ? t('pp.startTypingOrPaste') : ''}</p>
        )}
        {ql.length < 2 && <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0 pad p-2.5">{t(allowEmail ? 'pp.startTypingOrPaste' : 'pp.startTyping')}</p>}
      </div>}
    </div>
  )
  return (
    <>
      <div className="relative">
      <Input ref={input} autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} onPaste={paste}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); first() }
          if (e.key === 'Escape' && dropdown) { e.preventDefault(); setQ(''); input.current?.blur() }
        }}
        placeholder={placeholder ?? t('pp.searchPh')} aria-label={placeholder ?? t('pp.searchPh')} autoComplete="off"
        aria-invalid={invalidEmail || undefined} aria-describedby={invalidEmail ? 'pp-email-error' : undefined} />
      <SearchProgress busy={!!busy || (ql.length >= 2 && !settled)} />
      </div>
      <div className={pickerBox} aria-live="polite">
        {invalidEmail && <FieldError id="pp-email-error" className="pad p-2.5">{t('pp.invalidEmail')}</FieldError>}
        {addByEmail && (
          <ul className={pickerList}>
            {row(`e-${email}`, t('pp.addByEmail', { email }), <span className={newPerson}>{t('pp.notInApp')}</span>,
              () => addByAddress(email), takenEmails.has(email), '@')}
          </ul>
        )}
        {app.length > 0 && <>
          <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('pp.people')}</p>
          <ul className={pickerList}>
            {app.map((r) => row(r.email, <bdi>{r.name}</bdi>, <span dir="ltr">{r.email}{r.department ? ` · ${r.department}` : ''}</span>,
              () => pick([{ email: r.email, name: r.name, userId: r.userId }]), takenEmails.has(normalizeEmail(r.email)), initials(r.name)))}
          </ul>
        </>}
        {shownGroups.length > 0 && <>
          <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('pp.groups')}</p>
          <ul className={pickerList}>
            {shownGroups.map((g) => {
              const members = g.expand?.members ?? []
              const all = members.length > 0 && members.every((m) => takenEmails.has(normalizeEmail(m.email)))
              return row(`g-${g.id}`, <bdi>{g.name}</bdi>, members.map((m) => firstName(m.name)).join(', ') || '—',
                () => pickGroup(g), all || !members.length, '#')
            })}
          </ul>
        </>}
        {newGroups.length > 0 && <>
          <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('pp.groupsFromOutlook')}</p>
          <ul className={pickerList}>
            {newGroups.map((g) => row(`dg-${g.dn}`, <bdi>{g.name}</bdi>,
              <><span dir="ltr">{g.email}</span> · <span className={newPerson}>{t('pp.notInApp')}</span></>,
              () => addByAddress(g.email), false, '#'))}
          </ul>
        </>}
        {outlook.length > 0 && <>
          <p className="pop-h text-[0.8125rem] text-(--mute) [margin:0.5rem_0.625rem_0.25rem] font-[500]">{t('pp.fromOutlook')}</p>
          <ul className={pickerList}>
            {outlook.map((r) => row(r.email, <bdi>{r.name}</bdi>,
              <><span dir="ltr">{r.email}</span> · <span className={newPerson}>{t('pp.notInApp')}</span></>,
              () => pick([{ email: r.email, name: r.name, userId: r.userId }]), takenEmails.has(normalizeEmail(r.email)), initials(r.name)))}
          </ul>
        </>}
        {ql.length >= 2 && settled && !results.length && !addByEmail && !invalidEmail && !shownGroups.length && !newGroups.length && (
          <p className="muted text-(--mute) pad p-2.5">{t('pp.noOne')} {allowEmail ? t('pp.startTypingOrPaste') : ''}</p>
        )}
        {ql.length < 2 && <p className="hint text-(--mute) text-[0.875rem] mt-1.5 [.f_&]:mt-0 pad p-2.5">{t(allowEmail ? 'pp.startTypingOrPaste' : 'pp.startTyping')}</p>}
      </div>
    </>
  )
}

/** People picker in a sheet. Stays open to add several; `single` closes after one. */
export function PeopleSheet({ open, onOpenChange, title, onPick, taken, withGroups = true, allowEmail = true, single = false }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: string
  onPick: (people: PickedPerson[]) => void
  taken: Set<string>
  withGroups?: boolean
  allowEmail?: boolean
  single?: boolean
}) {
  const { t } = useI18n()
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
      <PeopleList taken={taken} withGroups={withGroups} allowEmail={allowEmail}
        onPick={(p) => { onPick(p); if (single) onOpenChange(false) }} />
      <div className={buttonRow}>
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{t('common.close')}</Button>
      </div>
    </Sheet>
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

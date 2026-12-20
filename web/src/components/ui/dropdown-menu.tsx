import { Fragment, type ReactNode } from 'react'
import { DropdownMenu as M } from 'radix-ui'
import { useI18n } from '@/lib/i18n'

export interface MenuItem {
  label: ReactNode
  onSelect: () => void
  danger?: boolean
  sep?: boolean // separator before this item
}

export function Menu({ trigger, items, header, align = 'end' }: { trigger: ReactNode; items: MenuItem[]; header?: ReactNode; align?: 'start' | 'end' }) {
  const { dir } = useI18n()
  return (
    <M.Root dir={dir} modal={false}>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content className="menu min-w-55 bg-(--panel) border border-(--line) rounded-(--rl) p-1.5
          [box-shadow:0_1rem_2.5rem_-1rem_rgba(0,_0,_0,_0.28)] z-[30] text-(--ink)
          [animation:dt-pop_var(--t-pop)_var(--ease-enter)]
          [&[data-state=closed]]:[animation:dt-pop-out_0.11s_var(--ease-enter)_forwards] [&[data-state=closed]]:pointer-events-none
          [transform-origin:var(--radix-dropdown-menu-content-transform-origin)] [&_[role=menuitem]]:block
          [&_[role=menuitem]]:w-full [&_[role=menuitem]]:text-start [&_[role=menuitem]]:py-2 [&_[role=menuitem]]:px-3
          [&_[role=menuitem]]:rounded-[0.375rem] [&_[role=menuitem]]:text-[0.9375rem]
          [&_[role=menuitem]]:whitespace-nowrap [&_[role=menuitem]]:outline-none [&_[role=menuitem]]:cursor-pointer
          [&_[role=menuitem][data-highlighted]]:bg-(--soft) [&_[role=menuitem]:hover]:bg-(--soft) [&_[role=menuitem]:active]:bg-(--hover)
          [&_[role=menuitem].danger]:text-(--danger) [&_[role=menuitem]:focus-visible]:[outline:2px_solid_var(--acc)]
          [&_[role=menuitem]:focus-visible]:[outline-offset:-2px] [&_[role=menuitem]:has(>svg)]:flex
          [&_[role=menuitem]:has(>svg)]:items-center [&_[role=menuitem]:has(>svg)]:gap-3" align={align} sideOffset={6}>
          {header && <div className="menu-h [padding:0.5rem_0.75rem_0.625rem] font-[500] [&_small]:block [&_small]:font-[400] [&_small]:text-[0.8125rem]">{header}</div>}
          {header && <div className="menu-sep [border-top:1px_solid_var(--line)] [margin:0.375rem_0]" />}
          {items.map((it, i) => (
            <Fragment key={i}>
              {it.sep && i > 0 && <M.Separator className="menu-sep [border-top:1px_solid_var(--line)] [margin:0.375rem_0]" />}
              <M.Item className={it.danger ? 'danger' : undefined} onSelect={it.onSelect}>{it.label}</M.Item>
            </Fragment>
          ))}
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}

import { useState, type FC, type KeyboardEvent, type ReactNode } from 'react'
import { FieldError } from '@/components/ui/field-error'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export interface Choice {
  value: number
  label: string
  detail?: string
}

export interface ChoicePopoverProps {
  id: string
  label: string
  className: string
  children: ReactNode
  choices: Choice[]
  selected: number
  placeholder: string
  typingError: string
  parse: (text: string) => number | null
  onPick: (value: number) => void
  invalid?: boolean
  describedBy?: string
  pressed?: boolean
}

const choiceRow = `flex justify-between items-baseline gap-6 w-full text-start px-2.5 py-[0.4375rem] rounded-(--r) hover:bg-(--soft)
  focus-visible:[outline-offset:-2px] [&_small]:text-[0.84375rem] aria-pressed:bg-(--ink) aria-pressed:text-(--bg)
  aria-pressed:[&_small]:text-inherit`

function moveFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('input, button')]
  const next = stops.indexOf(document.activeElement as HTMLElement) + (event.key === 'ArrowDown' ? 1 : -1)
  stops[Math.max(0, Math.min(stops.length - 1, next))]?.focus()
}

function revealSelected(event: Event) {
  const selected = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('[aria-pressed="true"]')
  const list = selected?.parentElement
  if (selected && list) list.scrollTop = selected.offsetTop - list.offsetTop - list.clientHeight / 3
}

export const ChoicePopover: FC<ChoicePopoverProps> = ({
  id, label, className, children, choices, selected, placeholder, typingError, parse, onPick, invalid, describedBy, pressed,
}) => {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [rejected, setRejected] = useState(false)
  const errorId = `${id}-typed-error`

  const toggle = (next: boolean) => {
    setOpen(next)
    setText('')
    setRejected(false)
  }
  const pick = (value: number) => {
    onPick(value)
    toggle(false)
  }
  const commitTyped = () => {
    const value = parse(text)
    if (value === null) setRejected(true)
    else pick(value)
  }

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <button type="button" id={id} className={className} aria-invalid={invalid || undefined} aria-describedby={describedBy} aria-pressed={pressed}>
          <span className="sr-only">{label} </span>{children}
        </button>
      </PopoverTrigger>
      <PopoverContent aria-label={label} onKeyDown={moveFocus} onOpenAutoFocus={revealSelected}
        onInteractOutside={() => { if (parse(text) !== null) commitTyped() }}>
        <Input value={text} placeholder={placeholder} aria-label={label} aria-invalid={rejected || undefined} autoComplete="off"
          aria-describedby={rejected ? errorId : undefined} className={rejected ? 'border-(--danger)' : ''}
          onChange={(event) => { setText(event.target.value); setRejected(false) }}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); commitTyped() } }} />
        {rejected && <FieldError id={errorId}>{typingError}</FieldError>}
        <div className="max-h-54 overflow-auto [overscroll-behavior:contain]">
          {choices.map((choice) => (
            <button key={choice.value} type="button" tabIndex={-1} className={choiceRow} aria-pressed={choice.value === selected} onClick={() => pick(choice.value)}>
              <bdi className="num">{choice.label}</bdi>{choice.detail && <small className="num">{choice.detail}</small>}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

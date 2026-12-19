import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const focus = 'focus:outline-none focus:border-(--ink) focus:[box-shadow:0_0_0_1px_var(--ink)]'
const field = `w-full min-h-10 rounded-(--r) border border-(--line2) bg-(--field) px-3 py-[0.5625rem] text-(--ink)
  [transition:border-color_0.15s,box-shadow_0.15s] hover:border-(--mute) ${focus}`
const placeholder = 'placeholder:text-(--mute) placeholder:opacity-100'

export function Input({ type, className, ...props }: ComponentProps<'input'>) {
  const appearance = type === 'checkbox' || type === 'radio'
    ? 'size-4 accent-(--ink)'
    : type === 'color' || type === 'range'
      ? focus
      : field
  return <input data-slot="input" type={type} className={cn(appearance, placeholder, 'disabled:opacity-60', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea data-slot="textarea" className={cn(field, placeholder, 'resize-y min-h-16', className)} {...props} />
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      data-slot="select"
      className={cn(field, `appearance-none pe-8 [background-image:var(--select-arrow)] bg-no-repeat
        [background-position:right_0.75rem_center] rtl:[background-position:left_0.75rem_center]`, className)}
      {...props}
    />
  )
}

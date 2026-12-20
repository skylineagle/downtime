import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const focus = 'focus:outline-none focus:border-(--ink) focus:[box-shadow:0_0_0_1px_var(--ink)]'
const field = `w-full min-h-10 rounded-(--r) border border-(--line2) bg-(--field) px-3 py-[0.5625rem] text-(--ink)
  [transition:border-color_0.15s,box-shadow_0.15s] hover:border-(--mute) ${focus}`
const placeholder = 'placeholder:text-(--mute) placeholder:opacity-100'

const choice = `size-4 flex-none appearance-none forced-colors:appearance-auto relative grid place-items-center cursor-pointer
  border-[1.5px] border-(--mute) bg-(--field) checked:border-(--ink) checked:bg-(--ink) not-checked:hover:border-(--ink)
  [transition:background_0.15s,border-color_0.15s,transform_0.12s_var(--ease-enter)] active:[transform:scale(0.9)]`
const checkMark = `before:content-[''] before:absolute before:inset-0 before:bg-(--bg) before:[mask:var(--check)_center/contain_no-repeat]
  before:[clip-path:inset(0_100%_0_0)] checked:before:[clip-path:inset(0)] before:opacity-0 checked:before:opacity-100
  before:[transition:clip-path_0.2s_var(--ease-enter),opacity_0.1s]`
const radioMark = `before:content-[''] before:size-1.5 before:rounded-[50%] before:bg-(--bg) before:[transform:scale(0.4)] before:opacity-0
  checked:before:[transform:scale(1)] checked:before:opacity-100 before:[transition:transform_0.18s_var(--ease-enter),opacity_0.12s]`

export function Input({ type, className, ...props }: ComponentProps<'input'>) {
  const appearance = type === 'checkbox'
    ? `${choice} rounded-[0.25rem] ${checkMark}`
    : type === 'radio'
    ? `${choice} rounded-[50%] ${radioMark}`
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
      className={cn(field, `appearance-none disabled:opacity-60 [transition:border-color_0.15s,box-shadow_0.15s,opacity_0.15s] pe-8 [background-image:var(--select-arrow)] bg-no-repeat
        [background-position:right_0.75rem_center] rtl:[background-position:left_0.75rem_center]`, className)}
      {...props}
    />
  )
}

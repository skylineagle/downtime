import type { ComponentProps } from 'react'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

const base = `btn inline-flex items-center justify-center gap-2 rounded-(--r) border font-[500] whitespace-nowrap
  [transition:transform_0.12s_var(--ease-enter),background_0.15s,border-color_0.15s,color_0.15s,filter_0.15s]
  [&:active:not(:disabled)]:[transform:scale(0.97)] disabled:opacity-[0.55] disabled:cursor-default
  [&_svg]:size-4 [&_svg]:flex-none [@media(max-width:47.4375em)]:[.decide_.btns_&]:flex-1`

const variants = {
  outline: 'border-(--line2) bg-(--panel) text-(--ink) hover:[&:not(:disabled)]:border-(--mute) hover:[&:not(:disabled)]:bg-(--soft)',
  default: `primary border-(--btn) bg-(--btn) text-(--btn-ink) hover:[&:not(:disabled)]:border-(--mute)
    hover:[&:not(:disabled)]:[filter:brightness(1.18)] dark:hover:[&:not(:disabled)]:[filter:brightness(0.92)]`,
  destructive: `danger-btn border-(--danger) bg-(--danger) text-(--btn-ink) dark:text-[#1a0d0b]
    hover:[&:not(:disabled)]:border-(--mute) hover:[&:not(:disabled)]:[filter:brightness(1.1)]`,
  ghost: 'ghost border-transparent bg-transparent text-(--mute) hover:[&:not(:disabled)]:text-(--ink) hover:[&:not(:disabled)]:bg-(--soft)',
} as const

const sizes = {
  default: 'min-h-9.5 py-[0.4375rem] px-4 text-[0.9375rem]',
  sm: 'sm min-h-8 py-1 px-3 text-[0.875rem]',
  wide: 'wide w-full min-h-11 py-[0.4375rem] px-4 text-[0.9375rem]',
} as const

type ButtonProps = ComponentProps<'button'> & {
  asChild?: boolean
  variant?: keyof typeof variants
  size?: keyof typeof sizes
}

export function Button({ asChild, variant = 'outline', size = 'default', className, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(base, variants[variant], sizes[size], 'leading-[1.2]', className)}
      {...props}
    />
  )
}

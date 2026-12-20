import type { FC } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'

export interface SearchProgressProps {
  busy: boolean
  className?: string
}

export const SearchProgress: FC<SearchProgressProps> = ({ busy, className }) => (
  <span data-slot="search-progress" data-busy={busy || undefined} aria-hidden="true"
    className={cn(`absolute inset-y-0 end-3 grid place-items-center text-(--mute) pointer-events-none opacity-0
      [transition:opacity_0.15s] data-busy:opacity-100 data-busy:[transition-delay:0.15s]`, className)}>
    {busy && <Spinner className="size-4" />}
  </span>
)

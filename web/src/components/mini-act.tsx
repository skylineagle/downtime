import type { FC } from 'react'
import { BusyIcon } from '@/components/busy-icon'
import type { IconName } from '@/components/icons'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export interface MiniActProps {
  icon: IconName
  label: string
  busy?: boolean
  disabled?: boolean
  onClick: () => void
}

export const MiniAct: FC<MiniActProps> = ({ icon, label, busy, disabled, onClick }) => {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="p-act inline-flex items-center justify-center gap-1.5 min-h-8 py-0 px-2.5 border border-(--line2) rounded-(--r)
          [background:none] text-(--ink2) text-[0.875rem]
          [transition:background_0.15s,_border-color_0.15s,_transform_0.12s_var(--ease-enter),_opacity_0.15s] [.detail_&_.ico]:w-4
          [.detail_&_.ico]:h-4 [&:hover:not(:disabled)]:border-(--mute) [&:hover:not(:disabled)]:bg-(--soft)
          [&:active:not(:disabled)]:[transform:scale(0.96)] [&:disabled:not([aria-busy])]:opacity-[0.5]
          [@media(min-width:47.5em)_and_(hover:hover)]:w-7.5 [@media(min-width:47.5em)_and_(hover:hover)]:min-h-7.5
          [@media(min-width:47.5em)_and_(hover:hover)]:p-0 [@media(min-width:47.5em)_and_(hover:hover)]:[&>.p-act-l]:hidden" aria-label={label} aria-busy={busy || undefined} disabled={disabled || busy} onClick={onClick}>
          <BusyIcon name={icon} busy={busy} /><span className="p-act-l" aria-hidden="true">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent sideOffset={4}>{label}</TooltipContent>
    </Tooltip>
  )
}

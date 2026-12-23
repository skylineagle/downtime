import type { CSSProperties, FC } from 'react'
import type { Caption } from './films/shot'

export interface ShotCueProps {
  caption: Caption
  tint: string
}

const PLACES: Record<NonNullable<Caption['at']>, string> = {
  center: 'items-center justify-center text-center',
  low: 'items-center justify-end text-center',
  top: 'items-center justify-start text-center',
  side: 'items-start rtl:items-end justify-end text-left',
}
const WIDE = 'max-w-[32ch]'
const NARROW = 'max-w-[22ch]'

export const ShotCue: FC<ShotCueProps> = ({ caption: { intro, title, credits, at = 'center', look = 'plain' }, tint }) => {
  const poster = look === 'poster'
  const quote = look === 'quote'
  const width = at === 'low' || at === 'top' ? WIDE : NARROW
  const wait = quote ? '[animation-delay:0.8s]' : at === 'side' ? '[animation-delay:0.1s]' : intro ? '[animation-delay:0.55s]' : ''
  return (
    <div style={{ '--tint': tint } as CSSProperties}
      className={`absolute inset-0 flex flex-col px-[6vw] py-[12vh] text-[#fbf6ec] text-balance wrap-anywhere [text-shadow:0_2px_14px_#000d,0_0_3px_#000a] [&_p]:[animation-fill-mode:backwards] ${PLACES[poster ? 'top' : at]}`}>
      {poster && <p className="max-w-[14ch] [font-weight:800] text-[clamp(2.375rem,8.4vw,7.75rem)] leading-[0.98] tracking-[-0.015em] rtl:tracking-normal [animation:egg-slam_0.9s_var(--ease-enter)]"><bdi>{title}</bdi></p>}
      {intro && <p className={`${poster ? 'num mt-[2.4vh] [animation-delay:1.3s]' : ''} ${at === 'side' ? 'text-(--tint)' : ''} max-w-[40ch] font-[600] text-[clamp(1.1875rem,2.9vw,2.375rem)] leading-[1.25] [animation:egg-rise_0.5s_var(--ease-enter)]`}><bdi>{intro}</bdi></p>}
      {!poster && title && (
        <p className={`${width} ${quote ? 'font-[500] text-[clamp(1.625rem,4.4vw,3.875rem)]' : '[font-weight:800] text-[clamp(1.875rem,5.6vw,5rem)]'} leading-[1.05] tracking-[-0.015em] rtl:tracking-normal [animation:egg-slam_0.5s_var(--ease-enter)] ${wait}`}><bdi>{title}</bdi></p>
      )}
      {credits && <p className="mt-[2vh] max-w-[60ch] text-[clamp(0.9375rem,1.7vw,1.375rem)] [animation:egg-rise_0.8s_var(--ease-enter)_2.2s]">{credits}</p>}
    </div>
  )
}

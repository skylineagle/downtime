import type { FC } from 'react'
import { useI18n } from '@/lib/i18n'

export interface ButtonCueProps {
  title?: string
}

const button = 'grid place-items-center min-h-11 px-5 rounded-(--r) border font-[600]'

export const ButtonCue: FC<ButtonCueProps> = ({ title }) => {
  const { t } = useI18n()
  return (
    <div className="absolute inset-0 grid place-items-center p-6 [animation:egg-push_4s_linear_forwards]">
      <div className="[width:min(27rem,100%)] p-6 rounded-[1rem] bg-[#fafaf8] text-[#1b1b19] [box-shadow:0_0_9rem_#e58a6366] [animation:egg-slam_0.45s_var(--ease-enter)]">
        <p className="[font:600_1.25rem/1.35_var(--sans)] wrap-anywhere"><bdi>{t('egg.trailer.sure', { name: title ?? '' })}</bdi></p>
        <div className="flex justify-end gap-2 mt-6">
          <span className={`${button} border-[#d3d0c8]`}>{t('egg.trailer.notYet')}</span>
          <span className={`${button} relative border-[#b4441f] bg-[#b4441f] text-white [animation:egg-press_3.7s_linear_forwards]`}>
            {t('egg.trailer.start')}
            <svg viewBox="0 0 24 24" width="30" height="30" className="absolute start-1/2 top-1/2 [filter:drop-shadow(0_2px_3px_#0006)] [animation:egg-cursor_3.6s_cubic-bezier(0.65,0,0.35,1)_forwards]" aria-hidden="true">
              <path d="M5 2.5v17l4.5-4.2 3 6.7 3-1.3-3-6.6H19Z" fill="#1b1b19" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </div>
    </div>
  )
}

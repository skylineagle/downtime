import type { FC } from 'react'
import { LogoMark } from '@/components/app-shell'
import { useI18n } from '@/lib/i18n'
import { cueIntro } from './cue-styles'
import type { Poster } from './script'

export interface PosterCueProps {
  poster: Poster
}

export const PosterCue: FC<PosterCueProps> = ({ poster }) => {
  const { t } = useI18n()
  return (
    <div className="absolute inset-0 grid place-content-center justify-items-center text-center px-[7vw] pb-[8vh]">
      <h2 className="[font-weight:800] text-[clamp(2.5rem,9.5vw,8.5rem)] leading-[0.98] tracking-[-0.025em] rtl:tracking-normal text-balance wrap-anywhere
        text-transparent pb-[0.12em] bg-[linear-gradient(100deg,#f6f2ea_42%,#ffb07a_50%,#f6f2ea_58%)] bg-size-[260%_100%] bg-clip-text
        [animation:egg-slam_0.9s_var(--ease-enter),egg-shine_3.4s_ease-in-out_1.2s_backwards]"><bdi>{poster.title}</bdi></h2>
      <p className={`${cueIntro} num mt-[clamp(1rem,3vh,2rem)] text-[#ffb98d] font-[650] [animation:egg-title_0.9s_var(--ease-enter)_1.5s_backwards]`}><bdi>{poster.when}</bdi></p>
      <p className={`${cueIntro} mt-1 [animation:egg-title_0.9s_var(--ease-enter)_2.1s_backwards]`}>{t('egg.trailer.nearYou')}</p>
      <p className="max-w-[52rem] mt-[clamp(1.25rem,4vh,2.5rem)] text-[clamp(0.8125rem,1.3vw,1rem)] leading-[1.6] text-[#c9b7a8] text-balance [animation:egg-title_0.9s_var(--ease-enter)_2.9s_backwards]">
        {poster.credits.join('  ')}
      </p>
      <p className="flex items-center gap-1.5 mt-4 text-[#ecebe7] font-[650] [--acc:#e58a63] [animation:egg-title_0.9s_var(--ease-enter)_3.3s_backwards]"><LogoMark size="1.6em" />{t('app')}</p>
    </div>
  )
}

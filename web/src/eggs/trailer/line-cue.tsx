import type { FC } from 'react'
import { cueIntro, cueTitle } from './cue-styles'

export interface LineCueProps {
  intro?: string
  title?: string
}

export const LineCue: FC<LineCueProps> = ({ intro, title }) => (
  <div className="absolute inset-0 grid place-content-center justify-items-center gap-[clamp(0.5rem,2vh,1.25rem)] text-center px-[6vw] [animation:egg-push_6s_linear_forwards]">
    {intro && <p className={`${cueIntro} [animation:egg-title_0.7s_var(--ease-enter)]`}>{intro}</p>}
    <p className={`${cueTitle} ${intro ? '[animation:egg-slam_0.55s_var(--ease-enter)_0.75s_backwards]' : '[animation:egg-title_1s_var(--ease-enter)]'}`}><bdi>{title}</bdi></p>
  </div>
)

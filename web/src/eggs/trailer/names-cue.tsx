import type { FC } from 'react'
import { cueIntro, cueTitle } from './cue-styles'
import { Verdict } from './verdict'
import type { CastMember } from './script'

export interface NamesCueProps {
  intro?: string
  cast: CastMember[]
}

const FIRST_NAME_AT = 0.9
const NAME_EVERY = 0.5

export const NamesCue: FC<NamesCueProps> = ({ intro, cast }) => (
  <div className="absolute inset-0 grid place-content-center justify-items-center gap-[clamp(1rem,3vh,2rem)] text-center px-[6vw]">
    <p className={`${cueTitle} text-[clamp(1.75rem,4.6vw,4rem)] [animation:egg-slam_0.5s_var(--ease-enter)]`}>{intro}</p>
    <ul className="flex flex-wrap justify-center gap-x-[clamp(1.25rem,3vw,2.75rem)] gap-y-3">
      {cast.map(({ name, approved }, index) => (
        <li key={`${name}-${index}`} className={`${cueIntro} flex items-center gap-2.5 text-[#f6f2ea] [animation:egg-stamp_0.3s_var(--ease-enter)_backwards]`}
          style={{ animationDelay: `${FIRST_NAME_AT + index * NAME_EVERY}s` }}>
          <Verdict approved={approved} />
          <bdi>{name}</bdi>
        </li>
      ))}
    </ul>
  </div>
)

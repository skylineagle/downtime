import type { FC } from 'react'
import { ButtonCue } from './button-cue'
import { CountdownCue } from './countdown-cue'
import { LineCue } from './line-cue'
import { NamesCue } from './names-cue'
import { PosterCue } from './poster-cue'
import { RatingCue } from './rating-cue'
import type { Cue, Poster } from './script'
import { StudioCue } from './studio-cue'

export interface TrailerCueProps {
  cue: Cue
  poster: Poster
}

export const TrailerCue: FC<TrailerCueProps> = ({ cue, poster }) => {
  switch (cue.kind) {
    case 'rating': return <RatingCue />
    case 'studio': return <StudioCue />
    case 'line': return <LineCue intro={cue.intro} title={cue.title} />
    case 'names': return <NamesCue intro={cue.intro} cast={cue.cast ?? []} />
    case 'countdown': return <CountdownCue intro={cue.intro} minutes={cue.minutes ?? 0} seconds={cue.to - cue.from} />
    case 'button': return <ButtonCue title={cue.title} />
    case 'poster': return <PosterCue poster={poster} />
    default: return null
  }
}

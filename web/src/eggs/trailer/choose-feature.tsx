import type { ReactNode } from 'react'
import type { I18n, useFormat } from '@/lib/i18n'
import type { Downtime } from '@/lib/pb'
import type { Film } from './film'
import { gatherFacts } from './films/facts'
import { genreOf } from './films/genre'
import { makeCut } from './films/make-cut'
import { Screening } from './films/screening'
import { FILM_WORDS } from './films/words'
import { writeScript } from './script'
import { ShotCue } from './shot-cue'
import { TrailerCue } from './trailer-cue'
import { TrailerScene } from './trailer-scene'

export interface Feature {
  film: Film
  title: string
  genre?: string
  kindOf: (cue: number) => string
  caption: (cue: number) => ReactNode
}

export function chooseFeature(downtime: Downtime | undefined, { t, lang }: Pick<I18n, 't' | 'lang'>, format: ReturnType<typeof useFormat>): Feature {
  const genre = downtime && genreOf(downtime)
  if (genre) {
    const words = FILM_WORDS[lang]
    const cut = makeCut(genre, gatherFacts(downtime, t, format, words.spell), words)
    return {
      film: new Screening(cut),
      title: downtime.name,
      genre: words.genres[genre],
      kindOf: () => genre,
      caption: (cue) => cut.shots[cue]?.caption && <ShotCue caption={cut.shots[cue].caption} tint={cut.tint} />,
    }
  }
  const script = writeScript(downtime, t, format)
  return {
    film: new TrailerScene(script),
    title: script.poster.title,
    kindOf: (cue) => script.cues[cue]?.kind ?? 'black',
    caption: (cue) => script.cues[cue] && <TrailerCue cue={script.cues[cue]} poster={script.poster} />,
  }
}

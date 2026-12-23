import type { Facts } from './facts'
import { duel } from './duel'
import type { Genre } from './genre'
import { heist } from './heist'
import { horror } from './horror'
import { launch } from './launch'
import type { Cut } from './shot'
import type { FilmWords } from './words'

const CUTS: Record<Genre, (facts: Facts, words: FilmWords) => Cut> = { western: duel, horror, space: launch, heist }

export const makeCut = (genre: Genre, facts: Facts, words: FilmWords) => CUTS[genre](facts, words)

import type { EggId } from '../catalog'

const ANSWERS: Record<string, Exclude<EggId, 'confetti'>> = {
  uptime: 'uptime',
  '99.999': 'nines',
  '99.999%': 'nines',
  'five nines': 'nines',
  intern: 'intern',
  'מתמחה': 'intern',
}

export const eggFor = (search: string): (typeof ANSWERS)[string] | undefined => ANSWERS[search.trim().toLowerCase()]

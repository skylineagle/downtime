import type { StagedEgg } from '../catalog'

const ANSWERS: Record<string, StagedEgg> = {
  uptime: 'uptime',
  '99.999': 'nines',
  '99.999%': 'nines',
  'five nines': 'nines',
}

export const eggFor = (search: string): StagedEgg | undefined => ANSWERS[search.trim().toLowerCase()]

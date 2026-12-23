import type { Lang } from '@/lib/pb'

export interface FreezeWords {
  declined: string
}

export const FREEZE_WORDS: Record<Lang, FreezeWords> = {
  en: { declined: 'DECLINED' },
  he: { declined: 'נדחה' },
}

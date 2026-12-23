import type { Lang } from '@/lib/pb'

export interface BlackoutWords {
  watch: string
  repeat: string
  shake: string
}

export const BLACKOUT_WORDS: Record<Lang, BlackoutWords> = {
  en: { watch: 'Main switch. Watch the order', repeat: 'Now the same order, in the dark', shake: 'Moths! Shake the torch' },
  he: { watch: 'מפסק ראשי. לזכור את הסדר', repeat: 'עכשיו אותו סדר, בחושך', shake: 'עשים! לנער את הפנס' },
}

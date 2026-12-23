import type { Lang } from '@/lib/pb'

export interface InternWords {
  lines: readonly string[]
  landings: readonly string[]
}

export const INTERN_WORDS: Record<Lang, InternWords> = {
  en: {
    lines: [
      'I have approved nothing today.', 'Is this the production one?', 'I was told there would be coffee.', 'I read the whole rollback plan. It says "undo".', 'Which one is the big red button?',
      'My badge still does not work.', 'I live here now.', 'Someone said "just restart it". So I did.',
    ],
    landings: ['Unplanned, but survivable.', 'I would like to roll that back.', 'Again!'],
  },
  he: {
    lines: [
      'לא אישרתי כלום היום.', 'זה הייצור?', 'הבטיחו לי שיהיה קפה.', 'קראתי את כל תוכנית הרולבק. כתוב שם "לבטל".', 'איזה מהם הכפתור האדום הגדול?',
      'התג שלי עדיין לא עובד.', 'אני כבר גר פה.', 'אמרו לי "פשוט תפעיל מחדש". אז הפעלתי.',
    ],
    landings: ['לא מתוכנן, אבל שרדתי.', 'אפשר לעשות לזה רולבק?', 'עוד פעם!'],
  },
}

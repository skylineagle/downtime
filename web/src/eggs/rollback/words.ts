import type { Lang } from '@/lib/pb'
import type { RoomId } from './rooms'

interface RoomWords {
  name: string
  hint: string
}

export interface RollbackWords {
  rooms: Record<RoomId, RoomWords>
  rollBack: (left: number) => string
  giveUp: string
}

export const ROLLBACK_WORDS: Record<Lang, RollbackWords> = {
  en: {
    rollBack: (left) => `Roll back (${left} left)`,
    giveUp: 'Give up',
    rooms: {
      door: { name: 'Someone has to hold the door', hint: 'Stand on the plate, then roll back. Your last run will stand there for you.' },
      pair: { name: 'Two-person change', hint: 'Each run can build on the ones before it.' },
      timing: { name: 'Mind the timing', hint: 'The dashed door closes when its plate is pressed. Your last run repeats your waiting too.' },
      hands: { name: 'Both hands full', hint: 'Two plates at once, and neither is near the door.' },
      errand: { name: 'One person, two jobs', hint: 'Your last run can do one thing, and then another.' },
      airlock: { name: 'Airlock', hint: 'First on, then off.' },
      crossing: { name: 'After you. No, after you', hint: 'Whoever presses first locks somebody out.' },
      board: { name: 'Full change board', hint: 'Three of you, one window.' },
      signatures: { name: 'Three signatures', hint: 'Every approval needs the one before it.' },
      pacing: { name: 'Pacing before go-live', hint: 'On, off, on, off. Then try to keep up with yourself.' },
      shifts: { name: 'Shift change', hint: 'Somebody has to leave their post halfway through.' },
      launch: { name: 'Go-live', hint: 'Everything you know, in twelve seconds.' },
    },
  },
  he: {
    rollBack: (left) => `רולבק (נשארו ${left})`,
    giveUp: 'ויתור',
    rooms: {
      door: { name: 'מישהו צריך להחזיק את הדלת', hint: 'עומדים על הלוח ועושים רולבק. הסיבוב הקודם יעמוד שם במקומך.' },
      pair: { name: 'שינוי בשני אנשים', hint: 'כל סיבוב נשען על אלה שלפניו.' },
      timing: { name: 'הכול בתזמון', hint: 'הדלת המקווקוות נסגרת כשלוחצים על הלוח שלה. הסיבוב הקודם חוזר גם על ההמתנה.' },
      hands: { name: 'שתי ידיים מלאות', hint: 'שני לוחות בבת אחת, ואף אחד מהם לא ליד הדלת.' },
      errand: { name: 'אדם אחד, שתי משימות', hint: 'הסיבוב הקודם יכול לעשות דבר אחד, ואחריו עוד אחד.' },
      airlock: { name: 'תא לחץ', hint: 'קודם ללחוץ, אחר כך לרדת.' },
      crossing: { name: 'אחריך. לא, אחריך', hint: 'מי שלוחץ ראשון נועל מישהו בחוץ.' },
      board: { name: 'ועדת שינויים מלאה', hint: 'שלושה עותקים שלך, חלון אחד.' },
      signatures: { name: 'שלוש חתימות', hint: 'כל אישור צריך את זה שלפניו.' },
      pacing: { name: 'הליכה במעגלים לפני העלייה לאוויר', hint: 'ללחוץ, לרדת, ללחוץ, לרדת. ואז לעמוד בקצב של עצמך.' },
      shifts: { name: 'חילוף משמרות', hint: 'מישהו חייב לעזוב את העמדה באמצע.' },
      launch: { name: 'עולים לאוויר', hint: 'כל מה שלמדת, בשתים עשרה שניות.' },
    },
  },
}

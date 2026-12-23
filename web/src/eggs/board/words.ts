import type { Lang } from '@/lib/pb'
import type { RuleId } from './requests'

export interface BoardWords {
  titles: readonly string[]
  people: readonly string[]
  days: readonly string[]
  rules: Record<RuleId, string>
  vipRule: string
  houseRules: string
  nothingWrong: string
  tooSlow: string
  approve: string
  decline: string
  approved: string
  declined: string
  when: string
  takes: string
  rollback: string
  askedBy: string
  reviewer: string
  tested: string
  untested: string
  seal: string
  hours: (count: number) => string
}

export const BOARD_WORDS: Record<Lang, BoardWords> = {
  en: {
    titles: [
      'Restart the server nobody admits to owning', 'Rename prod to prod-old', 'Unplug it and see who calls', 'Move the backups off Omer’s laptop', 'Upgrade the printer. All of them.',
      'Turn the firewall 90 degrees', 'Delete the folder called DO NOT DELETE', 'Replace the UPS battery from 2009', 'Migrate the Excel file that runs payroll', 'Update the certificate that expired today',
      'Clean the server room. With water.', 'Install updates and 4 more updates', 'Move DNS. It is always DNS.', 'Give the intern root, briefly', 'Swap the two cables that look the same',
      'Switch off the light in rack 7', 'Reindex everything, twice', 'Patch the patch that broke the patch', 'Change the Wi-Fi password to the old one', 'Reboot the coffee machine',
    ],
    people: ['Maya', 'Omer', 'Dana', 'Yossi', 'Noa', 'Avi', 'Tamar', 'Eli'],
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
    rules: {
      rollback: 'No rollback plan, no change.',
      thursday: 'Nothing on a Thursday.',
      night: 'Only between 22:00 and 05:00.',
      length: '4 hours at most.',
      self: 'Nobody reviews their own change.',
    },
    vipRule: 'Signed by the CEO? Approve it. Always.',
    houseRules: 'House rules',
    nothingWrong: 'There was nothing wrong with that one.',
    tooSlow: 'Too slow. It went live without you.',
    approve: 'Approve →',
    decline: '← Decline',
    approved: 'APPROVED',
    declined: 'DECLINED',
    when: 'When',
    takes: 'Takes',
    rollback: 'Rollback',
    askedBy: 'Asked by',
    reviewer: 'Reviewer',
    tested: 'Yes, tested',
    untested: 'What rollback?',
    seal: 'CEO',
    hours: (count) => `${count} ${count === 1 ? 'hour' : 'hours'}`,
  },
  he: {
    titles: [
      'להפעיל מחדש את השרת שאף אחד לא מודה שהוא שלו', 'לשנות את השם של prod ל-prod-old', 'לנתק ולראות מי מתקשר', 'להוציא את הגיבויים מהלפטופ של עומר', 'לשדרג את המדפסת. את כולן.',
      'לסובב את הפיירוול 90 מעלות', 'למחוק את התיקייה "לא למחוק"', 'להחליף את סוללת האל-פסק מ-2009', 'להגר את האקסל שמריץ את השכר', 'לחדש את התעודה שפגה היום',
      'לנקות את חדר השרתים. עם מים.', 'להתקין עדכונים ועוד 4 עדכונים', 'להזיז את ה-DNS. זה תמיד ה-DNS.', 'לתת למתמחה root, רק לרגע', 'להחליף בין שני הכבלים שנראים אותו דבר',
      'לכבות את האור בארון 7', 'לאנדקס הכול, פעמיים', 'לתקן את התיקון ששבר את התיקון', 'להחזיר את סיסמת ה-Wi-Fi הישנה', 'להפעיל מחדש את מכונת הקפה',
    ],
    people: ['מאיה', 'עומר', 'דנה', 'יוסי', 'נועה', 'אבי', 'תמר', 'אלי'],
    days: ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי'],
    rules: {
      rollback: 'אין תוכנית רולבק, אין שינוי.',
      thursday: 'שום דבר ביום חמישי.',
      night: 'רק בין 22:00 ל-05:00.',
      length: '4 שעות לכל היותר.',
      self: 'אף אחד לא בודק את השינוי של עצמו.',
    },
    vipRule: 'חתימה של המנכ״ל? מאשרים. תמיד.',
    houseRules: 'חוקי הבית',
    nothingWrong: 'לא הייתה שום בעיה עם זה.',
    tooSlow: 'לאט מדי. זה עלה לאוויר בלעדיך.',
    approve: 'אישור ←',
    decline: '→ דחייה',
    approved: 'מאושר',
    declined: 'נדחה',
    when: 'מתי',
    takes: 'כמה זמן',
    rollback: 'רולבק',
    askedBy: 'ביקשו',
    reviewer: 'בדיקה',
    tested: 'יש, נבדק',
    untested: 'איזה רולבק?',
    seal: 'מנכ״ל',
    hours: (count) => (count === 1 ? 'שעה' : count === 2 ? 'שעתיים' : `${count} שעות`),
  },
}

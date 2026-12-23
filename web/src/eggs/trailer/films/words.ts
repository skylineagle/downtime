import type { Lang } from '@/lib/pb'
import type { Genre } from './genre'

export interface FilmWords {
  genres: Record<Genre, string>
  spell: (minutes: number) => string
  heist: {
    plan: string
    inAndOut: (window: string) => string
    mastermind: string
    roles: readonly string[]
    unanswered: string
    target: string
    putBack: (time: string) => string
    whatCouldGoWrong: string
    credits: (admin: string) => string
  }
  horror: {
    alone: string
    onlyFor: string
    missedCalls: (count: number) => string
    dontPickUp: string
    witnesses: (count: number) => string
    whatever: string
    dontRestart: (system: string) => string
    credits: (admin: string) => string
  }
  western: {
    town: string
    wanted: (moment: string) => string
    saidNo: string
    approved: string
    declined: string
    credits: (admin: string, rival: string) => string
  }
  space: {
    generation: string
    answers: Record<'approved' | 'pending' | 'rejected', string>
    nobody: string
    leave: (systems: number) => string
    wayBack: string
    houston: string
    credits: (admin: string, systems: number) => string
  }
}

export const FILM_WORDS: Record<Lang, FilmWords> = {
  en: {
    genres: { heist: 'A heist', horror: 'A horror film', western: 'A western', space: 'A space epic' },
    spell: (minutes) => (minutes % 60 ? `${minutes} minutes` : `${minutes / 60} ${minutes === 60 ? 'hour' : 'hours'}`),
    heist: {
      plan: 'The plan was simple.',
      inAndOut: (window) => `In and out in ${window}.`,
      mastermind: 'The mastermind',
      roles: ['The inside man', 'The signature', 'The lookout'],
      unanswered: 'Has not answered yet',
      target: 'The target',
      putBack: (time) => `${time} to put it all back.`,
      whatCouldGoWrong: 'What could possibly go wrong?',
      credits: (admin) => `Planned by ${admin}. Nobody was in the building. We checked.`,
    },
    horror: {
      alone: 'Everyone else had gone home.',
      onlyFor: 'It was only meant to be down for',
      missedCalls: (count) => `${count} missed ${count === 1 ? 'call' : 'calls'}`,
      dontPickUp: 'Do not pick up.',
      witnesses: (count) => (count === 0 ? 'Nobody approved this. So who is watching?' : count === 1 ? 'One approver. They saw everything.' : `${count} approvers. They all saw it.`),
      whatever: 'Whatever you do',
      dontRestart: (system) => `do not restart ${system}.`,
      credits: (admin) => `A nightmare by ${admin}. Turn off the lights. Then turn them on again.`,
    },
    western: {
      town: 'This town had one change window.',
      wanted: (moment) => `wanted ${moment}.`,
      saidNo: 'said no.',
      approved: 'APPROVED',
      declined: 'DECLINED',
      credits: (admin, rival) => `${admin} against ${rival}. All stamps were fired by trained professionals.`,
    },
    space: {
      generation: 'Every generation gets one maintenance window.',
      answers: { approved: 'GO', pending: 'WAITING', rejected: 'NO GO' },
      nobody: 'Nobody is at mission control',
      leave: (systems) => `${systems} systems leave the ground.`,
      wayBack: 'And only one way back.',
      houston: 'Houston, we have a rollback.',
      credits: (admin, systems) => `Mission director ${admin}. ${systems} systems went up. We expect ${systems} back.`,
    },
  },
  he: {
    genres: { heist: 'סרט שוד', horror: 'סרט אימה', western: 'מערבון', space: 'אפוס חלל' },
    spell: (minutes) => (minutes % 60 ? `${minutes} דקות` : minutes === 60 ? 'שעה' : minutes === 120 ? 'שעתיים' : `${minutes / 60} שעות`),
    heist: {
      plan: 'התוכנית הייתה פשוטה.',
      inAndOut: (window) => `להיכנס ולצאת תוך ${window}.`,
      mastermind: 'המוח',
      roles: ['הסוכן מבפנים', 'החתימה', 'השמירה'],
      unanswered: 'עוד בלי תשובה',
      target: 'היעד',
      putBack: (time) => `${time} להחזיר הכול למקום.`,
      whatCouldGoWrong: 'מה כבר יכול להשתבש?',
      credits: (admin) => `תכנון: ${admin}. אף אחד לא היה בבניין. בדקנו.`,
    },
    horror: {
      alone: 'כל השאר כבר הלכו הביתה.',
      onlyFor: 'זה היה אמור לרדת רק למשך',
      missedCalls: (count) => (count === 1 ? 'שיחה אחת שלא נענתה' : `${count} שיחות שלא נענו`),
      dontPickUp: 'לא לענות.',
      witnesses: (count) => (count === 0 ? 'אף אחד לא אישר את זה. אז מי מסתכל?' : count === 1 ? 'מאשר אחד. הוא ראה הכול.' : `${count} מאשרים. כולם ראו.`),
      whatever: 'לא משנה מה',
      dontRestart: (system) => `לא להפעיל מחדש את ${system}.`,
      credits: (admin) => `סיוט מאת ${admin}. לכבות את האור. ואז להדליק אותו שוב.`,
    },
    western: {
      town: 'בעיירה הזאת היה חלון שינויים אחד.',
      wanted: (moment) => `רצו אותו ב${moment}.`,
      saidNo: 'התשובה הייתה לא.',
      approved: 'מאושר',
      declined: 'נדחה',
      credits: (admin, rival) => `${admin} נגד ${rival}. כל החותמות נורו על ידי אנשי מקצוע.`,
    },
    space: {
      generation: 'כל דור מקבל חלון תחזוקה אחד.',
      answers: { approved: 'יש אישור', pending: 'ממתינים', rejected: 'אין אישור' },
      nobody: 'אין אף אחד בחדר הבקרה',
      leave: (systems) => `${systems} מערכות עוזבות את הקרקע.`,
      wayBack: 'ורק דרך אחת חזרה.',
      houston: 'יוסטון, יש לנו רולבק.',
      credits: (admin, systems) => `ניהול המשימה: ${admin}. ${systems} מערכות עלו. אנחנו מצפים ל-${systems} בחזרה.`,
    },
  },
}

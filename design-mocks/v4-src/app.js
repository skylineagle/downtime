/* Downtime v4 · Margin — prototype engine. MSG + X (extra copy) are injected by build. */
for (const l of ['en', 'he']) Object.assign(MSG[l], X[l])

const NOW = new Date(2026, 11, 17, 9, 40)
const D = (m, d, h, mi = 0) => new Date(2026, m, d, h, mi)
const S = {
  screen: 'home', role: 'admin', lang: 'en', theme: 'light', font: 'inter', id: 'd1', tab: 'upcoming', q: '', sys: '', tag: '',
  cal: 'month', calM: 11, wk: null, calDay: null, sheet: null, sheetP: null, login: 'ad', loginStep: 1, loginErr: '',
  ap: 'ask', apCase: 'approver', apReason: false, set: 'reminders', grp: null, formMode: 'new', menu: null,
  protoOpen: false, F: null, pp: null, combo: null, homeDone: {}, decideStep: null,
  rem: null, remAdd: false,
}
const ROOT = document.getElementById('app')

/* ---------------- i18n ---------------- */
function t(k, v = {}) {
  const s = (MSG[S.lang] && MSG[S.lang][k]) ?? MSG.en[k] ?? k
  return s.replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''))
}
const tn = (b, n, v = {}) => t(b + (n === 1 ? '_one' : '_other'), { n, ...v })
const L = (p) => (Array.isArray(p) ? p[S.lang === 'he' ? 1 : 0] : p)
const he = () => S.lang === 'he'
const loc = () => (he() ? 'he-IL' : 'en-GB')
const fd = (d, o) => d.toLocaleDateString(loc(), o)
const hm = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const sameDay = (a, b) => a.toDateString() === b.toDateString()
const dayDiff = (d) => Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(NOW).setHours(0, 0, 0, 0)) / 864e5)
const dayLabel = (d) => {
  const diff = dayDiff(d)
  if (diff === 0) return t('x.today')
  if (diff === 1) return t('x.tomorrow')
  if (diff === -1) return t('x.yesterday')
  return fd(d, { weekday: 'short', day: 'numeric', month: 'short' })
}
function dur(min) {
  min = Math.round(min)
  const h = Math.floor(min / 60), m = min % 60
  if (min >= 1440 && min % 1440 === 0) return t('dur.d', { n: min / 1440 })
  if (!h) return t('dur.m', { n: m })
  return m ? t('dur.hm', { h, m }) : t('dur.h', { n: h })
}
function rel(d) {
  const ms = d - NOW, past = ms < 0, a = Math.abs(ms) / 6e4
  let n, u
  if (a < 60) { n = Math.max(1, Math.round(a)); u = he() ? 'דקות' : (n === 1 ? 'minute' : 'minutes') }
  else if (a < 1440) { n = Math.round(a / 60); u = he() ? (n === 1 ? 'שעה' : 'שעות') : (n === 1 ? 'hour' : 'hours') }
  else { n = Math.round(a / 1440); u = he() ? (n === 1 ? 'יום' : 'ימים') : (n === 1 ? 'day' : 'days') }
  if (he()) return past ? `לפני ${n === 1 ? '' : n + ' '}${u}`.replace('  ', ' ') : `בעוד ${n === 1 ? '' : n + ' '}${u}`.replace('  ', ' ')
  return past ? `${n} ${u} ago` : `in ${n} ${u}`
}
const T = (s) => `<bdi class="num" dir="ltr">${s}</bdi>`
const range = (d) => (d.start ? `${dayLabel(d.start)} · ${T(`${hm(d.start)}–${hm(d.end)}`)}` : t('common.tbd'))
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

/* ---------------- data ---------------- */
// name EN, name HE, email, sign-in source, last seen (null = never), outlookOnly
const P = {
  noa: ['Noa Cohen', 'נועה כהן', 'noa.cohen@corp.local', 'ad', '2h'],
  avi: ['Avi Mizrahi', 'אבי מזרחי', 'avi.mizrahi@corp.local', 'ad', '1d'],
  dana: ['Dana Levi', 'דנה לוי', 'dana.levi@corp.local', 'ad', '5m'],
  yossi: ['Yossi Peretz', 'יוסי פרץ', 'yossi.peretz@corp.local', 'directory', '3d'],
  maya: ['Maya Friedman', 'מאיה פרידמן', 'maya.f@corp.local', 'local', '6h'],
  eli: ['Eli Ben-David', 'אלי בן דוד', 'eli.bd@corp.local', 'ad', null],
  rina: ['Rina Katz', 'רינה כץ', 'rina.katz@corp.local', 'directory', '12d'],
  tom: ['Tom Shapiro', 'תום שפירא', 'tom.shapiro@vendor.io', 'directory', null],
}
const OUTLOOK = {
  ron: ['Ron Avrahami', 'רון אברהמי', 'ron.a@corp.local'],
  shira: ['Shira Golan', 'שירה גולן', 'shira.golan@corp.local'],
  omer: ['Omer Haddad', 'עומר חדאד', 'omer.h@corp.local'],
  rotem: ['Rotem Bar', 'רותם בר', 'rotem.bar@corp.local'],
}
const ROLES = { noa: 'admin', dana: 'admin', avi: 'user', yossi: 'user', maya: 'viewer', eli: 'user', rina: 'user', tom: 'user' }
const ME = 'noa'
const pn = (id) => (P[id] ? L(P[id]) : OUTLOOK[id] ? L(OUTLOOK[id]) : id)
const mail = (id) => (P[id] || OUTLOOK[id] || [, , id])[2]
const first = (id) => pn(id).split(' ')[0]
const initials = (id) => (P[id] || OUTLOOK[id] ? pn(id).split(' ').map((w) => w[0]).join('').slice(0, 2) : String(id)[0].toUpperCase())
const isNew = (id) => !P[id] || P[id][4] == null
const GROUPS = [
  { id: 'dba', n: ['DBA team', 'צוות DBA'], members: ['avi', 'eli', 'rina'], outlook: null },
  { id: 'net', n: ['Network ops', 'תפעול רשת'], members: ['yossi', 'tom', 'avi', 'noa'], outlook: 'netops@corp.local', synced: D(11, 17, 9, 0) },
  { id: 'help', n: ['Helpdesk', 'מוקד תמיכה'], members: ['maya', 'rina'], outlook: null },
  { id: 'fin', n: ['Finance systems', 'מערכות כספים'], members: ['dana', 'eli'], outlook: null },
]
const grp = (id) => GROUPS.find((g) => g.id === id)
const SEV = [
  { en: 'Critical', he: 'קריטי', c: '#b4372f', used: true },
  { en: 'High', he: 'גבוה', c: '#cc6a26', used: true },
  { en: 'Medium', he: 'בינוני', c: '#b99227', used: true },
  { en: 'Low', he: 'נמוך', c: '#5f8a63', used: false },
]
const sevName = (i) => (he() ? SEV[i].he : SEV[i].en)
const SYSTEMS = [['Core DB cluster', 'אשכול מסד נתונים ראשי'], ['Billing API', 'API חיובים'], ['Mail relay', 'שרת דואר יוצא'], ['VPN', 'VPN'], ['Office Wi‑Fi', 'Wi‑Fi משרדי'], ['SAN storage', 'אחסון SAN'], ['HR portal', 'פורטל משאבי אנוש'], ['Print server', 'שרת הדפסות'], ['Backup', 'גיבוי'], ['Intranet search', 'חיפוש באינטראנט']]
// who is usually on each system (groups first). Every system has suggestions.
const SUGG = { 0: ['g:dba', 'avi'], 1: ['g:fin', 'avi'], 2: ['yossi', 'g:help'], 3: ['g:net', 'tom'], 4: ['g:net', 'g:help'], 5: ['eli', 'g:dba'], 6: ['rina', 'g:help'], 7: ['maya', 'g:help'], 8: ['eli', 'g:dba'], 9: ['dana', 'g:help'] }
const TAGS = ['patching', 'network', 'db', 'vendor', 'security']

const A = (p, st, via, extra = {}) => ({ p, st, via, emailed: extra.emailed === undefined ? '2d' : extra.emailed, ...extra })
const DT = [
  { id: 'd1', status: 'pending', n: ['Core DB cluster patching', 'עדכון אשכול מסד הנתונים הראשי'], start: D(11, 19, 22), end: D(11, 20, 2), by: 'dana', contact: 'avi', rollback: 45, tags: ['patching', 'db'],
    purpose: ['Apply the December security patches to all four database nodes, one at a time, and restart the cluster manager.', 'התקנת עדכוני האבטחה של דצמבר על ארבעת שרתי מסד הנתונים, אחד אחרי השני, והפעלה מחדש של מנהל האשכול.'],
    meaning: ['Billing and the customer portal will be read-only. Logins keep working. Nightly reports start an hour late.', 'החיובים ופורטל הלקוחות יהיו לקריאה בלבד. ההתחברות ממשיכה לעבוד. הדוחות הליליים יתחילו באיחור של שעה.'],
    systems: [{ s: 0, sev: 0, note: ['failover to secondary', 'מעבר לשרת המשני'] }, { s: 1, sev: 1, note: ['read-only', 'קריאה בלבד'] }],
    approvers: [A('noa', 'pending', null), A('avi', 'approved', 'email'), A('yossi', 'approved', 'manual', { by: 'dana', how: 'phone' }), { group: 'dba', items: [A('eli', 'pending', null, { never: true }), A('rina', 'pending', null)] }],
    informed: ['maya', 'tom', { group: 'help' }],
    act: [['ev.created', { actor: 'dana' }, D(11, 15, 11, 2)], ['ev.approved', { subject: 'avi' }, D(11, 15, 13, 40)], ['ev.recorded', { actor: 'dana', subject: 'yossi', answer: 'pstate.approved' }, D(11, 16, 9, 5), ['ev.recorded_how', { how: 'how.phone' }]], ['ev.comment', { actor: 'avi' }, D(11, 16, 16, 20), ['“Node 3 first, it has the oldest kernel.”', '"קודם שרת 3, יש לו את הקרנל הכי ישן."']], ['ev.reminded', { actor: 'dana' }, D(11, 17, 8, 0)]] },
  { id: 'd2', status: 'attention', att: 'declined', n: ['Mail relay certificate renewal', 'חידוש תעודה לשרת הדואר היוצא'], start: D(11, 22, 20), end: D(11, 22, 21), by: 'noa', contact: 'yossi', rollback: 15, tags: ['security'],
    purpose: ['Replace the expiring TLS certificate on both mail relays.', 'החלפת תעודת ה‑TLS שעומדת לפוג בשני שרתי הדואר.'],
    meaning: ['Outgoing mail is queued for up to an hour, then sent.', 'דואר יוצא ימתין בתור עד שעה ואז יישלח.'],
    systems: [{ s: 2, sev: 2, note: ['mail queued', 'הדואר ממתין בתור'] }],
    approvers: [A('avi', 'rejected', 'email', { reason: ['Month-end billing run that night', 'ריצת חיובי סוף חודש באותו לילה'] }), A('eli', 'approved', 'app')],
    informed: ['rina'],
    act: [['ev.created', { actor: 'noa' }, D(11, 14, 10)], ['ev.approved', { subject: 'eli' }, D(11, 14, 15)], ['ev.declined', { subject: 'avi' }, D(11, 16, 18, 2)], ['ev.decline_reason', { subject: 'avi' }, D(11, 16, 18, 3), ['“Month-end billing run that night”', '"ריצת חיובי סוף חודש באותו לילה"']]] },
  { id: 'd3', status: 'attention', att: 'unapproved', n: ['VPN concentrator firmware', 'קושחה לרכז ה‑VPN'], start: D(11, 17, 6), end: D(11, 17, 7, 30), by: 'dana', contact: 'tom', rollback: 30, tags: ['network', 'vendor'],
    purpose: ['Vendor firmware 9.4 fixes the session drop bug.', 'קושחה 9.4 של היצרן מתקנת את באג ניתוק החיבורים.'],
    meaning: ['Remote users are disconnected twice for about five minutes.', 'משתמשים מרוחקים ינותקו פעמיים לכחמש דקות.'],
    systems: [{ s: 3, sev: 1, note: ['', ''] }],
    approvers: [A('yossi', 'approved', 'email'), A('tom', 'pending', null, { never: true, emailed: '4d' }), A('rina', 'pending', null)],
    informed: [{ group: 'net' }],
    act: [['ev.created', { actor: 'dana' }, D(11, 12, 9)], ['ev.approved', { subject: 'yossi' }, D(11, 13, 8)], ['ev.attention', {}, D(11, 17, 6)]] },
  { id: 'd4', status: 'approved', n: ['Billing API release 4.2', 'גרסת API חיובים 4.2'], start: D(11, 20, 1), end: D(11, 20, 3), by: 'noa', contact: 'noa', rollback: 20, tags: ['db'],
    purpose: ['Release 4.2 with the new invoice numbering.', 'הפצת גרסה 4.2 עם מספור החשבוניות החדש.'],
    meaning: ['Invoices can’t be created for two hours.', 'לא ניתן להפיק חשבוניות במשך שעתיים.'],
    systems: [{ s: 1, sev: 1, note: ['', ''] }],
    approvers: [A('avi', 'approved', 'email'), A('dana', 'approved', 'app'), A('eli', 'approved', 'manual', { by: 'noa', how: 'in_person' })],
    informed: ['maya'],
    act: [['ev.created', { actor: 'noa' }, D(11, 10, 12)], ['ev.approved_all', {}, D(11, 12, 17)]] },
  { id: 'd5', status: 'started', n: ['Office Wi‑Fi controller upgrade', 'שדרוג בקר ה‑Wi‑Fi המשרדי'], start: D(11, 17, 8, 30), end: D(11, 17, 11), by: 'dana', contact: 'yossi', rollback: 30, tags: ['network'],
    purpose: ['Move both controllers to the supported release.', 'העברת שני הבקרים לגרסה הנתמכת.'],
    meaning: ['Wi‑Fi on floors 2–4 drops for a few minutes at a time. Wired desks are fine.', 'ה‑Wi‑Fi בקומות 2–4 ינותק לכמה דקות בכל פעם. עמדות קוויות לא מושפעות.'],
    systems: [{ s: 4, sev: 2, note: ['floors 2–4', 'קומות 2–4'] }],
    approvers: [A('noa', 'approved', 'app'), A('yossi', 'approved', 'email')],
    informed: [{ group: 'help' }],
    act: [['ev.created', { actor: 'dana' }, D(11, 11, 9)], ['ev.approved_all', {}, D(11, 12, 10)], ['ev.started', {}, D(11, 17, 8, 30)]] },
  { id: 'd6', status: 'finished', n: ['SAN storage firmware', 'קושחה לאחסון SAN'], start: D(11, 14, 23), end: D(11, 15, 3), by: 'noa', contact: 'eli', rollback: 60, tags: ['vendor'],
    purpose: ['Controller firmware update recommended by the vendor.', 'עדכון קושחת בקר לפי המלצת היצרן.'],
    meaning: ['Virtual machines pause for up to 30 seconds per controller.', 'מכונות וירטואליות ייעצרו עד 30 שניות לכל בקר.'],
    systems: [{ s: 5, sev: 0, note: ['one controller at a time', 'בקר אחד בכל פעם'] }],
    approvers: [A('avi', 'approved', 'email'), A('noa', 'approved', 'app')], informed: ['dana'],
    handoff: ['Both controllers on 7.1.3. Path failover took 12 s. Vendor ticket #4471 closed. No follow-up.', 'שני הבקרים על 7.1.3. מעבר הנתיבים לקח 12 שניות. קריאה 4471 ליצרן נסגרה. אין משימות המשך.'],
    act: [['ev.created', { actor: 'noa' }, D(11, 8, 9)], ['ev.started', {}, D(11, 14, 23)], ['ev.finished', {}, D(11, 15, 2, 50)], ['ev.handoff', { actor: 'noa' }, D(11, 15, 8)]] },
  { id: 'd7', status: 'postponed', n: ['HR portal migration', 'העברת פורטל משאבי אנוש'], start: null, end: null, len: 180, by: 'dana', contact: 'rina', rollback: 120, tags: ['vendor'],
    purpose: ['Move the HR portal to the new hosting.', 'העברת פורטל משאבי האנוש לאירוח החדש.'], meaning: ['Payslips are unavailable for one evening.', 'תלושי שכר לא יהיו זמינים לערב אחד.'],
    systems: [{ s: 6, sev: 2, note: ['', ''] }], approvers: [A('rina', 'pending', null), A('avi', 'pending', null)], informed: [],
    act: [['ev.created', { actor: 'dana' }, D(11, 2, 9)], ['ev.postponed', { actor: 'dana' }, D(11, 9, 14)]] },
  { id: 'd8', status: 'cancelled', n: ['Print server decommission', 'השבתת שרת ההדפסות'], start: D(11, 18, 18), end: D(11, 18, 19), by: 'noa', contact: 'maya', rollback: 0, tags: [],
    purpose: ['Retire the old print server.', 'הוצאת שרת ההדפסות הישן משימוש.'], meaning: ['Floor 1 printers move to the new queue.', 'מדפסות קומה 1 יעברו לתור החדש.'],
    systems: [{ s: 7, sev: 3, note: ['', ''] }], approvers: [A('maya', 'approved', 'email')], informed: [],
    cancelReason: ['Replaced by the new print service rollout', 'הוחלף בפריסת שירות ההדפסה החדש'],
    act: [['ev.created', { actor: 'noa' }, D(11, 5, 9)], ['ev.cancelled', { actor: 'noa' }, D(11, 16, 10)]] },
  { id: 'd9', status: 'draft', n: ['Backup window change', 'שינוי חלון הגיבוי'], start: new Date(2027, 0, 5, 21), end: new Date(2027, 0, 5, 23), by: 'noa', contact: 'eli', rollback: 0, tags: [],
    purpose: ['Move nightly backups an hour earlier.', 'הקדמת הגיבויים הליליים בשעה.'], meaning: ['Nothing visible to users.', 'אין השפעה גלויה למשתמשים.'],
    systems: [{ s: 8, sev: 3, note: ['', ''] }], approvers: [A('eli', 'pending', null, { emailed: null })], informed: [], act: [['ev.drafted', { actor: 'noa' }, D(11, 17, 9, 12)]] },
  { id: 'd10', status: 'pending', n: ['Intranet search reindex', 'בנייה מחדש של אינדקס החיפוש באינטראנט'], start: D(11, 28, 6), end: D(11, 28, 7, 30), by: 'dana', contact: 'dana', rollback: 0, tags: [],
    purpose: ['Rebuild the search index after the schema change.', 'בנייה מחדש של האינדקס אחרי שינוי הסכמה.'], meaning: ['New pages won’t show in search until it finishes.', 'דפים חדשים לא יופיעו בחיפוש עד הסיום.'],
    systems: [{ s: 9, sev: 3, note: ['', ''] }], approvers: [A('eli', 'approved', 'app'), A('noa', 'pending', null)], informed: [],
    act: [['ev.created', { actor: 'dana' }, D(11, 16, 12)], ['ev.approved', { subject: 'eli' }, D(11, 16, 15)]] },
  // history + further out, so other weeks and months have data
  { id: 'd11', status: 'finished', n: ['VPN certificate rotation', 'החלפת תעודות VPN'], start: D(10, 20, 21), end: D(10, 20, 22), by: 'dana', contact: 'yossi', rollback: 15, tags: ['security', 'network'],
    purpose: ['Rotate the VPN gateway certificate before it expires.', 'החלפת תעודת שער ה‑VPN לפני שתפוג.'], meaning: ['Remote users reconnect once.', 'משתמשים מרוחקים יתחברו מחדש פעם אחת.'],
    systems: [{ s: 3, sev: 2, note: ['', ''] }], approvers: [A('yossi', 'approved', 'email'), A('noa', 'approved', 'app')], informed: [{ group: 'help' }],
    handoff: ['Done in 20 minutes. No tickets.', 'הסתיים ב‑20 דקות. לא נפתחו קריאות.'],
    act: [['ev.created', { actor: 'dana' }, D(10, 12, 9)], ['ev.started', {}, D(10, 20, 21)], ['ev.finished', {}, D(10, 20, 21, 40)]] },
  { id: 'd12', status: 'finished', n: ['Core DB minor upgrade', 'שדרוג משני למסד הנתונים'], start: D(10, 27, 23), end: D(10, 28, 1), by: 'noa', contact: 'avi', rollback: 30, tags: ['db', 'patching'],
    purpose: ['Minor version upgrade on the core cluster.', 'שדרוג גרסה משני באשכול הראשי.'], meaning: ['Billing read-only for two hours.', 'החיובים לקריאה בלבד למשך שעתיים.'],
    systems: [{ s: 0, sev: 1, note: ['', ''] }, { s: 1, sev: 2, note: ['read-only', 'קריאה בלבד'] }], approvers: [A('avi', 'approved', 'email'), A('eli', 'approved', 'app')], informed: ['maya'],
    act: [['ev.created', { actor: 'noa' }, D(10, 18, 9)], ['ev.started', {}, D(10, 27, 23)], ['ev.finished', {}, D(10, 28, 0, 50)]] },
  { id: 'd13', status: 'finished', n: ['Backup appliance swap', 'החלפת שרת הגיבוי'], start: D(11, 3, 20), end: D(11, 3, 23), by: 'dana', contact: 'eli', rollback: 60, tags: ['vendor'],
    purpose: ['Replace the old backup appliance.', 'החלפת שרת הגיבוי הישן.'], meaning: ['No backups run that evening.', 'לא ירוצו גיבויים באותו ערב.'],
    systems: [{ s: 8, sev: 2, note: ['', ''] }], approvers: [A('eli', 'approved', 'email')], informed: [],
    act: [['ev.created', { actor: 'dana' }, D(10, 25, 9)], ['ev.finished', {}, D(11, 3, 22, 30)]] },
  { id: 'd14', status: 'approved', n: ['Mail relay OS patching', 'עדכון מערכת הפעלה לשרתי הדואר'], start: D(11, 30, 21), end: D(11, 30, 22, 30), by: 'dana', contact: 'yossi', rollback: 30, tags: ['patching'],
    purpose: ['Monthly OS patches on both relays.', 'עדכוני מערכת הפעלה חודשיים לשני השרתים.'], meaning: ['Outgoing mail is delayed by a few minutes.', 'דואר יוצא יתעכב בכמה דקות.'],
    systems: [{ s: 2, sev: 3, note: ['', ''] }], approvers: [A('yossi', 'approved', 'email'), A('noa', 'approved', 'app')], informed: [{ group: 'help' }],
    act: [['ev.created', { actor: 'dana' }, D(11, 15, 9)], ['ev.approved_all', {}, D(11, 16, 11)]] },
  { id: 'd15', status: 'pending', n: ['Wi‑Fi access point refresh', 'החלפת נקודות גישה ל‑Wi‑Fi'], start: new Date(2027, 0, 12, 19), end: new Date(2027, 0, 12, 23), by: 'dana', contact: 'yossi', rollback: 60, tags: ['network', 'vendor'],
    purpose: ['Replace 40 access points on floors 1–3.', 'החלפת 40 נקודות גישה בקומות 1–3.'], meaning: ['Wi‑Fi on floors 1–3 is off for the evening.', 'ה‑Wi‑Fi בקומות 1–3 לא יעבוד באותו ערב.'],
    systems: [{ s: 4, sev: 1, note: ['floors 1–3', 'קומות 1–3'] }], approvers: [A('yossi', 'approved', 'email'), A('tom', 'pending', null, { never: true })], informed: [{ group: 'help' }],
    act: [['ev.created', { actor: 'dana' }, D(11, 16, 14)]] },
  { id: 'd16', status: 'approved', n: ['HR portal patch', 'עדכון לפורטל משאבי אנוש'], start: new Date(2027, 0, 20, 18), end: new Date(2027, 0, 20, 19), by: 'noa', contact: 'rina', rollback: 15, tags: ['patching'],
    purpose: ['Vendor security patch.', 'עדכון אבטחה מהיצרן.'], meaning: ['HR portal unavailable for an hour.', 'פורטל משאבי האנוש לא זמין לשעה.'],
    systems: [{ s: 6, sev: 3, note: ['', ''] }], approvers: [A('rina', 'approved', 'email')], informed: ['maya'],
    act: [['ev.created', { actor: 'noa' }, D(11, 14, 9)], ['ev.approved_all', {}, D(11, 15, 10)]] },
]
const byId = (id) => DT.find((d) => d.id === id)
const flatApprovers = (d) => d.approvers.flatMap((a) => (a.group ? a.items : [a]))
const counts = (d) => { const f = flatApprovers(d); return { ok: f.filter((a) => a.st === 'approved').length, of: f.length, no: f.filter((a) => a.st === 'rejected').length, wait: f.filter((a) => a.st === 'pending').length } }
const myApproval = (d) => flatApprovers(d).find((a) => a.p === ME)
const involved = (d) => d.by === ME || flatApprovers(d).some((a) => a.p === ME) || d.informed.some((x) => x === ME || (x.group && grp(x.group).members.includes(ME)))
const visible = () => DT.filter((d) => (S.role === 'user' ? involved(d) && d.status !== 'draft' : S.role === 'viewer' ? d.status !== 'draft' : true))
const admin = () => S.role === 'admin'
const canAnswer = (d) => S.role !== 'viewer' && myApproval(d) && ['pending', 'attention', 'approved'].includes(d.status)
const waitingMe = () => visible().filter((d) => S.role !== 'viewer' && ['pending', 'attention'].includes(d.status) && (myApproval(d)?.st === 'pending' || S.homeDone[d.id]))
const statusShort = (d) => (d.status === 'attention' ? t(d.att === 'declined' ? 'x.attDeclined' : 'x.attLate') : t('status.' + d.status))
const lenOf = (d) => (d.start ? (d.end - d.start) / 6e4 : d.len || 120)

/* ---------------- helpers ---------------- */
const go = (screen, extra = {}) => { Object.assign(S, { screen, menu: null, sheet: null, combo: null, decideStep: null }, extra); render(true); window.scrollTo({ top: 0 }) }
const pill = (d, full) => `<span class="st st-${d.status}"><i class="sdot" aria-hidden="true"></i>${full && d.status === 'attention' ? t('status.attention') + ' · ' + statusShort(d) : statusShort(d)}</span>`
const sevDot = (i) => `<i class="sev" style="--c:${SEV[i]?.c || '#999'}" aria-hidden="true"></i>`
function toast(msg, undo) {
  const el = document.getElementById('toast'); if (!el) return
  el.innerHTML = `<span>${msg}</span>${undo ? `<button class="tbtn" data-undo>${t('x.undo')}</button>` : ''}`
  toast.undo = undo || null
  el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), undo ? 5000 : 2800)
}
function log(d, k, v, extra) { d.act.push([k, v, new Date(), extra]) }

/* ---------------- shell ---------------- */
function shell(inner) {
  const items = [['home', 'nav.downtimes'], ['calendar', 'nav.calendar'], ...(admin() ? [['groups', 'nav.groups'], ['users', 'nav.users']] : []), ['settings', 'nav.settings']]
  const cur = ['detail', 'form'].includes(S.screen) ? 'home' : S.screen
  const nav = items.map(([s, k]) => `<a href="#" class="nav ${cur === s ? 'on' : ''}" data-go="${s}" ${cur === s ? 'aria-current="page"' : ''}>${t(k)}</a>`).join('')
  const plan = admin() ? `<button class="btn primary plan" data-act="plan"><span class="plus" aria-hidden="true">+</span><span class="pl">${t('nav.plan')}</span></button>` : ''
  const badge = S.role === 'viewer' ? `<span class="badge">${t('role.viewerBadge')}</span>` : ''
  const menu = `<div class="menu ${S.menu === 'acct' ? 'open' : ''}" role="menu">
    <div class="menu-h">${pn(ME)}<small>${P[ME][2]} · ${t('role.' + S.role)}</small></div>
    <button role="menuitem" data-act="theme">${S.theme === 'dark' ? t('x.lightMode') : t('x.darkMode')}</button>
    <button role="menuitem" data-act="lang">${he() ? 'English' : 'עברית'}</button>
    <hr><button role="menuitem" data-go="login">${t('nav.logout')}</button></div>`
  const avatar = `<div class="acct"><button class="avatar" data-act="acct" aria-haspopup="menu" aria-expanded="${S.menu === 'acct'}" aria-label="${pn(ME)}">${initials(ME)}</button>${menu}</div>`
  return `<div class="frame"><header class="top"><a href="#" class="word" data-go="home">${t('app')}</a><nav class="mainnav" aria-label="Main">${nav}</nav><div class="right">${badge}${plan}${avatar}</div></header><main class="view">${inner}</main></div>`
}

/* ---------------- home ---------------- */
function greeting() { const h = NOW.getHours(); return t(h < 12 ? 'dash.morning' : h < 18 ? 'dash.afternoon' : 'dash.evening', { name: first(ME) }) }

function rowHTML(d) {
  const c = counts(d)
  const meta = []
  if (c.of && !['draft', 'cancelled', 'finished'].includes(d.status)) meta.push(t('dash.approvedCount', { ok: c.ok, of: c.of }))
  if (c.no && !['cancelled', 'finished'].includes(d.status)) meta.push(`<span class="neg">${t('dash.declinedCount', { n: c.no })}</span>`)
  const relTxt = d.status === 'started' ? t('dash.endsRel', { rel: rel(d.end) }) : d.start && d.start > NOW && !['cancelled', 'draft'].includes(d.status) ? t('dash.startsRel', { rel: rel(d.start) }) : ''
  if (relTxt) meta.push(relTxt)
  const sys = d.systems.map((s) => L(SYSTEMS[s.s])).join(', ')
  return `<li><a href="#" class="row st-${d.status}" data-open="${d.id}">
    <span class="r-main"><b class="r-name">${L(d.n)}</b><span class="r-when">${range(d)} <span class="sep">·</span> ${sys}</span></span>
    <span class="r-side">${pill(d)}${meta.length ? `<span class="r-meta">${meta.join(' · ')}</span>` : ''}</span></a></li>`
}

function listFiltered() {
  let l = visible()
  const searching = !!S.q.trim()
  if (!searching) {
    const tb = S.tab
    if (tb === 'upcoming') l = l.filter((d) => ['pending', 'approved', 'attention', 'postponed'].includes(d.status))
    if (tb === 'started') l = l.filter((d) => d.status === 'started')
    if (tb === 'past') l = l.filter((d) => ['finished', 'cancelled'].includes(d.status))
    if (tb === 'drafts') l = l.filter((d) => d.status === 'draft')
  }
  if (S.sys) l = l.filter((d) => d.systems.some((s) => String(s.s) === S.sys))
  if (S.tag) l = l.filter((d) => d.tags.includes(S.tag))
  if (searching) { const q = S.q.trim().toLowerCase(); l = l.filter((d) => [d.n[0], d.n[1], ...d.systems.flatMap((s) => SYSTEMS[s.s]), ...d.tags, pn(d.by)].join(' ').toLowerCase().includes(q)) }
  const past = S.tab === 'past' && !searching
  return l.sort((a, b) => past ? (b.start || 0) - (a.start || 0) : (a.start || 9e15) - (b.start || 9e15))
}

function needsYou() {
  const cards = []
  if (admin()) for (const d of visible().filter((x) => x.status === 'attention')) {
    const c = counts(d), who = flatApprovers(d).filter((a) => a.st === 'rejected').map((a) => pn(a.p)).join(', ')
    cards.push(`<li class="need attn-card"><div class="need-txt"><span class="need-k acc">${t('dash.attentionTitle')}</span><b>${L(d.n)}</b>
      <span class="muted">${d.att === 'declined' ? t('dash.declinedBy', { who }) : t('dash.unapprovedText', { ok: c.ok, of: c.of })} · ${range(d)}</span></div>
      <div class="need-act"><button class="btn primary" data-open="${d.id}">${t('x.resolve')}</button></div></li>`)
  }
  for (const d of waitingMe()) {
    const done = S.homeDone[d.id]
    const act = done ? `<span class="done-l ${done === 'approved' ? '' : 'neg'}">${done === 'approved' ? '✓ ' + t('x.youApproved') : t('x.youDeclined')}</span><button class="link" data-hundo="${d.id}">${t('x.undo')}</button>`
      : `<button class="btn primary" data-hdecide="approved" data-id="${d.id}">${t('act.approve')}</button><button class="btn" data-hdecide="rejected" data-id="${d.id}">${t('act.decline')}</button>`
    cards.push(`<li class="need ${done ? 'is-done' : ''}"><div class="need-txt"><span class="need-k">${t('x.askedYou', { name: first(d.by) })}</span><a href="#" class="need-name" data-open="${d.id}">${L(d.n)}</a>
      <span class="muted">${range(d)} · ${d.systems.map((s) => L(SYSTEMS[s.s])).join(', ')}</span><span class="need-m">${L(d.meaning)}</span>
      ${done === 'rejected' ? `<form class="reason" data-form="hreason" data-id="${d.id}"><input placeholder="${t('x.whyPh', { name: first(d.by) })}" aria-label="${t('ap.reasonLabel')}"><button class="btn">${t('ap.reasonSend')}</button></form>` : ''}</div>
      <div class="need-act">${act}${done ? '' : `<a href="#" class="link sm" data-open="${d.id}">${t('x.details')}</a>`}</div></li>`)
  }
  if (S.role === 'viewer') return ''
  if (!cards.length) return `<section class="needs"><h2 class="sec-h">${t('x.needsYou')}</h2><p class="allclear">${t('x.allClear')}</p></section>`
  return `<section class="needs"><h2 class="sec-h">${t('x.needsYou')} <span class="count">${cards.length}</span></h2><ul class="cards">${cards.join('')}</ul></section>`
}

function listBlock() {
  const keys = admin() ? ['upcoming', 'started', 'past', 'drafts', 'all'] : ['upcoming', 'started', 'past', 'all']
  const searching = !!S.q.trim()
  const tabs = keys.map((k) => `<button role="tab" aria-selected="${!searching && S.tab === k}" class="tab ${!searching && S.tab === k ? 'on' : ''}" data-tab="${k}">${t('dash.tab.' + k)}</button>`).join('')
  const usedSys = [...new Set(visible().flatMap((d) => d.systems.map((s) => s.s)))]
  const l = listFiltered()
  const filt = S.sys || S.tag
  let empty
  if (searching) empty = `<div class="empty"><p>${t('x.noMatch', { q: esc(S.q) })}</p><button class="link" data-act="clearq">${t('x.clearSearch')}</button></div>`
  else if (filt) empty = `<div class="empty"><p>${t('dash.empty')}</p><button class="link" data-act="clearf">${t('x.clearFilters')}</button></div>`
  else empty = `<div class="empty"><p>${t('x.empty.' + S.tab)}</p>${admin() && S.tab !== 'past' ? `<button class="btn" data-act="plan">+ ${t('nav.plan')}</button>` : ''}</div>`
  return `<section class="list"><h2 class="sec-h">${t('nav.downtimes')}</h2>
    <div class="tools">
      <label class="search"><span class="sr">${t('common.search')}</span><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m14 14 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><input id="q" type="search" value="${esc(S.q)}" placeholder="${t('dash.searchPh')}" autocomplete="off"></label>
      <select id="fsys" class="fsel ${S.sys ? 'set' : ''}" aria-label="${t('cal.system')}"><option value="">${t('dash.allSystems')}</option>${usedSys.map((s) => `<option value="${s}" ${S.sys === String(s) ? 'selected' : ''}>${L(SYSTEMS[s])}</option>`).join('')}</select>
      <select id="ftag" class="fsel ${S.tag ? 'set' : ''}" aria-label="${t('form.tags')}"><option value="">${t('dash.allTags')}</option>${TAGS.map((s) => `<option ${S.tag === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    </div>
    <div class="tabs" role="tablist">${tabs}</div>
    ${searching ? `<p class="searching">${t('x.searchAll', { n: l.length })} <button class="link sm" data-act="clearq">${t('x.clearSearch')}</button></p>` : ''}
    <div id="rows">${l.length ? `<ol class="rows">${l.map(rowHTML).join('')}</ol>` : empty}</div>
  </section>`
}

function home() {
  const v = visible()
  const n = (s) => v.filter((d) => d.status === s).length
  const stats = [['started', n('started')], ['attention', n('attention')], ['pending', n('pending')]]
  const head = `<header class="greet"><h1>${greeting()}</h1>
    <p class="summary">${stats.map(([k, x]) => `<button class="stat ${x ? '' : 'zero'}" data-stat="${k}"><b class="num">${x}</b> ${t('x.stat.' + k)}</button>`).join('<span class="sep">·</span>')}</p></header>`
  return `<div class="page home">${head}${needsYou()}${listBlock()}</div>`
}

/* ---------------- detail ---------------- */
function personRow(a, d) {
  const stK = { pending: 'pstate.pending', approved: 'pstate.approved', rejected: 'pstate.rejected' }[a.st]
  const via = a.st !== 'pending' ? (a.via === 'manual' ? t('pvia.manual', { name: pn(a.by) }) + (a.how ? ` · ${t('how.' + a.how)}` : '') : t('pvia.' + a.via)) : (a.emailed ? t('p.emailed', { rel: rel(new Date(NOW - parseInt(a.emailed) * 864e5)) }) : t('x.notEmailed'))
  const extra = [via, a.never ? `<span class="warn">${t('p.neverSignedIn')}</span>` : ''].filter(Boolean).join(' · ')
  const live = d && !['finished', 'cancelled', 'draft', 'started'].includes(d.status)
  const rec = admin() && live && a.st === 'pending' && a.p !== ME ? `<button class="link sm" data-sheet="record" data-p="${a.p}">${t('act.record')}</button>` : ''
  return `<li class="person"><span class="av">${initials(a.p)}</span><span class="pm"><b>${pn(a.p)}${a.p === ME ? ` <small>(${t('common.you')})</small>` : ''}</b><small>${extra}</small>${a.reason ? `<q>${L(a.reason)}</q>` : ''}</span><span class="pst ps-${a.st}">${t(stK)}</span>${rec}</li>`
}
function approvalsBlock(d) {
  if (!d.approvers.length) return `<p class="muted">${t('detail.noApprovers')}</p>`
  return `<ul class="people">${d.approvers.map((a) => a.group ? `<li class="grp"><details><summary><span>${t('detail.groupExpand', { group: L(grp(a.group).n), n: a.items.length })}</span> <small>${t('x.groupProgress', { ok: a.items.filter((x) => x.st === 'approved').length, of: a.items.length })}</small></summary><ul class="people">${a.items.map((x) => personRow(x, d)).join('')}</ul></details></li>` : personRow(a, d)).join('')}</ul>`
}
function informedBlock(d) {
  if (!d.informed.length) return `<p class="muted">${t('common.none')}</p>`
  return `<ul class="chips">${d.informed.map((x) => x.group ? `<li class="chip">${t('pp.group', { name: L(grp(x.group).n), n: grp(x.group).members.length })}</li>` : `<li class="chip">${pn(x)}</li>`).join('')}</ul>`
}
function activityBlock(d) {
  const items = d.act.slice().reverse().map(([k, v, at, extra]) => {
    const vv = {}; for (const [a, b] of Object.entries(v)) vv[a] = (a === 'answer' || a === 'how') ? t(b) : (P[b] || OUTLOOK[b]) ? pn(b) : b
    let txt = t(k, vv); let sub = ''
    if (k === 'ev.comment') { txt = `<b>${vv.actor}</b>`; sub = L(extra) }
    else if (Array.isArray(extra) && extra[1] && typeof extra[1] === 'object' && !Array.isArray(extra[1])) sub = t(extra[0], { how: t(extra[1].how) })
    else if (extra) sub = L(extra)
    return `<li><span class="a-t">${txt}${sub ? `<small>${sub}</small>` : ''}</span><time>${dayLabel(at)} ${T(hm(at))}</time></li>`
  }).join('')
  const box = S.role !== 'viewer' ? `<form class="comment" data-form="comment"><input placeholder="${t('detail.commentPh')}" aria-label="${t('detail.commentPh')}"><button class="btn">${t('detail.post')}</button></form>` : ''
  return `${box}<ol class="feed">${items}</ol>`
}
function decisionBox(d) {
  if (!canAnswer(d)) return ''
  const me = myApproval(d)
  if (me.st === 'pending' || S.decideStep === 'change') return `<section class="panel decide"><h2>${t('detail.canGoAhead')}</h2><p class="muted">${t('dash.requestedBy', { name: pn(d.by) })}</p>
    <div class="btns"><button class="btn primary" data-decide="approved">${t('act.approve')}</button><button class="btn" data-decide="rejected">${t('act.decline')}</button>${S.decideStep === 'change' ? `<button class="btn ghost" data-act="keepanswer">${t('common.cancel')}</button>` : ''}</div></section>`
  return `<section class="panel decide done"><p><span class="${me.st === 'rejected' ? 'neg' : ''}">${me.st === 'approved' ? '✓ ' : ''}${t('detail.yourDecision', { answer: t(me.st === 'approved' ? 'pstate.approved' : 'pstate.rejected') })}</span> <button class="link" data-act="changeanswer">${t('detail.changeAnswer')}</button></p>
    ${me.st === 'rejected' && !me.reason ? `<form class="reason" data-form="reason"><input placeholder="${t('x.whyPh', { name: first(d.by) })}" aria-label="${t('ap.reasonLabel')}"><button class="btn">${t('ap.reasonSend')}</button></form>` : ''}${me.reason ? `<q class="myq">${L(me.reason)}</q>` : ''}</section>`
}
function attentionPanel(d) {
  if (d.status !== 'attention' || !admin()) return ''
  const rej = flatApprovers(d).find((a) => a.st === 'rejected')
  const ch = (act, key, desc, danger) => `<button class="choice ${danger ? 'danger' : ''}" ${act}><b>${t(key).replace('…', '')}</b><small>${desc}</small></button>`
  if (d.att === 'declined') return `<section class="panel attn"><h2>${t('detail.attentionDeclined')}</h2>
    ${rej?.reason ? `<p class="attn-why">${pn(rej.p)}: <q>${L(rej.reason)}</q></p>` : ''}<div class="choices">
    ${ch('data-act="goahead"', 'act.goAhead', t('x.d.goAhead'))}
    ${ch('data-sheet="reschedule"', 'act.reschedule', t('x.d.reschedule'))}
    ${ch('data-sheet="swap"', 'act.swap', t('x.d.swap', { name: pn(rej?.p || 'avi') }))}
    ${ch('data-sheet="cancel"', 'act.cancelDowntime', t('x.d.cancel'), true)}</div></section>`
  return `<section class="panel attn"><h2>${t('detail.attentionUnapproved')}</h2><p class="attn-why">${t('dash.unapprovedText', { ok: counts(d).ok, of: counts(d).of })}</p><div class="choices">
    ${ch('data-act="goahead"', 'act.startAnyway', t('x.d.startAnyway'))}
    ${ch('data-sheet="reschedule"', 'act.reschedule', t('x.d.reschedule'))}
    ${ch('data-act="remind"', 'act.remindAll', t('x.d.remind'))}
    ${ch('data-sheet="cancel"', 'act.cancelDowntime', t('x.d.cancel'), true)}</div></section>`
}
function actionsFor(d) {
  const s = d.status, live = ['pending', 'attention', 'approved'].includes(s)
  const vis = [], more = []
  if (s === 'draft') vis.push(['act', 'publish', 'act.publish', 'primary'], ['act', 'edit', 'common.edit'])
  if (s === 'postponed') vis.push(['sheet', 'reschedule', 'x.pickDate', 'primary'], ['act', 'edit', 'common.edit'])
  if (live || s === 'started') vis.push(['act', 'edit', 'common.edit'])
  if (s === 'pending' && counts(d).wait) vis.push(['act', 'remind', 'act.remindAll'])
  if (['finished', 'cancelled'].includes(s)) vis.push(['act', 'duplicate', 'act.duplicate'])
  if (live && counts(d).wait) more.push(['sheet', 'record', 'act.record'])
  if (live) more.push(['act', 'again', 'act.sendAgain'], ['sheet', 'reschedule', 'act.reschedule'], ['sheet', 'postpone', 'act.postpone'], ['sheet', 'swap', 'act.swap'])
  if (!['finished', 'cancelled'].includes(s)) more.push(['act', 'duplicate', 'act.duplicate'])
  const danger = []
  if (live || s === 'postponed') danger.push(['sheet', 'cancel', 'act.cancelDowntime'])
  if (s !== 'started') danger.push(['sheet', 'delete', 'act.delete'])
  return { vis, more, danger }
}
const abtn = ([kind, k, l, cls]) => `<button class="btn ${cls || ''}" data-${kind}="${k}">${t(l)}</button>`
const mitem = ([kind, k, l], danger) => `<button role="menuitem" class="${danger ? 'danger' : ''}" data-${kind}="${k}">${t(l)}</button>`
function adminBar(d) {
  if (!admin()) return ''
  const { vis, more, danger } = actionsFor(d)
  const m = more.length + danger.length ? `<div class="acct"><button class="btn ghost more" data-act="more" aria-haspopup="menu" aria-expanded="${S.menu === 'more'}">${t('act.more')} <span aria-hidden="true">▾</span></button>
    <div class="menu ${S.menu === 'more' ? 'open' : ''}" role="menu">${more.map((x) => mitem(x)).join('')}${more.length && danger.length ? '<hr>' : ''}${danger.map((x) => mitem(x, true)).join('')}</div></div>` : ''
  return `<div class="adminbar">${vis.map(abtn).join('')}${m}</div>`
}
function detail() {
  const d = byId(S.id)
  if (!d) return `<div class="page"><a href="#" class="back" data-go="home"><span class="flip">←</span> ${t('detail.back')}</a><p class="empty">${t('x.gone')}</p></div>`
  const c = counts(d)
  const len = dur(lenOf(d))
  const rbBy = d.rollback && d.end ? hm(new Date(d.end - d.rollback * 6e4)) : null
  const notes = []
  if (d.status === 'draft') notes.push(`<p class="note">${t('detail.draftNote')}</p>`)
  if (d.status === 'postponed') notes.push(`<p class="note">${t('x.postponedNote')}</p>`)
  if (d.overridden) notes.push(`<p class="note">${t('detail.overridden')}</p>`)
  if (d.status === 'cancelled' && d.cancelReason) notes.push(`<p class="note">${t('ev.cancelled', { actor: pn(d.by) })} — ${L(d.cancelReason)}</p>`)
  const sys = d.systems.map((s) => {
    const ov = overlapFor(s.s, d.start, d.end, d.id)
    return `<li>${sevDot(s.sev)}<span><b>${L(SYSTEMS[s.s])}</b> <small>${sevName(s.sev)}${L(s.note) ? ' · ' + L(s.note) : ''}</small>${ov && !['cancelled', 'finished'].includes(d.status) ? `<em class="ovl">${t('detail.overlap', { target: L(SYSTEMS[s.s]), name: L(ov.n), when: dayLabel(ov.start) })}</em>` : ''}</span></li>`
  }).join('')
  return `<div class="page detail-page"><article class="detail">
    <a href="#" class="back" data-go="home"><span class="flip">←</span> ${t('detail.back')}</a>
    <header class="d-head">${pill(d, true)}
      <h1 class="d-title">${L(d.n)}</h1>
      <p class="d-when">${d.start ? `${fd(d.start, { weekday: 'long', day: 'numeric', month: 'long' })} · ${T(`${hm(d.start)}–${hm(d.end)}`)} · ${len}` : `${t('common.tbd')} · ${len}`}</p>
      <p class="d-by muted">${t('detail.plannedBy', { name: pn(d.by) })}${c.of && d.status !== 'draft' ? ' · ' + t('dash.approvedCount', { ok: c.ok, of: c.of }) : ''}</p>
      ${adminBar(d)}</header>
    ${notes.join('')}${attentionPanel(d)}${decisionBox(d)}
    <section class="prose"><h2 class="sec-h">${t('detail.purpose')}</h2><p>${L(d.purpose)}</p>
      <h2 class="sec-h">${t('detail.meaning')}</h2><p>${L(d.meaning)}</p></section>
    <dl class="facts">
      <div><dt>${t('detail.contact')}</dt><dd>${pn(d.contact)} <a class="link sm" href="mailto:${mail(d.contact)}" dir="ltr">${mail(d.contact)}</a></dd></div>
      <div><dt>${t('form.rollback')}</dt><dd>${d.rollback ? `${t('detail.rollback', { len: dur(d.rollback) })}${rbBy ? ` · ${t('detail.rollbackBy', { time: T(rbBy) })}` : ''}` : t('form.rollbackNone')}</dd></div>
      ${d.tags.length ? `<div><dt>${t('form.tags')}</dt><dd>${d.tags.map((x) => `<span class="tag">${x}</span>`).join(' ')}</dd></div>` : ''}
    </dl>
    <section><h2 class="sec-h">${t('detail.whatsAffected')}</h2><ul class="systems">${sys}</ul></section>
    <section><h2 class="sec-h">${t('detail.approvals')} <span class="count">${c.ok}/${c.of}</span></h2>${approvalsBlock(d)}</section>
    <section><h2 class="sec-h">${t('detail.informed')}</h2>${informedBlock(d)}</section>
    ${d.status === 'finished' ? `<section class="handoff"><h2 class="sec-h">${t('handoff.title')}</h2>${d.handoff ? `<p>${L(d.handoff)}</p>` : `<p class="muted">${t('handoff.hint')}</p>`}${admin() ? `<details class="disc"><summary class="link">${d.handoff ? t('common.edit') : t('x.addHandoff')}</summary><textarea rows="3">${L(d.handoff || '')}</textarea><button class="btn" data-act="saved">${t('handoff.save')}</button></details>` : ''}</section>` : ''}
    <section><h2 class="sec-h">${t('detail.activity')}</h2>${activityBlock(d)}</section>
  </article></div>`
}
function overlapFor(s, start, end, selfId) {
  if (!start) return null
  return DT.find((o) => o.id !== selfId && o.start && !['cancelled', 'finished', 'draft'].includes(o.status) && o.systems.some((x) => x.s === s) && o.start < end && o.end > start) || null
}

/* ---------------- calendar ---------------- */
const weekStartOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const off = he() ? x.getDay() : (x.getDay() + 6) % 7; x.setDate(x.getDate() - off); return x }
function calendar() {
  const y = 2026 + Math.floor(S.calM / 12), mm = ((S.calM % 12) + 12) % 12
  const firstDay = new Date(y, mm, 1), startW = (firstDay.getDay() + (he() ? 0 : 6)) % 7
  const days = new Date(y, mm + 1, 0).getDate()
  const vis = visible().filter((d) => d.start)
  const wd = [...Array(7)].map((_, i) => new Date(2026, 10, (he() ? 1 : 2) + i).toLocaleDateString(loc(), { weekday: 'short' }))
  const sevOf = (d) => SEV[Math.min(...d.systems.map((s) => s.sev))].c
  const evHTML = (d, big) => `<a href="#" class="ev st-${d.status}" data-open="${d.id}" style="--c:${sevOf(d)}" title="${esc(L(d.n))}">${T(hm(d.start))} <span>${L(d.n)}</span>${big ? `<small>${statusShort(d)} · ${d.systems.map((s) => L(SYSTEMS[s.s])).join(', ')}</small>` : ''}</a>`
  let body, label, nav, rangeStart, rangeEnd
  if (S.cal === 'month') {
    rangeStart = firstDay; rangeEnd = new Date(y, mm + 1, 1)
    const ev = vis.filter((d) => d.start >= rangeStart && d.start < rangeEnd)
    if (!S.calDay || S.calDay.getMonth() !== mm || S.calDay.getFullYear() !== y) S.calDay = (y === 2026 && mm === 11) ? new Date(NOW) : (ev[0]?.start || firstDay)
    let cells = ''
    for (let i = 0; i < startW; i++) cells += '<div class="cell blank" aria-hidden="true"></div>'
    for (let dd = 1; dd <= days; dd++) {
      const date = new Date(y, mm, dd)
      const list = ev.filter((d) => d.start.getDate() === dd).sort((a, b) => a.start - b.start)
      const today = sameDay(date, NOW), sel = sameDay(date, S.calDay)
      cells += `<div class="cell ${today ? 'today' : ''} ${sel ? 'sel' : ''}" data-day="${dd}"><span class="dn num">${dd}</span>${list.slice(0, 3).map((d) => evHTML(d)).join('')}${list.length > 3 ? `<small class="cmore">${t('cal.more', { n: list.length - 3 })}</small>` : ''}</div>`
    }
    const dayList = vis.filter((d) => sameDay(d.start, S.calDay)).sort((a, b) => a.start - b.start)
    body = `<div class="month"><div class="wd">${wd.map((w) => `<span>${w}</span>`).join('')}</div><div class="grid">${cells}</div></div>
      <section class="daylist"><h2 class="sec-h">${dayLabel(S.calDay)}</h2>${dayList.length ? dayList.map((d) => evHTML(d, true)).join('') : `<p class="muted">${t('cal.emptyDay')}</p>`}</section>
      ${ev.length ? '' : `<p class="cal-empty muted">${t('cal.emptyMonth')}</p>`}`
    label = firstDay.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })
    nav = ['cal.prevMonth', 'cal.nextMonth']
  } else {
    const ws = S.wk || weekStartOf(NOW)
    const wdays = [...Array(7)].map((_, i) => new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + i))
    rangeStart = wdays[0]; rangeEnd = new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 7)
    const any = vis.some((d) => d.start >= rangeStart && d.start < rangeEnd)
    body = `<ol class="week">${wdays.map((wdd) => {
      const list = vis.filter((d) => sameDay(d.start, wdd)).sort((a, b) => a.start - b.start)
      return `<li class="${sameDay(wdd, NOW) ? 'today' : ''}"><span class="wdl"><b>${fd(wdd, { weekday: 'short' })}</b> <span class="num">${fd(wdd, { day: 'numeric', month: 'short' })}</span></span><div>${list.length ? list.map((d) => evHTML(d, true)).join('') : `<span class="none">—</span>`}</div></li>`
    }).join('')}</ol>${any ? '' : `<p class="cal-empty muted">${t('cal.empty')}</p>`}`
    label = t('cal.week', { from: fd(wdays[0], { day: 'numeric', month: 'short' }), to: fd(wdays[6], { day: 'numeric', month: 'short', year: 'numeric' }) })
    nav = ['cal.prev', 'cal.next']
  }
  // overlaps in range, computed
  const inR = vis.filter((d) => d.start < rangeEnd && d.end > rangeStart && !['cancelled', 'draft'].includes(d.status))
  const ovl = []
  inR.forEach((a, i) => inR.slice(i + 1).forEach((b) => { const s = a.systems.find((x) => b.systems.some((z) => z.s === x.s)); if (s && a.start < b.end && b.start < a.end) ovl.push(t('cal.overlapLine', { target: L(SYSTEMS[s.s]), a: L(a.n), b: L(b.n) })) }))
  const legend = `<div class="legend">${SEV.map((s, i) => `<span>${sevDot(i)} ${sevName(i)}</span>`).join('')}<span class="lg-d">${t('status.draft')}</span><span class="lg-c">${t('status.cancelled')}</span></div>`
  return `<div class="page cal"><header class="pagehead"><h1>${t('cal.title')}</h1></header>
    <div class="calbar"><div class="mnav"><button class="icon" data-calnav="-1" aria-label="${t(nav[0])}"><span class="flip">‹</span></button><button class="icon" data-calnav="1" aria-label="${t(nav[1])}"><span class="flip">›</span></button><b class="cal-l">${label}</b><button class="btn sm" data-calnav="0">${t('cal.today')}</button></div>
      <div class="seg" role="tablist"><button class="${S.cal === 'month' ? 'on' : ''}" data-cal="month">${t('cal.viewMonth')}</button><button class="${S.cal === 'week' ? 'on' : ''}" data-cal="week">${t('cal.viewWeek')}</button></div></div>
    ${ovl.length ? `<p class="ovl-note">${t(S.cal === 'month' ? 'cal.overlapsMonth' : 'cal.overlaps')}: ${ovl.join('; ')}</p>` : ''}
    ${body}${legend}</div>`
}

/* ---------------- form ---------------- */
const stepT = (k) => t(k).replace(/^\d+\.\s*/, '')
const isoD = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}T${hm(x)}`
function newForm(mode) {
  const d = mode === 'new' ? null : byId(S.id)
  const clone = (x) => JSON.parse(JSON.stringify(x))
  const ppl = (d) => flatApprovers(d).map((a) => a.p)
  if (!d) return { name: '', start: D(11, 18, 22), end: D(11, 19, 0), purpose: '', meaning: '', contact: ME, rollback: 30, tags: [], systems: [], approvers: [], informed: [], tried: false }
  const start = mode === 'copy' || !d.start ? D(11, 24, d.start ? d.start.getHours() : 22, d.start ? d.start.getMinutes() : 0) : new Date(d.start)
  return { name: L(d.n) + (mode === 'copy' ? (he() ? ' (עותק)' : ' (copy)') : ''), start, end: new Date(+start + lenOf(d) * 6e4), purpose: L(d.purpose), meaning: L(d.meaning), contact: d.contact, rollback: d.rollback,
    tags: [...d.tags], systems: d.systems.map((s) => ({ s: s.s, sev: s.sev, note: L(s.note) })), approvers: [...new Set([...d.approvers.filter((a) => a.group).map((a) => 'g:' + a.group), ...d.approvers.filter((a) => !a.group).map((a) => a.p)])],
    informed: d.informed.map((x) => (x.group ? 'g:' + x.group : x)), tried: false }
}
const entLabel = (x) => (x.startsWith('g:') ? t('pp.group', { name: L(grp(x.slice(2)).n), n: grp(x.slice(2)).members.length }) : pn(x))
const expand = (list) => list.flatMap((x) => (x.startsWith('g:') ? grp(x.slice(2)).members : [x]))
function formErrors(F) {
  const e = {}
  if (!F.name.trim()) e.name = t('form.needName')
  if (!(F.end > F.start)) e.times = t('form.needTimes')
  if (!F.systems.length) e.systems = t('x.needSystem')
  if (F.systems.some((s) => s.s == null)) e.systems = t('x.pickSystemFirst')
  return e
}
function chip(x, list) {
  const nw = !x.startsWith('g:') && isNew(x)
  return `<li class="chip">${entLabel(x)}${nw ? ` <small class="new">${t('x.newToApp')}</small>` : ''}<button type="button" class="x" data-rm="${list}" data-v="${x}" aria-label="${t('common.remove')} ${esc(entLabel(x))}">×</button></li>`
}
function comboList(q) {
  const ql = q.trim().toLowerCase()
  const used = SYSTEMS.map((s, i) => [s, i]).filter(([s]) => !ql || s.join(' ').toLowerCase().includes(ql))
  const exact = SYSTEMS.some((s) => s.some((x) => x.toLowerCase() === ql))
  return `${used.length ? `<p class="pop-h">${t('cat.usedBefore')}</p>${used.map(([s, i]) => `<button type="button" data-pick-sys="${i}">${L(s)}</button>`).join('')}` : ''}${ql && !exact ? `<button type="button" class="acc" data-new-sys="${esc(q.trim())}">+ ${t('cat.addNew', { name: esc(q.trim()) })}</button>` : ''}${!used.length && !ql ? `<p class="muted">${t('cat.nothing')}</p>` : ''}`
}
function form() {
  if (!S.F) S.F = newForm(S.formMode)
  const F = S.F, E = F.tried ? formErrors(F) : {}
  if (F.end <= F.start) E.times = t('form.needTimes')
  const title = S.formMode === 'new' ? t('form.newTitle') : S.formMode === 'copy' ? t('form.copyTitle') : t('form.editTitle')
  const len = (F.end - F.start) / 6e4
  const err = (k) => (E[k] ? `<p class="ferr" role="alert">${E[k]}</p>` : '')
  const quick = [[30, '30m'], [60, '1h'], [120, '2h'], [240, '4h']]
  const sysRows = F.systems.map((s, i) => {
    const ov = s.s != null ? overlapFor(s.s, F.start, F.end, S.formMode === 'edit' ? S.id : null) : null
    return `<div class="sysrow"><div class="sys-top"><div class="combo">
      <button type="button" class="field ${s.s == null ? 'ph' : ''}" data-combo="${i}" aria-expanded="${S.combo === i}">${s.s != null ? L(SYSTEMS[s.s]) : t('form.systemPh')}<span aria-hidden="true">▾</span></button>
      ${S.combo === i ? `<div class="pop open"><input id="comboq" placeholder="${t('cat.searchPh')}" autocomplete="off"><div id="combolist">${comboList('')}</div></div>` : ''}</div>
      <button type="button" class="icon" data-rmsys="${i}" aria-label="${t('common.remove')}">×</button></div>
      <div class="seg sev-seg" role="radiogroup" aria-label="${t('form.severity')}">${SEV.map((x, j) => `<button type="button" role="radio" aria-checked="${j === s.sev}" class="${j === s.sev ? 'on' : ''}" data-sev="${i},${j}">${sevDot(j)} ${sevName(j)}</button>`).join('')}</div>
      <input placeholder="${t('form.notePh')}" value="${esc(s.note)}" data-sysnote="${i}" aria-label="${t('form.notePh')}">
      ${ov ? `<p class="ovl">${t('form.overlap', { target: L(SYSTEMS[s.s]), name: L(ov.n), when: dayLabel(ov.start) })}</p>` : ''}</div>`
  }).join('')
  // suggestions for every chosen system
  const listed = new Set([...F.approvers, ...F.informed])
  const sugg = F.systems.filter((s) => s.s != null && SUGG[s.s]).map((s) => {
    const items = SUGG[s.s].filter((x) => !listed.has(x))
    if (!items.length) return ''
    return `<div class="sugg"><span class="muted">${t('form.suggest', { systems: L(SYSTEMS[s.s]) })}</span>${items.map((x) => `<span class="schip">${entLabel(x)} <button type="button" class="link sm" data-add="approvers" data-v="${x}">+ ${t('x.toApprove')}</button> <button type="button" class="link sm" data-add="informed" data-v="${x}">+ ${t('x.toInform')}</button></span>`).join('')}</div>`
  }).join('')
  const apP = [...new Set(expand(F.approvers))], inP = [...new Set(expand(F.informed))].filter((p) => !apP.includes(p))
  const total = apP.length + inP.length, fresh = apP.filter(isNew).length
  const summary = S.formMode === 'edit' ? t('form.summaryEdit') : total ? t('form.summary', { total: tn('common.people', total), approve: apP.length, fresh, inform: inP.length }) : t('form.summaryNone')
  const rbBy = F.rollback ? hm(new Date(+F.end - F.rollback * 6e4)) : null
  const nE = Object.keys(E).length
  return `<div class="page form"><a href="#" class="back" data-act="formback"><span class="flip">←</span> ${S.formMode === 'new' ? t('detail.back') : t('common.back')}</a>
  <header class="pagehead"><h1>${title}</h1><p class="muted">${t('form.subtitle')}</p></header>
  <section id="s1" class="fsec"><h2><span class="stepn">1</span>${stepT('form.s1')}</h2>
    <label class="f ${E.name ? 'bad' : ''}"><span>${t('form.name')}</span><input data-f="name" value="${esc(F.name)}" placeholder="${t('form.namePh')}">${err('name')}</label>
    <div class="f2">${['start', 'end'].map((k) => `<div class="f ${E.times ? 'bad' : ''}"><label for="t-${k}">${t('form.' + k + 's')}</label><div class="nudge"><button class="icon" type="button" data-nudge="${k},-15" aria-label="${t('form.earlier', { label: t('form.' + k + 's') })}">${T('−15')}</button><input id="t-${k}" type="date" class="dpart" data-dd="${k}" value="${isoD(F[k])}" aria-label="${t('form.' + k + 's')}"><input type="text" class="tpart num" dir="ltr" inputmode="numeric" maxlength="5" data-tm="${k}" value="${hm(F[k])}" aria-label="${t('form.' + k + 's')} HH:MM"><button class="icon" type="button" data-nudge="${k},15" aria-label="${t('form.later', { label: t('form.' + k + 's') })}">${T('+15')}</button></div></div>`).join('')}</div>
    ${err('times')}
    <div class="lenrow"><span class="lenv">${t('form.length', { len: len > 0 ? dur(len) : '—' })}</span><span class="muted">${t('form.quick')}</span>${quick.map(([m, l]) => `<button type="button" class="pill ${len === m ? 'on' : ''}" data-len="${m}">${T(l)}</button>`).join('')}<button type="button" class="pill ${F.start.getHours() === 22 && len === 480 ? 'on' : ''}" data-len="night">${t('form.allNight')}</button></div>
    <label class="f"><span>${t('form.purpose')}</span><textarea data-f="purpose" rows="2" placeholder="${t('form.purposePh')}">${esc(F.purpose)}</textarea></label>
    <label class="f"><span>${t('form.meaning')}</span><textarea data-f="meaning" rows="2" placeholder="${t('form.meaningPh')}">${esc(F.meaning)}</textarea></label>
    <div class="f2">
      <div class="f"><span>${t('form.contact')}</span><div class="inline"><span class="chip solo-chip">${pn(F.contact)}</span><button class="link" type="button" data-pp="contact">${t('form.contactChange')}</button></div><p class="hint">${t('form.contactHint')}</p></div>
      <div class="f"><span>${t('form.rollback')}</span><div class="inline">${[0, 15, 30, 60].map((m) => `<button type="button" class="pill ${F.rollback === m ? 'on' : ''}" data-rb="${m}">${m ? T(m) + ' ' + t('x.min') : t('form.rollbackNone')}</button>`).join('')}<input class="mini" type="number" min="0" step="5" data-rbc aria-label="${t('form.rollbackCustom')}" placeholder="${t('x.other')}" value="${[0, 15, 30, 60].includes(F.rollback) ? '' : F.rollback}"></div>
        <p class="hint">${rbBy ? t('form.rollbackBy', { time: T(rbBy) }) : t('form.rollbackHint')}</p></div>
    </div>
    <div class="f"><span>${t('form.tags')} <small>${t('common.optional')}</small></span><ul class="chips">${F.tags.map((x) => `<li class="chip">${x}<button type="button" class="x" data-rmtag="${x}" aria-label="${t('common.remove')} ${x}">×</button></li>`).join('')}<li><input class="taginput" data-tagin list="taglist" placeholder="+ ${t('form.addTag')}" aria-label="${t('form.addTag')}"><datalist id="taglist">${TAGS.filter((x) => !F.tags.includes(x)).map((x) => `<option value="${x}">`).join('')}</datalist></li></ul></div>
  </section>
  <section id="s2" class="fsec ${E.systems ? 'bad' : ''}"><h2><span class="stepn">2</span>${stepT('form.s2')}</h2><p class="hint lead-h">${t('form.affectedHint')}</p>
    ${sysRows}${err('systems')}
    <button class="btn" type="button" data-act="addsys">+ ${F.systems.length ? t('form.addAnother') : t('x.addSystem')}</button>
  </section>
  <section id="s3" class="fsec"><h2><span class="stepn">3</span>${stepT('form.s3')}</h2><p class="hint lead-h">${t('form.peopleHint')}</p>
    ${sugg}
    <div class="f"><span>${t('form.approvers')}</span><ul class="chips">${F.approvers.map((p) => chip(p, 'approvers')).join('')}<li><button class="btn sm" type="button" data-pp="approvers">+ ${t('form.addPerson')}</button></li></ul></div>
    <div class="f"><span>${t('form.informed')}</span><ul class="chips">${F.informed.map((p) => chip(p, 'informed')).join('')}<li><button class="btn sm" type="button" data-pp="informed">+ ${t('form.addPerson')}</button></li></ul><p class="hint">${t('form.bothLists')}</p></div>
  </section>
  <footer class="formfoot"><p class="summary">${nE && F.tried ? `<span class="neg">${t('x.fixErrors')}</span>` : summary}</p>
    <div class="btns">${S.formMode === 'edit' ? `<button class="btn primary" data-act="saveform">${t('form.submitEdit')}</button>` : `<button class="btn primary" data-act="saveform">${t('form.submit')}</button><button class="btn" data-act="draftform">${t('form.saveDraft')}</button>`}<button class="btn ghost" data-act="formback">${t('common.cancel')}</button></div></footer>
  </div>`
}

/* ---------------- groups ---------------- */
function groups() {
  const g = S.grp && grp(S.grp)
  if (g) return `<div class="page groups"><a href="#" class="back" data-grp=""><span class="flip">←</span> ${t('grp.title')}</a><header class="pagehead"><h1>${L(g.n)}</h1>
    ${g.outlook ? `<p class="muted">${t('grp.linked')} · ${t('grp.synced', { rel: rel(g.synced) })} · <button class="link" data-act="sync">${t('grp.syncNow')}</button></p><p class="hint">${t('grp.linkedText', { email: g.outlook })}</p>` : ''}</header>
    <label class="f"><span>${t('grp.name')}</span><input value="${L(g.n)}" ${g.outlook ? 'disabled' : ''}></label>
    <h2 class="sec-h">${t('grp.members')} <span class="count">${g.members.length}</span></h2>
    <ul class="people">${g.members.map((p) => `<li class="person"><span class="av">${initials(p)}</span><span class="pm"><b>${pn(p)}</b><small>${mail(p)}</small></span><span></span>${g.outlook ? '' : `<button class="link sm" data-rmmember="${p}">${t('common.remove')}</button>`}</li>`).join('')}</ul>
    ${g.outlook ? '' : `<p class="btns"><button class="btn" data-pp="member">+ ${t('form.addPerson')}</button></p>`}
    <p class="danger-zone"><button class="link danger" data-sheet="delgrp">${t('x.deleteGroup')}</button></p></div>`
  return `<div class="page groups"><header class="pagehead row-head"><div><h1>${t('grp.title')}</h1><p class="muted">${t('grp.subtitle')}</p></div>
    <div class="btns"><button class="btn primary" data-sheet="newgrp">${t('grp.new')}</button><button class="btn" data-sheet="link">${t('grp.link')}</button></div></header>
    <ol class="rows">${GROUPS.map((g) => `<li><a href="#" class="row" data-grp="${g.id}"><span class="r-main"><b class="r-name">${L(g.n)}</b><span class="r-when">${g.members.map(pn).join(', ')}</span></span><span class="r-side"><span>${tn('common.people', g.members.length)}</span><span class="r-meta">${g.outlook ? `${t('grp.linked')} · ${t('grp.synced', { rel: rel(g.synced) })}` : ''}</span></span></a></li>`).join('')}</ol></div>`
}

/* ---------------- users ---------------- */
function users() {
  const ago = (v) => rel(new Date(NOW - (parseInt(v) * (v.endsWith('d') ? 864e5 : v.endsWith('h') ? 36e5 : 6e4))))
  return `<div class="page users"><header class="pagehead"><h1>${t('usr.title')}</h1><p class="muted">${t('usr.subtitle')}</p></header>
  <div class="tools"><label class="search"><span class="sr">${t('common.search')}</span><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m14 14 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><input id="uq" type="search" placeholder="${t('usr.searchPh')}"></label><select class="fsel" aria-label="${t('usr.role')}"><option>${t('usr.allRoles')}</option><option>${t('role.admin')}</option><option>${t('role.viewer')}</option><option>${t('role.user')}</option></select></div>
  <div class="tbl" role="table"><div class="th" role="row"><span>${t('usr.person')}</span><span>${t('usr.role')}</span><span>${t('usr.signIn')}</span><span>${t('usr.lastSeen')}</span><span></span></div>
  ${Object.keys(P).map((id) => `<div class="tr ${id === 'rina' ? 'off' : ''}" role="row" data-uname="${esc(P[id].join(' ').toLowerCase())}"><span class="person"><span class="av">${initials(id)}</span><span class="pm"><b>${pn(id)}${id === ME ? ` <small>(${t('common.you')})</small>` : ''}</b><small dir="ltr">${P[id][2]}</small></span></span>
    <span>${id === ME ? `<span title="${t('usr.youCant')}">${t('role.admin')}</span>` : `<select aria-label="${t('usr.role')}" data-urole>${['admin', 'viewer', 'user'].map((r) => `<option ${ROLES[id] === r ? 'selected' : ''}>${t('role.' + r)}</option>`).join('')}</select>`}</span>
    <span class="muted">${t('usr.src.' + P[id][3])}</span><span class="muted">${P[id][4] ? ago(P[id][4]) : t('usr.never')}</span>
    <span class="ta-end">${id === ME ? '' : id === 'rina' ? `<small class="muted">${t('usr.disabled')}</small> <button class="link sm">${t('usr.enable')}</button>` : `<button class="link sm">${t('usr.disable')}</button>`}</span></div>`).join('')}
  <div class="tfoot"><span class="muted">${t('grid.info', { from: 1, to: 8, count: 8 })}</span><span><button class="icon" disabled aria-label="${t('grid.prev')}"><span class="flip">‹</span></button><button class="icon" disabled aria-label="${t('grid.next')}"><span class="flip">›</span></button></span></div></div></div>`
}

/* ---------------- settings ---------------- */
const DEF_REM = [{ n: 1, u: 'day' }, { n: 2, u: 'hour' }, { n: 15, u: 'min' }]
function settings() {
  if (!S.rem) S.rem = DEF_REM.map((x) => ({ ...x }))
  const tabs = [['reminders', 'set.reminderNav'], ['language', 'set.language'], ['password', 'set.password'], ...(admin() ? [['defaults', 'set.appDefaults'], ['smtp', 'set.smtpTitle'], ['severity', 'set.severities']] : [])]
  if (!tabs.find((x) => x[0] === S.set)) S.set = 'reminders'
  const isDef = JSON.stringify(S.rem) === JSON.stringify(DEF_REM)
  let body = ''
  if (S.set === 'password') body = `<h2>${t('set.passwordChange')}</h2><p class="muted">${t('set.passwordText')}</p>
    <label class="f"><span>${t('set.newPassword')}</span><input type="password" id="pw1" autocomplete="new-password"></label><label class="f"><span>${t('set.repeat')}</span><input type="password" id="pw2" autocomplete="new-password"></label><p class="ferr" id="pwerr" role="alert"></p><button class="btn primary" data-act="savepw">${t('common.save')}</button>`
  if (S.set === 'language') body = `<h2>${t('set.language')}</h2><p class="muted">${t('set.languageText')}</p><div class="seg big"><button class="${S.lang === 'en' ? 'on' : ''}" data-setlang="en">English</button><button class="${S.lang === 'he' ? 'on' : ''}" data-setlang="he">עברית</button></div>`
  if (S.set === 'reminders') body = `<h2>${t('set.reminders')}</h2><p class="muted">${t('set.remindersText')}</p>
    <ul class="chips rems">${S.rem.length ? S.rem.map((x, i) => `<li class="chip">${tn('lead.' + x.u, x.n)} ${t('x.before')}<button class="x" data-rmrem="${i}" aria-label="${t('common.remove')}">×</button></li>`).join('') : `<li class="muted">${t('set.noReminders')}</li>`}</ul>
    ${S.remAdd ? `<div class="remadd"><input type="number" id="remn" min="1" value="30" aria-label="#"><select id="remu" aria-label="unit"><option value="min">${t('set.unit.minutes')}</option><option value="hour">${t('set.unit.hours')}</option><option value="day">${t('set.unit.days')}</option></select><span class="muted">${t('x.before')}</span><button class="btn" data-act="remok">${t('common.add')}</button><button class="btn ghost" data-act="remcancel">${t('common.cancel')}</button></div>`
      : `<p class="btns tight"><button class="btn sm" data-act="remadd">+ ${t('x.addReminder')}</button>${isDef ? `<span class="hint">${t('set.usingDefaults')}</span>` : `<button class="link sm" data-act="remdef">${t('set.resetDefaults')}</button>`}</p>`}
    <h3 class="sub-h">${t('x.emailsAbout')}</h3>
    <div class="checks">${['prefStartFinish', 'prefChanges', 'prefApproveOnly'].map((k, i) => `<label class="check"><input type="checkbox" ${i < 2 ? 'checked' : ''}><span>${t('set.' + k)}</span></label>`).join('')}</div>
    <button class="btn primary" data-act="saved">${t('set.saveReminders')}</button>`
  if (S.set === 'defaults') body = `<h2>${t('set.appDefaults')} <small class="muted">${t('set.admins')}</small></h2>
    <div class="f"><span>${t('set.defaultReminders')}</span><ul class="chips">${[tn('lead.day', 1), tn('lead.hour', 1)].map((x) => `<li class="chip">${x}<button class="x" data-rmli aria-label="${t('common.remove')}">×</button></li>`).join('')}</ul></div>
    <label class="f"><span>${t('set.emailLanguage')}</span><select><option>English</option><option>עברית</option></select></label>
    <label class="f"><span>${t('set.defaultLanguage')}</span><select><option>English</option><option>עברית</option></select></label>
    <label class="f"><span>${t('set.appUrl')}</span><input dir="ltr" value="https://downtime.corp.local"></label>
    <label class="f"><span>${t('set.senderName')}</span><input value="${he() ? 'השבתות IT' : 'IT Downtime'}"></label>
    <p class="hint">${t('set.tzNote')} ${t('set.serverNote')}</p><p class="btns"><button class="btn primary" data-act="saved">${t('common.save')}</button></p>`
  if (S.set === 'smtp') body = `<h2>${t('set.smtpTitle')}</h2><p class="muted">${t('set.smtpText')} <b dir="ltr">${P[ME][2]}</b></p><button class="btn" data-act="smtp">${t('set.smtpButton')}</button><p class="hint" id="smtpres" role="status"></p>`
  if (S.set === 'severity') body = `<h2>${t('set.severities')}</h2><p class="muted">${t('set.sevOrder')}</p>
    <ol class="sevs">${SEV.map((s, i) => `<li><span class="ord"><button class="icon" data-sevmv="${i},-1" aria-label="↑" ${i ? '' : 'disabled'}>↑</button><button class="icon" data-sevmv="${i},1" aria-label="↓" ${i < SEV.length - 1 ? '' : 'disabled'}>↓</button></span>
      <label class="swatch" style="--c:${s.c}"><span class="sr">${t('set.sevColor')}</span><input type="color" value="${s.c}" data-sevc="${i}"></label>
      <input aria-label="${t('set.sevNameEn')}" placeholder="${t('set.sevNameEn')}" value="${s.en}" dir="ltr"><input aria-label="${t('set.sevNameHe')}" placeholder="${t('set.sevNameHe')}" value="${s.he}" dir="rtl">
      <button class="icon" data-sevdel="${i}" aria-label="${t('common.delete')}">×</button></li>`).join('')}</ol>
    <p class="hint" id="sevmsg" role="status"></p><p class="btns"><button class="btn sm" data-act="sevadd">+ ${t('set.addLevel')}</button><button class="btn primary" data-act="saved">${t('common.save')}</button></p>`
  return `<div class="page settings"><header class="pagehead"><h1>${t('set.title')}</h1></header>
    <div class="setgrid"><nav class="subnav">${tabs.map(([k, l]) => `<button class="${S.set === k ? 'on' : ''}" data-set="${k}">${t(l)}</button>`).join('')}</nav><div class="setbody">${body}</div></div></div>`
}

/* ---------------- login ---------------- */
function login() {
  const tabs = ['ad', 'code', 'password'].map((k) => `<button role="tab" aria-selected="${S.login === k}" class="${S.login === k ? 'on' : ''}" data-login="${k}">${t('login.tab.' + k)}</button>`).join('')
  let f
  if (S.login === 'ad') f = `<label class="f"><span>${t('login.username')}</span><input dir="ltr" placeholder="${t('login.usernameHint')}" autocomplete="username"></label><label class="f"><span>${t('login.winPassword')}</span><input type="password" autocomplete="current-password"></label><button class="btn primary wide" data-act="signin">${t('login.signIn')}</button>`
  else if (S.login === 'code' && S.loginStep === 1) f = `<label class="f"><span>${t('login.email')}</span><input dir="ltr" type="email" value="noa.cohen@corp.local"></label><button class="btn primary wide" data-act="sendcode">${t('login.sendCode')}</button>`
  else if (S.login === 'code') f = `<p class="note">${t('login.codeSent')}</p><label class="f"><span>${t('login.code')}</span><input class="code num" dir="ltr" inputmode="numeric" maxlength="6" placeholder="••••••" autocomplete="one-time-code"></label><button class="btn primary wide" data-act="signin">${t('login.verify')}</button><button class="link back-l" data-act="codeback"><span class="flip">←</span> ${t('x.otherEmail')}</button>`
  else f = `<label class="f"><span>${t('login.email')}</span><input dir="ltr" type="email" autocomplete="username"></label><label class="f"><span>${t('login.password')}</span><input type="password" autocomplete="current-password"></label><button class="btn primary wide" data-act="signin">${t('login.signIn')}</button>`
  return `<div class="solo login"><div class="solo-in"><p class="wordmark">${t('app')}</p><h1>${t('login.signIn')}</h1>
    <div class="seg full" role="tablist">${tabs}</div><form class="lform" onsubmit="return false">${S.loginErr ? `<p class="err" role="alert">${S.loginErr}</p>` : ''}${f}</form>
    <p class="langsw"><button class="link sm" data-act="lang">${he() ? 'English' : 'עברית'}</button></p></div></div>`
}

/* ---------------- approve page (email link) ---------------- */
function approve() {
  const d = byId('d1')
  const facts = `<dl class="apfacts"><div><dt>${t('x.what')}</dt><dd><b>${L(d.n)}</b></dd></div>
    <div><dt>${t('x.when')}</dt><dd>${fd(d.start, { weekday: 'long', day: 'numeric', month: 'long' })} · ${T(`${hm(d.start)}–${hm(d.end)}`)} · ${dur((d.end - d.start) / 6e4)}</dd></div>
    <div><dt>${t('detail.whatsAffected')}</dt><dd>${d.systems.map((s) => `${sevDot(s.sev)} ${L(SYSTEMS[s.s])} <small>${sevName(s.sev)}</small>`).join('<br>')}</dd></div>
    <div><dt>${t('detail.meaning')}</dt><dd>${L(d.meaning)}</dd></div>
    <div><dt>${t('detail.contact')}</dt><dd>${pn(d.contact)}</dd></div></dl>`
  let body
  if (S.apCase === 'invalid') body = `<h1>${t('x.linkTitle')}</h1><p class="muted lead">${t('ap.invalid')}</p>`
  else if (S.apCase === 'closed') body = `<h1>${t('x.nothingToDo')}</h1><p class="muted lead">${t('ap.closed', { status: t('status.cancelled') })}</p>${facts}`
  else if (S.apCase === 'inform') body = `<p class="muted">${t('ap.hi', { name: first('maya') })}</p><h1>${t('x.fyi')}</h1><p class="muted lead">${t('ap.informOnly')}</p>${facts}`
  else if (S.ap === 'ask') body = `<p class="muted">${t('ap.hi', { name: first('eli') })} ${t('ap.askedBy', { name: pn(d.by) })}</p><h1>${t('ap.question')}</h1>${facts}
    <div class="btns big-btns"><button class="btn primary" data-ap="approved">${t('act.approve')}</button><button class="btn" data-ap="declined">${t('act.decline')}</button></div><p class="hint">${t('ap.noLogin')}</p>`
  else if (S.ap === 'approved') body = `<p class="okmark" aria-hidden="true">✓</p><h1>${t('ap.thanks')}</h1><p class="muted lead">${t('ap.thanksText')}</p>${facts}<button class="link" data-ap="ask">${t('ap.changeMind')}</button>`
  else body = `<h1>${t('ap.declined')}</h1><p class="muted lead">${t('ap.declinedText')}</p>
    ${S.apReason ? `<p class="note">${t('ap.reasonSaved')}</p>` : `<form class="f apr" data-form="apreason"><label for="apr">${t('ap.reasonLabel')} <small>${t('ap.reasonHint')}</small></label><textarea id="apr" rows="2" placeholder="${t('ap.reasonPh')}"></textarea><div><button class="btn">${t('ap.reasonSend')}</button></div></form>`}
    ${facts}<button class="link" data-ap="ask">${t('ap.changeMind')}</button>`
  return `<div class="solo approve"><div class="solo-in"><p class="wordmark">${t('app')}</p>${body}
    <p class="foot hint">${t('ap.signIn')} <a href="#" class="link" data-go="login">${t('login.signIn')}</a></p></div></div>`
}

/* ---------------- sheets ---------------- */
function ppResults(q) {
  const target = S.pp?.target
  const F = S.F
  const taken = new Set(target === 'member' ? grp(S.grp).members : target === 'approvers' || target === 'informed' ? (F ? F[target] : []) : [])
  const ql = q.trim().toLowerCase()
  const match = (arr) => !ql || arr.join(' ').toLowerCase().includes(ql)
  const ppl = Object.keys(P).filter((id) => !taken.has(id) && match(P[id]))
  const out = ql.length >= 2 ? Object.keys(OUTLOOK).filter((id) => !taken.has(id) && match(OUTLOOK[id])) : []
  const gs = ['approvers', 'informed'].includes(target) ? GROUPS.filter((g) => !taken.has('g:' + g.id) && match(g.n)) : []
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q.trim()) ? q.trim() : null
  const bt = (v, b, s) => `<li><button type="button" data-ppick="${esc(v)}"><span class="av">${v.startsWith('g:') ? '#' : initials(v)}</span><span class="pm"><b>${b}</b><small>${s}</small></span></button></li>`
  let h = ''
  if (ppl.length) h += `<p class="pop-h">${t('pp.people')}</p><ul class="pplist">${ppl.map((id) => bt(id, pn(id), `<span dir="ltr">${P[id][2]}</span>`)).join('')}</ul>`
  if (gs.length) h += `<p class="pop-h">${t('pp.groups')}</p><ul class="pplist">${gs.map((g) => bt('g:' + g.id, L(g.n), g.members.map(first).join(', '))).join('')}</ul>`
  if (out.length) h += `<p class="pop-h">${t('pp.fromOutlook')}</p><ul class="pplist">${out.map((id) => bt(id, pn(id), `<span dir="ltr">${OUTLOOK[id][2]}</span> · <span class="new">${t('pp.notInApp')}</span>`)).join('')}</ul>`
  if (email) h += `<ul class="pplist">${bt(email, t('pp.addByEmail', { email: `<span dir="ltr">${esc(email)}</span>` }), `<span class="new">${t('pp.notInApp')}</span>`)}</ul>`
  if (!h) h = `<p class="muted pad">${ql ? t('pp.noOne') + ' ' + t('pp.startTypingOrPaste') : t('pp.startTyping')}</p>`
  else if (ql.length < 2) h += `<p class="hint pad">${t('pp.startTypingOrPaste')}</p>`
  return h
}
function sheet() {
  if (!S.sheet) return ''
  const d = byId(S.id), name = d ? L(d.n) : ''
  const waiting = d ? flatApprovers(d).filter((a) => a.st === 'pending' && a.p !== ME) : []
  const close = `<button class="btn ghost" data-close>${t('common.cancel')}</button>`
  let h = '', b = ''
  switch (S.sheet) {
    case 'record': {
      const who = S.sheetP || waiting[0]?.p || 'avi'
      h = t('rec.title', { name: pn(who) }); b = `<p class="muted">${t('rec.text')}</p>
      ${S.sheetP ? '' : `<label class="f"><span>${t('x.whoAnswered')}</span><select id="recwho">${waiting.map((a) => `<option value="${a.p}">${pn(a.p)}</option>`).join('')}</select></label>`}
      <div class="f"><span>${t('rec.how')}</span><div class="seg" id="rechow">${['phone', 'in_person', 'other'].map((k, i) => `<button type="button" class="${i ? '' : 'on'}" data-segpick="${k}">${t('how.' + k)}</button>`).join('')}</div></div>
      <label class="f"><span>${t('rec.note')} <small>${t('common.optional')}</small></span><input placeholder="${t('rec.notePh')}"></label>
      <div class="btns"><button class="btn primary" data-rec="approved" data-p="${S.sheetP || ''}">${t('rec.yes')}</button><button class="btn" data-rec="rejected" data-p="${S.sheetP || ''}">${t('rec.no')}</button>${close}</div>` } break
    case 'reschedule': case 'postpone': {
      const pp = S.sheet === 'postpone'
      const st = d.start ? new Date(+d.start + 7 * 864e5) : D(11, 29, 22)
      h = t(pp ? 'rs.titlePostpone' : 'rs.titleReschedule', { name }); b = `<p class="muted">${t('rs.text')}</p>
      ${pp ? `<p class="note">${t('rs.tbd')}</p>` : `<label class="f"><span>${t('x.newStart')}</span><input type="datetime-local" id="rsdate" value="${iso(st)}" step="900"></label><p class="hint">${t('x.keepsLength', { len: dur(lenOf(d)) })}</p>`}
      <label class="f"><span>${t('rs.reason')} <small>${t('common.optional')}</small></span><input id="rsreason" placeholder="${t('rs.reasonPh')}"></label>
      <div class="btns"><button class="btn primary" data-act="${pp ? 'dopostpone' : 'doreschedule'}">${t('rs.submit')}</button>${close}</div>` } break
    case 'swap': {
      const out = flatApprovers(d).find((a) => a.st === 'rejected') || waiting[0] || flatApprovers(d)[0]
      S.swapOut = out.p
      h = t('swap.title'); b = `<p class="muted">${t('swap.text', { name: pn(out.p) })}</p>
      <label class="f"><span>${t('swap.pick')}</span><input id="ppq" placeholder="${t('pp.searchPh')}" autocomplete="off"></label><div id="pplist" class="ppbox">${ppResults('')}</div><div class="btns">${close}</div>` } break
    case 'cancel': h = t('act.cancelDowntime').replace('…', ''); b = `<p>${t('act.confirmCancel', { name })}</p><label class="f"><span>${t('act.cancelReason')}</span><input id="cxreason"></label><p class="ferr" id="cxerr" role="alert"></p><div class="btns"><button class="btn danger-btn" data-act="docancel">${t('act.cancelDowntime').replace('…', '')}</button><button class="btn ghost" data-close>${t('x.keepIt')}</button></div>`; break
    case 'delete': h = t('act.delete'); b = `<p>${t('act.confirmDelete', { name })}</p><div class="btns"><button class="btn danger-btn" data-act="dodelete">${t('common.delete')}</button>${close}</div>`; break
    case 'pp': {
      const tgt = S.pp?.target
      h = tgt === 'contact' ? t('form.contact') : tgt === 'informed' ? t('form.informed') : tgt === 'member' ? t('grp.members') : t('form.approvers')
      b = `<input id="ppq" class="ppq" placeholder="${t('pp.searchPh')}" autocomplete="off" aria-label="${t('pp.searchPh')}"><div id="pplist" class="ppbox">${ppResults('')}</div><div class="btns">${close.replace(t('common.cancel'), t('common.close'))}</div>` } break
    case 'newgrp': h = t('grp.new'); b = `<label class="f"><span>${t('grp.name')}</span><input id="ngname"></label><p class="ferr" id="ngerr" role="alert"></p><div class="btns"><button class="btn primary" data-act="newgrp">${t('common.save')}</button>${close}</div>`; break
    case 'link': h = t('grp.linkTitle'); b = `<p class="muted">${t('grp.linkText')}</p><input id="lnq" placeholder="${t('grp.searchOutlook')}" autocomplete="off"><ul class="pplist" id="lnlist">${linkResults('')}</ul><div class="btns">${close}</div>`; break
    case 'delgrp': h = t('x.deleteGroup'); b = `<p>${t('grp.confirmDelete', { name: L(grp(S.grp)?.n || '') })}</p><div class="btns"><button class="btn danger-btn" data-act="dodelgrp">${t('common.delete')}</button>${close}</div>`; break
  }
  return `<div class="scrim" data-close></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(h)}"><h2>${h}</h2>${b}</div>`
}
const OGROUPS = [['Ops on-call', 'ops-oncall@corp.local', 14], ['Ops managers', 'ops-mgr@corp.local', 4], ['Finance all', 'finance@corp.local', 31], ['Service desk', 'servicedesk@corp.local', 9]]
const linkResults = (q) => OGROUPS.filter((g) => !q || g.join(' ').toLowerCase().includes(q.toLowerCase())).map((g) => `<li><button type="button" data-linkg="${g[0]}"><span class="pm"><b>${g[0]}</b><small dir="ltr">${g[1]} · ${g[2]}</small></span></button></li>`).join('') || `<li class="muted pad">${t('pp.noOne')}</li>`

/* ---------------- proto bar ---------------- */
const SCREENS = [['login', 'Sign in'], ['home', 'Home'], ['calendar', 'Calendar'], ['detail', 'Detail'], ['form', 'Plan / edit'], ['approve', 'Email approve'], ['groups', 'Groups'], ['users', 'Users'], ['settings', 'Settings']]
const FONTS = [['inter', 'Inter + Heebo (default)'], ['noto', 'Noto Sans + Noto Sans Hebrew'], ['assistant', 'Assistant']]
function protobar() {
  const apc = [['approver', 'Approver'], ['inform', 'Inform only'], ['closed', 'Closed'], ['invalid', 'Invalid link']]
  return `<div class="proto ${S.protoOpen ? 'open' : ''}" dir="ltr" lang="en"><button class="proto-t" data-act="proto" aria-expanded="${!!S.protoOpen}">Prototype</button>
  <div class="proto-b"><label>Screen <select id="pscreen">${SCREENS.map(([k, l]) => `<option value="${k}" ${S.screen === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label>Downtime <select id="pdt">${DT.map((d) => `<option value="${d.id}" ${S.id === d.id ? 'selected' : ''}>${d.n[0].slice(0, 26)} — ${d.status}${d.att ? ' (' + d.att + ')' : ''}</option>`).join('')}</select></label>
  <label>Font <select id="pfont">${FONTS.map(([k, l]) => `<option value="${k}" ${S.font === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <div class="pseg">${['admin', 'viewer', 'user'].map((r) => `<button class="${S.role === r ? 'on' : ''}" data-role="${r}">${r[0].toUpperCase() + r.slice(1)}</button>`).join('')}</div>
  <div class="pseg"><button class="${S.lang === 'en' ? 'on' : ''}" data-plang="en">EN</button><button class="${S.lang === 'he' ? 'on' : ''}" data-plang="he">HE</button></div>
  <div class="pseg"><button class="${S.theme === 'light' ? 'on' : ''}" data-ptheme="light">Light</button><button class="${S.theme === 'dark' ? 'on' : ''}" data-ptheme="dark">Dark</button></div>
  ${S.screen === 'approve' ? `<label>Email link state <select id="papcase">${apc.map(([k, l]) => `<option value="${k}" ${S.apCase === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
  ${S.screen === 'login' ? `<button class="pbtn" data-act="loginerr">Show sign-in error</button>` : ''}
  <button class="pbtn" data-act="reset">Reset data</button></div></div>`
}

/* ---------------- render ---------------- */
function render(anim) {
  const html_ = document.documentElement
  html_.lang = S.lang; html_.dir = he() ? 'rtl' : 'ltr'; html_.dataset.theme = S.theme; html_.dataset.font = S.font
  if ((S.screen === 'groups' || S.screen === 'users') && !admin()) S.screen = 'home'
  if (S.screen === 'form' && !admin()) S.screen = 'home'
  const map = { home, calendar, detail, form, groups, users, settings }
  let html
  if (S.screen === 'login') html = login()
  else if (S.screen === 'approve') html = approve()
  else html = shell(map[S.screen]())
  const sh = sheet()
  ROOT.innerHTML = html + sh + `<div id="toast" class="toast" role="status" aria-live="polite"></div>` + protobar()
  if (anim) { const m = ROOT.querySelector('.view,.solo-in'); m && m.classList.add('enter') }
  if (S.focus) { const el = document.querySelector(S.focus); if (el) { el.focus(); if (el.setSelectionRange && el.type !== 'number') el.setSelectionRange(el.value.length, el.value.length) } S.focus = null }
}
const rerenderKeep = (sel) => { S.focus = sel; render() }

/* ---------------- actions ---------------- */
function setMyAnswer(d, st) {
  const me = myApproval(d); const prev = { st: me.st, via: me.via, reason: me.reason, status: d.status }
  me.st = st; me.via = 'app'; if (st === 'pending') { delete me.reason }
  if (st === 'approved') log(d, 'ev.approved', { subject: ME })
  if (st === 'rejected') { log(d, 'ev.declined', { subject: ME }); if (d.status === 'pending') { d.status = 'attention'; d.att = 'declined' } }
  if (d.status === 'attention' && d.att === 'declined' && !counts(d).no) { d.status = 'pending'; delete d.att }
  if (st === 'approved' && counts(d).ok === counts(d).of && d.status === 'pending') d.status = 'approved'
  return () => { Object.assign(me, prev); d.status = prev.status; d.act.pop() }
}
function closeSheet(msg) { S.sheet = null; S.sheetP = null; S.pp = null; render(); if (msg) toast(msg) }
function pick(v) {
  const tg = S.pp?.target
  if (S.sheet === 'swap') {
    const d = byId(S.id), out = S.swapOut
    for (const a of d.approvers) { if (a.p === out) Object.assign(a, { p: v, st: 'pending', via: null, emailed: '0d', reason: undefined }); if (a.group) a.items.forEach((x) => { if (x.p === out) Object.assign(x, { p: v, st: 'pending', via: null, reason: undefined }) }) }
    if (!counts(d).no && d.status === 'attention') { d.status = 'pending'; delete d.att }
    log(d, 'ev.participant_removed', { actor: ME, subject: out }); log(d, 'ev.participant_added', { actor: ME, subject: v })
    return closeSheet(t('x.swapped', { name: pn(v) }))
  }
  if (tg === 'contact') { S.F.contact = v; return closeSheet() }
  if (tg === 'member') { grp(S.grp).members.push(v); if (OUTLOOK[v]) P[v] = [...OUTLOOK[v], 'directory', null]; return closeSheet() }
  if (!P[v] && !v.startsWith('g:')) { if (OUTLOOK[v]) P[v] = [...OUTLOOK[v], 'directory', null]; else P[v] = [v.split('@')[0], v.split('@')[0], v, 'directory', null] }
  const F = S.F; if (!F[tg].includes(v)) F[tg].push(v)
  const other = tg === 'approvers' ? 'informed' : 'approvers'
  if (tg === 'approvers') F.informed = F.informed.filter((x) => x !== v)
  S.sheet = null; S.pp = null; render(); toast(t('x.added', { name: entLabel(v), list: t('form.' + tg) }))
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('button,a,[data-close],[data-day]')
  if (!el) { if (S.menu || S.combo != null) { S.menu = null; S.combo = null; render() } return }
  const ds = el.dataset
  if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault()
  if (S.combo != null && !el.closest('.combo')) { S.combo = null }
  if ('close' in ds) { S.sheet = null; S.sheetP = null; S.pp = null; render(); return }
  if ('undo' in ds) { toast.undo?.(); toast.undo = null; document.getElementById('toast')?.classList.remove('on'); render(); return }
  if (ds.go) { if (ds.go === 'home') S.grp = null; return go(ds.go) }
  if (ds.open) { S.id = ds.open; return go('detail') }
  if (ds.tab) { S.tab = ds.tab; S.q = ''; render(); return }
  if (ds.stat) { S.q = ''; S.tab = ds.stat === 'started' ? 'started' : 'upcoming'; render(); document.querySelector('.list')?.scrollIntoView({ behavior: 'smooth' }); return }
  if (ds.role) { S.role = ds.role; S.menu = null; render(); return }
  if (ds.plang || ds.setlang) { S.lang = ds.plang || ds.setlang; S.wk = null; render(); return }
  if (ds.ptheme) { S.theme = ds.ptheme; render(); return }
  if (ds.cal) { S.cal = ds.cal; render(); return }
  if (ds.calnav !== undefined) {
    const n = Number(ds.calnav)
    if (S.cal === 'month') S.calM = n === 0 ? 11 : S.calM + n
    else { const ws = S.wk || weekStartOf(NOW); S.wk = n === 0 ? null : new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + 7 * n) }
    if (n === 0) S.calDay = new Date(NOW)
    render(); return
  }
  if (ds.day && !e.target.closest('.ev')) { const y = 2026 + Math.floor(S.calM / 12), mm = ((S.calM % 12) + 12) % 12; S.calDay = new Date(y, mm, +ds.day); render(); if (innerWidth < 700) document.querySelector('.daylist')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return }
  if (ds.login) { S.login = ds.login; S.loginStep = 1; S.loginErr = ''; render(); return }
  if (ds.set) { S.set = ds.set; S.remAdd = false; render(); return }
  if (ds.grp !== undefined) { S.grp = ds.grp || null; render(true); window.scrollTo({ top: 0 }); return }
  if (ds.ap) { S.ap = ds.ap; S.apReason = false; render(true); return }
  if (ds.hdecide) { const d = byId(ds.id); const undo = setMyAnswer(d, ds.hdecide); S.homeDone[d.id] = ds.hdecide; render(); toast(t(ds.hdecide === 'approved' ? 'act.approved' : 'act.declined')); if (ds.hdecide === 'rejected') document.querySelector(`[data-form=hreason][data-id=${d.id}] input`)?.focus(); return }
  if (ds.hundo) { const d = byId(ds.hundo); setMyAnswer(d, 'pending'); d.act.pop(); if (d.att === 'declined' && !counts(d).no) { d.status = 'pending'; delete d.att } delete S.homeDone[d.id]; render(); return }
  if (ds.decide) { const d = byId(S.id); S.decideStep = null; setMyAnswer(d, ds.decide); render(); toast(t(ds.decide === 'approved' ? 'act.approved' : 'act.declined')); if (ds.decide === 'rejected') document.querySelector('[data-form=reason] input')?.focus(); return }
  if (ds.sheet) { S.sheet = ds.sheet; S.sheetP = ds.p || null; S.menu = null; render(); setTimeout(() => document.querySelector('.sheet input:not([type=hidden]),.sheet select,.sheet button')?.focus(), 30); return }
  if (ds.pp) { S.pp = { target: ds.pp }; S.sheet = ds.pp === 'swap' ? 'swap' : 'pp'; render(); setTimeout(() => document.getElementById('ppq')?.focus(), 30); return }
  if (ds.ppick) return pick(ds.ppick)
  if (ds.linkg) { GROUPS.push({ id: 'o' + GROUPS.length, n: [ds.linkg, ds.linkg], members: ['ron', 'shira', 'omer'].filter((x) => (P[x] ||= [...OUTLOOK[x], 'directory', null])), outlook: OGROUPS.find((g) => g[0] === ds.linkg)[1], synced: NOW }); return closeSheet(t('grp.syncComplete')) }
  if (ds.rmmember) { const g = grp(S.grp); g.members = g.members.filter((x) => x !== ds.rmmember); render(); return }
  if (ds.segpick) { el.parentElement.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); el.classList.add('on'); return }
  if (ds.rec) {
    const d = byId(S.id), who = ds.p || document.getElementById('recwho')?.value
    const how = document.querySelector('#rechow .on')?.dataset.segpick || 'phone'
    const a = flatApprovers(d).find((x) => x.p === who); Object.assign(a, { st: ds.rec, via: 'manual', by: ME, how })
    log(d, 'ev.recorded', { actor: ME, subject: who, answer: ds.rec === 'approved' ? 'pstate.approved' : 'pstate.rejected' }, ['ev.recorded_how', { how: 'how.' + how }])
    if (ds.rec === 'rejected' && d.status === 'pending') { d.status = 'attention'; d.att = 'declined' }
    if (ds.rec === 'approved' && counts(d).ok === counts(d).of && d.status === 'pending') d.status = 'approved'
    return closeSheet(t('x.recorded'))
  }
  // form
  if (ds.nudge) { const [k, m] = ds.nudge.split(','); const F = S.F; const len = F.end - F.start; F[k] = new Date(+F[k] + m * 6e4); if (k === 'start' && len > 0) F.end = new Date(+F.start + len); render(); return }
  if (ds.len) { const F = S.F; if (ds.len === 'night') { F.start = new Date(F.start.getFullYear(), F.start.getMonth(), F.start.getDate(), 22); F.end = new Date(+F.start + 8 * 36e5) } else F.end = new Date(+F.start + ds.len * 6e4); render(); return }
  if (ds.rb !== undefined) { S.F.rollback = +ds.rb; render(); return }
  if (ds.rmtag) { S.F.tags = S.F.tags.filter((x) => x !== ds.rmtag); render(); return }
  if (ds.rm) { S.F[ds.rm] = S.F[ds.rm].filter((x) => x !== ds.v); render(); return }
  if (ds.add) { const F = S.F; F[ds.add].push(ds.v); render(); toast(t('x.added', { name: entLabel(ds.v), list: t('form.' + ds.add) })); return }
  if (ds.combo !== undefined) { const i = +ds.combo; S.combo = S.combo === i ? null : i; render(); document.getElementById('comboq')?.focus(); return }
  if (ds.pickSys !== undefined) { S.F.systems[S.combo].s = +ds.pickSys; S.combo = null; render(); return }
  if (ds.newSys) { SYSTEMS.push([ds.newSys, ds.newSys]); S.F.systems[S.combo].s = SYSTEMS.length - 1; S.combo = null; render(); return }
  if (ds.sev) { const [i, j] = ds.sev.split(',').map(Number); S.F.systems[i].sev = j; render(); return }
  if (ds.rmsys !== undefined) { S.F.systems.splice(+ds.rmsys, 1); S.combo = null; render(); return }
  // settings
  if (ds.rmrem !== undefined) { S.rem.splice(+ds.rmrem, 1); render(); return }
  if ('rmli' in ds) { el.closest('li').remove(); return }
  if (ds.sevmv) { const [i, dir] = ds.sevmv.split(',').map(Number); const j = i + dir; [SEV[i], SEV[j]] = [SEV[j], SEV[i]]; render(); return }
  if (ds.sevdel) { const i = +ds.sevdel; if (SEV[i].used) { document.getElementById('sevmsg').textContent = t('set.sevInUse') } else { SEV.splice(i, 1); render() } return }
  const d = byId(S.id)
  switch (ds.act) {
    case 'acct': case 'more': S.menu = S.menu === ds.act ? null : ds.act; render(); return
    case 'theme': S.theme = S.theme === 'dark' ? 'light' : 'dark'; S.menu = null; render(); return
    case 'lang': S.lang = he() ? 'en' : 'he'; S.menu = null; render(); return
    case 'plan': S.formMode = 'new'; S.F = null; return go('form')
    case 'edit': S.formMode = 'edit'; S.F = null; return go('form')
    case 'duplicate': S.formMode = 'copy'; S.F = null; return go('form')
    case 'formback': { const back = S.formMode === 'new' ? 'home' : 'detail'; S.F = null; return go(back) }
    case 'clearq': S.q = ''; render(); return
    case 'clearf': S.sys = ''; S.tag = ''; render(); return
    case 'proto': S.protoOpen = !S.protoOpen; render(); return
    case 'reset': location.reload(); return
    case 'signin': S.loginErr = ''; return go('home')
    case 'sendcode': S.loginStep = 2; render(); return
    case 'codeback': S.loginStep = 1; render(); return
    case 'loginerr': S.screen = 'login'; S.loginErr = S.login === 'code' ? t('login.codeFailed') : t('login.failed'); render(); return
    case 'publish': d.status = 'pending'; flatApprovers(d).forEach((a) => (a.emailed = '0d')); log(d, 'ev.published', { actor: ME }); render(); toast(t('form.created')); return
    case 'remind': { const n = counts(d).wait; log(d, 'ev.reminded', { actor: ME }); render(); toast(tn('act.remindSent', n)); return }
    case 'again': S.menu = null; render(); toast(tn('act.remindSent', flatApprovers(d).length + d.informed.length)); return
    case 'goahead': { const prev = [d.status, d.att]; d.status = 'approved'; d.overridden = true; log(d, 'ev.override', { actor: ME }); render(); toast(t('x.goingAhead'), () => { [d.status, d.att] = prev; d.overridden = false; d.act.pop() }); return }
    case 'changeanswer': S.decideStep = 'change'; render(); return
    case 'keepanswer': S.decideStep = null; render(); return
    case 'doreschedule': { const v = document.getElementById('rsdate').value; const ns = new Date(v); const len = lenOf(d); d.start = ns; d.end = new Date(+ns + len * 6e4); d.status = 'pending'; delete d.att; d.overridden = false
      flatApprovers(d).forEach((a) => { a.st = 'pending'; a.via = null; a.emailed = '0d'; delete a.reason }); log(d, 'ev.rescheduled', { actor: ME, when: `${dayLabel(ns)} ${hm(ns)}` }); return closeSheet(t('x.rescheduled')) }
    case 'dopostpone': d.status = 'postponed'; d.len = lenOf(d); d.start = null; d.end = null; delete d.att; log(d, 'ev.postponed', { actor: ME }); return closeSheet(t('x.postponed'))
    case 'docancel': { const r = document.getElementById('cxreason').value.trim(); if (!r) { document.getElementById('cxerr').textContent = t('x.reasonNeeded'); document.getElementById('cxreason').focus(); return } d.status = 'cancelled'; delete d.att; d.cancelReason = [r, r]; d.by = ME; log(d, 'ev.cancelled', { actor: ME }); return closeSheet(t('x.cancelled')) }
    case 'dodelete': { DT.splice(DT.indexOf(d), 1); S.sheet = null; go('home'); toast(t('x.deleted')); return }
    case 'saveform': {
      const F = S.F; F.tried = true; const E = formErrors(F)
      if (Object.keys(E).length) { render(); document.querySelector('.bad')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => document.querySelector('.bad input')?.focus({ preventScroll: true }), 300); return }
      saveForm(S.formMode === 'edit' ? 'edit' : 'pending'); return
    }
    case 'draftform': { const F = S.F; if (!F.name.trim()) { F.tried = true; render(); document.querySelector('[data-f=name]')?.focus(); return } saveForm('draft'); return }
    case 'addsys': S.F.systems.push({ s: null, sev: 1, note: '' }); S.combo = S.F.systems.length - 1; render(); document.getElementById('comboq')?.focus(); return
    case 'saved': toast(t('common.saved')); return
    case 'savepw': { const a = document.getElementById('pw1').value, b = document.getElementById('pw2').value, er = document.getElementById('pwerr'); er.textContent = a.length < 8 ? t('set.pwShort') : a !== b ? t('set.pwMismatch') : ''; if (!er.textContent) { toast(t('set.pwSaved')) } return }
    case 'remadd': S.remAdd = true; rerenderKeep('#remn'); return
    case 'remcancel': S.remAdd = false; render(); return
    case 'remok': { const n = +document.getElementById('remn').value, u = document.getElementById('remu').value; if (n > 0) { S.rem.push({ n, u }); S.rem.sort((a, b) => b.n * { min: 1, hour: 60, day: 1440 }[b.u] - a.n * { min: 1, hour: 60, day: 1440 }[a.u]) } S.remAdd = false; render(); return }
    case 'remdef': S.rem = DEF_REM.map((x) => ({ ...x })); render(); return
    case 'sync': toast(t('grp.syncComplete')); return
    case 'newgrp': { const v = document.getElementById('ngname').value.trim(); if (!v) { document.getElementById('ngerr').textContent = t('form.needName'); return } const id = 'n' + GROUPS.length; GROUPS.push({ id, n: [v, v], members: [], outlook: null }); S.grp = id; return closeSheet(t('common.saved')) }
    case 'dodelgrp': GROUPS.splice(GROUPS.findIndex((g) => g.id === S.grp), 1); S.grp = null; return closeSheet(t('x.deleted'))
    case 'smtp': { const r = document.getElementById('smtpres'); r.textContent = t('set.smtp.pending'); setTimeout(() => { r.textContent = t('set.smtp.sent') }, 900); return }
    case 'sevadd': SEV.push({ en: '', he: '', c: '#888888', used: false }); render(); return
  }
})
function saveForm(status) {
  const F = S.F
  const sys = F.systems.filter((s) => s.s != null).map((s) => ({ s: s.s, sev: s.sev, note: [s.note, s.note] }))
  const approvers = F.approvers.map((x) => x.startsWith('g:') ? { group: x.slice(2), items: grp(x.slice(2)).members.map((p) => A(p, 'pending', null, { emailed: status === 'draft' ? null : '0d' })) } : A(x, 'pending', null, { emailed: status === 'draft' ? null : '0d', never: isNew(x) }))
  const informed = F.informed.map((x) => (x.startsWith('g:') ? { group: x.slice(2) } : x))
  if (S.formMode === 'edit') {
    const d = byId(S.id); const moved = +d.start !== +F.start
    Object.assign(d, { n: [F.name, F.name], start: F.start, end: F.end, purpose: [F.purpose, F.purpose], meaning: [F.meaning, F.meaning], contact: F.contact, rollback: F.rollback, tags: F.tags, systems: sys, informed })
    log(d, moved ? 'ev.editedTime' : 'ev.edited', { actor: ME, when: `${dayLabel(F.start)} ${hm(F.start)}` }); S.F = null; go('detail'); toast(t('common.saved')); return
  }
  const id = 'n' + Date.now()
  DT.push({ id, status, n: [F.name, F.name], start: F.start, end: F.end, by: ME, contact: F.contact, rollback: F.rollback, tags: F.tags, purpose: [F.purpose, F.purpose], meaning: [F.meaning, F.meaning], systems: sys, approvers, informed, act: [[status === 'draft' ? 'ev.drafted' : 'ev.created', { actor: ME }, new Date()]] })
  S.F = null; S.id = id; go('detail'); toast(t(status === 'draft' ? 'form.drafted' : 'form.created'))
}
document.addEventListener('input', (e) => {
  const el = e.target, ds = el.dataset
  if (el.id === 'q') { S.q = el.value; const r = document.getElementById('rows'); rerenderKeep('#q'); return }
  if (el.id === 'uq') { const q = el.value.toLowerCase(); document.querySelectorAll('.tr[data-uname]').forEach((r) => (r.hidden = !r.dataset.uname.includes(q))); return }
  if (el.id === 'ppq') { document.getElementById('pplist').innerHTML = ppResults(el.value); return }
  if (el.id === 'lnq') { document.getElementById('lnlist').innerHTML = linkResults(el.value); return }
  if (el.id === 'comboq') { document.getElementById('combolist').innerHTML = comboList(el.value); return }
  if (ds.f) { S.F[ds.f] = el.value; if (S.F.tried && ds.f === 'name') { const ok = !!el.value.trim(); el.closest('.f').classList.toggle('bad', !ok); const fe = el.closest('.f').querySelector('.ferr'); if (fe) fe.hidden = ok } return }
  if (ds.sysnote !== undefined) { S.F.systems[+ds.sysnote].note = el.value; return }
  if ('rbc' in ds) { S.F.rollback = Math.max(0, +el.value || 0); return }
  if (ds.sevc) { SEV[+ds.sevc].c = el.value; el.parentElement.style.setProperty('--c', el.value) }
})
document.addEventListener('change', (e) => {
  const el = e.target, id = el.id, ds = el.dataset
  if (id === 'fsys') { S.sys = el.value; render() }
  if (id === 'ftag') { S.tag = el.value; render() }
  if (ds.dd || ds.tm) {
    const F = S.F, k = ds.dd || ds.tm, len = F.end - F.start, cur = F[k]
    let v = null
    if (ds.dd) { const [y, m, d] = el.value.split('-').map(Number); if (y) v = new Date(y, m - 1, d, cur.getHours(), cur.getMinutes()) }
    else { const mt = el.value.trim().match(/^(\d{1,2})[:.]?(\d{2})$/); if (mt && +mt[1] < 24 && +mt[2] < 60) v = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate(), +mt[1], +mt[2]) }
    if (v) { F[k] = v; if (k === 'start' && len > 0) F.end = new Date(+v + len) }
    render(); return
  }
  if (ds.dt) { const v = new Date(el.value); if (!isNaN(v)) { const F = S.F, len = F.end - F.start; F[ds.dt] = v; if (ds.dt === 'start' && len > 0) F.end = new Date(+v + len) } render() }
  if ('rbc' in ds) render()
  if ('tagin' in ds) { const v = el.value.trim().toLowerCase(); if (v && !S.F.tags.includes(v)) S.F.tags.push(v); rerenderKeep('[data-tagin]') }
  if ('urole' in ds) toast(t('common.saved'))
  if (id === 'pscreen') { const v = el.value; if (['form', 'groups', 'users'].includes(v)) S.role = 'admin'; if (v === 'form') { S.formMode = 'new'; S.F = null } go(v) }
  if (id === 'pdt') { S.id = el.value; if (S.screen !== 'home' && S.screen !== 'calendar') go('detail'); else render() }
  if (id === 'pfont') { S.font = el.value; render() }
  if (id === 'papcase') { S.apCase = el.value; S.ap = 'ask'; S.apReason = false; render(true) }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (S.sheet || S.menu || S.combo != null)) { S.sheet = null; S.menu = null; S.combo = null; S.pp = null; render() }
  if (e.key === 'Enter' && e.target.dataset && 'tagin' in e.target.dataset) { e.preventDefault(); e.target.dispatchEvent(new Event('change', { bubbles: true })) }
  if (e.key === 'Enter' && e.target.id === 'comboq') { e.preventDefault(); document.querySelector('#combolist button')?.click() }
  if (e.key === 'Enter' && e.target.id === 'ppq') { e.preventDefault(); document.querySelector('#pplist button')?.click() }
})
document.addEventListener('submit', (e) => {
  e.preventDefault(); const f = e.target.dataset.form
  if (f === 'comment') { const v = e.target.querySelector('input').value.trim(); if (v) { byId(S.id).act.push(['ev.comment', { actor: ME }, NOW, [v, v]]); render() } }
  if (f === 'reason' || f === 'hreason') { const d = byId(e.target.dataset.id || S.id); const v = e.target.querySelector('input').value.trim(); if (v) { myApproval(d).reason = [v, v]; log(d, 'ev.decline_reason', { subject: ME }, [v, v]) } if (f === 'hreason') e.target.outerHTML = `<p class="hint">${t('ap.reasonSaved')}</p>`; else render(); toast(t('ap.reasonSaved')) }
  if (f === 'apreason') { S.apReason = true; render() }
})
const qs = new URLSearchParams(location.search)
for (const k of ['screen', 'role', 'lang', 'theme', 'id', 'cal', 'ap', 'apCase', 'set', 'sheet', 'grp', 'formMode', 'login', 'font', 'q', 'tab']) if (qs.get(k)) S[k] = qs.get(k)
if (qs.get('loginStep')) S.loginStep = 2
if (qs.get('calM')) S.calM = +qs.get('calM')
if (S.sheet === 'pp') S.pp = { target: 'approvers' }
render()

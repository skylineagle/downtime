/* Shared prototype engine for Downtime v3 mocks. MSG + V are injected by build. */
const S = {
  screen: 'home', role: 'admin', lang: 'en', theme: V.theme, id: 'd1', tab: 'upcoming', q: '', sys: '', tag: '',
  cal: 'month', calMonth: 11, sheet: null, login: 'ad', loginStep: 1, loginErr: '', ap: 'ask', apCase: 'approver',
  apReason: false, set: 'password', grp: null, formMode: 'new', menu: null, decided: {}, toast: '', filters: false,
}
const ROOT = document.getElementById('app')
const NOW = new Date(2026, 11, 17, 9, 40)
const D = (m, d, h, mi = 0) => new Date(2026, m, d, h, mi)

/* ---------------- i18n ---------------- */
function t(k, v = {}) {
  let s = (MSG[S.lang] && MSG[S.lang][k]) ?? MSG.en[k] ?? k
  return s.replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''))
}
const tn = (b, n, v = {}) => t(b + (n === 1 ? '_one' : '_other'), { n, ...v })
const L = (p) => (Array.isArray(p) ? p[S.lang === 'he' ? 1 : 0] : p)
const loc = () => (S.lang === 'he' ? 'he-IL' : 'en-GB')
const fd = (d, o) => d.toLocaleDateString(loc(), o)
const hm = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const dayLabel = (d) => {
  const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(NOW).setHours(0, 0, 0, 0)) / 864e5)
  if (diff === 0) return S.lang === 'he' ? 'היום' : 'Today'
  if (diff === 1) return S.lang === 'he' ? 'מחר' : 'Tomorrow'
  if (diff === -1) return S.lang === 'he' ? 'אתמול' : 'Yesterday'
  return fd(d, { weekday: 'short', day: 'numeric', month: 'short' })
}
function dur(min) {
  const h = Math.floor(min / 60), m = min % 60
  if (min >= 1440 && min % 1440 === 0) return t('dur.d', { n: min / 1440 })
  if (!h) return t('dur.m', { n: m })
  return m ? t('dur.hm', { h, m }) : t('dur.h', { n: h })
}
function rel(d) {
  const ms = d - NOW, past = ms < 0, a = Math.abs(ms) / 6e4
  let n, u
  if (a < 60) { n = Math.round(a); u = S.lang === 'he' ? 'דקות' : (n === 1 ? 'minute' : 'minutes') }
  else if (a < 1440) { n = Math.round(a / 60); u = S.lang === 'he' ? (n === 1 ? 'שעה' : 'שעות') : (n === 1 ? 'hour' : 'hours') }
  else { n = Math.round(a / 1440); u = S.lang === 'he' ? (n === 1 ? 'יום' : 'ימים') : (n === 1 ? 'day' : 'days') }
  if (S.lang === 'he') return past ? `לפני ${n} ${u}` : `בעוד ${n} ${u}`
  return past ? `${n} ${u} ago` : `in ${n} ${u}`
}
const range = (d) => d.start
  ? `${dayLabel(d.start)} · <bdi dir="ltr">${hm(d.start)}–${hm(d.end)}</bdi>`
  : t('common.tbd')

/* ---------------- data ---------------- */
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
const ROLES = { noa: 'admin', dana: 'admin', avi: 'user', yossi: 'user', maya: 'viewer', eli: 'user', rina: 'user', tom: 'user' }
const ME = 'noa'
const pn = (id) => L(P[id])
const first = (id) => pn(id).split(' ')[0]
const GROUPS = [
  { id: 'dba', n: ['DBA team', 'צוות DBA'], members: ['avi', 'eli', 'rina'], outlook: null },
  { id: 'net', n: ['Network ops', 'תפעול רשת'], members: ['yossi', 'tom', 'avi', 'noa'], outlook: 'netops@corp.local', synced: D(11, 17, 9, 0) },
  { id: 'help', n: ['Helpdesk', 'מוקד תמיכה'], members: ['maya', 'rina'], outlook: null },
]
let SEV = [
  { en: 'Critical', he: 'קריטי', c: '#b23a3a', used: true },
  { en: 'High', he: 'גבוה', c: '#c76a2b', used: true },
  { en: 'Medium', he: 'בינוני', c: '#b8952e', used: true },
  { en: 'Low', he: 'נמוך', c: '#6f8a5a', used: false },
]
const sevName = (i) => (S.lang === 'he' ? SEV[i].he : SEV[i].en)
const SYSTEMS = [['Core DB cluster', 'אשכול מסד נתונים ראשי'], ['Billing API', 'API חיובים'], ['Mail relay', 'שרת דואר יוצא'], ['VPN', 'VPN'], ['Office Wi-Fi', 'Wi‑Fi משרדי'], ['SAN storage', 'אחסון SAN'], ['HR portal', 'פורטל משאבי אנוש'], ['Print server', 'שרת הדפסות'], ['Backup', 'גיבוי'], ['Intranet search', 'חיפוש באינטראנט']]
const TAGS = ['patching', 'network', 'db', 'vendor', 'security']

const A = (p, st, via, extra = {}) => ({ p, st, via, emailed: extra.emailed || '2d', ...extra })
const DT = [
  { id: 'd1', status: 'pending', n: ['Core DB cluster patching', 'עדכון אשכול מסד הנתונים הראשי'], start: D(11, 19, 22), end: D(11, 20, 2), by: 'dana', contact: 'avi', rollback: 45, tags: ['patching', 'db'],
    purpose: ['Apply the December security patches to all four database nodes, one at a time, and restart the cluster manager.', 'התקנת עדכוני האבטחה של דצמבר על ארבעת שרתי מסד הנתונים, אחד אחרי השני, והפעלה מחדש של מנהל האשכול.'],
    meaning: ['Billing and the customer portal will be read-only. Logins keep working. Nightly reports start an hour late.', 'החיובים ופורטל הלקוחות יהיו לקריאה בלבד. ההתחברות ממשיכה לעבוד. הדוחות הליליים יתחילו באיחור של שעה.'],
    systems: [{ s: 0, sev: 0, note: ['failover to secondary', 'מעבר לשרת המשני'] }, { s: 1, sev: 1, note: ['read-only', 'קריאה בלבד'], overlap: 'd4' }],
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
    systems: [{ s: 3, sev: 1, note: ['' , ''] }],
    approvers: [A('yossi', 'approved', 'email'), A('tom', 'pending', null, { never: true, emailed: '4d' }), A('rina', 'pending', null)],
    informed: [{ group: 'net' }],
    act: [['ev.created', { actor: 'dana' }, D(11, 12, 9)], ['ev.approved', { subject: 'yossi' }, D(11, 13, 8)], ['ev.attention', {}, D(11, 17, 6)]] },
  { id: 'd4', status: 'approved', n: ['Billing API release 4.2', 'גרסת API חיובים 4.2'], start: D(11, 20, 1), end: D(11, 20, 3), by: 'noa', contact: 'noa', rollback: 20, tags: ['db'],
    purpose: ['Release 4.2 with the new invoice numbering.', 'הפצת גרסה 4.2 עם מספור החשבוניות החדש.'],
    meaning: ['Invoices can’t be created for two hours.', 'לא ניתן להפיק חשבוניות במשך שעתיים.'],
    systems: [{ s: 1, sev: 1, note: ['', ''], overlap: 'd1' }],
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
  { id: 'd7', status: 'postponed', n: ['HR portal migration', 'העברת פורטל משאבי אנוש'], start: null, end: null, by: 'dana', contact: 'rina', rollback: 120, tags: ['vendor'],
    purpose: ['Move the HR portal to the new hosting.', 'העברת פורטל משאבי האנוש לאירוח החדש.'], meaning: ['Payslips are unavailable for one evening.', 'תלושי שכר לא יהיו זמינים לערב אחד.'],
    systems: [{ s: 6, sev: 2, note: ['', ''] }], approvers: [A('rina', 'pending', null), A('avi', 'pending', null)], informed: [],
    act: [['ev.created', { actor: 'dana' }, D(11, 2, 9)], ['ev.postponed', { actor: 'dana' }, D(11, 9, 14)]] },
  { id: 'd8', status: 'cancelled', n: ['Print server decommission', 'השבתת שרת ההדפסות'], start: D(11, 18, 18), end: D(11, 18, 19), by: 'noa', contact: 'maya', rollback: 0, tags: [],
    purpose: ['Retire the old print server.', 'הוצאת שרת ההדפסות הישן משימוש.'], meaning: ['Floor 1 printers move to the new queue.', 'מדפסות קומה 1 יעברו לתור החדש.'],
    systems: [{ s: 7, sev: 3, note: ['', ''] }], approvers: [A('maya', 'approved', 'email')], informed: [],
    act: [['ev.created', { actor: 'noa' }, D(11, 5, 9)], ['ev.cancelled', { actor: 'noa' }, D(11, 16, 10)]] },
  { id: 'd9', status: 'draft', n: ['Backup window change', 'שינוי חלון הגיבוי'], start: D(0 + 12, 5, 21), end: D(12, 5, 23), by: 'noa', contact: 'eli', rollback: 0, tags: [],
    purpose: ['Move nightly backups an hour earlier.', 'הקדמת הגיבויים הליליים בשעה.'], meaning: ['Nothing visible to users.', 'אין השפעה גלויה למשתמשים.'],
    systems: [{ s: 8, sev: 3, note: ['', ''] }], approvers: [A('eli', 'pending', null, { emailed: null })], informed: [], act: [['ev.drafted', { actor: 'noa' }, D(11, 17, 9, 12)]] },
  { id: 'd10', status: 'pending', n: ['Intranet search reindex', 'בנייה מחדש של אינדקס החיפוש באינטראנט'], start: D(11, 28, 6), end: D(11, 28, 7, 30), by: 'dana', contact: 'dana', rollback: 0, tags: [],
    purpose: ['Rebuild the search index after the schema change.', 'בנייה מחדש של האינדקס אחרי שינוי הסכמה.'], meaning: ['New pages won’t show in search until it finishes.', 'דפים חדשים לא יופיעו בחיפוש עד הסיום.'],
    systems: [{ s: 9, sev: 3, note: ['', ''] }], approvers: [A('eli', 'approved', 'app'), A('avi', 'pending', null)], informed: ['noa'],
    act: [['ev.created', { actor: 'dana' }, D(11, 16, 12)], ['ev.approved', { subject: 'eli' }, D(11, 16, 15)]] },
]
DT.find((d) => d.id === 'd9').start = D(12, 5, 21); DT.find((d) => d.id === 'd9').end = D(12, 5, 23)
DT.find((d) => d.id === 'd8').cancelReason = ['Replaced by the new print service rollout', 'הוחלף בפריסת שירות ההדפסה החדש']
const byId = (id) => DT.find((d) => d.id === id)
const flatApprovers = (d) => d.approvers.flatMap((a) => (a.group ? a.items : [a]))
const counts = (d) => { const f = flatApprovers(d); return { ok: f.filter((a) => a.st === 'approved').length, of: f.length, no: f.filter((a) => a.st === 'rejected').length } }
const myApproval = (d) => flatApprovers(d).find((a) => a.p === ME)
const involved = (d) => d.by === ME || flatApprovers(d).some((a) => a.p === ME) || d.informed.some((x) => x === ME || (x.group && GROUPS.find((g) => g.id === x.group).members.includes(ME)))
const visible = () => DT.filter((d) => (S.role === 'user' ? involved(d) && d.status !== 'draft' : S.role === 'viewer' ? d.status !== 'draft' : true))
const admin = () => S.role === 'admin'
const statusLabel = (d) => (d.status === 'attention' ? `${t('status.attention')} · ${t(d.att === 'declined' ? 'attention.declined' : 'attention.unapproved')}` : t('status.' + d.status))
const waitingMe = () => visible().filter((d) => ['pending', 'attention'].includes(d.status) && myApproval(d)?.st === 'pending' && S.role !== 'viewer')

/* ---------------- helpers ---------------- */
const esc = (s) => String(s)
const go = (screen, extra = {}) => { Object.assign(S, { screen, menu: null, sheet: null }, extra); render(true); if (!extra.keepScroll) window.scrollTo({ top: 0 }) }
const dot = (d) => `<i class="sdot s-${d.status}" aria-hidden="true"></i>`
const sevDot = (i) => `<i class="sev" style="--c:${SEV[i].c}" aria-hidden="true"></i>`
function toast(msg) { S.toast = msg; const el = document.getElementById('toast'); if (el) { el.textContent = msg; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600) } }

/* ---------------- shell ---------------- */
function navItems() {
  return [['home', 'nav.downtimes'], ['calendar', 'nav.calendar'], ...(admin() ? [['groups', 'nav.groups'], ['users', 'nav.users']] : [])]
}
function accountMenu() {
  return `<div class="menu ${S.menu === 'acct' ? 'open' : ''}" role="menu">
    <div class="menu-h">${pn(ME)}<small>${P[ME][2]}</small></div>
    <button role="menuitem" data-go="settings">${t('nav.settings')}</button>
    <button role="menuitem" data-act="theme">${t('nav.theme')}</button>
    <button role="menuitem" data-act="lang">${S.lang === 'he' ? 'English' : 'עברית'}</button>
    <button role="menuitem" data-go="login">${t('nav.logout')}</button></div>`
}
function shell(inner) {
  const nav = navItems().map(([s, k]) => `<a href="#" class="nav ${S.screen === s || (s === 'home' && S.screen === 'detail') ? 'on' : ''}" data-go="${s}">${t(k)}</a>`).join('')
  const plan = admin() ? `<button class="btn primary plan" data-act="plan"><span class="plus" aria-hidden="true">+</span><span class="pl">${t('nav.plan')}</span></button>` : ''
  const badge = S.role === 'viewer' ? `<span class="badge">${t('role.viewerBadge')}</span>` : ''
  const avatar = `<div class="acct"><button class="avatar" data-act="acct" aria-haspopup="menu" aria-label="${t('nav.settings')}">${initials(ME)}</button>${accountMenu()}</div>`
  return V.shell({ nav, plan, badge, avatar, inner })
}
const initials = (id) => pn(id).split(' ').map((w) => w[0]).join('').slice(0, 2)

/* ---------------- screens ---------------- */
function greeting() { const h = NOW.getHours(); return t(h < 12 ? 'dash.morning' : h < 18 ? 'dash.afternoon' : 'dash.evening', { name: first(ME) }) }

function rowHTML(d, opts = {}) {
  const c = counts(d)
  const meta = []
  if (c.of && !['draft', 'cancelled'].includes(d.status)) meta.push(t('dash.approvedCount', { ok: c.ok, of: c.of }))
  if (c.no) meta.push(`<span class="neg">${t('dash.declinedCount', { n: c.no })}</span>`)
  const relTxt = d.status === 'started' ? t('dash.endsRel', { rel: rel(d.end) }) : d.start && d.start > NOW && !['cancelled'].includes(d.status) ? t('dash.startsRel', { rel: rel(d.start) }) : ''
  const sel = V.split && S.id === d.id && S.screen === 'home' ? ' sel' : ''
  return `<li><a href="#" class="row st-${d.status}${sel}" data-open="${d.id}">
    ${dot(d)}<span class="r-main"><b class="r-name">${L(d.n)}</b>
    <span class="r-when">${range(d)}</span></span>
    <span class="r-side"><span class="r-status">${statusLabel(d)}</span><span class="r-meta">${[...meta, relTxt].filter(Boolean).join(' · ')}</span></span></a></li>`
}

function listFiltered() {
  let l = visible()
  const tb = S.tab
  if (tb === 'upcoming') l = l.filter((d) => ['pending', 'approved', 'attention', 'postponed'].includes(d.status))
  if (tb === 'started') l = l.filter((d) => d.status === 'started')
  if (tb === 'past') l = l.filter((d) => ['finished', 'cancelled'].includes(d.status))
  if (tb === 'drafts') l = l.filter((d) => d.status === 'draft')
  if (S.sys) l = l.filter((d) => d.systems.some((s) => String(s.s) === S.sys))
  if (S.tag) l = l.filter((d) => d.tags.includes(S.tag))
  if (S.q) { const q = S.q.toLowerCase(); l = l.filter((d) => (L(d.n) + d.systems.map((s) => L(SYSTEMS[s.s])).join(' ') + d.tags.join(' ')).toLowerCase().includes(q)) }
  return l.sort((a, b) => (a.start || 9e15) - (b.start || 9e15))
}

function needsYou() {
  const out = []
  if (admin()) {
    const att = visible().filter((d) => d.status === 'attention')
    if (att.length) out.push(`<section class="needs"><h2 class="eyebrow acc">${t('dash.attentionTitle')}</h2><ul class="cards">${att.map((d) => {
      const c = counts(d), who = flatApprovers(d).filter((a) => a.st === 'rejected').map((a) => pn(a.p)).join(', ')
      return `<li><a href="#" class="need" data-open="${d.id}"><b>${L(d.n)}</b><span>${d.att === 'declined' ? t('dash.declinedBy', { who }) : t('dash.unapprovedText', { ok: c.ok, of: c.of })}</span><span class="when">${range(d)}</span></a></li>`
    }).join('')}</ul></section>`)
  }
  const mine = waitingMe()
  if (mine.length) out.push(`<section class="needs"><h2 class="eyebrow">${t('dash.yourApproval')}</h2><ul class="cards">${mine.map((d) => `<li><a href="#" class="need mine" data-open="${d.id}"><b>${L(d.n)}</b><span>${t('dash.requestedBy', { name: pn(d.by) })}</span><span class="when">${range(d)}</span></a></li>`).join('')}</ul></section>`)
  return out.join('')
}

function listBlock() {
  const tabs = (admin() ? ['upcoming', 'started', 'past', 'drafts', 'all'] : ['upcoming', 'started', 'past', 'all'])
    .map((k) => `<button role="tab" aria-selected="${S.tab === k}" class="tab ${S.tab === k ? 'on' : ''}" data-tab="${k}">${t('dash.tab.' + k)}</button>`).join('')
  const usedSys = [...new Set(visible().flatMap((d) => d.systems.map((s) => s.s)))]
  const l = listFiltered()
  const active = (S.sys ? 1 : 0) + (S.tag ? 1 : 0)
  return `<section class="list">
    <div class="tabs" role="tablist">${tabs}</div>
    <div class="tools">
      <label class="search"><span class="sr">${t('common.search')}</span><input id="q" type="search" value="${S.q}" placeholder="${t('dash.searchPh')}"></label>
      <button class="link ftoggle ${active ? 'on' : ''}" data-act="filters" aria-expanded="${S.filters}">${S.lang === 'he' ? 'סינון' : 'Filter'}${active ? ` · ${active}` : ''}</button>
    </div>
    <div class="filters ${S.filters ? 'open' : ''}">
      <select id="fsys"><option value="">${t('dash.allSystems')}</option>${usedSys.map((s) => `<option value="${s}" ${S.sys === String(s) ? 'selected' : ''}>${L(SYSTEMS[s])}</option>`).join('')}</select>
      <select id="ftag"><option value="">${t('dash.allTags')}</option>${TAGS.map((s) => `<option ${S.tag === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    </div>
    ${l.length ? `<ol class="rows">${l.map((d) => rowHTML(d)).join('')}</ol>` : `<div class="empty"><p>${t('dash.empty')}</p>${admin() ? `<small>${t('dash.emptyHint')}</small>` : ''}</div>`}
  </section>`
}

function home() {
  const v = visible()
  const n = (s) => v.filter((d) => d.status === s).length
  const mine = waitingMe().length
  const head = `<header class="greet"><h1>${greeting()}</h1>
    <p class="summary">${t('dash.summary', { started: n('started'), attention: n('attention'), pending: n('pending') })}</p>
    <p class="mine ${mine ? 'acc' : ''}">${mine ? tn('dash.mySummary', mine) : t('dash.myNone')}</p></header>`
  if (V.split) {
    if (!visible().find((d) => d.id === S.id)) S.id = (waitingMe()[0] || listFiltered()[0] || {}).id
    return `<div class="split"><div class="pane-a">${head}${needsYou()}${listBlock()}</div><div class="pane-b" aria-live="polite">${S.id ? detailBody(byId(S.id), true) : ''}</div></div>`
  }
  return `<div class="page home">${head}${needsYou()}${listBlock()}</div>`
}

/* ---- detail ---- */
function personRow(a) {
  const stK = { pending: 'pstate.pending', approved: 'pstate.approved', rejected: 'pstate.rejected' }[a.st]
  const via = a.st !== 'pending' ? (a.via === 'manual' ? t('pvia.manual', { name: pn(a.by) }) + (a.how ? ` · ${t('how.' + a.how)}` : '') : t('pvia.' + a.via)) : (a.emailed ? t('p.emailed', { rel: rel(new Date(NOW - parseInt(a.emailed) * 864e5)) }) : '')
  const extra = [via, a.never ? `<span class="warn">${t('p.neverSignedIn')}</span>` : ''].filter(Boolean).join(' · ')
  const rec = admin() && a.st === 'pending' ? `<button class="link sm" data-sheet="record" data-p="${a.p}">${t('act.record')}</button>` : ''
  return `<li class="person"><span class="av">${initials(a.p)}</span><span class="pm"><b>${pn(a.p)}${a.p === ME ? ` <small>(${t('common.you')})</small>` : ''}</b><small>${extra}</small>${a.reason ? `<q>${L(a.reason)}</q>` : ''}</span><span class="pst ps-${a.st}">${t(stK)}</span>${rec}</li>`
}
function approvalsBlock(d) {
  if (!d.approvers.length) return `<p class="muted">${t('detail.noApprovers')}</p>`
  return `<ul class="people">${d.approvers.map((a) => a.group ? `<li class="grp"><details><summary>${t('detail.groupExpand', { group: L(GROUPS.find((g) => g.id === a.group).n), n: a.items.length })} <small>${t('detail.asOfAdded')}</small></summary><ul class="people">${a.items.map(personRow).join('')}</ul></details></li>` : personRow(a)).join('')}</ul>`
}
function informedBlock(d) {
  if (!d.informed.length) return `<p class="muted">${t('common.none')}</p>`
  return `<ul class="chips">${d.informed.map((x) => x.group ? `<li class="chip">${t('pp.group', { name: L(GROUPS.find((g) => g.id === x.group).n), n: GROUPS.find((g) => g.id === x.group).members.length })}</li>` : `<li class="chip">${pn(x)}</li>`).join('')}</ul>`
}
function activityBlock(d) {
  const items = d.act.slice().reverse().map(([k, v, at, extra]) => {
    const vv = {}; for (const [a, b] of Object.entries(v)) vv[a] = (a === 'answer' || a === 'how') ? t(b) : P[b] ? pn(b) : b
    let txt = t(k, vv); let sub = ''
    if (k === 'ev.comment') { txt = `<b>${vv.actor}</b>`; sub = L(extra) }
    else if (Array.isArray(extra) && typeof extra[1] === 'object') sub = t(extra[0], { how: t(extra[1].how) })
    else if (extra) sub = L(extra)
    return `<li><span class="a-t">${txt}${sub ? `<small>${sub}</small>` : ''}</span><time>${dayLabel(at)} <bdi dir="ltr">${hm(at)}</bdi></time></li>`
  }).join('')
  const box = S.role !== 'viewer' ? `<form class="comment" data-form="comment"><input placeholder="${t('detail.commentPh')}" aria-label="${t('detail.commentPh')}"><button class="btn">${t('detail.post')}</button></form>` : ''
  return `${box}<ol class="feed">${items}</ol>`
}
function decisionBox(d) {
  const me = myApproval(d)
  if (!me || S.role === 'viewer' || !['pending', 'attention', 'approved'].includes(d.status)) return ''
  const st = S.decided[d.id] ?? (me.st === 'pending' ? null : me.st)
  if (!st) return `<section class="decide"><h2>${t('detail.canGoAhead')}</h2><p class="muted">${t('dash.requestedBy', { name: pn(d.by) })}</p>
    <div class="btns"><button class="btn primary" data-decide="approved">${t('act.approve')}</button><button class="btn" data-decide="rejected">${t('act.decline')}</button></div></section>`
  return `<section class="decide done"><p>${t('detail.yourDecision', { answer: t(st === 'approved' ? 'pstate.approved' : 'pstate.rejected') })} <button class="link" data-decide="">${t('detail.changeAnswer')}</button></p>
    ${st === 'rejected' ? `<form class="reason" data-form="reason"><input placeholder="${t('detail.reasonPh')}" aria-label="${t('detail.reasonPh')}"><button class="btn">${t('detail.addReason')}</button></form>` : ''}</section>`
}
function attentionPanel(d) {
  if (d.status !== 'attention' || !admin()) return ''
  if (d.att === 'declined') return `<section class="attn"><h2>${t('detail.attentionDeclined')}</h2><div class="choices">
    <button class="choice" data-act="goahead"><b>${t('act.goAhead')}</b></button>
    <button class="choice" data-sheet="reschedule"><b>${t('act.reschedule')}</b></button>
    <button class="choice" data-sheet="swap"><b>${t('act.swap')}</b></button>
    <button class="choice danger" data-sheet="cancel"><b>${t('act.cancelDowntime')}</b></button></div></section>`
  return `<section class="attn"><h2>${t('detail.attentionUnapproved')}</h2><div class="choices">
    <button class="choice" data-act="goahead"><b>${t('act.startAnyway')}</b></button>
    <button class="choice" data-sheet="reschedule"><b>${t('act.reschedule')}</b></button>
    <button class="choice" data-sheet="remind"><b>${t('act.remindAll')}</b></button>
    <button class="choice danger" data-sheet="cancel"><b>${t('act.cancelDowntime')}</b></button></div></section>`
}
function adminBar(d) {
  if (!admin()) return ''
  const primary = d.status === 'draft' ? `<button class="btn primary" data-act="publish">${t('act.publish')}</button>`
    : ['pending', 'attention'].includes(d.status) ? `<button class="btn" data-act="remind">${t('act.remindAll')}</button>` : ''
  const items = [
    ['edit', 'common.edit'], ['duplicate', 'act.duplicate'],
    ...(d.status !== 'draft' && !['finished', 'cancelled'].includes(d.status) ? [['again', 'act.sendAgain'], ['record', 'act.record'], ['reschedule', 'act.reschedule'], ['postpone', 'act.postpone'], ['swap', 'act.swap']] : []),
    ...(!['finished', 'cancelled', 'draft'].includes(d.status) ? [['cancel', 'act.cancelDowntime']] : []),
    ['delete', 'act.delete'],
  ]
  return `<div class="adminbar">${primary}<button class="btn" data-act="edit">${t('common.edit')}</button>
    <div class="acct"><button class="btn ghost" data-act="more" aria-haspopup="menu">${t('act.more')} <span aria-hidden="true">⋯</span></button>
    <div class="menu ${S.menu === 'more' ? 'open' : ''}" role="menu">${items.slice(1).map(([k, l]) => `<button role="menuitem" class="${['cancel', 'delete'].includes(k) ? 'danger' : ''}" data-sheet="${k}">${t(l)}</button>`).join('')}</div></div></div>`
}
function detailBody(d, inPane) {
  if (!d) return ''
  const c = counts(d)
  const len = d.start ? dur((d.end - d.start) / 6e4) : ''
  const rbBy = d.rollback && d.end ? hm(new Date(d.end - d.rollback * 6e4)) : null
  const notes = []
  if (d.status === 'draft') notes.push(`<p class="note">${t('detail.draftNote')}</p>`)
  if (d.overridden) notes.push(`<p class="note">${t('detail.overridden')}</p>`)
  if (d.status === 'cancelled' && d.cancelReason) notes.push(`<p class="note">${t('ev.cancelled', { actor: pn(d.by) })} — ${L(d.cancelReason)}</p>`)
  const sys = d.systems.map((s) => {
    const ov = s.overlap && byId(s.overlap)
    return `<li>${sevDot(s.sev)}<span><b>${L(SYSTEMS[s.s])}</b> <small>${sevName(s.sev)}${L(s.note) ? ' · ' + L(s.note) : ''}</small>${ov ? `<em class="ovl">${t('detail.overlap', { target: L(SYSTEMS[s.s]), name: L(ov.n), when: dayLabel(ov.start) })}</em>` : ''}</span></li>`
  }).join('')
  return `<article class="detail ${inPane ? 'in-pane' : ''}">
    ${inPane ? '' : `<a href="#" class="back" data-go="home">← ${t('detail.back')}</a>`}
    <p class="d-status">${dot(d)} ${statusLabel(d)}</p>
    <h1 class="d-title">${L(d.n)}</h1>
    <p class="d-when">${d.start ? `${fd(d.start, { weekday: 'long', day: 'numeric', month: 'long' })} · <bdi dir="ltr">${hm(d.start)}–${hm(d.end)}</bdi> · ${len}` : t('common.tbd')}</p>
    <p class="d-by muted">${t('detail.plannedBy', { name: pn(d.by) })}${c.of ? ' · ' + t('dash.approvedCount', { ok: c.ok, of: c.of }) : ''}</p>
    ${adminBar(d)}
    ${notes.join('')}
    ${attentionPanel(d)}
    ${decisionBox(d)}
    <section class="prose"><h2 class="eyebrow">${t('detail.purpose')}</h2><p>${L(d.purpose)}</p>
      <h2 class="eyebrow">${t('detail.meaning')}</h2><p>${L(d.meaning)}</p></section>
    <dl class="facts">
      <div><dt>${t('detail.contact')}</dt><dd>${pn(d.contact)}</dd></div>
      <div><dt>${t('form.rollback')}</dt><dd>${d.rollback ? `${t('detail.rollback', { len: dur(d.rollback) })}${rbBy ? ` · ${t('detail.rollbackBy', { time: `<bdi dir="ltr">${rbBy}</bdi>` })}` : ''}` : t('form.rollbackNone')}</dd></div>
      ${d.tags.length ? `<div><dt>${t('form.tags')}</dt><dd>${d.tags.map((x) => `<span class="tag">${x}</span>`).join(' ')}</dd></div>` : ''}
    </dl>
    <section><h2 class="eyebrow">${t('detail.whatsAffected')}</h2><ul class="systems">${sys}</ul></section>
    <section><h2 class="eyebrow">${t('detail.approvals')} <small>${c.ok}/${c.of}</small></h2>${approvalsBlock(d)}</section>
    <details class="disc"><summary><h2 class="eyebrow">${t('detail.informed')} <small>${d.informed.length}</small></h2></summary>${informedBlock(d)}</details>
    ${d.status === 'finished' ? `<section class="handoff"><h2 class="eyebrow">${t('handoff.title')}</h2>${d.handoff ? `<p>${L(d.handoff)}</p>` : ''}${admin() ? `<details class="disc sm"><summary>${t('common.edit')}</summary><p class="muted">${t('handoff.hint')}</p><textarea rows="3">${L(d.handoff || '')}</textarea><button class="btn" data-act="saved">${t('handoff.save')}</button></details>` : ''}</section>` : ''}
    <details class="disc" ${inPane ? '' : 'open'}><summary><h2 class="eyebrow">${t('detail.activity')}</h2></summary>${activityBlock(d)}</details>
    ${inPane ? `<p><a href="#" class="link" data-open-full="${d.id}">${S.lang === 'he' ? 'פתיחה בעמוד מלא' : 'Open full page'} →</a></p>` : ''}
  </article>`
}
function detail() { return `<div class="page detail-page">${detailBody(byId(S.id))}</div>` }

/* ---- calendar ---- */
function calendar() {
  const m = S.calMonth, y = 2026 + (m > 11 ? 1 : 0), mm = m % 12
  const firstDay = new Date(y, mm, 1), startW = (firstDay.getDay() + (S.lang === 'he' ? 0 : 6)) % 7
  const days = new Date(y, mm + 1, 0).getDate()
  const ev = visible().filter((d) => d.start && d.start.getMonth() === mm && d.start.getFullYear() === y)
  const wd = [...Array(7)].map((_, i) => new Date(2026, 10, (S.lang === 'he' ? 1 : 2) + i).toLocaleDateString(loc(), { weekday: 'short' }))
  const title = firstDay.toLocaleDateString(loc(), { month: 'long', year: 'numeric' })
  const evHTML = (d) => `<a href="#" class="ev st-${d.status}" data-open="${d.id}" style="--c:${SEV[Math.min(...d.systems.map((s) => s.sev))].c}"><bdi dir="ltr">${hm(d.start)}</bdi> ${L(d.n)}</a>`
  let body
  if (S.cal === 'month') {
    let cells = ''
    for (let i = 0; i < startW; i++) cells += '<div class="cell blank"></div>'
    for (let dd = 1; dd <= days; dd++) {
      const list = ev.filter((d) => d.start.getDate() === dd)
      const today = y === 2026 && mm === 11 && dd === 17
      cells += `<div class="cell ${today ? 'today' : ''}"><span class="dn">${dd}</span>${list.slice(0, 2).map(evHTML).join('')}${list.length > 2 ? `<small>${t('cal.more', { n: list.length - 2 })}</small>` : ''}</div>`
    }
    body = ev.length ? `<div class="month"><div class="wd">${wd.map((w) => `<span>${w}</span>`).join('')}</div><div class="grid">${cells}</div></div>` : `<p class="empty">${t('cal.emptyMonth')}</p>`
  } else {
    const ws = D(11, 14 + (S.lang === 'he' ? -1 : 0), 0)
    const wdays = [...Array(7)].map((_, i) => new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + i))
    body = `<p class="muted">${t('cal.week', { from: fd(wdays[0], { day: 'numeric', month: 'short' }), to: fd(wdays[6], { day: 'numeric', month: 'short' }) })}</p><ol class="week">${wdays.map((wdd) => {
      const list = visible().filter((d) => d.start && d.start.toDateString() === wdd.toDateString())
      return `<li class="${wdd.toDateString() === NOW.toDateString() ? 'today' : ''}"><span class="wdl">${fd(wdd, { weekday: 'long', day: 'numeric' })}</span><div>${list.length ? list.map(evHTML).join('') : `<small class="muted">${t('cal.emptyDay')}</small>`}</div></li>`
    }).join('')}</ol>`
  }
  const legend = `<div class="legend">${SEV.map((s, i) => `<span>${sevDot(i)} ${sevName(i)}</span>`).join('')}<span class="lg-d">${t('status.draft')}</span><span class="lg-c">${t('status.cancelled')}</span></div>`
  const ovl = S.calMonth === 11 ? `<section class="ovls"><h2 class="eyebrow">${S.cal === 'month' ? t('cal.overlapsMonth') : t('cal.overlaps')}</h2><p>${t('cal.overlapLine', { target: L(SYSTEMS[1]), a: L(byId('d1').n), b: L(byId('d4').n) })}</p></section>` : ''
  return `<div class="page cal"><header class="pagehead"><h1>${t('cal.title')}</h1>
    <div class="calbar"><div class="seg"><button class="${S.cal === 'month' ? 'on' : ''}" data-cal="month">${t('cal.viewMonth')}</button><button class="${S.cal === 'week' ? 'on' : ''}" data-cal="week">${t('cal.viewWeek')}</button></div>
    ${S.cal === 'month' ? `<div class="mnav"><button class="icon" data-mon="-1" aria-label="${t('cal.prevMonth')}"><span class="flip">‹</span></button><b>${title}</b><button class="icon" data-mon="1" aria-label="${t('cal.nextMonth')}"><span class="flip">›</span></button><button class="link" data-mon="0">${t('cal.today')}</button></div>` : ''}</div></header>
    ${body}${legend}${ovl}</div>`
}

/* ---- form ---- */
function personChip(id, list) { return `<li class="chip">${pn(id)}${id === 'tom' ? ` <small class="new">${t('common.new')}</small>` : ''}<button class="x" aria-label="${t('common.remove')}">×</button></li>` }
function form() {
  const d = S.formMode === 'new' ? null : byId(S.id)
  const title = S.formMode === 'new' ? t('form.newTitle') : S.formMode === 'copy' ? t('form.copyTitle') : t('form.editTitle')
  const v = (x) => (d ? x : '')
  const start = d?.start || D(11, 24, 22), end = d?.end || D(11, 25, 0)
  const iso = (x) => `2026-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}T${hm(x)}`
  const sys = d ? d.systems : [{ s: 0, sev: 0, note: ['', ''] }]
  return `<div class="page form"><a href="#" class="back" data-go="${d ? 'detail' : 'home'}">← ${t('common.back')}</a>
  <header class="pagehead"><h1>${title}</h1><p class="muted">${t('form.subtitle')}</p></header>
  <ol class="steps"><li><a href="#s1">${t('form.s1')}</a></li><li><a href="#s2">${t('form.s2')}</a></li><li><a href="#s3">${t('form.s3')}</a></li></ol>
  <section id="s1" class="fsec"><h2>${t('form.s1')}</h2>
    <label class="f"><span>${t('form.name')}</span><input value="${v(L(d?.n || ''))}" placeholder="${t('form.namePh')}"></label>
    <div class="f2">
      ${['starts', 'ends'].map((k, i) => `<label class="f"><span>${t('form.' + k)}</span><div class="nudge"><button class="icon" type="button" aria-label="${t('form.earlier', { label: t('form.' + k) })}"><bdi dir="ltr">−15</bdi></button><input type="datetime-local" value="${iso(i ? end : start)}"><button class="icon" type="button" aria-label="${t('form.later', { label: t('form.' + k) })}"><bdi dir="ltr">+15</bdi></button></div></label>`).join('')}
    </div>
    <p class="hint">${t('form.length', { len: dur((end - start) / 6e4) })} · ${t('form.quick')} ${['30m', '1h', '2h', '4h'].map((q) => `<button type="button" class="pill" data-pill>${q}</button>`).join('')}<button type="button" class="pill" data-pill>${t('form.allNight')}</button></p>
    <label class="f"><span>${t('form.purpose')}</span><textarea rows="2" placeholder="${t('form.purposePh')}">${v(L(d?.purpose || ''))}</textarea></label>
    <label class="f"><span>${t('form.meaning')}</span><textarea rows="2" placeholder="${t('form.meaningPh')}">${v(L(d?.meaning || ''))}</textarea></label>
    <div class="f"><span>${t('form.contact')}</span><p class="hint">${t('form.contactHint')}</p><div class="inline">${d ? `<b>${pn(d.contact)}</b> <button class="link" type="button" data-sheet="pp">${t('form.contactChange')}</button>` : `<button class="btn" type="button" data-sheet="pp">${t('form.contactPick')}</button>`}</div></div>
    <div class="f"><span>${t('form.rollback')}</span><p class="hint">${t('form.rollbackHint')}</p><div class="inline">${[0, 15, 30, 60].map((m) => `<button type="button" class="pill ${(d?.rollback ?? 30) === m ? 'on' : ''}" data-pill>${m ? m + ' ' + t('form.minutes') : t('form.rollbackNone')}</button>`).join('')}<input class="mini" type="number" aria-label="${t('form.rollbackCustom')}" placeholder="${t('form.minutes')}"></div>
      <p class="hint">${t('form.rollbackBy', { time: `<bdi dir="ltr">${hm(new Date(end - 30 * 6e4))}</bdi>` })}</p></div>
    <div class="f"><span>${t('form.tags')}</span><ul class="chips">${(d?.tags || ['patching']).map((x) => `<li class="chip">${x}<button class="x" aria-label="${t('common.remove')}">×</button></li>`).join('')}<li><button class="link" type="button">+ ${t('form.addTag')}</button></li></ul></div>
  </section>
  <section id="s2" class="fsec"><h2>${t('form.s2')}</h2><p class="hint">${t('form.affectedHint')}</p>
    ${sys.map((s, i) => `<div class="sysrow"><div class="combo"><button type="button" class="field" data-act="combo" data-i="${i}">${L(SYSTEMS[s.s])}</button>
      <div class="pop ${S.menu === 'combo' + i ? 'open' : ''}"><input placeholder="${t('cat.searchPh')}"><small class="eyebrow">${t('cat.usedBefore')}</small>${SYSTEMS.slice(0, 6).map((x) => `<button type="button">${L(x)}</button>`).join('')}<button type="button" class="acc">${t('cat.addNew', { name: 'Kafka' })}</button></div></div>
      <div class="seg sev-seg" role="radiogroup" aria-label="${t('form.severity')}">${SEV.map((x, j) => `<button type="button" role="radio" aria-checked="${j === s.sev}" class="${j === s.sev ? 'on' : ''}" data-pill>${sevDot(j)} ${sevName(j)}</button>`).join('')}</div>
      <input placeholder="${t('form.notePh')}" value="${L(s.note)}">
      ${s.s === 1 || (i === 0 && !d) ? `<p class="ovl">${t('form.overlap', { target: L(SYSTEMS[s.s]), name: L(byId(i === 0 && !d ? 'd1' : 'd4').n), when: dayLabel(byId('d4').start) })}</p>` : ''}</div>`).join('')}
    <button class="link" type="button">+ ${t('form.addAnother')}</button>
    <p class="hint">${t('form.severityHint')}</p>
  </section>
  <section id="s3" class="fsec"><h2>${t('form.s3')}</h2><p class="hint">${t('form.peopleHint')}</p>
    <div class="sugg">${t('form.suggest', { systems: L(SYSTEMS[sys[0].s]) })} <span class="chip">${L(GROUPS[0].n)} <button class="link sm" type="button">${t('form.suggestApprove')}</button> <button class="link sm" type="button">${t('form.suggestInform')}</button></span></div>
    <div class="f"><span>${t('form.approvers')}</span><ul class="chips">${(d ? flatApprovers(d).map((a) => a.p) : ['avi', 'tom']).map((p) => personChip(p)).join('')}<li><button class="link" type="button" data-sheet="pp">+ ${t('form.addPerson')}</button></li></ul></div>
    <div class="f"><span>${t('form.informed')}</span><ul class="chips">${(d ? d.informed.filter((x) => !x.group) : ['maya']).map((p) => personChip(p)).join('')}<li class="chip">${t('pp.group', { name: L(GROUPS[2].n), n: 2 })}<button class="x">×</button></li><li><button class="link" type="button" data-sheet="pp">+ ${t('form.addPerson')}</button></li></ul></div>
    <p class="hint">${t('form.bothLists')}</p>
  </section>
  <footer class="formfoot"><p class="summary">${S.formMode === 'edit' ? t('form.summaryEdit') : t('form.summary', { total: tn('common.people', 5), approve: 2, fresh: 1, inform: 3 })}</p>
    <div class="btns">${S.formMode === 'edit' ? `<button class="btn primary" data-act="saveform">${t('form.submitEdit')}</button>` : `<button class="btn primary" data-act="saveform">${t('form.submit')}</button><button class="btn ghost" data-act="draftform">${t('form.saveDraft')}</button>`}</div></footer>
  </div>`
}

/* ---- groups ---- */
function groups() {
  const g = S.grp && GROUPS.find((x) => x.id === S.grp)
  if (g) return `<div class="page groups"><a href="#" class="back" data-grp="">← ${t('grp.title')}</a><header class="pagehead"><h1>${L(g.n)}</h1>
    ${g.outlook ? `<p class="muted">${t('grp.linked')} · ${t('grp.synced', { rel: rel(g.synced) })} · <button class="link" data-act="sync">${t('grp.syncNow')}</button></p><p class="hint">${t('grp.linkedText', { email: g.outlook })}</p>` : ''}</header>
    <label class="f"><span>${t('grp.name')}</span><input value="${L(g.n)}" ${g.outlook ? 'disabled' : ''}></label>
    <h2 class="eyebrow">${t('grp.members')} <small>${g.members.length}</small></h2>
    <ul class="people">${g.members.map((p) => `<li class="person"><span class="av">${initials(p)}</span><span class="pm"><b>${pn(p)}</b><small>${P[p][2]}</small></span>${g.outlook ? '' : `<button class="link sm">${t('common.remove')}</button>`}</li>`).join('')}</ul>
    ${g.outlook ? '' : `<button class="link" data-sheet="pp">+ ${t('form.addPerson')}</button>`}
    <p class="danger-zone"><button class="link danger" data-sheet="delgrp">${t('common.delete')}</button></p></div>`
  return `<div class="page groups"><header class="pagehead"><h1>${t('grp.title')}</h1><p class="muted">${t('grp.subtitle')}</p>
    <div class="btns"><button class="btn" data-sheet="newgrp">${t('grp.new')}</button><button class="btn ghost" data-sheet="link">${t('grp.link')}</button></div></header>
    <ol class="rows">${GROUPS.map((g) => `<li><a href="#" class="row" data-grp="${g.id}"><span class="r-main"><b class="r-name">${L(g.n)}</b><span class="r-when">${tn('common.people', g.members.length)}</span></span><span class="r-side"><span class="r-meta">${g.outlook ? `${t('grp.linked')} · ${t('grp.synced', { rel: rel(g.synced) })}` : ''}</span></span></a></li>`).join('')}</ol></div>`
}

/* ---- users ---- */
function users() {
  return `<div class="page users"><header class="pagehead"><h1>${t('usr.title')}</h1><p class="muted">${t('usr.subtitle')}</p></header>
  <div class="tools"><label class="search"><input type="search" placeholder="${t('usr.searchPh')}"></label><select><option>${t('usr.allRoles')}</option><option>${t('role.admin')}</option><option>${t('role.viewer')}</option><option>${t('role.user')}</option></select></div>
  <div class="tbl" role="table"><div class="th" role="row"><span>${t('usr.person')}</span><span>${t('usr.role')}</span><span>${t('usr.signIn')}</span><span>${t('usr.lastSeen')}</span><span></span></div>
  ${Object.keys(P).map((id) => `<div class="tr ${id === 'rina' ? 'off' : ''}" role="row"><span class="person"><span class="av">${initials(id)}</span><span class="pm"><b>${pn(id)}${id === ME ? ` <small>(${t('common.you')})</small>` : ''}</b><small>${P[id][2]}</small></span></span>
    <span>${id === ME ? `<span title="${t('usr.youCant')}">${t('role.admin')}</span>` : `<select aria-label="${t('usr.role')}">${['admin', 'viewer', 'user'].map((r) => `<option ${ROLES[id] === r ? 'selected' : ''}>${t('role.' + r)}</option>`).join('')}</select>`}</span>
    <span class="muted">${t('usr.src.' + P[id][3])}</span><span class="muted">${P[id][4] ? rel(new Date(NOW - (parseInt(P[id][4]) * (P[id][4].endsWith('d') ? 864e5 : P[id][4].endsWith('h') ? 36e5 : 6e4)))) : t('usr.never')}</span>
    <span>${id === ME ? '' : id === 'rina' ? `<small class="muted">${t('usr.disabled')}</small> <button class="link sm">${t('usr.enable')}</button>` : `<button class="link sm">${t('usr.disable')}</button>`}</span></div>`).join('')}
  <div class="tfoot"><span class="muted">${t('grid.info', { from: 1, to: 8, count: 8 })}</span><span><button class="icon" disabled aria-label="${t('grid.prev')}"><span class="flip">‹</span></button><button class="icon" disabled aria-label="${t('grid.next')}"><span class="flip">›</span></button></span></div></div></div>`
}

/* ---- settings ---- */
function settings() {
  const tabs = [['password', 'set.password'], ['language', 'set.language'], ['reminders', 'set.reminderNav'], ...(admin() ? [['defaults', 'set.appDefaults'], ['smtp', 'set.smtpTitle'], ['severity', 'set.severities']] : [])]
  if (!tabs.find((x) => x[0] === S.set)) S.set = 'password'
  let body = ''
  if (S.set === 'password') body = `<h2>${t('set.passwordChange')}</h2><p class="muted">${t('set.passwordText')}</p>
    <label class="f"><span>${t('set.newPassword')}</span><input type="password"></label><label class="f"><span>${t('set.repeat')}</span><input type="password"></label><p class="hint">${t('set.pwShort')}</p><button class="btn primary" data-act="saved">${t('common.save')}</button>`
  if (S.set === 'language') body = `<h2>${t('set.language')}</h2><p class="muted">${t('set.languageText')}</p><div class="seg big"><button class="${S.lang === 'en' ? 'on' : ''}" data-setlang="en">English</button><button class="${S.lang === 'he' ? 'on' : ''}" data-setlang="he">עברית</button></div>`
  if (S.set === 'reminders') body = `<h2>${t('set.reminders')}</h2><p class="muted">${t('set.remindersText')}</p><p class="hint">${t('set.usingDefaults')} <button class="link">${t('set.resetDefaults')}</button></p>
    <ul class="chips">${[tn('lead.day', 1), tn('lead.hour', 2), tn('lead.min', 15)].map((x) => `<li class="chip">${x}<button class="x">×</button></li>`).join('')}<li><button class="link">+ ${t('set.custom')}</button></li></ul>
    <div class="checks">${['prefStartFinish', 'prefChanges', 'prefApproveOnly'].map((k, i) => `<label class="check"><input type="checkbox" ${i < 2 ? 'checked' : ''}><span>${t('set.' + k)}</span></label>`).join('')}</div>
    <button class="btn primary" data-act="saved">${t('set.saveReminders')}</button>`
  if (S.set === 'defaults') body = `<h2>${t('set.appDefaults')} <small class="muted">${t('set.admins')}</small></h2>
    <div class="f"><span>${t('set.defaultReminders')}</span><ul class="chips">${[tn('lead.day', 1), tn('lead.hour', 1)].map((x) => `<li class="chip">${x}<button class="x">×</button></li>`).join('')}</ul></div>
    <label class="f"><span>${t('set.emailLanguage')}</span><select><option>English</option><option>עברית</option></select></label>
    <label class="f"><span>${t('set.defaultLanguage')}</span><select><option>English</option><option>עברית</option></select></label>
    <label class="f"><span>${t('set.appUrl')}</span><input dir="ltr" value="https://downtime.corp.local"></label>
    <label class="f"><span>${t('set.senderName')}</span><input value="${S.lang === 'he' ? 'השבתות IT' : 'IT Downtime'}"></label>
    <p class="hint">${t('set.tzNote')} ${t('set.serverNote')}</p><button class="btn primary" data-act="saved">${t('common.save')}</button>`
  if (S.set === 'smtp') body = `<h2>${t('set.smtpTitle')}</h2><p class="muted">${t('set.smtpText')} <b dir="ltr">${P[ME][2]}</b></p><button class="btn" data-act="smtp">${t('set.smtpButton')}</button><p class="hint" id="smtpres"></p>`
  if (S.set === 'severity') body = `<h2>${t('set.severities')}</h2><p class="muted">${t('set.sevOrder')}</p>
    <ol class="sevs">${SEV.map((s, i) => `<li><span class="ord"><button class="icon" data-sevmv="${i},-1" aria-label="up" ${i ? '' : 'disabled'}>↑</button><button class="icon" data-sevmv="${i},1" aria-label="down" ${i < SEV.length - 1 ? '' : 'disabled'}>↓</button></span>
      <label class="swatch" style="--c:${s.c}"><span class="sr">${t('set.sevColor')}</span><input type="color" value="${s.c}" data-sevc="${i}"></label>
      <input aria-label="${t('set.sevNameEn')}" placeholder="${t('set.sevNameEn')}" value="${s.en}" dir="ltr"><input aria-label="${t('set.sevNameHe')}" placeholder="${t('set.sevNameHe')}" value="${s.he}" dir="rtl">
      <button class="link sm danger" data-sevdel="${i}">${t('common.delete')}</button></li>`).join('')}</ol>
    <p class="hint" id="sevmsg"></p><button class="link" data-act="sevadd">+ ${t('set.addLevel')}</button>`
  return `<div class="page settings"><header class="pagehead"><h1>${t('set.title')}</h1></header>
    <div class="setgrid"><nav class="subnav">${tabs.map(([k, l]) => `<button class="${S.set === k ? 'on' : ''}" data-set="${k}">${t(l)}</button>`).join('')}</nav><div class="setbody">${body}</div></div></div>`
}

/* ---- login ---- */
function login() {
  const tabs = ['ad', 'code', 'password'].map((k) => `<button role="tab" aria-selected="${S.login === k}" class="tab ${S.login === k ? 'on' : ''}" data-login="${k}">${t('login.tab.' + k)}</button>`).join('')
  let f
  if (S.login === 'ad') f = `<label class="f"><span>${t('login.username')}</span><input dir="ltr" placeholder="${t('login.usernameHint')}" autocomplete="username"></label><label class="f"><span>${t('login.winPassword')}</span><input type="password"></label><button class="btn primary wide" data-act="signin">${t('login.signIn')}</button>`
  else if (S.login === 'code' && S.loginStep === 1) f = `<label class="f"><span>${t('login.email')}</span><input dir="ltr" type="email" value="noa.cohen@corp.local"></label><button class="btn primary wide" data-act="sendcode">${t('login.sendCode')}</button>`
  else if (S.login === 'code') f = `<p class="note">${t('login.codeSent')}</p><label class="f"><span>${t('login.code')}</span><input class="code" dir="ltr" inputmode="numeric" maxlength="6" placeholder="••••••"></label><button class="btn primary wide" data-act="signin">${t('login.verify')}</button><button class="link" data-act="codeback">← ${t('common.back')}</button>`
  else f = `<label class="f"><span>${t('login.email')}</span><input dir="ltr" type="email"></label><label class="f"><span>${t('login.password')}</span><input type="password"></label><button class="btn primary wide" data-act="signin">${t('login.signIn')}</button>`
  return `<div class="solo login"><div class="solo-in"><p class="wordmark">${t('app')}</p><h1>${t('login.signIn')}</h1>
    <div class="tabs" role="tablist">${tabs}</div><form class="lform" onsubmit="return false">${S.loginErr ? `<p class="err" role="alert">${S.loginErr}</p>` : ''}${f}</form>
    <p class="hint">${S.lang === 'he' ? 'לנסות שגיאה:' : 'Try an error:'} <button class="link sm" data-act="loginerr">${t('login.failed')}</button></p></div></div>`
}

/* ---- approve page (email link) ---- */
function approve() {
  const d = byId('d1')
  const cases = ['approver', 'inform', 'closed', 'invalid']
  const sw = `<nav class="apcase" aria-label="state">${cases.map((c) => `<button class="${S.apCase === c ? 'on' : ''}" data-apcase="${c}">${{ approver: S.lang === 'he' ? 'מאשר/ת' : 'Approver', inform: S.lang === 'he' ? 'לידיעה' : 'Inform only', closed: S.lang === 'he' ? 'סגור' : 'Closed', invalid: S.lang === 'he' ? 'קישור לא תקין' : 'Invalid link' }[c]}</button>`).join('')}</nav>`
  const facts = `<div class="apfacts"><b>${L(d.n)}</b><span>${fd(d.start, { weekday: 'long', day: 'numeric', month: 'long' })} · <bdi dir="ltr">${hm(d.start)}–${hm(d.end)}</bdi> · ${dur((d.end - d.start) / 6e4)}</span><p>${L(d.meaning)}</p>
    <small>${L(SYSTEMS[0])} · ${sevName(0)} · ${t('detail.rollback', { len: dur(d.rollback) })} · ${t('detail.contact')}: ${pn(d.contact)}</small></div>`
  let body
  if (S.apCase === 'invalid') body = `<p class="big">${t('ap.invalid')}</p>`
  else if (S.apCase === 'closed') body = `${facts}<p class="big">${t('ap.closed', { status: t('status.cancelled') })}</p>`
  else if (S.apCase === 'inform') body = `<p class="muted">${t('ap.hi', { name: first('maya') })}</p>${facts}<p class="big">${t('ap.informOnly')}</p>`
  else if (S.ap === 'ask') body = `<p class="muted">${t('ap.hi', { name: first('eli') })}</p><h1>${t('ap.question')}</h1><p class="muted">${t('ap.askedBy', { name: pn(d.by) })}</p>${facts}
    <div class="btns"><button class="btn primary" data-ap="approved">${t('act.approve')}</button><button class="btn" data-ap="declined">${t('act.decline')}</button></div><p class="hint">${t('ap.noLogin')}</p>`
  else if (S.ap === 'approved') body = `<h1 class="done-h">${t('ap.thanks')}</h1><p class="muted">${t('ap.thanksText')}</p>${facts}<button class="link" data-ap="ask">${t('ap.changeMind')}</button>`
  else body = `<h1 class="done-h">${t('ap.declined')}</h1><p class="muted">${t('ap.declinedText')}</p>
    ${S.apReason ? `<p class="note">${t('ap.reasonSaved')}</p>` : `<form class="f" data-form="apreason"><span>${t('ap.reasonLabel')} <small class="muted">${t('ap.reasonHint')}</small></span><textarea rows="2" placeholder="${t('ap.reasonPh')}"></textarea><button class="btn">${t('ap.reasonSend')}</button></form>`}
    ${facts}<button class="link" data-ap="ask">${t('ap.changeMind')}</button>`
  return `<div class="solo approve"><div class="solo-in"><p class="wordmark">${t('app')}</p>${body}
    <p class="foot hint"><a href="#" class="link" data-go="login">${t('login.signIn')}</a> · ${t('ap.signIn')}</p></div>${sw}</div>`
}

/* ---------------- sheets ---------------- */
function sheet() {
  if (!S.sheet) return ''
  const d = byId(S.id), name = d ? L(d.n) : ''
  const waiting = d ? flatApprovers(d).filter((a) => a.st === 'pending') : []
  const who = S.sheetP || waiting[0]?.p || 'avi'
  const close = `<button class="btn ghost" data-close>${t('common.cancel')}</button>`
  let h = '', b = ''
  switch (S.sheet) {
    case 'record': h = t('rec.title', { name: pn(who) }); b = `<p class="muted">${t('rec.text')}</p>
      ${S.sheetP ? '' : `<label class="f"><span>${t('detail.approvals')}</span><select>${waiting.map((a) => `<option>${pn(a.p)}</option>`).join('')}</select></label>`}
      <div class="f"><span>${t('rec.how')}</span><div class="seg">${['phone', 'in_person', 'other'].map((k, i) => `<button class="${i ? '' : 'on'}" data-pill>${t('how.' + k)}</button>`).join('')}</div></div>
      <label class="f"><span>${t('rec.note')} <small class="muted">${t('common.optional')}</small></span><input placeholder="${t('rec.notePh')}"></label>
      <div class="btns"><button class="btn primary" data-done="${t('common.saved')}">${t('rec.yes')}</button><button class="btn" data-done="${t('common.saved')}">${t('rec.no')}</button>${close}</div>`; break
    case 'reschedule': case 'postpone': h = t(S.sheet === 'postpone' ? 'rs.titlePostpone' : 'rs.titleReschedule', { name }); b = `<p class="muted">${t('rs.text')}</p>
      ${S.sheet === 'reschedule' ? `<label class="f"><span>${t('rs.newDate')}</span><input type="datetime-local" value="2026-12-29T22:00"></label>` : `<p class="note">${t('rs.tbd')}</p>`}
      <label class="f"><span>${t('rs.reason')}</span><input placeholder="${t('rs.reasonPh')}"></label>
      <div class="btns"><button class="btn primary" data-done="${t('common.saved')}">${t('rs.submit')}</button>${close}</div>`; break
    case 'swap': { const out = flatApprovers(d).find((a) => a.st === 'rejected') || waiting[0] || { p: 'avi' }; h = t('swap.title'); b = `<p class="muted">${t('swap.text', { name: pn(out.p) })}</p>
      <label class="f"><span>${t('swap.pick')}</span><input placeholder="${t('pp.searchPh')}" value="${pn('rina')}"></label><div class="btns"><button class="btn primary" data-done="${t('common.saved')}">${t('swap.submit')}</button>${close}</div>` } break
    case 'cancel': h = t('act.cancelDowntime').replace('…', ''); b = `<p>${t('act.confirmCancel', { name })}</p><label class="f"><span>${t('act.cancelReason')}</span><input></label><div class="btns"><button class="btn danger-btn" data-done="${t('status.cancelled')}">${t('act.cancelDowntime').replace('…', '')}</button>${close}</div>`; break
    case 'delete': h = t('act.delete'); b = `<p>${t('act.confirmDelete', { name })}</p><div class="btns"><button class="btn danger-btn" data-done="${t('common.saved')}" data-after="home">${t('common.delete')}</button>${close}</div>`; break
    case 'again': h = t('act.sendAgain'); b = `<p class="muted">${t('rs.text').split('.')[0]}.</p><div class="btns"><button class="btn primary" data-done="${tn('act.remindSent', 5)}">${t('act.sendAgain')}</button>${close}</div>`; break
    case 'remind': h = t('act.remindAll'); b = `<ul class="people">${waiting.map(personRow).join('')}</ul><div class="btns"><button class="btn primary" data-done="${tn('act.remindSent', waiting.length)}">${t('act.remindAll')}</button>${close}</div>`; break
    case 'duplicate': S.sheet = null; S.formMode = 'copy'; S.screen = 'form'; return ''
    case 'edit': S.sheet = null; S.formMode = 'edit'; S.screen = 'form'; return ''
    case 'pp': h = t('form.addPerson'); b = `<input class="ppq" placeholder="${t('pp.searchPh')}" value="ro"><p class="eyebrow">${t('pp.people')}</p>
      <ul class="pplist"><li><button><b>${pn('rina')}</b><small>${P.rina[2]}</small></button></li><li><button><b>${pn('rina').split(' ')[0]} Rosen</b><small>r.rosen@corp.local</small></button></li></ul>
      <p class="eyebrow">${t('pp.fromOutlook')}</p><ul class="pplist"><li><button><b>Ron Avrahami</b><small>ron.a@corp.local · <span class="new">${t('pp.notInApp')}</span></small></button></li></ul>
      <p class="eyebrow">${t('pp.groups')}</p><ul class="pplist">${GROUPS.map((g) => `<li><button><b>${t('pp.group', { name: L(g.n), n: g.members.length })}</b></button></li>`).join('')}</ul>
      <p class="hint">${t('pp.startTypingOrPaste')}</p><div class="btns">${close}</div>`; break
    case 'newgrp': h = t('grp.new'); b = `<label class="f"><span>${t('grp.name')}</span><input></label><div class="btns"><button class="btn primary" data-done="${t('common.saved')}">${t('common.save')}</button>${close}</div>`; break
    case 'link': h = t('grp.linkTitle'); b = `<p class="muted">${t('grp.linkText')}</p><input placeholder="${t('grp.searchOutlook')}" value="ops"><ul class="pplist"><li><button><b>Ops on-call</b><small>ops-oncall@corp.local · 14</small></button></li><li><button><b>Ops managers</b><small>ops-mgr@corp.local · 4</small></button></li></ul><div class="btns">${close}</div>`; break
    case 'delgrp': h = t('common.delete'); b = `<p>${t('grp.confirmDelete', { name: L(GROUPS.find((g) => g.id === S.grp)?.n || '') })}</p><div class="btns"><button class="btn danger-btn" data-done="${t('common.saved')}">${t('common.delete')}</button>${close}</div>`; break
  }
  return `<div class="scrim" data-close></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${h}"><h2>${h}</h2>${b}</div>`
}

/* ---------------- proto bar ---------------- */
const SCREENS = [['login', 'Sign in'], ['home', 'Home'], ['calendar', 'Calendar'], ['detail', 'Detail'], ['form', 'Plan / edit'], ['approve', 'Email approve'], ['groups', 'Groups'], ['users', 'Users'], ['settings', 'Settings']]
function protobar() {
  return `<div class="proto ${S.protoOpen ? 'open' : ''}" dir="ltr"><button class="proto-t" data-act="proto" aria-expanded="${!!S.protoOpen}">Prototype</button>
  <div class="proto-b"><label>Screen <select id="pscreen">${SCREENS.map(([k, l]) => `<option value="${k}" ${S.screen === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label>Downtime <select id="pdt">${DT.map((d) => `<option value="${d.id}" ${S.id === d.id ? 'selected' : ''}>${t('status.' + d.status)}${d.att ? ' (' + d.att + ')' : ''}</option>`).join('')}</select></label>
  <div class="pseg">${['admin', 'viewer', 'user'].map((r) => `<button class="${S.role === r ? 'on' : ''}" data-role="${r}">${r[0].toUpperCase() + r.slice(1)}</button>`).join('')}</div>
  <div class="pseg"><button class="${S.lang === 'en' ? 'on' : ''}" data-plang="en">EN</button><button class="${S.lang === 'he' ? 'on' : ''}" data-plang="he">HE</button></div>
  <div class="pseg"><button class="${S.theme === 'light' ? 'on' : ''}" data-ptheme="light">Light</button><button class="${S.theme === 'dark' ? 'on' : ''}" data-ptheme="dark">Dark</button></div></div></div>`
}

/* ---------------- render ---------------- */
function render(anim) {
  document.documentElement.lang = S.lang
  document.documentElement.dir = S.lang === 'he' ? 'rtl' : 'ltr'
  document.documentElement.dataset.theme = S.theme
  if ((S.screen === 'groups' || S.screen === 'users') && !admin()) S.screen = 'home'
  if (S.screen === 'form' && !admin()) S.screen = 'home'
  const sh = sheet()
  const map = { home, calendar, detail, form, groups, users, settings }
  let html
  if (S.screen === 'login') html = login()
  else if (S.screen === 'approve') html = approve()
  else html = shell(map[S.screen]())
  ROOT.innerHTML = html + sh + `<div id="toast" class="toast" role="status"></div>` + protobar()
  if (anim) { const m = ROOT.querySelector('.view'); m && m.classList.add('enter') }
  const q = document.getElementById('q'); if (q && S.focusQ) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); S.focusQ = false }
}

/* ---------------- events ---------------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('button,a,[data-close]')
  if (!el) { if (S.menu) { S.menu = null; render() } return }
  const ds = el.dataset
  if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault()
  if (el.tagName === 'A' && el.getAttribute('href')?.startsWith('#s')) { e.preventDefault(); document.querySelector(el.getAttribute('href')).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return }
  if ('close' in ds) { S.sheet = null; S.sheetP = null; render(); return }
  if (ds.go) return go(ds.go, ds.go === 'home' ? {} : {})
  if (ds.open) {
    S.id = ds.open
    if (V.split && S.screen === 'home' && innerWidth >= 1000) { render(); document.querySelector('.pane-b')?.scrollTo({ top: 0 }); return }
    return go('detail')
  }
  if (ds.openFull) return go('detail', { id: ds.openFull })
  if (ds.tab) { S.tab = ds.tab; render(); return }
  if (ds.role) { S.role = ds.role; S.menu = null; render(); return }
  if (ds.plang) { S.lang = ds.plang; render(); return }
  if (ds.setlang) { S.lang = ds.setlang; render(); return }
  if (ds.ptheme) { S.theme = ds.ptheme; render(); return }
  if (ds.cal) { S.cal = ds.cal; render(); return }
  if (ds.mon) { S.calMonth = ds.mon === '0' ? 11 : S.calMonth + Number(ds.mon); render(); return }
  if (ds.login) { S.login = ds.login; S.loginStep = 1; S.loginErr = ''; render(); return }
  if (ds.set) { S.set = ds.set; render(); return }
  if (ds.grp !== undefined) { S.grp = ds.grp || null; render(true); return }
  if (ds.apcase) { S.apCase = ds.apcase; S.ap = 'ask'; S.apReason = false; render(true); return }
  if (ds.ap) { S.ap = ds.ap; S.apReason = false; render(true); return }
  if (ds.decide !== undefined) { S.decided[S.id] = ds.decide || null; if (ds.decide) toast(t(ds.decide === 'approved' ? 'act.approved' : 'act.declined')); render(); return }
  if (ds.sheet) { S.sheet = ds.sheet; S.sheetP = ds.p || null; S.menu = null; render(); if (S.screen === 'form' && (ds.sheet === 'edit' || ds.sheet === 'duplicate')) render(true); document.querySelector('.sheet input,.sheet button')?.focus(); return }
  if (ds.done !== undefined) { S.sheet = null; render(); toast(ds.done); if (ds.after) go(ds.after); return }
  if ('pill' in ds) { el.parentElement.querySelectorAll('.on').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false') }); el.classList.add('on'); el.setAttribute('aria-checked', 'true'); return }
  if (el.classList.contains('x')) { el.closest('li').remove(); return }
  if (ds.sevmv) { const [i, dir] = ds.sevmv.split(',').map(Number); const j = i + dir; [SEV[i], SEV[j]] = [SEV[j], SEV[i]]; render(); return }
  if (ds.sevdel) { const i = +ds.sevdel; if (SEV[i].used) { document.getElementById('sevmsg').textContent = t('set.sevInUse') } else { SEV.splice(i, 1); render() } return }
  switch (ds.act) {
    case 'acct': case 'more': S.menu = S.menu === ds.act ? null : ds.act; render(); e.stopPropagation(); return
    case 'combo': S.menu = S.menu === 'combo' + ds.i ? null : 'combo' + ds.i; render(); return
    case 'theme': S.theme = S.theme === 'dark' ? 'light' : 'dark'; S.menu = null; render(); return
    case 'lang': S.lang = S.lang === 'he' ? 'en' : 'he'; S.menu = null; render(); return
    case 'plan': S.formMode = 'new'; return go('form')
    case 'edit': S.formMode = 'edit'; return go('form')
    case 'filters': S.filters = !S.filters; render(); return
    case 'proto': S.protoOpen = !S.protoOpen; render(); return
    case 'signin': S.loginErr = ''; return go('home')
    case 'sendcode': S.loginStep = 2; render(); return
    case 'codeback': S.loginStep = 1; render(); return
    case 'loginerr': S.loginErr = S.login === 'code' ? t('login.codeFailed') : S.login === 'ad' ? t('login.failed') : t('login.failed'); render(); return
    case 'publish': byId(S.id).status = 'pending'; toast(t('form.created')); render(); return
    case 'remind': toast(tn('act.remindSent', flatApprovers(byId(S.id)).filter((a) => a.st === 'pending').length)); return
    case 'goahead': { const d = byId(S.id); d.status = 'approved'; d.overridden = true; d.act.push(['ev.override', { actor: ME }, NOW]); render(); toast(t('common.saved')); return }
    case 'saveform': toast(S.formMode === 'edit' ? t('common.saved') : t('form.created')); return go(S.formMode === 'edit' ? 'detail' : 'home')
    case 'draftform': toast(t('form.drafted')); return go('home')
    case 'saved': toast(t('common.saved')); return
    case 'sync': toast(t('grp.syncComplete')); return
    case 'smtp': { const r = document.getElementById('smtpres'); r.textContent = t('set.smtp.pending'); setTimeout(() => { r.textContent = t('set.smtp.sent') }, 900); return }
    case 'sevadd': SEV.push({ en: '', he: '', c: '#888888', used: false }); render(); return
  }
})
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { S.q = e.target.value; S.focusQ = true; render() }
  if (e.target.dataset.sevc) { SEV[+e.target.dataset.sevc].c = e.target.value; e.target.parentElement.style.setProperty('--c', e.target.value) }
})
document.addEventListener('change', (e) => {
  const id = e.target.id
  if (id === 'fsys') { S.sys = e.target.value; render() }
  if (id === 'ftag') { S.tag = e.target.value; render() }
  if (id === 'pscreen') { const v = e.target.value; if (['form', 'groups', 'users'].includes(v)) S.role = 'admin'; if (v === 'form') S.formMode = 'new'; go(v) }
  if (id === 'pdt') { S.id = e.target.value; if (S.screen !== 'home') go('detail'); else render() }
})
document.addEventListener('submit', (e) => {
  e.preventDefault(); const f = e.target.dataset.form
  if (f === 'comment') { const v = e.target.querySelector('input').value.trim(); if (v) { byId(S.id).act.push(['ev.comment', { actor: ME }, NOW, [v, v]]); render() } }
  if (f === 'reason') toast(t('ap.reasonSaved'))
  if (f === 'apreason') { S.apReason = true; render() }
})
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (S.sheet || S.menu)) { S.sheet = null; S.menu = null; render() } })
const qs = new URLSearchParams(location.search)
for (const k of ['screen', 'role', 'lang', 'theme', 'id', 'cal', 'ap', 'apCase', 'set', 'sheet', 'grp', 'formMode', 'login']) if (qs.get(k)) S[k] = qs.get(k)
if (qs.get('loginStep')) S.loginStep = 2
render()

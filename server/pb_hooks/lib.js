/// <reference path="../pb_data/types.d.ts" />
// Shared helpers for the *.pb.js hooks. Each hook handler runs in its own
// JS runtime, so load this with require() inside the handler.

// ---------------------------------------------------------------- settings

function settings() {
  let r = null
  try { r = $app.findRecordById("app_settings", "app000000000000") } catch (_) {}
  const reminders = r ? JSON.parse(r.getString("default_reminders") || "null") : null
  return {
    reminders: Array.isArray(reminders) ? reminders : [1440, 180, 30],
    emailLanguage: (r && r.getString("email_language")) || "he",
    userRequests: !r || r.getBool("user_requests"),
    language: (r && r.getString("default_language")) || "en",
    appUrl: ((r && r.getString("app_url")) || $os.getenv("APP_URL") || "http://localhost:8090").replace(/\/+$/, ""),
    senderName: (r && r.getString("sender_name")) || $app.settings().meta.senderName || "Downtime",
  }
}

const emailLang = (u) => u.getString("language") || settings().emailLanguage
const userLang = (u) => u.getString("language") || settings().language

function prefs(u) {
  const p = JSON.parse(u.getString("email_prefs") || "null") || {}
  return { start_finish: p.start_finish !== false, changes: p.changes !== false, approve_only: !!p.approve_only }
}

// ---------------------------------------------------------------- i18n (emails)

const STR = {
  en: {
    hi: "Hi {name},",
    approveBtn: "Review & approve",
    viewBtn: "View downtime details",
    services: "Affected services",
    approveNote: "The button opens a confirmation page. No login needed.",
    replyNote: "Can't open it? Reply to this email with your answer.",
    affectedMoreOne: "1 more affected service",
    affectedMore: "{count} more affected services",
    affectedAll: "View all affected services",
    footer: "Open Downtime to see details or change your reminder times.",
    icsNote: "Open the attached invite to add it to your calendar.",
    purpose: "Purpose",
    meaning: "What it means",
    rollback: "Rollback time",
    starts: "Starts",
    ends: "Ends",
    contact: "Contact",
    "invite.subject": "Approval needed: {dt}",
    "invite.heading": "Your approval is needed",
    "invite.intro": "{by} planned a downtime that needs your approval.",
    "resend.subject": "Reminder – approval needed: {dt}",
    "resend.heading": "Your approval is still needed",
    "resend.intro": "this downtime is still waiting for your answer.",
    "inform.subject": "Planned downtime: {dt}",
    "inform.heading": "Planned downtime",
    "inform.intro": "Here’s what to expect during this downtime. No approval is needed.",
    "changed.subject": "Changed: {dt}",
    "changed.heading": "A downtime was changed",
    "changed.intro": "the time of a downtime you're listed on has changed.",
    "rescheduled.subject": "Rescheduled: {dt}",
    "rescheduled.heading": "A downtime was rescheduled",
    "rescheduled.intro": "this downtime has a new date.",
    "rescheduledApprove.intro": "this downtime has a new date and needs your approval again.",
    "postponed.subject": "Postponed: {dt}",
    "postponed.heading": "A downtime was postponed",
    "postponed.intro": "this downtime was postponed. A new date will be sent when it is set.",
    "cancelled.subject": "Cancelled: {dt}",
    "cancelled.heading": "A downtime was cancelled",
    "cancelled.intro": "this downtime will not happen.",
    "removed.subject": "You're no longer on: {dt}",
    "removed.heading": "You were removed from a downtime",
    "removed.intro": "you no longer need to follow this downtime.",
    "reminder.subject": "Starts in {lead}: {dt}",
    "reminder.heading": "Starting in {lead}",
    "reminder.intro": "a downtime you're listed on is coming up.",
    "started.subject": "Started: {dt}",
    "started.heading": "A downtime has started",
    "started.intro": "this downtime is now in progress.",
    "finished.subject": "Finished: {dt}",
    "finished.heading": "A downtime has finished",
    "finished.intro": "this downtime has ended.",
    "declined.subject": "Declined – needs your decision: {dt}",
    "declined.heading": "An approver declined",
    "declined.intro": "{who} declined this downtime. Open it to go ahead anyway, reschedule, swap the approver or cancel.",
    "declineReason.subject": "Decline reason: {dt}",
    "declineReason.heading": "Reason for the decline",
    "declineReason.intro": "{who} wrote:",
    "replied.subject": "{who} replied by email: {dt}",
    "replied.heading": "{who} replied by email",
    "replied.intro": "read the reply and record what it means. It is waiting under \"Needs you\" in Downtime.",
    replyBtn: "Open Downtime",
    "declineWithdrawn.subject": "Decline withdrawn: {dt}",
    "declineWithdrawn.heading": "The decline was withdrawn",
    "declineWithdrawn.intro": "{who}'s decline was taken back. Their answer is pending again, so there is nothing to decide for now.",
    "unapproved.subject": "Not approved in time: {dt}",
    "unapproved.heading": "Start time reached without full approval",
    "unapproved.intro": "this downtime did not start because not all approvers approved. Open it to start it anyway, reschedule or cancel.",
    "reviewRequested.subject": "{who} asks you to publish: {dt}",
    "reviewRequested.heading": "A downtime request to review",
    "reviewRequested.intro": "{who} asked you to check this downtime and publish it. Nobody else has been emailed yet.",
    reviewBtn: "Review request",
    "sentBack.subject": "Sent back: {dt}",
    "sentBack.heading": "{who} sent your request back",
    "sentBack.intro": "you can fix the request and send it again.",
    sentBackBtn: "Open request",
    "requestPublished.subject": "Published: {dt}",
    "requestPublished.heading": "Your downtime was published",
    "requestPublished.intro": "{who} published the downtime you requested. Everyone on its lists was emailed.",
    tbd: "Date to be decided",
    reason: "Reason",
    days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    min: (n) => (n === 1 ? "1 minute" : `${n} minutes`), hour: (n) => (n === 1 ? "1 hour" : `${n} hours`), day: (n) => (n === 1 ? "1 day" : `${n} days`),
  },
  he: {
    hi: "שלום {name},",
    approveBtn: "צפייה ואישור",
    viewBtn: "לפרטי ההשבתה",
    services: "שירותים מושפעים",
    approveNote: "הכפתור פותח עמוד אישור. לא צריך להתחבר.",
    replyNote: "העמוד לא נפתח? אפשר להשיב למייל הזה עם התשובה.",
    affectedMoreOne: "שירות מושפע נוסף אחד",
    affectedMore: "{count} שירותים מושפעים נוספים",
    affectedAll: "לכל השירותים המושפעים",
    footer: "אפשר לפתוח את מערכת ההשבתות כדי לראות פרטים או לשנות זמני תזכורת.",
    icsNote: "פתחו את ההזמנה המצורפת כדי להוסיף ללוח השנה.",
    purpose: "מטרת ההשבתה",
    meaning: "משמעויות ההשבתה",
    rollback: "זמן חזרה לאחורה",
    starts: "מתחילה",
    ends: "מסתיימת",
    contact: "איש קשר",
    "invite.subject": "נדרש אישור: {dt}",
    "invite.heading": "נדרש האישור שלך",
    "invite.intro": "נדרש אישורך להשבתה שתוכננה על ידי {by}.",
    "resend.subject": "תזכורת – נדרש אישור: {dt}",
    "resend.heading": "האישור שלך עדיין נדרש",
    "resend.intro": "ההשבתה הזו עדיין מחכה לתשובה שלך.",
    "inform.subject": "השבתה מתוכננת: {dt}",
    "inform.heading": "השבתה מתוכננת",
    "inform.intro": "ההודעה נשלחה אליך לעדכון בלבד. אין צורך באישור.",
    "changed.subject": "שינוי: {dt}",
    "changed.heading": "השבתה עודכנה",
    "changed.intro": "מועד ההשבתה שאת/ה רשום/ה אליה השתנה.",
    "rescheduled.subject": "מועד חדש: {dt}",
    "rescheduled.heading": "נקבע מועד חדש להשבתה",
    "rescheduled.intro": "להשבתה נקבע מועד חדש.",
    "rescheduledApprove.intro": "להשבתה נקבע מועד חדש והיא צריכה את אישורך שוב.",
    "postponed.subject": "נדחתה: {dt}",
    "postponed.heading": "השבתה נדחתה",
    "postponed.intro": "ההשבתה נדחתה. מועד חדש יישלח כשייקבע.",
    "cancelled.subject": "בוטלה: {dt}",
    "cancelled.heading": "השבתה בוטלה",
    "cancelled.intro": "ההשבתה הזו לא תתקיים.",
    "removed.subject": "הוסרת מ: {dt}",
    "removed.heading": "הוסרת מהשבתה",
    "removed.intro": "את/ה כבר לא צריך/ה לעקוב אחרי ההשבתה הזו.",
    "reminder.subject": "מתחילה בעוד {lead}: {dt}",
    "reminder.heading": "מתחילה בעוד {lead}",
    "reminder.intro": "השבתה שאת/ה רשום/ה אליה מתקרבת.",
    "started.subject": "התחילה: {dt}",
    "started.heading": "השבתה התחילה",
    "started.intro": "ההשבתה מתבצעת עכשיו.",
    "finished.subject": "הסתיימה: {dt}",
    "finished.heading": "השבתה הסתיימה",
    "finished.intro": "ההשבתה הסתיימה.",
    "declined.subject": "נדחתה – נדרשת החלטה: {dt}",
    "declined.heading": "מאשר/ת דחה/תה את ההשבתה",
    "declined.intro": "{who} דחה/תה את ההשבתה. פתחו אותה כדי להמשיך בכל זאת, לקבוע מועד חדש, להחליף מאשר או לבטל.",
    "declineReason.subject": "סיבת הדחייה: {dt}",
    "declineReason.heading": "סיבת הדחייה",
    "declineReason.intro": "{who} כתב/ה:",
    "replied.subject": "תשובה במייל מאת {who}: {dt}",
    "replied.heading": "תשובה במייל מאת {who}",
    "replied.intro": "יש לקרוא את התשובה ולרשום מה המשמעות שלה. היא ממתינה תחת \"מחכה לך\" במערכת ההשבתות.",
    replyBtn: "פתיחת המערכת",
    "declineWithdrawn.subject": "הדחייה בוטלה: {dt}",
    "declineWithdrawn.heading": "הדחייה בוטלה",
    "declineWithdrawn.intro": "הדחייה של {who} בוטלה. התשובה ממתינה שוב, כך שכרגע אין מה להחליט.",
    "unapproved.subject": "לא אושרה בזמן: {dt}",
    "unapproved.heading": "מועד ההתחלה הגיע בלי אישור מלא",
    "unapproved.intro": "ההשבתה לא התחילה כי לא כל המאשרים אישרו. פתחו אותה כדי להתחיל בכל זאת, לקבוע מועד חדש או לבטל.",
    "reviewRequested.subject": "בקשה לפרסום מאת {who}: {dt}",
    "reviewRequested.heading": "בקשת השבתה לבדיקה",
    "reviewRequested.intro": "{who} מבקש/ת שתבדוק/י את ההשבתה ותפרסם/י אותה. אף אחד אחר עוד לא קיבל מייל.",
    reviewBtn: "בדיקת הבקשה",
    "sentBack.subject": "הוחזרה: {dt}",
    "sentBack.heading": "הבקשה שלך הוחזרה על ידי {who}",
    "sentBack.intro": "אפשר לתקן את הבקשה ולשלוח אותה שוב.",
    sentBackBtn: "פתיחת הבקשה",
    "requestPublished.subject": "פורסמה: {dt}",
    "requestPublished.heading": "ההשבתה שלך פורסמה",
    "requestPublished.intro": "ההשבתה שביקשת פורסמה על ידי {who}. נשלח מייל לכל הרשומים אליה.",
    tbd: "המועד ייקבע בהמשך",
    reason: "סיבה",
    days: ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"],
    months: ["ינו׳", "פבר׳", "מרץ", "אפר׳", "מאי", "יוני", "יולי", "אוג׳", "ספט׳", "אוק׳", "נוב׳", "דצמ׳"],
    min: (n) => (n === 1 ? "דקה" : `${n} דקות`), hour: (n) => (n === 1 ? "שעה" : n === 2 ? "שעתיים" : `${n} שעות`), day: (n) => (n === 1 ? "יום" : n === 2 ? "יומיים" : `${n} ימים`),
  },
}

function t(lang, key, vars) {
  const s = (STR[lang] && STR[lang][key]) || STR.en[key] || key
  return String(s).replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] != null ? vars[k] : ""))
}

function leadLabel(m, lang) {
  const L = STR[lang] || STR.en
  if (m % 1440 === 0) return L.day(m / 1440)
  if (m % 60 === 0) return L.hour(m / 60)
  return L.min(m)
}

// "1 hour 30 minutes" style, for rollback times that are not whole hours.
function durationLabel(m, lang) {
  const L = STR[lang] || STR.en
  if (m < 60 || m % 60 === 0) return leadLabel(m, lang)
  return `${L.hour(Math.floor(m / 60))} ${L.min(m % 60)}`
}

// ---------------------------------------------------------------- formatting

const toDate = (s) => new Date(String(s).replace(" ", "T"))
const pad = (n) => (n < 10 ? "0" : "") + n
const icsDate = (x) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")

// Formatted in the server's local time zone (set TZ on the container).
function formatWhen(d, lang) {
  if (!d.getString("start")) return t(lang, "tbd")
  const L = STR[lang] || STR.en
  const s = toDate(d.getString("start")), e = toDate(d.getString("end"))
  const day = (x) => `${L.days[x.getDay()]} ${x.getDate()} ${L.months[x.getMonth()]} ${x.getFullYear()}`
  const time = (x) => `${pad(x.getHours())}:${pad(x.getMinutes())}`
  return day(s) === day(e) ? `${day(s)}, ${time(s)}–${time(e)}` : `${day(s)} ${time(s)} – ${day(e)} ${time(e)}`
}

// Start and end as separate day + time, plus the length, for the email's from → to block.
function spanOf(d, lang) {
  if (!d.getString("start")) return null
  const L = STR[lang] || STR.en
  const s = toDate(d.getString("start")), e = toDate(d.getString("end"))
  const day = (x) => `${L.days[x.getDay()]} ${x.getDate()} ${L.months[x.getMonth()]}`
  const time = (x) => `${pad(x.getHours())}:${pad(x.getMinutes())}`
  const mins = Math.max(0, Math.round((e - s) / 60000))
  return { startDay: day(s), startTime: time(s), endDay: day(e), endTime: time(e), length: durationLabel(mins, lang) }
}

const esc = (v) => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

function affectedList(downtimeId, lang) {
  const rows = $app.findRecordsByFilter("downtime_affected", "downtime = {:d}", "", 0, 0, { d: downtimeId })
  return rows.map((r) => {
    let target = "", severity = "", color = "", order = 0, severity_en = "", severity_he = ""
    try { target = $app.findRecordById("targets", r.getString("target")).getString("name") } catch (_) {}
    try {
      const s = $app.findRecordById("severities", r.getString("severity"))
      severity_en = s.getString("name_en")
      severity_he = s.getString("name_he")
      severity = (lang === "he" && severity_he) || severity_en
      color = s.getString("color")
      order = s.getInt("order")
    } catch (_) {}
    return { target, targetId: r.getString("target"), severity, severity_en, severity_he, color, order, note: r.getString("note") }
  }).sort((a, b) => b.order - a.order)
}

const AFFECTED_PREVIEW_LIMIT = 5

const msoOnly = (html) => `<!--[if mso]>${html}<![endif]-->`
const modernOnly = (html) => `<!--[if !mso]><!-->${html}<!--<![endif]-->`
const msoSwap = (modern, outlook) => msoOnly(outlook) + modernOnly(modern)
const msoLines = (html) => html.replace(/\n/g, `${msoOnly("<br>")}\n`)

function msoBox(modernOpen, cellStyle, { dir, gap = 0, color = "" }) {
  const spacer = gap ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td height="${gap}" style="height:${gap}px;font-size:1px;line-height:${gap}px">&nbsp;</td></tr></table>` : ""
  const bgcolor = color ? ` bgcolor="${color}"` : ""
  return {
    open: msoSwap(modernOpen, `${spacer}<table role="presentation" dir="${dir}" width="100%" cellpadding="0" cellspacing="0"><tr><td dir="${dir}"${bgcolor} style="${cellStyle}">`),
    close: msoSwap("</div>", "</td></tr></table>"),
  }
}

function msoButton({ href, text, color, dir, font }) {
  return `<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:48px;v-text-anchor:middle;width:260px" arcsize="17%" stroke="f" fillcolor="${color}"><w:anchorlock/><center dir="${dir}" style="color:#ffffff;font-family:${font};font-size:16px;font-weight:bold">${text}</center></v:roundrect>`
}

function msoMark(ink, accent) {
  const bar = (left, color) => `<v:rect style="position:absolute;left:${left};top:5;width:3;height:9" fillcolor="${color}" stroked="f"/>`
  return `<v:group xmlns:v="urn:schemas-microsoft-com:vml" style="width:23px;height:19px;vertical-align:middle" coordsize="23,19"><v:roundrect style="position:absolute;left:1;top:1;width:21;height:17" arcsize="25%" filled="f" strokecolor="${ink}" strokeweight="2px"/>${bar(7, ink)}${bar(13, accent)}</v:group>&nbsp;&nbsp;`
}

function emailHtml(o, lang) {
  // Margin style: warm paper, ink text, one terracotta accent. Approval mails use the accent
  // for the button; inform mails use ink.
  const rtl = lang === "he"
  const dir = rtl ? "rtl" : "ltr"
  const align = rtl ? "right" : "left"
  const link = o.link || settings().appUrl
  const rows = o.affected || []
  const ink = "#1c1b19", mute = "#77736b", line = "#e6e2da", paper = "#f6f4ef", acc = "#b4441f"
  const btn = o.approveUrl ? acc : ink
  const font = "Assistant,'Segoe UI',Arial,sans-serif"
  const affected = rows.slice(0, AFFECTED_PREVIEW_LIMIT).map((a) => {
    const color = /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : mute
    return `<tr>
<td dir="${dir}" style="padding:10px 0;border-bottom:1px solid ${line};font-weight:600"><bdi dir="auto">${esc(a.target)}</bdi></td>
<td align="${rtl ? "left" : "right"}" style="padding:10px 0;border-bottom:1px solid ${line};color:${mute};font-size:13px;white-space:nowrap"><span style="color:${color}">&#9679;</span> ${esc(a.severity)}</td>
</tr>`
  }).join("")
  const more = rows.length - AFFECTED_PREVIEW_LIMIT
  const affectedMore = more > 0 ? `
<p style="margin:10px 0 0;color:${mute};font-size:14px">${esc(t(lang, more === 1 ? "affectedMoreOne" : "affectedMore", { count: more }))}
<a href="${esc(o.approveUrl || link)}" style="color:${ink}">${esc(t(lang, "affectedAll"))}</a></p>` : ""
  const actionUrl = esc(o.approveUrl || link)
  const actionText = esc(t(lang, o.approveUrl ? "approveBtn" : o.button || "viewBtn"))
  const action = msoSwap(
    `<a class="action" href="${actionUrl}" style="display:inline-block;min-width:200px;text-align:center;padding:12px 28px;background:${btn};border-radius:8px;color:#fff;text-decoration:none;font-size:16px;font-weight:600">${actionText}</a>`,
    msoButton({ href: actionUrl, text: actionText, color: btn, dir, font: "'Segoe UI',Arial,sans-serif" }),
  )
  const note = (key) => `<p style="margin:10px 0 0;font-size:13px;color:${mute}">${esc(t(lang, key))}</p>`
  const clip = (v) => (v.length > 400 ? v.slice(0, 400).trimEnd() + "…" : v)
  const label = (key) => `<span style="color:${mute};font-size:13px;font-weight:600">${esc(t(lang, key))}</span>`
  const text = (key, v) => v ? `
<p style="margin:16px 0 0">${label(key)}<br><span dir="auto" style="white-space:pre-wrap;unicode-bidi:isolate">${msoLines(esc(clip(v)))}</span></p>` : ""
  // Someone's own words, as in the app: a bar beside the text instead of quotation marks.
  const quote = o.quote ? `
${o.quote.label ? `<p style="margin:0 0 4px">${label(o.quote.label)}</p>` : ""}<table role="presentation" dir="${dir}" cellpadding="0" cellspacing="0" style="margin:0 0 22px;text-align:${align}"><tr>
<td dir="${dir}" align="${align}" style="border-${align}:3px solid ${acc};padding:1px 12px"><span dir="auto" style="white-space:pre-wrap;unicode-bidi:isolate">${msoLines(esc(o.quote.text))}</span></td></tr></table>` : ""
  const facts = [
    o.contact ? `${label("contact")} <span dir="auto" style="unicode-bidi:isolate">${esc(o.contact.name)}</span> <a dir="ltr" href="mailto:${esc(o.contact.email)}" style="color:${ink}">${esc(o.contact.email)}</a>` : "",
  ].filter(Boolean).map((x) => `<p style="margin:6px 0 0">${x}</p>`).join("")
  const when = esc(o.when).replace(/\d{2}:\d{2}(?:–\d{2}:\d{2})?/g, '<span dir="ltr" style="direction:ltr;display:inline-block">$&</span>')
  // From → to: two big times with their days, an arrow between, then length and rollback.
  const sp = o.span
  const cell = (key, time, day, al) => `<td dir="${dir}" align="${al}" style="vertical-align:top;width:44%">
<div style="color:${mute};font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase">${esc(t(lang, key))}</div>
<div dir="ltr" style="font-size:28px;line-height:1.15;font-weight:600;color:${ink};font-variant-numeric:tabular-nums">${esc(time)}</div>
<div style="color:${mute};font-size:14px">${esc(day)}</div></td>`
  const arrow = `<td align="center" style="vertical-align:middle;width:12%;color:${acc};font-size:22px;padding-top:14px">${rtl ? "&larr;" : "&rarr;"}</td>`
  const span = sp ? `<table role="presentation" dir="${dir}" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;table-layout:fixed;text-align:${align}"><tr>
${cell("starts", sp.startTime, sp.startDay, align)}${arrow}${cell("ends", sp.endTime, sp.endDay, rtl ? "left" : "right")}</tr></table>` : ""
  const meta = [sp ? esc(sp.length) : "", o.rollback ? `${esc(t(lang, "rollback"))}: ${esc(o.rollback)}` : ""].filter(Boolean)
  // Pause-window logo in plain HTML (many mail clients drop SVG): a frame holding two bars, the second in the accent.
  const bar = (c) => `<span style="display:inline-block;vertical-align:middle;background:${c};width:3px;height:9px;margin:0 1.5px;border-radius:1px"></span>`
  const mark = `<span style="display:inline-block;vertical-align:middle;border:2px solid ${ink};border-radius:5px;padding:3px 4px;line-height:0">${bar(ink)}${bar(acc)}</span>`
  const gap = rtl ? "left" : "right"
  const panel = msoBox(`<div style="background:${paper};border-radius:10px;padding:16px 18px">`, "padding:16px 18px", { dir, color: paper })
  const metaBox = msoBox(
    `<div style="margin-top:${o.span ? 14 : 4}px;padding-top:${o.span ? 12 : 0}px;${o.span ? `border-top:1px solid ${line};` : ""}color:${mute};font-size:14px">`,
    `${o.span ? `padding-top:12px;border-top:1px solid ${line};` : ""}color:${mute};font-size:14px`,
    { dir, gap: o.span ? 14 : 4 },
  )
  const factsBox = msoBox(`<div style="margin-top:14px">`, "padding:0", { dir, gap: 14 })
  const actionBox = msoBox(`<div style="margin-top:28px;text-align:center">`, "text-align:center", { dir, gap: 28 })
  return `<!doctype html><html lang="${lang}" dir="${dir}"><head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
a:hover{text-decoration:underline!important}
.action:hover,.action:focus{opacity:.9;text-decoration:none!important}
a:focus{outline:2px solid ${acc};outline-offset:3px}
@media(max-width:480px){.inset{padding:22px 20px!important}.action{display:block!important}}
</style>${msoOnly("<style>table,td,div,p,span,a,h1,h2{font-family:'Segoe UI',Arial,sans-serif!important}table{border-collapse:collapse}</style>")}</head>
<body dir="${dir}" style="direction:${dir};margin:0;background:${paper};font-family:${font};color:${ink}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(o.downtime)} · ${esc(o.when)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="${dir}" style="background:${paper}"><tr><td align="center" style="padding:28px 16px">${msoOnly(`<table role="presentation" align="center" width="560" dir="${dir}" cellpadding="0" cellspacing="0" style="width:560px"><tr><td width="560" style="width:560px">`)}
<table role="presentation" width="100%" dir="${dir}" cellpadding="0" cellspacing="0" style="max-width:560px;table-layout:fixed;direction:${dir};text-align:${align}">
<tr><td dir="${dir}" align="${align}" style="padding:0 4px 16px;font-size:15px;font-weight:600;color:${ink}">${msoSwap(`<span aria-hidden="true" dir="ltr" style="display:inline-block;margin-${gap}:8px">${mark}</span>`, msoMark(ink, acc))}${esc(settings().senderName)}</td></tr>
<tr><td><table role="presentation" width="100%" dir="${dir}" cellpadding="0" cellspacing="0" style="table-layout:fixed;background:#ffffff;border:1px solid ${line};border-radius:12px;direction:${dir};text-align:${align};word-wrap:break-word;overflow-wrap:anywhere;line-height:1.55;font-size:15px">
<tr><td class="inset" lang="${lang}" dir="${dir}" align="${align}" style="padding:30px 32px">
<h1 style="margin:0;font-size:24px;line-height:1.25;font-weight:600">${esc(o.heading)}</h1>
<p style="margin:12px 0 ${quote ? 10 : 22}px;color:${ink}">${esc(t(lang, "hi", { name: o.person }))}<br>${esc(o.intro)}</p>${quote}
${panel.open}
<h2 dir="auto" style="margin:0 0 4px;font-size:18px;line-height:1.35;font-weight:600">${esc(o.downtime)}</h2>
${o.span ? span : `<div style="color:${mute};font-variant-numeric:tabular-nums">${when}</div>`}${meta.length ? `
${metaBox.open}${meta.join(" &nbsp;·&nbsp; ")}${metaBox.close}` : ""}${panel.close}
${text("purpose", o.purpose)}${text("meaning", o.meaning)}
${affected ? `<p style="margin:22px 0 0">${label("services")} <span style="color:${mute};font-size:13px">(${rows.length})</span></p>
<table role="presentation" dir="${dir}" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;font-size:14px;text-align:${align}">${affected}</table>${affectedMore}` : ""}
${facts ? `${factsBox.open}${facts}${factsBox.close}` : ""}
${actionBox.open}${action}${o.approveUrl ? note("approveNote") : ""}${o.approveUrl && readsReplies() ? note("replyNote") : ""}${o.ics ? note("icsNote") : ""}${actionBox.close}
</td></tr></table></td></tr>
${o.approveUrl ? `<tr><td align="center" style="padding:18px 4px 0;font-size:13px"><a href="${esc(link)}" style="color:${mute}">${esc(t(lang, "footer"))}</a></td></tr>` : ""}
</table>${msoOnly("</td></tr></table>")}</td></tr></table></body></html>`
}

// ---------------------------------------------------------------- calendar invite

const icsText = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n")

// Calendar lines fold at 75 UTF-8 bytes, including the space on continuations.
function foldIcsLine(line) {
  let folded = "", bytes = 0
  for (const character of line) {
    const code = character.codePointAt(0)
    const size = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4
    if (bytes + size > 75) {
      folded += "\r\n "
      bytes = 1
    }
    folded += character
    bytes += size
  }
  return folded
}

// method: REQUEST (new/changed) or CANCEL. Outlook matches updates by UID + SEQUENCE.
function icsFor(d, u, method, affected) {
  if (!d.getString("start")) return null
  const meta = $app.settings().meta
  const where = affected.map((a) => `${a.target} (${a.severity})`).join(", ")
  const lines = [
    "BEGIN:VCALENDAR", "PRODID:-//Downtime//EN", "VERSION:2.0", "CALSCALE:GREGORIAN", `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${d.id}@downtime`,
    `SEQUENCE:${d.getInt("ics_sequence")}`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(toDate(d.getString("start")))}`,
    `DTEND:${icsDate(toDate(d.getString("end")))}`,
    `SUMMARY:${icsText(d.getString("name"))}`,
    `LOCATION:${icsText(where)}`,
    `DESCRIPTION:${icsText([d.getString("purpose"), settings().appUrl + "/downtimes/" + d.id].filter(Boolean).join("\n\n"))}`,
    `ORGANIZER;CN=${icsText(settings().senderName)}:mailto:${meta.senderAddress}`,
    `ATTENDEE;CN=${icsText(u.getString("name"))};ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED;RSVP=FALSE:mailto:${u.email()}`,
    `STATUS:${method === "CANCEL" ? "CANCELLED" : "CONFIRMED"}`,
    "TRANSP:OPAQUE",
    "END:VEVENT", "END:VCALENDAR",
  ]
  return lines.map(foldIcsLine).join("\r\n") + "\r\n"
}

// ---------------------------------------------------------------- sending

// Set when the server reads a mailbox for answers (inbox.go).
const readsReplies = () => !!($os.getenv("IMAP_HOST") || $os.getenv("EWS_URL"))

function send(u, subject, html, ics, replyKey) {
  const meta = $app.settings().meta
  const msg = {
    from: { address: meta.senderAddress, name: settings().senderName },
    to: [{ address: u.email(), name: u.getString("name") }],
    subject,
    html,
  }
  // Mail programs put this id in a reply, which tells us which request it answers.
  if (replyKey) {
    msg.headers = { "Message-ID": `<dt.${replyKey}.${$security.randomString(12)}@${meta.senderAddress.split("@")[1] || "downtime"}>` }
    const replyTo = $os.getenv("REPLY_TO")
    if (replyTo && readsReplies()) msg.headers["Reply-To"] = replyTo
  }
  if (ics) msg.attachments = { "invite.ics": $textReader(ics) }
  $app.newMailClient().send(new MailerMessage(msg))
}

function userById(id) {
  try { return $app.findRecordById("users", id) } catch (_) { return null }
}

function creatorName(d) {
  const c = userById(d.getString("creator"))
  return c ? c.getString("name") : ""
}

// Who to ask about a downtime; older records fall back to the creator.
function contactOf(d) {
  const c = userById(d.getString("contact") || d.getString("creator"))
  return c ? { name: c.getString("name"), email: c.email() } : null
}

function detailsFor(d, lang) {
  const m = d.getInt("rollback_minutes")
  return {
    purpose: d.getString("purpose"), meaning: d.getString("meaning"),
    rollback: m > 0 ? durationLabel(m, lang) : "", contact: contactOf(d),
  }
}

// Email one person about a downtime. kind = invite | resend | changed | rescheduled | postponed |
// cancelled | removed | reminder | started | finished. Returns true if sent.
function notify(p, kind, extra) {
  extra = extra || {}
  const d = extra.downtime || $app.findRecordById("downtimes", p.getString("downtime"))
  const u = extra.user || userById(p.getString("user"))
  if (!u || u.getBool("disabled")) return false
  const lang = emailLang(u)
  const isApprover = p.getString("kind") === "approve"
  const pf = prefs(u)
  if (["changed", "postponed", "cancelled"].indexOf(kind) >= 0 && !pf.changes && !isApprover) return false
  if ((kind === "started" || kind === "finished") && !pf.start_finish) return false

  const o = Object.assign({
    person: u.getString("name"), downtime: d.getString("name"), when: formatWhen(d, lang), span: spanOf(d, lang),
    affected: affectedList(d.id, lang), link: settings().appUrl + "/downtimes/" + d.id,
  }, detailsFor(d, lang))
  const vars = {
    dt: d.getString("name"), by: creatorName(d), lead: extra.lead ? leadLabel(extra.lead, lang) : "",
  }
  let key = kind
  const needsAnswer = isApprover && p.getString("state") === "pending" &&
    ["invite", "resend", "rescheduled"].indexOf(kind) >= 0 && d.getString("status") !== "draft"
  if (kind === "invite" && !isApprover) key = "inform"
  if (needsAnswer) {
    const token = $security.randomString(40)
    p.set("token_hash", $security.sha256(token))
    o.approveUrl = settings().appUrl + "/approve/" + token
  }
  if (isApprover && kind !== "removed" && !p.getString("reply_key")) {
    p.set("reply_key", $security.randomString(24))
    $app.unsafeWithoutHooks().saveNoValidate(p)
  }
  o.heading = t(lang, key + ".heading", vars)
  o.intro = t(lang, (kind === "rescheduled" && needsAnswer ? "rescheduledApprove" : key) + ".intro", vars)
  if (extra.reason) o.quote = { label: "reason", text: extra.reason }
  const subject = t(lang, key + ".subject", vars)

  let ics = null
  if (["invite", "changed", "rescheduled"].indexOf(kind) >= 0) {
    ics = icsFor(d, u, "REQUEST", o.affected)
    o.ics = !!ics
  }
  if (["cancelled", "removed", "postponed"].indexOf(kind) >= 0) ics = icsFor(extra.icsDowntime || d, u, "CANCEL", o.affected)

  send(u, subject, emailHtml(o, lang), ics, isApprover ? p.getString("reply_key") : "")
  if (["invite", "resend", "rescheduled"].indexOf(kind) >= 0) {
    p.set("last_emailed", new DateTime())
    $app.unsafeWithoutHooks().saveNoValidate(p) // don't re-trigger update hooks
  }
  return true
}

// Email everyone on a downtime. Errors are logged, not thrown.
function notifyAll(d, kind, extra) {
  const ps = $app.findRecordsByFilter("downtime_participants", "downtime = {:d}", "", 0, 0, { d: d.id })
  let n = 0
  for (const p of ps) {
    try { if (notify(p, kind, Object.assign({ downtime: d }, extra || {}))) n++ } catch (err) {
      $app.logger().error("email failed", "kind", kind, "participant", p.id, "error", String(err))
    }
  }
  return n
}

// Email all admins (declines, unapproved at start time), or only the ones given.
function notifyAdmins(d, kind, vars, only, extra) {
  notifyUsers(only || $app.findRecordsByFilter("users", "role = 'admin' && disabled != true", "", 0, 0), d, kind, vars, extra)
}

function notifyUsers(users, d, kind, vars, extra) {
  for (const u of users) {
    try {
      const lang = emailLang(u)
      const v = Object.assign({ dt: d.getString("name") }, vars || {})
      send(u, t(lang, kind + ".subject", v), emailHtml(Object.assign({
        person: u.getString("name"), downtime: d.getString("name"), when: formatWhen(d, lang), span: spanOf(d, lang),
        affected: affectedList(d.id, lang), heading: t(lang, kind + ".heading", v), intro: t(lang, kind + ".intro", v),
        link: settings().appUrl + "/downtimes/" + d.id, quote: v.reason ? { text: v.reason } : null,
      }, extra || {}), lang))
    } catch (err) {
      $app.logger().error("email failed", "kind", kind, "error", String(err))
    }
  }
}

// ---------------------------------------------------------------- activity log

function log(downtimeId, type, actorId, subjectId, text, data) {
  try {
    const r = new Record($app.findCollectionByNameOrId("activity"))
    r.set("downtime", downtimeId)
    r.set("type", type)
    r.set("actor", actorId || "")
    r.set("subject", subjectId || "")
    r.set("text", text || "")
    if (data) r.set("data", data)
    $app.save(r)
  } catch (err) {
    $app.logger().error("activity log failed", "type", type, "error", String(err))
  }
}

// ---------------------------------------------------------------- status

const OPEN = ["pending", "approved", "attention"]

// Once the end time has passed an answer can't change anything. Approving it would only
// close it as "finished", though the work never ran. It can be rescheduled or cancelled.
function windowEnded(d) {
  const end = d.getString("end")
  return !!end && toDate(end).getTime() <= Date.now()
}

// Work out pending / approved / attention(declined) from the approvers' answers.
function recomputeStatus(downtimeId) {
  let d
  try { d = $app.findRecordById("downtimes", downtimeId) } catch (_) { return }
  const status = d.getString("status")
  if (OPEN.indexOf(status) < 0) return
  const approvers = $app.findRecordsByFilter("downtime_participants",
    "downtime = {:d} && kind = 'approve'", "", 0, 0, { d: downtimeId })
  const declined = approvers.some((a) => a.getString("state") === "rejected")
  let next = status, reason = d.getString("attention_reason")
  if (declined && !d.getBool("override")) {
    next = "attention"; reason = "declined"
  } else if (d.getBool("override") || approvers.every((a) => a.getString("state") === "approved")) {
    next = "approved"; reason = ""
  } else if (status === "approved" || (status === "attention" && reason === "declined")) {
    next = "pending"; reason = "" // a new approver was added, or the decline was removed
  }
  // Removing the last missing approver must not approve a held window that is already over.
  if (status === "attention" && next === "approved" && windowEnded(d)) return
  if (next === status && reason === d.getString("attention_reason")) return
  d.set("status", next)
  d.set("attention_reason", reason)
  $app.unsafeWithoutHooks().save(d)
  if (next === "approved") log(d.id, "approved_all")
}

function setDecision(p, decision, via, recordedBy, reason) {
  if (decision !== "approved" && decision !== "rejected") throw new BadRequestError("Decision must be approved or rejected.")
  if (p.getString("kind") !== "approve") throw new BadRequestError("This person is informed only and has nothing to approve.")
  const d = $app.findRecordById("downtimes", p.getString("downtime"))
  const status = d.getString("status")
  if (["finished", "cancelled", "draft"].indexOf(status) >= 0) throw new BadRequestError(`This downtime is ${status}.`)
  if (windowEnded(d)) throw new BadRequestError("The window has already ended.")
  const before = p.getString("state")
  p.set("state", decision)
  p.set("via", via)
  p.set("recorded_by", recordedBy || "")
  p.set("decided_at", new DateTime())
  if (reason !== undefined) p.set("reason", reason || "")
  $app.unsafeWithoutHooks().save(p)
  // Their own later answer replaces an email nobody has read yet.
  if (via !== "manual") closeReplies(p, "superseded")
  log(d.id, recordedBy ? "recorded" : decision === "approved" ? "approved" : "declined",
    recordedBy || p.getString("user"), p.getString("user"), reason || "", { decision, via })
  recomputeStatus(d.id)
  if (decision === "rejected" && before !== "rejected" && !d.getBool("override")) {
    const who = userById(p.getString("user"))
    notifyAdmins(d, "declined", { who: who ? who.getString("name") : "" })
  }
}

// ---------------------------------------------------------------- emailed replies

// Tell whoever planned the downtime that a reply waits for them. Only admins can open the card,
// so when the creator no longer is one, all admins are told instead.
function notifyReply(r) {
  const d = $app.findRecordById("downtimes", r.getString("downtime"))
  const who = userById(findParticipant(r.getString("participant")).getString("user"))
  const c = userById(d.getString("creator"))
  const creator = c && c.getString("role") === "admin" && !c.getBool("disabled") ? [c] : null
  notifyAdmins(d, "replied", {
    who: (who && who.getString("name")) || r.getString("from_email"), reason: r.getString("text").slice(0, 1000),
  }, creator, { link: settings().appUrl + "/", button: "replyBtn" })
}

// Close this person's waiting replies, up to and including one when given. A newer one that the
// admin has not seen stays.
function closeReplies(p, outcome, adminId, upTo) {
  const at = new DateTime()
  const rows = $app.findRecordsByFilter("mail_replies", "participant = {:p} && handled = ''" + (upTo ? " && created <= {:c}" : ""),
    "", 0, 0, { p: p.id, c: upTo ? upTo.getString("created") : "" })
  for (const r of rows) {
    r.set("handled", outcome); r.set("handled_by", adminId || ""); r.set("handled_at", at)
    $app.save(r) // with hooks: open browsers refresh
  }
}

// An admin read a reply and says what it means: approved, rejected, or dismissed (not an answer).
function handleReply(r, outcome, adminId) {
  if (["approved", "rejected", "dismissed"].indexOf(outcome) < 0) throw new BadRequestError("Unknown action.")
  if (r.getString("handled")) throw new BadRequestError("This reply was already handled.")
  const p = findParticipant(r.getString("participant"))
  if (outcome !== "dismissed") {
    const text = r.getString("text") || r.getString("subject")
    setDecision(p, outcome, "manual", adminId, outcome === "rejected" ? text.slice(0, 1000) : "")
    log(r.getString("downtime"), "recorded_how", adminId, p.getString("user"), text.slice(0, 2000), { how: "email", from: r.getString("from_email") })
  }
  closeReplies(p, outcome, adminId, r)
}

// Undo: the answer is pending again and the reply is back with the admins.
function reopenReply(r, adminId) {
  const was = r.getString("handled")
  if (["approved", "rejected", "dismissed"].indexOf(was) < 0) throw new BadRequestError("Nothing to undo.")
  const p = findParticipant(r.getString("participant"))
  if (was !== "dismissed" && p.getString("via") === "manual" && p.getString("state") === was) undoDecision(p, adminId)
  const rows = $app.findRecordsByFilter("mail_replies", "participant = {:p} && handled_at = {:at}", "", 0, 0,
    { p: p.id, at: r.getString("handled_at") })
  for (const x of rows) {
    x.set("handled", ""); x.set("handled_by", ""); x.set("handled_at", "")
    $app.save(x)
  }
}

// Take an answer back: the approver is pending again. Admins were emailed about a
// decline, so they get one short correction; approvals were never emailed, so undoing one
// sends nothing.
function undoDecision(p, actorId) {
  if (p.getString("kind") !== "approve") throw new BadRequestError("This person is informed only and has nothing to approve.")
  const before = p.getString("state")
  if (before !== "approved" && before !== "rejected") throw new BadRequestError("There is no answer to undo.")
  const d = $app.findRecordById("downtimes", p.getString("downtime"))
  if (OPEN.indexOf(d.getString("status")) < 0) throw new BadRequestError(`This downtime is ${d.getString("status")}.`)
  const via = p.getString("via")
  p.set("state", "pending"); p.set("via", ""); p.set("recorded_by", ""); p.set("decided_at", ""); p.set("reason", "")
  $app.unsafeWithoutHooks().save(p)
  log(d.id, "undone", actorId, p.getString("user"), "", { decision: before, via })
  recomputeStatus(d.id)
  if (before === "rejected" && !d.getBool("override")) {
    const who = userById(p.getString("user"))
    notifyAdmins(d, "declineWithdrawn", { who: who ? who.getString("name") : "" })
  }
}

// New date or TBD: approvals start over and reminders can fire again.
function resetApprovals(d) {
  const ps = $app.findRecordsByFilter("downtime_participants", "downtime = {:d}", "", 0, 0, { d: d.id })
  for (const p of ps) {
    if (p.getString("kind") === "approve") {
      p.set("state", "pending"); p.set("via", ""); p.set("recorded_by", ""); p.set("decided_at", ""); p.set("reason", "")
      p.set("token_hash", "")
      p.set("reply_key", "") // a reply to the old request is then marked as outdated
      closeReplies(p, "superseded")
      $app.unsafeWithoutHooks().saveNoValidate(p)
    }
    const sent = $app.findRecordsByFilter("reminders_sent", "participant = {:p}", "", 0, 0, { p: p.id })
    for (const r of sent) $app.delete(r)
  }
}

function participantByToken(token) {
  if (!token || token.length < 20) throw new NotFoundError("This link is invalid or has expired.")
  try {
    return $app.findFirstRecordByData("downtime_participants", "token_hash", $security.sha256(token))
  } catch (_) {
    throw new NotFoundError("This link is invalid or has expired.")
  }
}

function approvalView(p) {
  const d = $app.findRecordById("downtimes", p.getString("downtime"))
  const u = userById(p.getString("user"))
  const lang = u ? userLang(u) : settings().language
  return {
    state: p.getString("state"), kind: p.getString("kind"), reason: p.getString("reason"),
    person: u ? u.getString("name") : "", language: lang, by: creatorName(d),
    downtime: {
      name: d.getString("name"), start: d.getString("start"), end: d.getString("end"),
      status: d.getString("status"), purpose: d.getString("purpose"), meaning: d.getString("meaning"),
      rollback_minutes: d.getInt("rollback_minutes"), contact: contactOf(d),
    },
    affected: affectedList(d.id, lang),
  }
}

function findParticipant(id) {
  try { return $app.findRecordById("downtime_participants", id) } catch (_) { throw new NotFoundError("") }
}
function findDowntime(id) {
  try { return $app.findRecordById("downtimes", id) } catch (_) { throw new NotFoundError("") }
}
function adminOnly(e) {
  if (!e.auth || e.auth.getString("role") !== "admin") throw new ForbiddenError("Admins only.")
}

function addReason(p, reason) {
  reason = String(reason || "").trim().slice(0, 1000)
  if (p.getString("state") !== "rejected") throw new BadRequestError("Only a decline can have a reason.")
  if (!reason) return
  p.set("reason", reason)
  $app.unsafeWithoutHooks().save(p)
  const d = $app.findRecordById("downtimes", p.getString("downtime"))
  const u = userById(p.getString("user"))
  log(d.id, "decline_reason", p.getString("user"), p.getString("user"), reason)
  notifyAdmins(d, "declineReason", { who: u ? u.getString("name") : "", reason })
}

// ---------------------------------------------------------------- requests: a draft someone asks an admin to publish

const REVIEW_FIELDS = ["reviewer", "reviewed_by", "reviewed_at", "review_note"]
const ADMIN_ONLY_FIELDS = ["status", "attention_reason", "override", "creator", "contact", "ics_sequence", ...REVIEW_FIELDS]
const ANSWER_FIELDS = ["state", "via", "recorded_by", "reason", "decided_at", "last_emailed", "token_hash", "reply_key"]

const isActiveAdmin = (u) => !!u && u.getString("role") === "admin" && !u.getBool("disabled")
const nameOf = (u) => (u ? u.getString("name") : "")

function startOwnDraft(d, userId) {
  if (!settings().userRequests) throw new ForbiddenError("Only admins can create downtimes right now.")
  for (const field of ADMIN_ONLY_FIELDS) d.set(field, null)
  d.set("status", "draft")
  d.set("creator", userId)
  d.set("contact", userId)
}

function keepAdminFields(d) {
  const before = d.original()
  for (const field of ADMIN_ONLY_FIELDS) d.set(field, before.get(field))
}

function clearAnswer(p) {
  for (const field of ANSWER_FIELDS) p.set(field, null)
}

function isRequest(d) {
  const creator = userById(d.getString("creator"))
  return !!d.getString("reviewer") || (!!creator && creator.getString("role") !== "admin")
}

function ownRequest(e) {
  const d = findDowntime(e.request.pathValue("id"))
  if (d.getString("creator") !== e.auth.id) throw new NotFoundError("")
  if (d.getString("status") !== "draft") throw new BadRequestError("This downtime was already published.")
  return d
}

function setReview(d, values) {
  for (const field of REVIEW_FIELDS) d.set(field, values[field] || null)
}

function requestReview(d, reviewerId, requester) {
  const reviewer = userById(reviewerId)
  if (d.getString("reviewer")) throw new BadRequestError("This request is already in review.")
  if (!isActiveAdmin(reviewer)) throw new BadRequestError("Choose an admin to review it.")
  if (!d.getString("start") || toDate(d.getString("start")).getTime() <= Date.now()) {
    throw new BadRequestError("Set a start time that has not passed.")
  }
  setReview(d, { reviewer: reviewer.id })
  $app.save(d)
  log(d.id, "review_requested", requester.id, reviewer.id)
  notifyUsers([reviewer], d, "reviewRequested", { who: nameOf(requester) }, { button: "reviewBtn" })
}

function takeBackRequest(d, requesterId) {
  if (!d.getString("reviewer")) throw new BadRequestError("This request is not in review.")
  setReview(d, {})
  $app.save(d)
  log(d.id, "review_withdrawn", requesterId)
}

function sendBackRequest(d, note, admin) {
  const text = String(note || "").trim().slice(0, 1000)
  if (d.getString("status") !== "draft" || !d.getString("reviewer")) throw new BadRequestError("This request is not in review.")
  if (!text) throw new BadRequestError("Write a note about what to change.")
  setReview(d, { reviewed_by: admin.id, reviewed_at: new DateTime(), review_note: text })
  $app.save(d)
  log(d.id, "sent_back", admin.id, d.getString("creator"), text)
  notifyRequester(d, "sentBack", admin, { reason: text }, { button: "sentBackBtn" })
}

function notifyRequester(d, kind, admin, vars, extra) {
  const requester = userById(d.getString("creator"))
  if (!requester || requester.getBool("disabled") || requester.id === admin.id) return
  notifyUsers([requester], d, kind, Object.assign({ who: nameOf(admin) }, vars), extra)
}

const isAdmin = (e) => !!e.auth && e.auth.getString("role") === "admin"

module.exports = {
  settings, prefs, toDate, notify, notifyAll, notifyAdmins, log, recomputeStatus, setDecision,
  undoDecision, resetApprovals, participantByToken, findParticipant, findDowntime, adminOnly, addReason, approvalView, handleReply, reopenReply, notifyReply, isAdmin, userById, OPEN, windowEnded,
  startOwnDraft, keepAdminFields, clearAnswer, isRequest, ownRequest, setReview, requestReview, takeBackRequest, sendBackRequest, notifyRequester,
}

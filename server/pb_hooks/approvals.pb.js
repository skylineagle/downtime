/// <reference path="../pb_data/types.d.ts" />
// Custom routes: emailed approve links, in-app decisions, admin actions
// (record, resend, postpone, resolve), suggestions and overlap checks.

// ---------------------------------------------------------------- emailed link (no login)

// Show what the link is for. A GET never changes anything, so mail
// scanners that follow links can't approve by accident.
routerAdd("GET", "/api/approve/{token}", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  return e.json(200, lib.approvalView(lib.participantByToken(e.request.pathValue("token"))))
})

// Decide. A decline is recorded (and admins told) at once; the reason can follow.
routerAdd("POST", "/api/approve/{token}", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const p = lib.participantByToken(e.request.pathValue("token"))
  const body = e.requestInfo().body
  lib.setDecision(p, body.decision, "email", "", body.reason)
  return e.json(200, lib.approvalView(p))
})

// Add or change the decline reason after declining.
routerAdd("POST", "/api/approve/{token}/reason", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const p = lib.participantByToken(e.request.pathValue("token"))
  lib.addReason(p, e.requestInfo().body.reason)
  return e.json(200, lib.approvalView(p))
})

// ---------------------------------------------------------------- in the app

// The logged-in approver decides.
routerAdd("POST", "/api/participants/{id}/decide", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const p = lib.findParticipant(e.request.pathValue("id"))
  if (p.getString("user") !== e.auth.id) throw new NotFoundError("")
  const body = e.requestInfo().body
  if (body.pendingOnly && p.getString("state") !== "pending") throw new BadRequestError("Already answered.")
  lib.setDecision(p, body.decision, "app", "", body.reason)
  return e.json(200, p)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/participants/{id}/reason", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const p = lib.findParticipant(e.request.pathValue("id"))
  if (p.getString("user") !== e.auth.id) throw new NotFoundError("")
  lib.addReason(p, e.requestInfo().body.reason)
  return e.json(200, p)
}, $apis.requireAuth("users"))

// Take back an answer. The approver can undo their own; an admin can undo one they
// (or another admin) recorded for someone. Only while the window is still open.
routerAdd("POST", "/api/participants/{id}/undo", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const p = lib.findParticipant(e.request.pathValue("id"))
  const own = p.getString("user") === e.auth.id
  if (!own && !(lib.isAdmin(e) && p.getString("via") === "manual")) throw new NotFoundError("")
  lib.undoDecision(p, e.auth.id)
  return e.json(200, p)
}, $apis.requireAuth("users"))

// An admin records an answer given by phone or in person.
routerAdd("POST", "/api/participants/{id}/record", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  lib.adminOnly(e)
  const p = lib.findParticipant(e.request.pathValue("id"))
  const body = e.requestInfo().body
  const how = ["phone", "in_person", "other"].indexOf(body.how) >= 0 ? body.how : "other"
  lib.setDecision(p, body.decision, "manual", e.auth.id, body.note || "")
  lib.log(p.getString("downtime"), "recorded_how", e.auth.id, p.getString("user"), body.note || "", { how })
  return e.json(200, p)
}, $apis.requireAuth("users"))

// An admin says what an emailed reply means, or takes that back ("reopen").
routerAdd("POST", "/api/replies/{id}/handle", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  lib.adminOnly(e)
  let r
  try { r = $app.findRecordById("mail_replies", e.request.pathValue("id")) } catch (_) { throw new NotFoundError("") }
  const action = e.requestInfo().body.action
  if (action === "reopen") lib.reopenReply(r, e.auth.id)
  else lib.handleReply(r, action, e.auth.id)
  return e.noContent(204)
}, $apis.requireAuth("users"))

// Re-send emails (default: approvers who haven't answered).
routerAdd("POST", "/api/downtimes/{id}/resend", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  lib.adminOnly(e)
  const d = lib.findDowntime(e.request.pathValue("id"))
  if (d.getString("status") === "draft") throw new BadRequestError("Publish the draft first.")
  const ids = (e.requestInfo().body.participantIds || []).filter(Boolean)
  const ps = ids.length
    ? $app.findRecordsByIds("downtime_participants", ids)
    : $app.findRecordsByFilter("downtime_participants",
      "downtime = {:d} && kind = 'approve' && state = 'pending'", "", 0, 0, { d: d.id })
  let sent = 0
  for (const p of ps) {
    if (p.getString("downtime") !== d.id) continue
    try { if (lib.notify(p, "resend", { downtime: d })) sent++ } catch (err) {
      $app.logger().error("resend failed", "participant", p.id, "error", String(err))
    }
  }
  lib.log(d.id, "reminded", e.auth.id, "", "", { count: sent })
  return e.json(200, { sent })
}, $apis.requireAuth("users"))

// Postpone or reschedule. With start/end: a new date, approvals start over.
// With tbd: postponed with no date until an admin reschedules it.
routerAdd("POST", "/api/downtimes/{id}/reschedule", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  lib.adminOnly(e)
  const d = lib.findDowntime(e.request.pathValue("id"))
  if (["finished", "cancelled", "started"].indexOf(d.getString("status")) >= 0) {
    throw new BadRequestError(`This downtime is ${d.getString("status")}.`)
  }
  const body = e.requestInfo().body
  const reason = String(body.reason || "").trim().slice(0, 500)
  const wasDraft = d.getString("status") === "draft"

  if (body.tbd) {
    if (!wasDraft) lib.notifyAll(d, "postponed", { reason }) // cancels calendar entries while the old dates are known
    d.set("start", ""); d.set("end", "")
    d.set("status", wasDraft ? "draft" : "postponed")
  } else {
    const start = lib.toDate(body.start), end = lib.toDate(body.end)
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) throw new BadRequestError("The end must be after the start.")
    d.set("start", start.toISOString().replace("T", " "))
    d.set("end", end.toISOString().replace("T", " "))
    d.set("status", wasDraft ? "draft" : "pending")
  }
  d.set("attention_reason", "")
  d.set("override", false)
  d.set("ics_sequence", d.getInt("ics_sequence") + 1)
  $app.unsafeWithoutHooks().save(d)
  if (wasDraft) return e.json(200, d)

  lib.resetApprovals(d)
  lib.log(d.id, body.tbd ? "postponed" : "rescheduled", e.auth.id, "", reason,
    body.tbd ? null : { to: [d.getString("start"), d.getString("end")] })
  if (!body.tbd) {
    lib.notifyAll(d, "rescheduled", { reason })
    lib.recomputeStatus(d.id)
  }
  return e.json(200, d)
}, $apis.requireAuth("users"))

// Resolve "needs attention": go ahead anyway, or cancel.
routerAdd("POST", "/api/downtimes/{id}/resolve", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  lib.adminOnly(e)
  const d = lib.findDowntime(e.request.pathValue("id"))
  const action = e.requestInfo().body.action
  if (action === "proceed") {
    if (lib.OPEN.indexOf(d.getString("status")) < 0) throw new BadRequestError("Nothing to resolve.")
    if (lib.windowEnded(d)) throw new BadRequestError("The window has already ended.")
    d.set("override", true)
    d.set("status", "approved")
    d.set("attention_reason", "")
    $app.unsafeWithoutHooks().save(d)
    lib.log(d.id, "override", e.auth.id)
    // The cron starts it within a minute if the start time has passed.
  } else if (action === "undo_proceed") {
    // Only before the window starts: after that the cron may already have started it.
    if (!d.getBool("override") || d.getString("status") !== "approved") throw new BadRequestError("Nothing to undo.")
    if (lib.toDate(d.getString("start")).getTime() <= Date.now()) throw new BadRequestError("The window has already started.")
    d.set("override", false)
    $app.unsafeWithoutHooks().save(d)
    lib.log(d.id, "override_undone", e.auth.id)
    lib.recomputeStatus(d.id)
  } else if (action === "cancel") {
    if (["finished", "cancelled"].indexOf(d.getString("status")) >= 0) throw new BadRequestError("Already over.")
    const wasDraft = d.getString("status") === "draft"
    const body = e.requestInfo().body
    const reason = String(body.reason || "").trim().slice(0, 500)
    const quiet = body.notify === false // anything else emails, as it always did
    const request = wasDraft && lib.isRequest(d)
    if (request) lib.setReview(d, {})
    d.set("status", "cancelled")
    $app.unsafeWithoutHooks().save(d)
    lib.log(d.id, "cancelled", e.auth.id, "", reason, quiet && !wasDraft ? { quiet: true } : null)
    if (!wasDraft && !quiet) lib.notifyAll(d, "cancelled", { reason })
    if (request) lib.notifyRequester(d, "cancelled", e.auth, { reason })
  } else {
    throw new BadRequestError("Unknown action.")
  }
  return e.json(200, d)
}, $apis.requireAuth("users"))

// ---------------------------------------------------------------- requests

routerAdd("POST", "/api/downtimes/{id}/request-review", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const d = lib.ownRequest(e)
  lib.requestReview(d, String(e.requestInfo().body.reviewer || ""), e.auth)
  return e.json(200, d)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/downtimes/{id}/take-back", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  const d = lib.ownRequest(e)
  lib.takeBackRequest(d, e.auth.id)
  return e.json(200, d)
}, $apis.requireAuth("users"))

routerAdd("POST", "/api/downtimes/{id}/send-back", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  lib.adminOnly(e)
  const d = lib.findDowntime(e.request.pathValue("id"))
  lib.sendBackRequest(d, e.requestInfo().body.note, e.auth)
  return e.json(200, d)
}, $apis.requireAuth("users"))

// ---------------------------------------------------------------- helpers for the plan form

// Groups used before on downtimes that affected these systems.
routerAdd("GET", "/api/suggest/groups", (e) => {
  const ids = String(e.request.url.query().get("targets") || "").split(",").filter(Boolean).slice(0, 20)
  if (!ids.length) return e.json(200, [])
  const params = {}
  const marks = ids.map((id, i) => { params["t" + i] = id; return `{:t${i}}` }).join(",")
  const rows = arrayOf(new DynamicModel({ group_name: "", kind: "", uses: 0 }))
  $app.db().newQuery(`
    SELECT p.group_name AS group_name, p.kind AS kind, COUNT(DISTINCT p.downtime) AS uses
    FROM downtime_participants p
    JOIN downtime_affected a ON a.downtime = p.downtime
    WHERE a.target IN (${marks}) AND p.group_name != ''
    GROUP BY p.group_name, p.kind
    ORDER BY uses DESC
    LIMIT 10`).bind(params).all(rows)
  const out = []
  for (const r of rows) {
    try {
      const g = $app.findFirstRecordByData("groups", "name", r.group_name)
      out.push({ groupId: g.id, name: r.group_name, kind: r.kind, uses: r.uses })
    } catch (_) {} // group was deleted since
  }
  return e.json(200, out)
}, $apis.requireAuth("users"))

// Other downtimes that touch the same systems at an overlapping time.
routerAdd("GET", "/api/overlaps", (e) => {
  const q = e.request.url.query()
  const ids = String(q.get("targets") || "").split(",").filter(Boolean).slice(0, 50)
  const start = q.get("start"), end = q.get("end"), exclude = q.get("exclude") || ""
  if (!ids.length || !start || !end) return e.json(200, [])
  // PocketBase stores UTC dates with a space, while browser ISO strings use T.
  const params = { start: start.replace("T", " "), end: end.replace("T", " "), exclude }
  const marks = ids.map((id, i) => { params["t" + i] = id; return `{:t${i}}` }).join(",")
  const rows = arrayOf(new DynamicModel({ id: "", name: "", start: "", end: "", status: "", target: "" }))
  $app.db().newQuery(`
    SELECT d.id AS id, d.name AS name, d.start AS start, d.end AS end, d.status AS status, a.target AS target
    FROM downtimes d JOIN downtime_affected a ON a.downtime = d.id
    WHERE a.target IN (${marks}) AND d.id != {:exclude}
      AND d.status NOT IN ('cancelled', 'draft', 'finished', 'postponed')
      AND d.start < {:end} AND d.end > {:start}
    ORDER BY d.start`).bind(params).all(rows)
  return e.json(200, rows)
}, $apis.requireAuth("users"))

// ---------------------------------------------------------------- users

// Set a local password after AD/code login (no old password needed).
routerAdd("POST", "/api/me/password", (e) => {
  const pw = String(e.requestInfo().body.password || "")
  if (pw.length < 8) throw new BadRequestError("Password must be at least 8 characters.")
  const u = $app.findRecordById("users", e.auth.id)
  u.setPassword(pw)
  u.set("password_set", true)
  $app.save(u)
  return $apis.recordAuthResponse(e, u, "password")
}, $apis.requireAuth("users"))

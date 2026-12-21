/// <reference path="../pb_data/types.d.ts" />
// Emails and activity for changes made through the API, plus the minute cron
// for status changes and personal reminders.

// ---------------------------------------------------------------- downtimes (admin edits via the API)

onRecordCreateRequest((e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!e.record.getString("status")) e.record.set("status", "pending")
  if (e.auth) e.record.set("creator", e.auth.id)
  if (!lib.isAdmin(e) && !e.hasSuperuserAuth()) lib.startOwnDraft(e.record, e.auth.id)
  e.next()
  lib.log(e.record.id, e.record.getString("status") === "draft" ? "drafted" : "created", e.auth && e.auth.id)
  lib.recomputeStatus(e.record.id) // no approvers = approved right away
}, "downtimes")

onRecordUpdateRequest((e) => {
  const lib = require(`${__hooks}/lib.js`)
  const trusted = lib.isAdmin(e) || e.hasSuperuserAuth()
  if (!trusted) lib.keepAdminFields(e.record)
  const before = e.record.original()
  const was = before.getString("status")
  const now = e.record.getString("status")
  const timeChanged = before.getString("start") !== e.record.getString("start") ||
    before.getString("end") !== e.record.getString("end")
  if (timeChanged) e.record.set("ics_sequence", before.getInt("ics_sequence") + 1)
  const publishedRequest = was === "draft" && now === "pending" && !!e.auth && lib.isRequest(before)
  if (publishedRequest) lib.setReview(e.record, { reviewer: before.getString("reviewer"), reviewed_by: e.auth.id, reviewed_at: new DateTime() })
  e.next()

  const d = e.record
  const actor = e.auth && e.auth.id
  if (was === "draft" && now !== "draft") {
    // Publishing a draft: everyone gets their first email now. A draft made only to set
    // things up a moment ago (the plan form does this) is logged as plainly "created".
    const acts = $app.findRecordsByFilter("activity", "downtime = {:d}", "", 0, 0, { d: d.id })
    const fresh = acts.length === 1 && acts[0].getString("type") === "drafted" &&
      Date.now() - lib.toDate(acts[0].getString("created")).getTime() < 5 * 60000
    if (fresh) $app.delete(acts[0])
    lib.log(d.id, fresh ? "created" : "published", actor)
    lib.notifyAll(d, "invite")
    lib.recomputeStatus(d.id)
    if (publishedRequest) lib.notifyRequester(d, "requestPublished", e.auth)
    return
  }
  if (now === "draft") return
  if (now === "cancelled" && was !== "cancelled") {
    lib.log(d.id, "cancelled", actor)
    lib.notifyAll(d, "cancelled")
    return
  }
  if (timeChanged) {
    lib.log(d.id, "edited", actor, "", "", {
      from: [before.getString("start"), before.getString("end")], to: [d.getString("start"), d.getString("end")],
    })
    lib.notifyAll(d, "changed")
  } else if (["name", "purpose", "meaning", "rollback_minutes", "contact"].some((f) => before.getString(f) !== d.getString(f))) {
    lib.log(d.id, "edited", actor)
  }
}, "downtimes")

// ---------------------------------------------------------------- participants

onRecordCreateRequest((e) => {
  const lib = require(`${__hooks}/lib.js`)
  if (!lib.isAdmin(e) && !e.hasSuperuserAuth()) lib.clearAnswer(e.record)
  if (e.record.getString("kind") === "approve" && !e.record.getString("state")) e.record.set("state", "pending")
  e.next()
  const d = $app.findRecordById("downtimes", e.record.getString("downtime"))
  if (d.getString("status") === "draft") return // emailed on publish
  lib.log(d.id, "participant_added", e.auth && e.auth.id, e.record.getString("user"), "", { kind: e.record.getString("kind") })
  if (d.getString("status") !== "cancelled" && d.getString("status") !== "finished") {
    try { lib.notify(e.record, "invite", { downtime: d }) } catch (err) {
      $app.logger().error("invite email failed", "participant", e.record.id, "error", String(err))
    }
  }
  lib.recomputeStatus(d.id)
}, "downtime_participants")

onRecordUpdateRequest((e) => {
  e.next()
  require(`${__hooks}/lib.js`).recomputeStatus(e.record.getString("downtime"))
}, "downtime_participants")

onRecordDeleteRequest((e) => {
  const lib = require(`${__hooks}/lib.js`)
  let d = null
  try { d = $app.findRecordById("downtimes", e.record.getString("downtime")) } catch (_) {}
  // Tell them before the row is gone, so their calendar entry is removed.
  if (d && ["draft", "cancelled", "finished"].indexOf(d.getString("status")) < 0) {
    try { lib.notify(e.record, "removed", { downtime: d }) } catch (_) {}
  }
  e.next()
  if (d) {
    lib.log(d.id, "participant_removed", e.auth && e.auth.id, e.record.getString("user"))
    lib.recomputeStatus(d.id)
  }
}, "downtime_participants")

// ---------------------------------------------------------------- an approver answered by email

onRecordAfterCreateSuccess((e) => {
  e.next()
  try { require(`${__hooks}/lib.js`).notifyReply(e.record) } catch (err) {
    $app.logger().error("reply notice failed", "reply", e.record.id, "error", String(err))
  }
}, "mail_replies")

// ---------------------------------------------------------------- users: block disabled, track last seen

onRecordAuthRequest((e) => {
  if (e.record.getBool("disabled")) throw new ForbiddenError("This account is disabled.")
  e.record.set("last_seen", new DateTime())
  $app.unsafeWithoutHooks().saveNoValidate(e.record)
  e.next()
}, "users")

// ---------------------------------------------------------------- cron

cronAdd("downtime_tick", "* * * * *", () => {
  const lib = require(`${__hooks}/lib.js`)
  const fmt = (d) => d.toISOString().replace("T", " ")
  const now = new Date()
  const q = (filter, params) => $app.findRecordsByFilter("downtimes", filter, "", 0, 0, params || {})

  const setStatus = (d, status, reason) => {
    d.set("status", status)
    d.set("attention_reason", reason || "")
    $app.unsafeWithoutHooks().save(d)
  }

  // Started ones finish at their end time.
  for (const d of q("status = 'started' && end <= {:now}", { now: fmt(now) })) {
    setStatus(d, "finished")
    lib.log(d.id, "finished")
    lib.notifyAll(d, "finished")
  }
  // Approved ones start at their start time (or right away if an admin went ahead late).
  for (const d of q("status = 'approved' && start <= {:now} && end > {:now}", { now: fmt(now) })) {
    setStatus(d, "started")
    lib.log(d.id, "started")
    lib.notifyAll(d, "started")
  }
  // Approved but the whole window already passed: just finish it.
  for (const d of q("status = 'approved' && end <= {:now}", { now: fmt(now) })) {
    setStatus(d, "finished")
    lib.log(d.id, "finished")
  }
  // Not fully approved at start time: don't start, ask the admins.
  for (const d of q("status = 'pending' && start <= {:now}", { now: fmt(now) })) {
    setStatus(d, "attention", "unapproved")
    lib.log(d.id, "attention", "", "", "", { reason: "unapproved" })
    lib.notifyAdmins(d, "unapproved")
  }

  // Personal reminders, looking up to 14 days ahead.
  const horizon = new Date(now.getTime() + 14 * 86400000)
  const defaults = lib.settings().reminders
  for (const d of q("(status = 'pending' || status = 'approved' || status = 'attention') && start > {:now} && start <= {:h}",
    { now: fmt(now), h: fmt(horizon) })) {
    const start = lib.toDate(d.getString("start")).getTime()
    const ps = $app.findRecordsByFilter("downtime_participants", "downtime = {:d} && state != 'rejected'", "", 0, 0, { d: d.id })
    for (const p of ps) {
      const u = lib.userById(p.getString("user"))
      if (!u || u.getBool("disabled")) continue
      if (lib.prefs(u).approve_only && p.getString("kind") !== "approve") continue
      const personal = JSON.parse(u.getString("reminder_offsets") || "null")
      const offsets = Array.isArray(personal) ? personal : defaults // [] = no reminders
      const added = lib.toDate(p.getString("created")).getTime()
      for (const m of offsets) {
        const due = start - m * 60000
        // Due now, and the window opened after the person was added.
        if (now.getTime() < due || due < added) continue
        try {
          $app.findFirstRecordByFilter("reminders_sent", "participant = {:p} && offset = {:o}", { p: p.id, o: m })
          continue // already sent
        } catch (_) {}
        try {
          lib.notify(p, "reminder", { downtime: d, user: u, lead: m })
          const r = new Record($app.findCollectionByNameOrId("reminders_sent"))
          r.set("participant", p.id)
          r.set("offset", m)
          $app.save(r)
        } catch (err) {
          $app.logger().error("reminder failed", "participant", p.id, "error", String(err))
        }
      }
    }
  }
})

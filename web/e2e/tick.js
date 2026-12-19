// Installed only in the temporary E2E server. Execute the real scheduled job on demand.
routerAdd("POST", "/api/e2e/tick", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  lib.adminOnly(e)
  $app.cron().jobs().find(job => job.id() === "downtime_tick").run()
  return e.noContent(204)
}, $apis.requireAuth("users"))

// Give an account an app password, standing in for someone setting it in Settings.
routerAdd("POST", "/api/e2e/password", (e) => {
  require(`${__hooks}/lib.js`).adminOnly(e)
  const body = e.requestInfo().body
  const u = $app.findAuthRecordByEmail("users", String(body.email))
  u.setPassword(String(body.password))
  u.set("password_set", true)
  $app.save(u)
  return e.noContent(204)
}, $apis.requireAuth("users"))

// Put an emailed answer in front of the admins, standing in for the mailbox reader (inbox.go).
routerAdd("POST", "/api/e2e/reply", (e) => {
  require(`${__hooks}/lib.js`).adminOnly(e)
  const body = e.requestInfo().body
  const p = $app.findRecordById("downtime_participants", String(body.participant))
  const r = new Record($app.findCollectionByNameOrId("mail_replies"))
  r.set("participant", p.id); r.set("downtime", p.getString("downtime"))
  r.set("text", body.text); r.set("from_email", body.from); r.set("subject", "Re: approval")
  r.set("message_id", $security.randomString(20)); r.set("received_at", new DateTime())
  $app.save(r)
  return e.noContent(204)
}, $apis.requireAuth("users"))

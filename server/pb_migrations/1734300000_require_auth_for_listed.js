/// <reference path="../pb_data/types.d.ts" />
// Downtime visibility rules matched signed-out requests when a downtime had no
// participants (an empty back-relation compared equal to the empty auth id).
// Require a signed-in user before any of the participant checks.
const STAFF = '(@request.auth.role = "admin" || @request.auth.role = "viewer")'
const AUTHED = '@request.auth.id != ""'

migrate((app) => {
  const set = (name, rule) => {
    const c = app.findCollectionByNameOrId(name)
    c.listRule = rule
    c.viewRule = rule
    app.save(c)
  }
  set("downtimes", `${AUTHED} && (${STAFF} || (status != "draft" && downtime_participants_via_downtime.user ?= @request.auth.id))`)
  const DT = `${AUTHED} && (${STAFF} || (downtime.status != "draft" && downtime.downtime_participants_via_downtime.user ?= @request.auth.id))`
  for (const name of ["downtime_participants", "downtime_affected", "activity"]) set(name, DT)
}, (app) => {
  const set = (name, rule) => {
    const c = app.findCollectionByNameOrId(name)
    c.listRule = rule
    c.viewRule = rule
    app.save(c)
  }
  set("downtimes", `${STAFF} || (status != "draft" && downtime_participants_via_downtime.user ?= @request.auth.id)`)
  const DT = `${STAFF} || (downtime.status != "draft" && downtime.downtime_participants_via_downtime.user ?= @request.auth.id)`
  for (const name of ["downtime_participants", "downtime_affected", "activity"]) set(name, DT)
})

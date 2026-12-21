/// <reference path="../pb_data/types.d.ts" />
const AUTHED = '@request.auth.id != ""'
const ADMIN = '@request.auth.role = "admin"'
const STAFF = `(${ADMIN} || @request.auth.role = "viewer")`
const DETAILS = ["downtime_participants", "downtime_affected"]

const listedBefore = (path, participants) =>
  `${AUTHED} && (${STAFF} || (${path}status != "draft" && ${participants}.user ?= @request.auth.id))`
const listed = (path, participants) =>
  `${AUTHED} && (${STAFF} || ${path}creator = @request.auth.id || (${path}status != "draft" && ${participants}.user ?= @request.auth.id))`
const editable = (path) =>
  `${AUTHED} && (${ADMIN} || (${path}creator = @request.auth.id && ${path}status = "draft" && ${path}reviewer = ""))`

const setRules = (app, name, rules) => {
  const collection = app.findCollectionByNameOrId(name)
  Object.assign(collection, rules)
  app.save(collection)
}
const setVisibility = (app, rule) => {
  const own = rule("", "downtime_participants_via_downtime")
  const related = rule("downtime.", "downtime.downtime_participants_via_downtime")
  setRules(app, "downtimes", { listRule: own, viewRule: own })
  for (const name of DETAILS) setRules(app, name, { listRule: related, viewRule: related })
  setRules(app, "activity", {
    listRule: related, viewRule: related,
    createRule: `(${related}) && @request.body.type = "comment" && @request.body.actor = @request.auth.id`,
  })
}

migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  const downtimes = app.findCollectionByNameOrId("downtimes")
  downtimes.fields.add(new RelationField({ name: "reviewer", collectionId: users.id, maxSelect: 1 }))
  downtimes.fields.add(new RelationField({ name: "reviewed_by", collectionId: users.id, maxSelect: 1 }))
  downtimes.fields.add(new DateField({ name: "reviewed_at" }))
  downtimes.fields.add(new TextField({ name: "review_note", max: 1000 }))
  app.save(downtimes)

  setVisibility(app, listed)
  setRules(app, "downtimes", { createRule: AUTHED, updateRule: editable(""), deleteRule: editable("") })
  setRules(app, "downtime_participants", { createRule: editable("downtime."), deleteRule: editable("downtime.") })
  setRules(app, "downtime_affected", {
    createRule: editable("downtime."), deleteRule: editable("downtime."),
    updateRule: `${editable("downtime.")} && (${ADMIN} || @request.body.downtime:changed = false)`,
  })
  for (const name of ["targets", "tags"]) setRules(app, name, { createRule: AUTHED })
}, (app) => {
  setVisibility(app, listedBefore)
  for (const name of ["downtimes", ...DETAILS]) setRules(app, name, { createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN })
  for (const name of ["targets", "tags"]) setRules(app, name, { createRule: ADMIN })
  const downtimes = app.findCollectionByNameOrId("downtimes")
  for (const name of ["reviewer", "reviewed_by", "reviewed_at", "review_note"]) downtimes.fields.removeByName(name)
  app.save(downtimes)
})

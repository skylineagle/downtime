/// <reference path="../pb_data/types.d.ts" />
// Emailed answers from approvers who can't open the app. The server reads them from a
// mailbox (inbox.go); an admin reads each one and records what it means.
const ADMIN = '@request.auth.role = "admin"'

migrate((app) => {
  const participants = app.findCollectionByNameOrId("downtime_participants")
  // Goes into the Message-ID of our emails, so a reply says which request it answers.
  participants.fields.add(new TextField({ name: "reply_key", hidden: true }))
  app.save(participants)

  const c = new Collection({ type: "base", name: "mail_replies", listRule: ADMIN, viewRule: ADMIN })
  for (const f of [
    new RelationField({ name: "downtime", collectionId: app.findCollectionByNameOrId("downtimes").id, maxSelect: 1, required: true, cascadeDelete: true }),
    new RelationField({ name: "participant", collectionId: participants.id, maxSelect: 1, required: true, cascadeDelete: true }),
    new TextField({ name: "from_email", max: 320 }),
    new TextField({ name: "subject", max: 500 }),
    new TextField({ name: "text", max: 5000 }),
    new BoolField({ name: "outdated" }), // answers a request sent before the downtime moved
    new DateField({ name: "received_at" }),
    new TextField({ name: "message_id", required: true, max: 1000, hidden: true }),
    // empty = waiting for an admin; superseded = answered or rescheduled since
    new SelectField({ name: "handled", values: ["approved", "rejected", "dismissed", "superseded"], maxSelect: 1 }),
    new RelationField({ name: "handled_by", collectionId: app.findCollectionByNameOrId("users").id, maxSelect: 1 }),
    new DateField({ name: "handled_at" }),
    new AutodateField({ name: "created", onCreate: true }),
    new AutodateField({ name: "updated", onCreate: true, onUpdate: true }),
  ]) c.fields.add(f)
  c.indexes = [
    "CREATE UNIQUE INDEX idx_mail_replies_message ON mail_replies (message_id)",
    "CREATE INDEX idx_mail_replies_participant ON mail_replies (participant, handled)",
  ]
  app.save(c)
}, (app) => {
  app.delete(app.findCollectionByNameOrId("mail_replies"))
  const participants = app.findCollectionByNameOrId("downtime_participants")
  participants.fields.removeByName("reply_key")
  app.save(participants)
})

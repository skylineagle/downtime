/// <reference path="../pb_data/types.d.ts" />
// Files attached to a downtime. Whoever can see the downtime can open them; whoever can edit it can add and remove them.
migrate((app) => {
  const downtimes = app.findCollectionByNameOrId("downtimes")
  const users = app.findCollectionByNameOrId("users")
  const authed = `@request.auth.id != ""`
  const listed = `${authed} && (@request.auth.role = "admin" || @request.auth.role = "viewer" || downtime.creator = @request.auth.id || (downtime.status != "draft" && downtime.downtime_participants_via_downtime.user ?= @request.auth.id))`
  const editable = `${authed} && (@request.auth.role = "admin" || (downtime.creator = @request.auth.id && downtime.status = "draft" && downtime.reviewer = ""))`
  // PocketBase reads an unset size as 5 MB; this is the largest it takes, so there is no limit of ours.
  const unlimited = Number.MAX_SAFE_INTEGER
  const attachments = new Collection({
    type: "base", name: "downtime_attachments",
    listRule: listed, viewRule: listed, deleteRule: editable,
    createRule: `${editable} && @request.body.uploader = @request.auth.id`,
  })
  for (const field of [
      new RelationField({ name: "downtime", collectionId: downtimes.id, maxSelect: 1, required: true, cascadeDelete: true }),
      new FileField({ name: "file", required: true, protected: true, maxSelect: 1, maxSize: unlimited, thumbs: ["0x160"] }),
      // PocketBase renames stored files, so the name people see is kept beside it.
      new TextField({
        name: "name", required: true, max: 255,
      pattern: "(?i)\\.(png|jpe?g|gif|webp|bmp|avif|svg|pdf|docx?|pptx?|xlsx?|xlsm|txt|md|markdown|csv|tsv|json|ndjson|log|xml|ya?ml|toml|ini|conf|cfg|properties|sql|sh|ps1|bat|py|js|ts|css|html?|rst|tex|diff|patch|env|reg|cmd|vbs|psm1|jsx|tsx|scss|go|rs|java|cs|c|h|cpp|rb|php|tf|hcl)$",
      }),
      new NumberField({ name: "size", onlyInt: true, min: 0 }),
      new RelationField({ name: "uploader", collectionId: users.id, maxSelect: 1 }),
      new AutodateField({ name: "created", onCreate: true }),
  ]) attachments.fields.add(field)
  attachments.indexes = ["CREATE INDEX idx_attachments_downtime ON downtime_attachments (downtime)"]
  app.save(attachments)
}, (app) => {
  app.delete(app.findCollectionByNameOrId("downtime_attachments"))
})

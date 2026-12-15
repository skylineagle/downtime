/// <reference path="../pb_data/types.d.ts" />
// Split the free-form description into purpose and meaning, and record how long a rollback
// takes and who to ask about the downtime.
migrate((app) => {
  const downtimes = app.findCollectionByNameOrId("downtimes")
  const users = app.findCollectionByNameOrId("users")
  downtimes.fields.add(new EditorField({ name: "purpose" }))
  downtimes.fields.add(new EditorField({ name: "meaning" }))
  downtimes.fields.add(new NumberField({ name: "rollback_minutes", onlyInt: true, min: 0 }))
  downtimes.fields.add(new RelationField({ name: "contact", collectionId: users.id, maxSelect: 1 }))
  app.save(downtimes)
  // Existing descriptions become the purpose; the creator stays the contact.
  app.db().newQuery("UPDATE downtimes SET purpose = description, contact = creator").execute()
  downtimes.fields.removeByName("description")
  app.save(downtimes)
}, (app) => {
  const downtimes = app.findCollectionByNameOrId("downtimes")
  downtimes.fields.add(new EditorField({ name: "description" }))
  app.save(downtimes)
  app.db().newQuery(
    "UPDATE downtimes SET description = trim(purpose || CASE WHEN meaning != '' THEN char(10) || char(10) || meaning ELSE '' END)",
  ).execute()
  for (const name of ["purpose", "meaning", "rollback_minutes", "contact"]) downtimes.fields.removeByName(name)
  app.save(downtimes)
})

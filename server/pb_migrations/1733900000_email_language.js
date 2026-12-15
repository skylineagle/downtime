/// <reference path="../pb_data/types.d.ts" />
// Email defaults are independent of the interface language.
migrate((app) => {
  const collection = app.findCollectionByNameOrId("app_settings")
  collection.fields.add(new SelectField({ name: "email_language", values: ["he", "en"], maxSelect: 1 }))
  app.save(collection)
  const settings = app.findRecordById("app_settings", "app000000000000")
  settings.set("email_language", "he")
  app.save(settings)
}, (app) => {
  const collection = app.findCollectionByNameOrId("app_settings")
  collection.fields.removeByName("email_language")
  app.save(collection)
})

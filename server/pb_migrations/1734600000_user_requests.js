/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("app_settings")
  collection.fields.add(new BoolField({ name: "user_requests" }))
  app.save(collection)
  const settings = app.findRecordById("app_settings", "app000000000000")
  settings.set("user_requests", true)
  app.save(settings)
}, (app) => {
  const collection = app.findCollectionByNameOrId("app_settings")
  collection.fields.removeByName("user_requests")
  app.save(collection)
})

/// <reference path="../pb_data/types.d.ts" />
// Sign-in goes through /api/auth/login only (directory, then app password), so the
// emailed one-time code and PocketBase's own password endpoint are turned off.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  users.otp.enabled = false
  users.passwordAuth.enabled = false
  app.save(users)
}, (app) => {
  const users = app.findCollectionByNameOrId("users")
  users.otp.enabled = true
  users.passwordAuth.enabled = true
  app.save(users)
})

// Installed only in the temporary E2E server. Execute the real scheduled job on demand.
routerAdd("POST", "/api/e2e/tick", (e) => {
  const lib = require(`${__hooks}/lib.js`)
  lib.adminOnly(e)
  $app.cron().jobs().find(job => job.id() === "downtime_tick").run()
  return e.noContent(204)
}, $apis.requireAuth("users"))

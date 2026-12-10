/// <reference path="../pb_data/types.d.ts" />
// Staff emails are shown across the app (pickers, "who gets emailed"), so make
// them visible to signed-in users. pb_hooks/users.pb.js keeps new users this way.
migrate((app) => {
  app.db().newQuery("UPDATE users SET emailVisibility = TRUE").execute();
}, (app) => {
  app.db().newQuery("UPDATE users SET emailVisibility = FALSE").execute();
});

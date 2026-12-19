/// <reference path="../pb_data/types.d.ts" />
// The handoff note feature is gone: drop its notes and edit events from activity.
// activity.type is free text, so there are no select options to remove.
migrate((app) => {
  app.db().newQuery("DELETE FROM activity WHERE type IN ('handoff', 'handoff_edited')").execute()
}, () => {
  // Deleted notes cannot be restored.
})

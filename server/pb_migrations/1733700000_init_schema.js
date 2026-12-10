/// <reference path="../pb_data/types.d.ts" />

// Initial Downtime schema. Later changes made in the dashboard while running
// with --automigrate are written as new files in this folder; commit them.

const ADMIN = '@request.auth.role = "admin"';
const STAFF = '(@request.auth.role = "admin" || @request.auth.role = "viewer")'; // see every downtime
const AUTHED = '@request.auth.id != ""';

// Build a collection, adding fields one by one (the constructor ignores `fields`).
function col(def) {
  const fields = def.fields || [];
  delete def.fields;
  const c = new Collection(def);
  for (const f of fields) c.fields.add(f);
  return c;
}

migrate((app) => {
  const created = () => new AutodateField({ name: "created", onCreate: true });
  const updated = () => new AutodateField({ name: "updated", onCreate: true, onUpdate: true });

  // ---------------------------------------------------------------- users
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new SelectField({ name: "role", values: ["admin", "viewer", "user"], maxSelect: 1, required: true }));
  users.fields.add(new SelectField({ name: "source", values: ["local", "directory", "ad"], maxSelect: 1 }));
  users.fields.add(new TextField({ name: "department" }));
  users.fields.add(new TextField({ name: "title" }));
  users.fields.add(new SelectField({ name: "language", values: ["en", "he"], maxSelect: 1 })); // empty = app default
  users.fields.add(new JSONField({ name: "reminder_offsets" })); // minutes; null = app defaults, [] = none
  // { start_finish: bool, changes: bool, approve_only: bool }
  users.fields.add(new JSONField({ name: "email_prefs" }));
  users.fields.add(new BoolField({ name: "password_set" }));
  users.fields.add(new BoolField({ name: "disabled" }));
  users.fields.add(new DateField({ name: "last_seen" }));
  users.listRule = AUTHED; // needed to show names on downtimes
  users.viewRule = AUTHED;
  users.createRule = null; // created via /api/directory/ensure-users or AD login
  users.updateRule = `(id = @request.auth.id && @request.body.role:isset = false && @request.body.disabled:isset = false) || ${ADMIN}`;
  users.deleteRule = ADMIN;
  users.otp.enabled = true; // emailed one-time code login
  users.otp.length = 6;
  users.otp.duration = 600;
  app.save(users);

  // ---------------------------------------------------------------- app settings (single row, id "app")
  const settings = col({
    type: "base",
    name: "app_settings",
    listRule: AUTHED, viewRule: AUTHED, updateRule: ADMIN,
    fields: [
      new JSONField({ name: "default_reminders" }),
      new SelectField({ name: "default_language", values: ["en", "he"], maxSelect: 1 }),
      new URLField({ name: "app_url" }),
      new TextField({ name: "sender_name", max: 80 }),
      updated(),
    ],
  });
  app.save(settings);
  const s = new Record(settings);
  s.set("id", "app000000000000");
  s.set("default_reminders", [1440, 180, 30]);
  s.set("default_language", "en");
  s.set("app_url", $os.getenv("APP_URL") || "http://localhost:8090");
  s.set("sender_name", "Downtime");
  app.save(s);

  // ---------------------------------------------------------------- catalogs
  const severities = col({
    type: "base",
    name: "severities",
    listRule: AUTHED, viewRule: AUTHED, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
    fields: [
      new TextField({ name: "name_en", required: true, max: 60 }),
      new TextField({ name: "name_he", max: 60 }),
      new TextField({ name: "color", max: 20 }), // CSS color
      new NumberField({ name: "order", onlyInt: true }), // higher = worse
      created(), updated(),
    ],
  });
  app.save(severities);
  [
    ["Full outage", "השבתה מלאה", "#dc2626", 50],
    ["Mostly down", "השבתה חלקית", "#ea580c", 40],
    ["Degraded", "פגיעה בביצועים", "#f59e0b", 30],
    ["Minor", "פגיעה קלה", "#facc15", 20],
    ["No impact", "ללא השפעה", "#a8a29e", 10],
  ].forEach(([en, he, color, order]) => {
    const r = new Record(severities);
    r.set("name_en", en); r.set("name_he", he); r.set("color", color); r.set("order", order);
    app.save(r);
  });

  const tags = col({
    type: "base",
    name: "tags",
    listRule: AUTHED, viewRule: AUTHED, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
    fields: [
      new TextField({ name: "name", required: true, max: 60 }),
      new TextField({ name: "color", max: 20 }),
      created(), updated(),
    ],
    indexes: ["CREATE UNIQUE INDEX idx_tags_name ON tags (name COLLATE NOCASE)"],
  });
  app.save(tags);

  const targets = col({
    type: "base",
    name: "targets",
    listRule: AUTHED, viewRule: AUTHED, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
    fields: [
      new TextField({ name: "name", required: true, max: 120 }),
      new SelectField({ name: "kind", values: ["service", "site", "system"], maxSelect: 1 }),
      created(), updated(),
    ],
    indexes: ["CREATE UNIQUE INDEX idx_targets_name ON targets (name COLLATE NOCASE)"],
  });
  app.save(targets);

  const groups = col({
    type: "base",
    name: "groups",
    listRule: AUTHED, viewRule: AUTHED, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
    fields: [
      new TextField({ name: "name", required: true, max: 80 }),
      new RelationField({ name: "members", collectionId: users.id, maxSelect: 2000 }),
      // Set when linked to an Outlook group; members then sync from AD.
      new TextField({ name: "outlook_email", max: 200 }),
      new TextField({ name: "outlook_dn", max: 500 }),
      new DateField({ name: "synced_at" }),
      created(), updated(),
    ],
    indexes: ["CREATE UNIQUE INDEX idx_groups_name ON groups (name COLLATE NOCASE)"],
  });
  app.save(groups);

  // ---------------------------------------------------------------- downtimes
  const downtimes = col({
    type: "base",
    name: "downtimes",
    createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
    fields: [
      new TextField({ name: "name", required: true, max: 200 }),
      new EditorField({ name: "description" }),
      new DateField({ name: "start" }), // empty only while postponed with no new date
      new DateField({ name: "end" }),
      new SelectField({
        name: "status", maxSelect: 1, required: true,
        values: ["draft", "pending", "approved", "attention", "started", "finished", "postponed", "cancelled"],
      }),
      // Why it needs attention: "declined" or "unapproved" (start time reached).
      new SelectField({ name: "attention_reason", values: ["declined", "unapproved"], maxSelect: 1 }),
      new BoolField({ name: "override" }), // an admin chose to go ahead despite declines
      new RelationField({ name: "creator", collectionId: users.id, maxSelect: 1 }),
      new RelationField({ name: "tags", collectionId: tags.id, maxSelect: 50 }),
      new NumberField({ name: "ics_sequence", onlyInt: true }),
      created(), updated(),
    ],
    indexes: [
      "CREATE INDEX idx_downtimes_start ON downtimes (start)",
      "CREATE INDEX idx_downtimes_status ON downtimes (status)",
    ],
  });
  app.save(downtimes);

  const participants = col({
    type: "base",
    name: "downtime_participants",
    createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
    fields: [
      new RelationField({ name: "downtime", collectionId: downtimes.id, maxSelect: 1, required: true, cascadeDelete: true }),
      new RelationField({ name: "user", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true }),
      new SelectField({ name: "kind", values: ["approve", "inform"], maxSelect: 1, required: true }),
      new TextField({ name: "group_name", max: 80 }), // the group they were added through, for display
      new SelectField({ name: "state", values: ["pending", "approved", "rejected"], maxSelect: 1 }),
      new SelectField({ name: "via", values: ["email", "app", "manual"], maxSelect: 1 }),
      new RelationField({ name: "recorded_by", collectionId: users.id, maxSelect: 1 }),
      new TextField({ name: "reason", max: 1000 }),
      new DateField({ name: "decided_at" }),
      new DateField({ name: "last_emailed" }),
      new TextField({ name: "token_hash", hidden: true }),
      created(), updated(),
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_participants_unique ON downtime_participants (downtime, user)",
      "CREATE INDEX idx_participants_token ON downtime_participants (token_hash)",
    ],
  });
  app.save(participants);

  // Admins and viewers see everything; users see downtimes they're listed on (not drafts).
  const LISTED = `${STAFF} || (status != "draft" && downtime_participants_via_downtime.user ?= @request.auth.id)`;
  downtimes.listRule = LISTED;
  downtimes.viewRule = LISTED;
  app.save(downtimes);

  const DT_LISTED = `${STAFF} || (downtime.status != "draft" && downtime.downtime_participants_via_downtime.user ?= @request.auth.id)`;
  participants.listRule = DT_LISTED;
  participants.viewRule = DT_LISTED;
  app.save(participants);

  const affected = col({
    type: "base",
    name: "downtime_affected",
    listRule: DT_LISTED, viewRule: DT_LISTED, createRule: ADMIN, updateRule: ADMIN, deleteRule: ADMIN,
    fields: [
      new RelationField({ name: "downtime", collectionId: downtimes.id, maxSelect: 1, required: true, cascadeDelete: true }),
      new RelationField({ name: "target", collectionId: targets.id, maxSelect: 1, required: true }),
      new RelationField({ name: "severity", collectionId: severities.id, maxSelect: 1, required: true }),
      new TextField({ name: "note", max: 500 }),
      created(), updated(),
    ],
    indexes: ["CREATE INDEX idx_affected_target ON downtime_affected (target)"],
  });
  app.save(affected);

  // Activity log and comments. Hooks write events; people can only add comments.
  const activity = col({
    type: "base",
    name: "activity",
    listRule: DT_LISTED, viewRule: DT_LISTED,
    createRule: `(${DT_LISTED}) && @request.body.type = "comment" && @request.body.actor = @request.auth.id`,
    fields: [
      new RelationField({ name: "downtime", collectionId: downtimes.id, maxSelect: 1, required: true, cascadeDelete: true }),
      new RelationField({ name: "actor", collectionId: users.id, maxSelect: 1 }),
      // created, published, edited, approved, declined, recorded, reminded, postponed, rescheduled,
      // cancelled, attention, override, started, finished, participant_added, participant_removed, comment
      new TextField({ name: "type", required: true, max: 40 }),
      new RelationField({ name: "subject", collectionId: users.id, maxSelect: 1 }), // who it was about
      new TextField({ name: "text", max: 2000 }),
      new JSONField({ name: "data" }),
      created(),
    ],
    indexes: ["CREATE INDEX idx_activity_downtime ON activity (downtime, created)"],
  });
  app.save(activity);

  // Superuser-only bookkeeping for the reminder cron.
  const remindersSent = col({
    type: "base",
    name: "reminders_sent",
    fields: [
      new RelationField({ name: "participant", collectionId: participants.id, maxSelect: 1, required: true, cascadeDelete: true }),
      new NumberField({ name: "offset", required: true, onlyInt: true }),
      created(),
    ],
    indexes: ["CREATE UNIQUE INDEX idx_reminders_unique ON reminders_sent (participant, offset)"],
  });
  app.save(remindersSent);
}, (app) => {
  for (const name of ["reminders_sent", "activity", "downtime_affected", "downtime_participants", "downtimes",
    "groups", "targets", "tags", "severities", "app_settings"]) {
    app.delete(app.findCollectionByNameOrId(name));
  }
  const users = app.findCollectionByNameOrId("users");
  for (const f of ["role", "source", "department", "title", "language", "reminder_offsets", "email_prefs",
    "password_set", "disabled", "last_seen"]) {
    users.fields.removeByName(f);
  }
  users.otp.enabled = false;
  app.save(users);
});

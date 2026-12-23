/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  const games = ["uptime", "blackout", "freeze", "nines", "rollback", "board"]
  const eggs = ["confetti", "uptime", "blackout", "trailer", "freeze", "nines", "rollback", "board", "intern"]
  const feats = [
    "uptime.incident", "uptime.night", "uptime.bugs",
    "blackout.main", "blackout.clean", "blackout.friend",
    "freeze.boss", "freeze.combo", "freeze.month",
    "nines.five", "nines.rack", "nines.golden",
    "rollback.spare", "rollback.late", "rollback.all",
    "board.streak", "board.ceo", "board.close",
  ]
  const authed = `@request.auth.id != ""`
  const own = `${authed} && @request.body.user = @request.auth.id`
  const player = () => new RelationField({ name: "user", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true })
  const stamps = () => [
    new AutodateField({ name: "created", onCreate: true }),
    new AutodateField({ name: "updated", onCreate: true, onUpdate: true }),
  ]

  const scores = app.findCollectionByNameOrId("game_scores")
  scores.fields.getByName("game").values = games
  app.save(scores)

  const finds = app.findCollectionByNameOrId("egg_finds")
  finds.fields.getByName("egg").values = eggs
  app.save(finds)

  // A run is claimed with a score of 0 when it starts and scored once when it ends, so nobody gets a second try.
  // "day" is noon UTC of the player's own date, which stays within a day of now in every time zone.
  const daily = new Collection({
    type: "base", name: "daily_runs",
    listRule: authed, viewRule: authed,
    createRule: `${own} && @request.body.score = 0 && @request.body.day >= @yesterday && @request.body.day <= @tomorrow`,
    updateRule: `${authed} && user = @request.auth.id && score = 0 && @request.body.score > 0 && @request.body.user:changed = false && @request.body.game:changed = false && @request.body.day:changed = false`,
  })
  for (const field of [
    player(),
    new SelectField({ name: "game", required: true, maxSelect: 1, values: games }),
    new DateField({ name: "day", required: true }),
    new NumberField({ name: "score", onlyInt: true, min: 0, max: 1000000 }),
    ...stamps(),
  ]) daily.fields.add(field)
  daily.indexes = ["CREATE UNIQUE INDEX idx_daily_runs_try ON daily_runs (user, game, day)", "CREATE INDEX idx_daily_runs_day ON daily_runs (day)"]
  app.save(daily)

  const earned = new Collection({ type: "base", name: "game_feats", listRule: authed, viewRule: authed, createRule: own })
  for (const field of [
    player(),
    new SelectField({ name: "feat", required: true, maxSelect: 1, values: feats }),
    ...stamps(),
  ]) earned.fields.add(field)
  earned.indexes = ["CREATE UNIQUE INDEX idx_game_feats_player ON game_feats (user, feat)"]
  app.save(earned)
}, (app) => {
  for (const name of ["game_feats", "daily_runs"]) app.delete(app.findCollectionByNameOrId(name))
  app.db().newQuery("DELETE FROM game_scores WHERE game IN ('rollback', 'board')").execute()
  app.db().newQuery("DELETE FROM egg_finds WHERE egg IN ('rollback', 'board', 'intern')").execute()

  const scores = app.findCollectionByNameOrId("game_scores")
  scores.fields.getByName("game").values = ["uptime", "blackout", "freeze", "nines"]
  app.save(scores)

  const finds = app.findCollectionByNameOrId("egg_finds")
  finds.fields.getByName("egg").values = ["confetti", "uptime", "blackout", "trailer", "freeze", "nines"]
  app.save(finds)
})

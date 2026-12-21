/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const users = app.findCollectionByNameOrId("users")
  const authed = `@request.auth.id != ""`
  const own = `${authed} && @request.body.user = @request.auth.id`
  const player = () => new RelationField({ name: "user", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true })
  const stamps = () => [
    new AutodateField({ name: "created", onCreate: true }),
    new AutodateField({ name: "updated", onCreate: true, onUpdate: true }),
  ]

  const scores = new Collection({
    type: "base", name: "game_scores",
    listRule: authed, viewRule: authed, createRule: own,
    updateRule: `${authed} && user = @request.auth.id && @request.body.user:changed = false && @request.body.game:changed = false && @request.body.score > score`,
  })
  for (const field of [
    player(),
    new SelectField({ name: "game", required: true, maxSelect: 1, values: ["uptime", "blackout", "freeze", "nines"] }),
    new NumberField({ name: "score", required: true, onlyInt: true, min: 1, max: 1000000 }),
    ...stamps(),
  ]) scores.fields.add(field)
  scores.indexes = ["CREATE UNIQUE INDEX idx_game_scores_player ON game_scores (user, game)"]
  app.save(scores)

  const finds = new Collection({
    type: "base", name: "egg_finds",
    listRule: authed, viewRule: authed, createRule: own,
  })
  for (const field of [
    player(),
    new SelectField({ name: "egg", required: true, maxSelect: 1, values: ["confetti", "uptime", "blackout", "trailer", "freeze", "nines"] }),
    ...stamps(),
  ]) finds.fields.add(field)
  finds.indexes = ["CREATE UNIQUE INDEX idx_egg_finds_finder ON egg_finds (user, egg)"]
  app.save(finds)
}, (app) => {
  for (const name of ["game_scores", "egg_finds"]) app.delete(app.findCollectionByNameOrId(name))
})

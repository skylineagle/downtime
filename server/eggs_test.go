package main

import "testing"

const (
	scoresPath = "/api/collections/game_scores/records"
	findsPath  = "/api/collections/egg_finds/records"
)

func (f *fixture) player(email string) (string, string) {
	f.t.Helper()
	user, err := ensureUser(f.app, Person{Email: email}, "local")
	if err != nil {
		f.t.Fatal(err)
	}
	token, err := user.NewAuthToken()
	if err != nil {
		f.t.Fatal(err)
	}
	return user.Id, token
}

func TestScoresOnlyGoUpAndOnlyForTheirPlayer(t *testing.T) {
	f := newFixture(t)
	ada, adaToken := f.player("ada@example.com")
	bob, bobToken := f.player("bob@example.com")

	run := func(user, game string, score int) map[string]any {
		return map[string]any{"user": user, "game": game, "score": score}
	}
	f.want(400, "POST", scoresPath, "", run(ada, "uptime", 50))
	f.want(400, "POST", scoresPath, bobToken, run(ada, "uptime", 50))
	f.want(400, "POST", scoresPath, adaToken, run(ada, "chess", 50))
	f.want(400, "POST", scoresPath, adaToken, run(ada, "uptime", 1000001))

	best := scoresPath + "/" + f.want(200, "POST", scoresPath, adaToken, run(ada, "uptime", 50))["id"].(string)
	f.want(400, "POST", scoresPath, adaToken, run(ada, "uptime", 60))
	f.want(200, "POST", scoresPath, adaToken, run(ada, "nines", 7))

	for name, body := range map[string]map[string]any{
		"lower":      {"score": 49},
		"equal":      {"score": 50},
		"other game": {"score": 70, "game": "freeze"},
		"other user": {"score": 70, "user": bob},
		"no score":   {"game": "uptime"},
	} {
		t.Run(name, func(t *testing.T) { f.want(404, "PATCH", best, adaToken, body) })
	}
	f.want(404, "PATCH", best, bobToken, map[string]any{"score": 70})
	f.want(200, "PATCH", best, adaToken, map[string]any{"score": 70})
	f.want(403, "DELETE", best, adaToken, nil)

	if out := f.want(200, "GET", scoresPath, bobToken, nil); out["totalItems"] != float64(2) {
		t.Fatalf("everyone signed in sees the scoreboard: %v", out)
	}
	if out := f.want(200, "GET", scoresPath, "", nil); out["totalItems"] != float64(0) {
		t.Fatalf("signed-out visitors see scores: %v", out)
	}
}

func TestEggsAreFoundOnce(t *testing.T) {
	f := newFixture(t)
	ada, adaToken := f.player("ada@example.com")
	_, bobToken := f.player("bob@example.com")
	find := map[string]any{"user": ada, "egg": "trailer"}

	f.want(400, "POST", findsPath, bobToken, find)
	f.want(200, "POST", findsPath, adaToken, find)
	f.want(400, "POST", findsPath, adaToken, find)
	f.want(400, "POST", findsPath, adaToken, map[string]any{"user": ada, "egg": "chicken"})
}

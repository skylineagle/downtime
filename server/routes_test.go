package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/dop251/goja"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
)

func newTestRoutes(t *testing.T) (core.App, http.Handler, string) {
	return newTestApp(t, false)
}

// newTestApp boots a fresh app; withHooks also loads pb_hooks (approvals, emails).
func newTestApp(t *testing.T, withHooks bool) (core.App, http.Handler, string) {
	t.Helper()
	temp := t.TempDir()
	app := pocketbase.NewWithConfig(pocketbase.Config{DefaultDataDir: temp})
	hooks := temp
	if withHooks {
		hooks = "./pb_hooks"
	}
	jsvm.MustRegister(app, jsvm.Config{MigrationsDir: "./pb_migrations", HooksDir: hooks,
		OnInit: func(vm *goja.Runtime) {
			vm.Set("$textReader", func(s string) io.Reader { return strings.NewReader(s) })
		}})
	if err := app.Bootstrap(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = app.ClearBootstrap() })
	if err := app.RunAppMigrations(); err != nil {
		t.Fatal(err)
	}

	admin, err := ensureUser(app, Person{Email: "admin@example.com"}, "local")
	if err != nil {
		t.Fatal(err)
	}
	admin.Set("role", "admin")
	if err := app.Save(admin); err != nil {
		t.Fatal(err)
	}
	adminToken, err := admin.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}

	registerRoutes(app, mockDirectory{})
	registerGroupRoutes(app, mockDirectory{})
	r, err := apis.NewRouter(app)
	if err != nil {
		t.Fatal(err)
	}
	if err := app.OnServe().Trigger(&core.ServeEvent{App: app, Router: r}); err != nil {
		t.Fatal(err)
	}
	mux, err := r.BuildMux()
	if err != nil {
		t.Fatal(err)
	}
	return app, mux, adminToken
}

func TestSMTPTestFailures(t *testing.T) {
	app, mux, token := newTestRoutes(t)
	smtp := &app.Settings().SMTP
	smtp.Host = "127.0.0.1"
	smtp.Port = 0 // No listening service can be reached on port zero.
	smtp.Password = "test-secret"
	for _, tc := range []struct {
		enabled bool
		status  int
		code    string
	}{
		{false, http.StatusServiceUnavailable, "smtp_disabled"},
		{true, http.StatusBadGateway, "smtp_failed"},
	} {
		smtp.Enabled = tc.enabled
		req := httptest.NewRequest(http.MethodPost, "/api/settings/smtp-test", nil)
		req.Header.Set("Authorization", token)
		res := httptest.NewRecorder()
		mux.ServeHTTP(res, req)
		if res.Code != tc.status || strings.TrimSpace(res.Body.String()) != `{"code":"`+tc.code+`"}` {
			t.Errorf("expected %d %s, got %d %s", tc.status, tc.code, res.Code, res.Body.String())
		}
	}
}

func TestEnsurePickedUsers(t *testing.T) {
	app, mux, adminToken := newTestRoutes(t)
	post := func(token, body string, status int) map[string]string {
		t.Helper()
		request := httptest.NewRequest(http.MethodPost, "/api/directory/ensure-users", strings.NewReader(body))
		request.Header.Set("Content-Type", "application/json")
		request.Header.Set("Authorization", token)
		response := httptest.NewRecorder()
		mux.ServeHTTP(response, request)
		if response.Code != status {
			t.Fatalf("got status %d, want %d: %s", response.Code, status, response.Body)
		}
		var result struct{ Users map[string]string }
		if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
			t.Fatal(err)
		}
		return result.Users
	}

	users := post(adminToken, `{"people":[
		{"email":" Guest+OPS@Example.COM ","emailOnly":true,"name":"Ignored"},
		{"email":"guest+ops@example.com","emailOnly":true},
		{"email":"NOA.PERETZ@corp.local","emailOnly":true}
	]}`, http.StatusOK)
	if len(users) != 2 {
		t.Fatalf("expected two normalized users, got %v", users)
	}
	guest, err := app.FindRecordById("users", users["guest+ops@example.com"])
	if err != nil {
		t.Fatal(err)
	}
	if guest.GetString("name") != guest.Email() || guest.GetString("role") != "user" ||
		guest.GetString("source") != "local" || guest.GetBool("password_set") {
		t.Fatalf("unexpected email-only account fields")
	}
	ldapUser, err := app.FindRecordById("users", users["noa.peretz@corp.local"])
	if err != nil {
		t.Fatal(err)
	}
	if ldapUser.GetString("name") != "Noa Peretz" || ldapUser.GetString("source") != "directory" {
		t.Fatal("email registration lost the directory profile")
	}
	reused := post(adminToken, `{"people":[{"email":" NOA.PERETZ@CORP.LOCAL ","emailOnly":true}]}`, http.StatusOK)
	if reused[ldapUser.Email()] != ldapUser.Id {
		t.Fatal("registered a second account for the existing directory user")
	}
	guestToken, err := guest.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	added := post(guestToken, `{"people":[{"email":"another@example.com","name":"Chosen By Guest"}]}`, http.StatusOK)
	another, err := app.FindRecordById("users", added["another@example.com"])
	if err != nil {
		t.Fatal(err)
	}
	if another.GetString("name") != another.Email() || another.GetString("source") != "local" {
		t.Fatal("a requester chose the profile of someone else's account")
	}
	post(adminToken, `{"people":[{"email":"Admin <admin@example.com>","emailOnly":true}]}`, http.StatusBadRequest)
}

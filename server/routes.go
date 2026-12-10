package main

import (
	"net/http"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Only the LDAP-dependent routes live in Go (the JS hooks runtime has no
// raw TCP/TLS sockets, so no LDAP client can run there). Everything else
// is in pb_hooks/*.pb.js.

func requireAdmin(e *core.RequestEvent) error {
	if e.Auth == nil || e.Auth.GetString("role") != "admin" {
		return e.ForbiddenError("Admins only.", nil)
	}
	return e.Next()
}

// ensureUser finds a user by email or creates one from a directory entry,
// with a random (unknown) password.
func ensureUser(app core.App, p Person, source string) (*core.Record, error) {
	email := strings.ToLower(strings.TrimSpace(p.Email))
	if u, err := app.FindAuthRecordByEmail("users", email); err == nil {
		return u, nil
	}
	col, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return nil, err
	}
	u := core.NewRecord(col)
	u.SetEmail(email)
	u.SetVerified(true)
	u.SetRandomPassword()
	u.Set("name", p.Name)
	u.Set("department", p.Department)
	u.Set("title", p.Title)
	u.Set("role", "user")
	u.Set("source", source)
	u.Set("password_set", false)
	return u, app.Save(u)
}

func registerRoutes(app core.App, dir directory) {
	app.OnServe().BindFunc(func(se *core.ServeEvent) error {
		r := se.Router

		// People autocomplete: app users first, then AD entries not yet in the app.
		r.GET("/api/directory/search", func(e *core.RequestEvent) error {
			q := strings.TrimSpace(e.Request.URL.Query().Get("q"))
			type row struct {
				Person
				UserID string `json:"userId,omitempty"`
				Source string `json:"source"` // app | directory
			}
			out := []row{}
			seen := map[string]bool{}
			if q != "" {
				users, _ := e.App.FindRecordsByFilter("users", "name ~ {:q} || email ~ {:q}", "name", 8, 0, dbx.Params{"q": q})
				for _, u := range users {
					seen[u.Email()] = true
					out = append(out, row{Person: Person{Name: u.GetString("name"), Email: u.Email(),
						Department: u.GetString("department"), Title: u.GetString("title")}, UserID: u.Id, Source: "app"})
				}
			}
			people, err := dir.Search(q, 15)
			if err != nil {
				e.App.Logger().Warn("directory search failed", "error", err)
			}
			for _, p := range people {
				if p.Email != "" && !seen[p.Email] {
					out = append(out, row{Person: p, Source: "directory"})
				}
			}
			return e.JSON(http.StatusOK, out)
		}).Bind(apis.RequireAuth("users")).BindFunc(requireAdmin)

		r.GET("/api/auth/methods-extra", func(e *core.RequestEvent) error {
			return e.JSON(http.StatusOK, map[string]any{"ad": dir.Enabled()})
		})

		// "Windows" login: verify against AD, create the app user on first login.
		r.POST("/api/auth/ad", func(e *core.RequestEvent) error {
			var body struct {
				Username string `json:"username"`
				Password string `json:"password"`
			}
			if err := e.BindBody(&body); err != nil {
				return e.BadRequestError("Invalid body.", err)
			}
			p, err := dir.Authenticate(body.Username, body.Password)
			if err != nil {
				if err != errInvalidCredentials {
					e.App.Logger().Error("AD auth error", "error", err)
				}
				return e.BadRequestError("Invalid username or password.", nil)
			}
			if p.Email == "" {
				return e.BadRequestError("Your AD account has no email address.", nil)
			}
			u, err := ensureUser(e.App, *p, "ad")
			if err != nil {
				return e.InternalServerError("", err)
			}
			return apis.RecordAuthResponse(e, u, "ad", nil)
		})

		return se.Next()
	})
}

package main

import (
	"database/sql"
	"errors"
	"net/http"
	"net/mail"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

func requireAdmin(e *core.RequestEvent) error {
	if e.Auth == nil || e.Auth.GetString("role") != "admin" {
		return e.ForbiddenError("Admins only.", nil)
	}
	return e.Next()
}

// ensureUser finds a user by email or creates one with a random (unknown) password.
func ensureUser(app core.App, p Person, source string) (*core.Record, error) {
	email := strings.ToLower(strings.TrimSpace(p.Email))
	if u, err := app.FindAuthRecordByEmail("users", email); err == nil {
		return u, nil
	} else if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}
	col, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return nil, err
	}
	u := core.NewRecord(col)
	u.SetEmail(email)
	u.SetVerified(true)
	u.SetRandomPassword()
	if p.Name == "" {
		p.Name = email
	}
	u.Set("name", p.Name)
	u.Set("department", p.Department)
	u.Set("title", p.Title)
	u.Set("role", "user")
	u.Set("source", source)
	u.Set("password_set", false)
	if err := app.Save(u); err != nil {
		if existing, lookupErr := app.FindAuthRecordByEmail(col, email); lookupErr == nil {
			return existing, nil
		}
		return nil, err
	}
	return u, nil
}

func ensurePickedUsers(e *core.RequestEvent, dir directory) error {
	var body struct {
		People []struct {
			Person
			EmailOnly bool `json:"emailOnly"`
		} `json:"people"`
	}
	if err := e.BindBody(&body); err != nil {
		return e.BadRequestError("Invalid body.", err)
	}

	type pendingUser struct {
		person Person
		source string
	}
	users := make(map[string]string, len(body.People))
	pending := make(map[string]pendingUser)
	for _, pick := range body.People {
		email := strings.ToLower(strings.TrimSpace(pick.Email))
		address, err := mail.ParseAddress(email)
		if err != nil || address.Address != email {
			return e.BadRequestError("Enter a valid email address.", nil)
		}
		if _, queued := pending[email]; queued || users[email] != "" {
			continue
		}
		if u, err := e.App.FindAuthRecordByEmail("users", email); err == nil {
			users[email] = u.Id
			continue
		} else if !errors.Is(err, sql.ErrNoRows) {
			return e.InternalServerError("", err)
		}

		person := pick.Person
		source := "directory"
		if pick.EmailOnly {
			person = Person{Email: email}
			source = "local"
			match, err := dir.FindByEmail(email)
			if err != nil {
				e.App.Logger().Warn("directory email lookup failed", "error", err)
			} else if match != nil {
				person = *match
				source = "directory"
			}
		}
		person.Email = email
		pending[email] = pendingUser{person: person, source: source}
	}
	if len(pending) > 0 {
		// Recheck and save under one write transaction so concurrent requests reuse the same user.
		err := e.App.RunInTransaction(func(txApp core.App) error {
			for email, entry := range pending {
				u, err := ensureUser(txApp, entry.person, entry.source)
				if err != nil {
					return err
				}
				users[email] = u.Id
			}
			return nil
		})
		if err != nil {
			return e.BadRequestError("Could not register the email addresses.", err)
		}
	}
	return e.JSON(http.StatusOK, map[string]any{"users": users})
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

		r.POST("/api/directory/ensure-users", func(e *core.RequestEvent) error {
			return ensurePickedUsers(e, dir)
		}).Bind(apis.RequireAuth("users")).BindFunc(requireAdmin)

		r.POST("/api/settings/smtp-test", sendSMTPTest).
			Bind(apis.RequireAuth("users")).BindFunc(requireAdmin)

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

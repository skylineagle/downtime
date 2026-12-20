package main

import (
	"net/http"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// syncGroup replaces a linked group's members with the people currently in
// its Outlook (AD) group, creating app users as needed.
func syncGroup(app core.App, dir directory, g *core.Record) error {
	people, err := dir.GroupMembers(g.GetString("outlook_dn"))
	if err != nil {
		return err
	}
	return app.RunInTransaction(func(txApp core.App) error {
		return saveGroupMembers(txApp, g, people)
	})
}

func saveGroupMembers(app core.App, g *core.Record, people []Person) error {
	ids := make([]string, 0, len(people))
	for _, p := range people {
		if p.Email == "" {
			continue
		}
		u, err := ensureUser(app, p, "directory")
		if err != nil {
			return err
		}
		ids = append(ids, u.Id)
	}
	g.Set("members", ids)
	g.Set("synced_at", time.Now().UTC())
	return app.Save(g)
}

const groupNameLimit = 80

func availableGroupName(app core.App, group Group) string {
	name := truncate(group.Name, groupNameLimit)
	if _, err := app.FindFirstRecordByFilter("groups", "name:lower = {:name}", dbx.Params{"name": strings.ToLower(name)}); err != nil {
		return name
	}
	return truncate(group.Email, groupNameLimit)
}

func truncate(text string, limit int) string {
	runes := []rune(text)
	if len(runes) <= limit {
		return text
	}
	return string(runes[:limit])
}

// linkGroup imports a directory group with its members, or refreshes the one already linked.
func linkGroup(app core.App, dir directory, group Group) (*core.Record, error) {
	g, err := app.FindFirstRecordByFilter("groups", "outlook_dn = {:dn} || (outlook_dn != '' && outlook_email = {:email})",
		dbx.Params{"dn": group.DN, "email": group.Email})
	if err != nil {
		col, err := app.FindCollectionByNameOrId("groups")
		if err != nil {
			return nil, err
		}
		g = core.NewRecord(col)
		g.Set("name", availableGroupName(app, group))
	}
	g.Set("outlook_email", group.Email)
	g.Set("outlook_dn", group.DN)
	return g, syncGroup(app, dir, g)
}

func linkGroupByEmail(e *core.RequestEvent, dir directory) error {
	var body struct {
		Email string `json:"email"`
	}
	if err := e.BindBody(&body); err != nil {
		return e.BadRequestError("Invalid body.", err)
	}
	group, err := dir.FindGroupByEmail(strings.ToLower(strings.TrimSpace(body.Email)))
	if err != nil {
		e.App.Logger().Warn("directory group lookup failed", "error", err)
	}
	if group == nil {
		return e.JSON(http.StatusOK, nil)
	}
	g, err := linkGroup(e.App, dir, *group)
	if err != nil {
		return e.BadRequestError("Could not read the Outlook group: "+err.Error(), nil)
	}
	if err := apis.EnrichRecord(e, g, "members"); err != nil {
		return e.InternalServerError("", err)
	}
	return e.JSON(http.StatusOK, g)
}

func registerGroupRoutes(app core.App, dir directory) {
	app.OnServe().BindFunc(func(se *core.ServeEvent) error {
		se.Router.GET("/api/directory/groups", func(e *core.RequestEvent) error {
			groups, err := dir.SearchGroups(e.Request.URL.Query().Get("q"), 15)
			if err != nil {
				e.App.Logger().Warn("group search failed", "error", err)
			}
			if groups == nil {
				groups = []Group{}
			}
			return e.JSON(http.StatusOK, groups)
		}).Bind(apis.RequireAuth("users")).BindFunc(requireAdmin)

		se.Router.POST("/api/groups/link", func(e *core.RequestEvent) error {
			return linkGroupByEmail(e, dir)
		}).Bind(apis.RequireAuth("users")).BindFunc(requireAdmin)

		se.Router.POST("/api/groups/{id}/sync", func(e *core.RequestEvent) error {
			g, err := e.App.FindRecordById("groups", e.Request.PathValue("id"))
			if err != nil || g.GetString("outlook_dn") == "" {
				return e.NotFoundError("Not a linked group.", err)
			}
			if err := syncGroup(e.App, dir, g); err != nil {
				return e.BadRequestError("Could not read the Outlook group: "+err.Error(), nil)
			}
			return e.JSON(http.StatusOK, g)
		}).Bind(apis.RequireAuth("users")).BindFunc(requireAdmin)
		return se.Next()
	})

	// Keep linked groups up to date.
	app.Cron().MustAdd("outlook_group_sync", "17 * * * *", func() {
		groups, err := app.FindRecordsByFilter("groups", "outlook_dn != ''", "", 0, 0)
		if err != nil {
			return
		}
		for _, g := range groups {
			if err := syncGroup(app, dir, g); err != nil {
				app.Logger().Warn("group sync failed", "group", g.GetString("name"), "error", err)
			}
		}
	})
}

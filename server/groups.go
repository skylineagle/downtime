package main

import (
	"net/http"
	"time"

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

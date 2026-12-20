package main

import (
	"io"
	"strings"

	"github.com/dop251/goja"
	"log"
	"net/http"
	"os"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
	"github.com/pocketbase/pocketbase/plugins/migratecmd"
	"github.com/pocketbase/pocketbase/tools/hook"
)

func main() {
	app := pocketbase.New()

	var automigrate bool
	app.RootCmd.PersistentFlags().BoolVar(&automigrate, "automigrate", false,
		"generate a pb_migrations file for every collection change made in the dashboard (dev only)")

	var migrationsDir string
	app.RootCmd.PersistentFlags().StringVar(&migrationsDir, "migrationsDir", "./pb_migrations",
		"directory with the JS migrations")

	var hooksDir string
	app.RootCmd.PersistentFlags().StringVar(&hooksDir, "hooksDir", "./pb_hooks",
		"directory with optional JS hooks")

	var publicDir string
	app.RootCmd.PersistentFlags().StringVar(&publicDir, "publicDir", "./pb_public",
		"directory with the built web app")

	app.RootCmd.ParseFlags(os.Args[1:])

	// JS migrations are applied automatically on `serve`.
	jsvm.MustRegister(app, jsvm.Config{MigrationsDir: migrationsDir, HooksDir: hooksDir,
		// $textReader lets hooks attach generated files (the .ics invite) to emails.
		OnInit: func(vm *goja.Runtime) {
			vm.Set("$textReader", func(s string) io.Reader { return strings.NewReader(s) })
		},
	})
	migratecmd.MustRegister(app, app.RootCmd, migratecmd.Config{
		TemplateLang: migratecmd.TemplateLangJS,
		Automigrate:  automigrate,
		Dir:          migrationsDir,
	})

	// LDAP lives in Go; approvals, emails and reminders are in pb_hooks/*.pb.js.
	dir := newDirectory(loadConfig())
	registerRoutes(app, dir)
	registerGroupRoutes(app, dir)
	mailbox := loadMailSource(app)
	registerInbox(app, mailbox)
	registerMailCheckCommand(app, mailbox)
	registerDev(app)
	registerSeedCommand(app) // `make seed`; a no-op unless built with -tags devtools

	// Serve the SPA (falls back to index.html for client-side routes).
	app.OnServe().Bind(&hook.Handler[*core.ServeEvent]{
		Func: func(e *core.ServeEvent) error {
			if !e.Router.HasRoute(http.MethodGet, "/{path...}") {
				e.Router.GET("/{path...}", apis.Static(os.DirFS(publicDir), true))
			}
			return e.Next()
		},
		Priority: 999,
	})

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}

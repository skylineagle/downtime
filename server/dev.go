package main

import (
	"os"
	"strconv"

	"github.com/pocketbase/pocketbase/core"
)

// Dev-only conveniences, all driven by env vars (unset in production):
//
//	DEV_SMTP_HOST / DEV_SMTP_PORT   point mail at a local catcher (Mailpit)
//	DEV_SUPERUSER_EMAIL / _PASSWORD create/refresh a dashboard superuser
//	DEV_ADMIN_EMAIL                 this app user becomes role=admin on login
func registerDev(app core.App) {
	app.OnBootstrap().BindFunc(func(e *core.BootstrapEvent) error {
		if err := e.Next(); err != nil {
			return err
		}
		if host := os.Getenv("DEV_SMTP_HOST"); host != "" {
			port, _ := strconv.Atoi(os.Getenv("DEV_SMTP_PORT"))
			if port == 0 {
				port = 1025
			}
			s := e.App.Settings()
			s.SMTP.Enabled, s.SMTP.Host, s.SMTP.Port, s.SMTP.TLS = true, host, port, false
			s.SMTP.Username, s.SMTP.Password = "", ""
			if s.Meta.SenderAddress == "" {
				s.Meta.SenderAddress = "downtime@corp.local"
			}
			if err := e.App.Save(s); err != nil {
				e.App.Logger().Warn("dev smtp setup failed", "error", err)
			}
			// keep email links pointing at the current dev URL
			if url := os.Getenv("APP_URL"); url != "" {
				if rec, err := e.App.FindRecordById("app_settings", "app000000000000"); err == nil {
					rec.Set("app_url", url)
					_ = e.App.UnsafeWithoutHooks().Save(rec)
				}
			}
		}
		email, pass := os.Getenv("DEV_SUPERUSER_EMAIL"), os.Getenv("DEV_SUPERUSER_PASSWORD")
		if email != "" && pass != "" {
			col, err := e.App.FindCollectionByNameOrId(core.CollectionNameSuperusers)
			if err == nil {
				rec, err := e.App.FindAuthRecordByEmail(col, email)
				if err != nil {
					rec = core.NewRecord(col)
					rec.SetEmail(email)
				}
				rec.SetPassword(pass)
				if err := e.App.Save(rec); err != nil {
					e.App.Logger().Warn("dev superuser setup failed", "error", err)
				}
			}
		}
		return nil
	})

	if admin := os.Getenv("DEV_ADMIN_EMAIL"); admin != "" {
		promote := func(app core.App) {
			if col, err := app.FindCollectionByNameOrId("users"); err == nil {
				if rec, err := app.FindAuthRecordByEmail(col, admin); err == nil && rec.GetString("role") != "admin" {
					rec.Set("role", "admin")
					_ = app.UnsafeWithoutHooks().Save(rec)
				}
			}
		}
		// existing user: promote at startup; new user (first AD login): promote on create
		app.OnServe().BindFunc(func(e *core.ServeEvent) error { promote(e.App); return e.Next() })
		app.OnRecordCreate("users").BindFunc(func(e *core.RecordEvent) error {
			if e.Record.Email() == admin {
				e.Record.Set("role", "admin")
			}
			return e.Next()
		})
	}
}

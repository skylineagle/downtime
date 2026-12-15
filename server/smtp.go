package main

import (
	"net/http"
	"net/mail"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

func sendSMTPTest(e *core.RequestEvent) error {
	if e.Auth.GetBool("disabled") {
		return e.ForbiddenError("This account is disabled.", nil)
	}

	settings := e.App.Settings()
	if !settings.SMTP.Enabled {
		return e.JSON(http.StatusServiceUnavailable, map[string]string{"code": "smtp_disabled"})
	}

	senderName := settings.Meta.SenderName
	language := e.Auth.GetString("language")
	if record, err := e.App.FindRecordById("app_settings", "app000000000000"); err == nil {
		if name := record.GetString("sender_name"); name != "" {
			senderName = name
		}
		if language == "" {
			language = record.GetString("email_language")
		}
	}
	if senderName == "" {
		senderName = "Downtime"
	}

	message := &mailer.Message{
		From:    mail.Address{Address: settings.Meta.SenderAddress, Name: senderName},
		To:      []mail.Address{{Address: e.Auth.Email()}},
		Subject: "Downtime SMTP test",
		Text:    "This test email was sent from Downtime using the configured SMTP server.",
	}
	if language != "en" {
		message.Subject = "בדיקת SMTP של Downtime"
		message.Text = "הודעת בדיקה זו נשלחה מ-Downtime דרך שרת ה-SMTP המוגדר."
		message.HTML = `<html lang="he" dir="rtl"><body dir="rtl" style="direction:rtl;text-align:right"><p>` + message.Text + `</p></body></html>`
	}
	if err := e.App.NewMailClient().Send(message); err != nil {
		return e.JSON(http.StatusBadGateway, map[string]string{"code": "smtp_failed"})
	}
	return e.NoContent(http.StatusNoContent)
}

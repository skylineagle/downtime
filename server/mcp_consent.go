package main

import (
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"html/template"
	"net/http"
	"net/url"
	"strings"
)

//go:embed oauth_page/page.html
var consentHTML string

//go:embed oauth_page/page.css
var consentCSS string

//go:embed oauth_page/assistant-latin.woff2
var latinFont []byte

//go:embed oauth_page/assistant-hebrew.woff2
var hebrewFont []byte

var consentPage = template.Must(template.New("consent").Parse(consentHTML))
var consentStyle = fontFace(latinFont, "U+0000-00FF,U+2000-206F") + fontFace(hebrewFont, "U+0590-05FF") + consentCSS
var consentPolicy = "default-src 'none'; img-src 'self'; font-src data:; style-src '" + styleHash(consentStyle) + "'; frame-ancestors 'none'; base-uri 'none'"

type consentText struct {
	Lang, Dir, OtherLang, OtherName           string
	Title, LocalApp, NamedApp, Use            string
	Product, AsYou                            string
	Username, Password, Allow, Cancel, Failed string
	Details, Can, CanText, Admin, AdminText   string
	Lasts, LastsText, Returns, Warning        string
}

type consentView struct {
	Text                                   consentText
	Style                                  template.CSS
	Client, ReturnHost, Username, OtherURL string
	Failed                                 bool
}

var consentTexts = map[string]consentText{
	"en": {
		Lang: "en", Dir: "ltr", OtherLang: "he", OtherName: "עברית",
		Title: "Sign in to connect", LocalApp: "An app on this computer", NamedApp: "The app",
		Use: "will use", Product: "Downtime", AsYou: "as you for up to 24 hours.",
		Username: "Username or email", Password: "Password", Allow: "Sign in and allow", Cancel: "Cancel",
		Failed:  "Sign-in failed. Check your details or try again later.",
		Details: "What it can do", Can: "It can", CanText: "Read your schedule. Approve or decline requests.",
		Admin: "If you’re an admin", AdminText: "It can also create, publish, edit and permanently delete downtimes, send reminders, post comments and record responses for others.",
		Lasts: "Lasts", LastsText: "Up to 24 hours", Returns: "Returns to",
		Warning: "Only allow this if you just started connecting an app.",
	},
	"he": {
		Lang: "he", Dir: "rtl", OtherLang: "en", OtherName: "English",
		Title: "התחברות לחיבור האפליקציה", LocalApp: "אפליקציה במחשב הזה", NamedApp: "האפליקציה",
		Use: "תשתמש", Product: "ב-Downtime", AsYou: "בשמך למשך עד 24 שעות.",
		Username: "שם משתמש או מייל", Password: "סיסמה", Allow: "התחברות ואישור", Cancel: "ביטול",
		Failed:  "ההתחברות נכשלה. בדקו את הפרטים או נסו שוב מאוחר יותר.",
		Details: "מה היא יכולה לעשות", Can: "היא יכולה", CanText: "לקרוא את לוח הזמנים שלך. לאשר או לדחות בקשות.",
		Admin: "למנהלי מערכת", AdminText: "היא יכולה גם ליצור, לפרסם, לערוך ולמחוק השבתות לצמיתות, לשלוח תזכורות, לכתוב תגובות ולתעד תשובות של אחרים.",
		Lasts: "למשך", LastsText: "עד 24 שעות", Returns: "חוזרת אל",
		Warning: "אשרו רק אם התחלתם עכשיו לחבר אפליקציה.",
	},
}

func fontFace(font []byte, characters string) string {
	return "@font-face{font-family:Assistant;font-weight:200 800;src:url(data:font/woff2;base64," + base64.StdEncoding.EncodeToString(font) + ") format('woff2');unicode-range:" + characters + "}\n"
}

func styleHash(style string) string {
	sum := sha256.Sum256([]byte(style))
	return "sha256-" + base64.StdEncoding.EncodeToString(sum[:])
}

func consentLanguage(req *http.Request) string {
	if lang := req.URL.Query().Get("lang"); lang == "en" || lang == "he" {
		return lang
	}
	if strings.HasPrefix(strings.ToLower(req.Header.Get("Accept-Language")), "he") {
		return "he"
	}
	return "en"
}

func renderConsent(w http.ResponseWriter, req *http.Request, client string, callback *url.URL, failed bool) error {
	text := consentTexts[consentLanguage(req)]
	query := req.URL.Query()
	query.Set("lang", text.OtherLang)
	if strings.HasPrefix(client, nativePrefix) {
		client = ""
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	return consentPage.Execute(w, consentView{
		Text: text, Style: template.CSS(consentStyle), Client: client, ReturnHost: callback.Host,
		Username: req.PostForm.Get("username"), OtherURL: "?" + query.Encode(), Failed: failed,
	})
}

package main

import (
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestConsentPage(t *testing.T) {
	callback, _ := url.Parse("http://127.0.0.1:52814/callback")
	render := func(target, acceptLanguage, client string, failed bool) string {
		t.Helper()
		req := httptest.NewRequest("POST", target, strings.NewReader("username=%22%3E%3Cscript%3E"))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		req.Header.Set("Accept-Language", acceptLanguage)
		if err := req.ParseForm(); err != nil {
			t.Fatal(err)
		}
		w := httptest.NewRecorder()
		if err := renderConsent(w, req, client, callback, failed); err != nil {
			t.Fatal(err)
		}
		return w.Body.String()
	}
	expect := func(body string, wanted ...string) {
		t.Helper()
		for _, want := range wanted {
			if !strings.Contains(body, want) {
				t.Errorf("missing %q", want)
			}
		}
	}

	local := render("/oauth/authorize?state=a%26b", "en-US", nativePrefix+"abc", true)
	expect(local, `lang="en" dir="ltr"`, "An app on this computer", "127.0.0.1:52814", `role="alert"`, "permanently delete", "state=a%26b", "lang=he", "<style>"+consentStyle+"</style>")
	if strings.Contains(local, nativePrefix+"abc") || strings.Contains(local, "<script>") {
		t.Error("page exposes the native client ID or unescaped input")
	}
	expect(render("/oauth/authorize", "he-IL,he;q=0.9", "assistant", false), `lang="he" dir="rtl"`, "<bdi>assistant</bdi>")
	expect(render("/oauth/authorize?lang=en", "he-IL", "assistant", false), `lang="en"`)
}

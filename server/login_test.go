package main

import (
	"net/http"
	"testing"
)

func TestLogin(t *testing.T) {
	f := newFixture(t)
	path := "/api/auth/login"

	// Directory (mock): username or email, account created on first sign-in.
	code, res := f.call("POST", path, "", `{"username":"dlevi","password":"password"}`)
	if code != http.StatusOK || res["token"] == nil {
		t.Fatalf("directory login: %d %v", code, res)
	}
	u, err := f.app.FindAuthRecordByEmail("users", "dana.levi@corp.local")
	if err != nil || u.GetString("source") != "ad" {
		t.Fatalf("directory user not provisioned: %v", err)
	}
	if code, _ := f.call("POST", path, "", `{"username":"Dana.Levi@corp.local","password":"password"}`); code != http.StatusOK {
		t.Fatalf("directory email login: %d", code)
	}

	// App password: a person outside the directory who set one.
	guest, _ := f.user("guest@example.com", "user")
	guest.SetPassword("app-secret-1")
	guest.Set("password_set", true)
	f.save(guest)
	if code, res := f.call("POST", path, "", `{"username":" Guest@Example.com ","password":"app-secret-1"}`); code != http.StatusOK || res["token"] == nil {
		t.Fatalf("app password login: %d %v", code, res)
	}

	// Directory people with an app password can use either one.
	u.SetPassword("local-pass-9")
	u.Set("password_set", true)
	f.save(u)
	if code, _ := f.call("POST", path, "", `{"username":"dana.levi@corp.local","password":"local-pass-9"}`); code != http.StatusOK {
		t.Fatalf("app password for a directory user: %d", code)
	}

	// Every failure reads the same.
	for _, body := range []string{
		`{"username":"guest@example.com","password":"nope"}`,
		`{"username":"nobody@example.com","password":"password"}`,
		`{"username":"dlevi","password":"wrong"}`,
		`{"username":"","password":""}`,
	} {
		code, res := f.call("POST", path, "", body)
		if code != http.StatusBadRequest || res["message"] != wrongLogin {
			t.Fatalf("%s: %d %v", body, code, res)
		}
	}

	// A user who never set a password can't get in with the random one.
	f.user("fresh@example.com", "user")
	if code, _ := f.call("POST", path, "", `{"username":"fresh@example.com","password":""}`); code != http.StatusBadRequest {
		t.Fatalf("no password: %d", code)
	}

	// Disabled accounts are refused.
	guest.Set("disabled", true)
	f.save(guest)
	if code, _ := f.call("POST", path, "", `{"username":"guest@example.com","password":"app-secret-1"}`); code == http.StatusOK {
		t.Fatal("disabled account signed in")
	}

	// The old ways in are gone.
	if code, _ := f.call("POST", "/api/collections/users/auth-with-password", "", `{"identity":"guest@example.com","password":"app-secret-1"}`); code == http.StatusOK {
		t.Fatal("PocketBase password endpoint still open")
	}
	if code, _ := f.call("POST", "/api/collections/users/request-otp", "", `{"email":"guest@example.com"}`); code == http.StatusOK {
		t.Fatal("OTP still enabled")
	}
	if code, _ := f.call("POST", "/api/auth/ad", "", `{"username":"dlevi","password":"password"}`); code == http.StatusOK {
		t.Fatal("old AD endpoint still served")
	}
}

func TestLoginRateLimit(t *testing.T) {
	f := newFixture(t)
	for i := 0; i < 10; i++ {
		f.call("POST", "/api/auth/login", "", `{"username":"dlevi","password":"wrong"}`)
	}
	if code, _ := f.call("POST", "/api/auth/login", "", `{"username":"dlevi","password":"password"}`); code != http.StatusTooManyRequests {
		t.Fatalf("want 429 after repeated failures, got %d", code)
	}
}

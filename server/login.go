package main

import (
	"strings"
	"sync"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

const wrongLogin = "Wrong username or password."

// login checks the directory first (when there is one) and then the app's own
// accounts, so people never have to pick a method. Every failure looks the same.
func login(e *core.RequestEvent, dir directory, limiter *loginLimiter) error {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := e.BindBody(&body); err != nil {
		return e.BadRequestError("Invalid body.", err)
	}
	ident := strings.ToLower(strings.TrimSpace(body.Username))
	if ident == "" || body.Password == "" {
		return e.BadRequestError(wrongLogin, nil)
	}
	keys := []string{"ip:" + e.RealIP(), "id:" + ident}
	if !limiter.allow(keys...) {
		return e.TooManyRequestsError("Too many attempts. Try again in a few minutes.", nil)
	}

	if dir.Enabled() {
		p, err := dir.Authenticate(ident, body.Password)
		switch {
		case err == nil && p.Email != "":
			u, err := ensureUser(e.App, *p, "ad")
			if err != nil {
				return e.InternalServerError("", err)
			}
			limiter.reset("id:" + ident)
			return apis.RecordAuthResponse(e, withDirectoryPhoto(e.App, u, p.Photo), "ad", nil)
		case err == nil:
			e.App.Logger().Warn("directory account has no email address", "login", ident)
		case err != errInvalidCredentials:
			e.App.Logger().Error("directory sign-in failed", "error", err)
		}
	}

	if u := localUser(e.App, ident, body.Password); u != nil {
		limiter.reset("id:" + ident)
		return apis.RecordAuthResponse(e, u, "password", nil)
	}
	limiter.fail(keys...)
	return e.BadRequestError(wrongLogin, nil)
}

var (
	dummyOnce   sync.Once
	dummyRecord *core.Record
)

// localUser returns the app account for this email if the password matches. A
// missing account still costs one password hash, so timing doesn't reveal it.
func localUser(app core.App, email, password string) *core.Record {
	u, err := app.FindAuthRecordByEmail("users", email)
	if err != nil || !u.GetBool("password_set") {
		dummyOnce.Do(func() {
			if col, err := app.FindCollectionByNameOrId("users"); err == nil {
				dummyRecord = core.NewRecord(col)
				dummyRecord.SetPassword("not-a-real-password")
			}
		})
		if dummyRecord != nil {
			dummyRecord.ValidatePassword(password)
		}
		return nil
	}
	if !u.ValidatePassword(password) {
		return nil
	}
	return u
}

// loginLimiter counts failed sign-ins per client address and per username.
type loginLimiter struct {
	mu     sync.Mutex
	window time.Duration
	max    int
	hits   map[string][]time.Time
}

func newLoginLimiter() *loginLimiter {
	return &loginLimiter{window: 10 * time.Minute, max: 10, hits: map[string][]time.Time{}}
}

func (l *loginLimiter) recent(key string, now time.Time) []time.Time {
	kept := l.hits[key][:0]
	for _, t := range l.hits[key] {
		if now.Sub(t) < l.window {
			kept = append(kept, t)
		}
	}
	if len(kept) == 0 {
		delete(l.hits, key)
		return nil
	}
	l.hits[key] = kept
	return kept
}

func (l *loginLimiter) allow(keys ...string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	for _, k := range keys {
		if len(l.recent(k, now)) >= l.max {
			return false
		}
	}
	return true
}

func (l *loginLimiter) fail(keys ...string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	for _, k := range keys {
		l.hits[k] = append(l.recent(k, now), now)
	}
}

func (l *loginLimiter) reset(key string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.hits, key)
}

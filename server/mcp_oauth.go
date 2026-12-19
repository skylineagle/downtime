package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"html/template"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Pre-registered public clients. Grants are process-local and never expose
// the underlying PocketBase session to the MCP client.
type mcpOAuth struct {
	issuer  string
	clients map[string]string
	mu      sync.Mutex
	grants  map[string]mcpGrant
}
type mcpGrant struct {
	session, challenge, client, kind, family string
	callback, resource                       string
	deadline                                 time.Time
	expires                                  time.Time
}

const mcpClient = "downtime-mcp"
const mcpScope = "downtime"

var verifierPattern = regexp.MustCompile(`^[a-zA-Z0-9._~-]{43,128}$`)

func validEndpoint(raw string, origin bool) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Hostname() == "" || u.User != nil || u.Fragment != "" || strings.Contains(raw, "#") {
		return false
	}
	if origin && (u.Path != "" || u.RawQuery != "" || u.ForceQuery) {
		return false
	}
	return u.Scheme == "https" || (u.Scheme == "http" && (u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1" || u.Hostname() == "::1"))
}

// Caller holds mu so a refresh and invalidation of the old token are atomic.
func (o *mcpOAuth) issue(g mcpGrant) string {
	now := time.Now()
	for k, old := range o.grants {
		if !now.Before(old.expires) {
			delete(o.grants, k)
		}
	}
	key := rand.Text() + rand.Text()
	o.grants[key] = g
	return key
}
func (o *mcpOAuth) access(token string) mcpGrant {
	o.mu.Lock()
	defer o.mu.Unlock()
	g := o.grants[token]
	if g.kind != "access" || !time.Now().Before(g.expires) {
		return mcpGrant{}
	}
	return g
}

func (o *mcpOAuth) exchange(app core.App, f url.Values) map[string]any {
	o.mu.Lock()
	defer o.mu.Unlock()
	now := time.Now()
	client := f.Get("client_id")
	callback := f.Get("redirect_uri")
	if client == "" || (f.Get("scope") != "" && f.Get("scope") != mcpScope) {
		return nil
	}
	var g mcpGrant
	switch f.Get("grant_type") {
	case "authorization_code":
		code := f.Get("code")
		g = o.grants[code]
		if g.kind != "code" || g.client != client || g.callback != callback || !o.registered(client, callback) || g.resource != f.Get("resource") || !now.Before(g.expires) {
			return nil
		}
		delete(o.grants, code)
		verifier := f.Get("code_verifier")
		sum := sha256.Sum256([]byte(verifier))
		if !verifierPattern.MatchString(verifier) || g.challenge != base64.RawURLEncoding.EncodeToString(sum[:]) {
			return nil
		}
		g.family = rand.Text()
		g.deadline = now.Add(24 * time.Hour)
		g.challenge = ""
	case "refresh_token":
		key := f.Get("refresh_token")
		g = o.grants[key]
		if g.client != client || (f.Get("resource") != "" && f.Get("resource") != g.resource) || !now.Before(g.expires) {
			return nil
		}
		if g.kind == "spent" {
			for k, other := range o.grants {
				if other.family == g.family {
					delete(o.grants, k)
				}
			}
			return nil
		}
		if g.kind != "refresh" {
			return nil
		}
		g.kind = "spent"
		o.grants[key] = g
	default:
		return nil
	}
	user, err := app.FindAuthRecordByToken(g.session, core.TokenTypeAuth)
	if err != nil || user.GetBool("disabled") {
		return nil
	}
	g.kind = "refresh"
	g.expires = g.deadline
	refresh := o.issue(g)
	g.kind = "access"
	g.expires = now.Add(time.Hour)
	if g.deadline.Before(g.expires) {
		g.expires = g.deadline
	}
	return map[string]any{"access_token": o.issue(g), "refresh_token": refresh, "token_type": "Bearer", "expires_in": int(g.expires.Sub(now).Seconds()), "scope": mcpScope}
}

func (o *mcpOAuth) register(se *core.ServeEvent, api *mcpAPI) {
	r := se.Router
	r.POST("/oauth/register", registerNative)
	metadata := func(e *core.RequestEvent) error {
		resource := o.issuer + "/mcp"
		if strings.HasSuffix(e.Request.URL.Path, "/api/mcp") {
			resource = o.issuer + "/api/mcp"
		}
		return e.JSON(200, map[string]any{"resource": resource, "authorization_servers": []string{o.issuer}, "scopes_supported": []string{mcpScope}, "bearer_methods_supported": []string{"header"}})
	}
	r.GET("/.well-known/oauth-protected-resource/api/mcp", metadata)
	r.GET("/.well-known/oauth-protected-resource/mcp", metadata)
	r.GET("/.well-known/oauth-protected-resource", metadata)
	r.GET("/.well-known/oauth-authorization-server", func(e *core.RequestEvent) error {
		return e.JSON(200, map[string]any{"issuer": o.issuer, "registration_endpoint": o.issuer + "/oauth/register", "authorization_endpoint": o.issuer + "/oauth/authorize", "token_endpoint": o.issuer + "/oauth/token", "response_types_supported": []string{"code"}, "grant_types_supported": []string{"authorization_code", "refresh_token"}, "code_challenge_methods_supported": []string{"S256"}, "token_endpoint_auth_methods_supported": []string{"none"}, "scopes_supported": []string{mcpScope}})
	})
	authorize := func(e *core.RequestEvent) error {
		req := e.Request
		h := e.Response.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("Referrer-Policy", "same-origin")
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
		q := req.URL.Query()
		client := q.Get("client_id")
		callback := q.Get("redirect_uri")
		resource := q.Get("resource")
		challenge := q.Get("code_challenge")
		digest, err := base64.RawURLEncoding.Strict().DecodeString(challenge)
		if err != nil || len(digest) != 32 || len(challenge) != 43 || q.Get("code_challenge_method") != "S256" || q.Get("response_type") != "code" || !o.registered(client, callback) || (resource != o.issuer+"/mcp" && resource != o.issuer+"/api/mcp") || (q.Get("scope") != "" && q.Get("scope") != mcpScope) {
			return e.JSON(400, map[string]string{"error": "invalid_request"})
		}
		render := func(failed bool) error {
			h.Set("Content-Type", "text/html; charset=utf-8")
			return consentPage.Execute(e.Response, map[string]any{"Client": client, "Callback": callback, "Failed": failed})
		}
		if req.Method == "GET" {
			return render(false)
		}
		if req.Header.Get("Origin") != o.issuer || req.ParseForm() != nil {
			return e.ForbiddenError("Invalid origin or form.", nil)
		}
		dest, _ := url.Parse(callback)
		params := dest.Query()
		params.Set("state", q.Get("state"))
		if req.PostForm.Get("action") == "allow" {
			var result struct{ Token string }
			err := api.call(req.Context(), req.RemoteAddr, "", "POST", "/api/auth/login", map[string]string{"username": req.PostForm.Get("username"), "password": req.PostForm.Get("password")}, &result)
			if err != nil || result.Token == "" {
				return render(true)
			}
			o.mu.Lock()
			params.Set("code", o.issue(mcpGrant{kind: "code", callback: callback, resource: resource, client: client, session: result.Token, challenge: challenge, expires: time.Now().Add(time.Minute)}))
			o.mu.Unlock()
		} else {
			params.Set("error", "access_denied")
		}
		dest.RawQuery = params.Encode()
		return e.Redirect(http.StatusSeeOther, dest.String())
	}
	r.GET("/oauth/authorize", authorize)
	r.POST("/oauth/authorize", authorize)
	r.POST("/oauth/token", func(e *core.RequestEvent) error {
		e.Response.Header().Set("Cache-Control", "no-store")
		req := e.Request
		if req.ParseForm() != nil {
			return e.JSON(400, map[string]string{"error": "invalid_request"})
		}
		tokens := o.exchange(api.app, req.PostForm)
		if tokens == nil {
			return e.JSON(400, map[string]string{"error": "invalid_grant"})
		}
		return e.JSON(200, tokens)
	})
}

var consentPage = template.Must(template.New("consent").Parse(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connect to Downtime</title>
<h1>Connect to Downtime</h1>
<p>Allow <strong>{{.Client}}</strong> at <code>{{.Callback}}</code> to read your schedule and approve or decline requests as you for up to 24 hours?
Admins also grant permission to create, publish, edit and permanently delete downtimes, send reminders, post comments and record manual responses.</p>
{{if .Failed}}<p role="alert">Sign-in failed. Check your credentials or try again later.</p>{{end}}
<form method="post">
<p><label>Username or email <input name="username" autocomplete="username" required></label></p>
<p><label>Password <input type="password" name="password" autocomplete="current-password" required></label></p>
<button name="action" value="allow">Sign in and allow</button>
<button name="action" value="deny" formnovalidate>Cancel</button>
</form></html>`))

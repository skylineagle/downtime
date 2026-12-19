package main

import (
	"encoding/base64"
	"encoding/json"
	"net/url"
	"strings"

	"github.com/pocketbase/pocketbase/core"
)

// Public native clients have no secret or privileged metadata. Encode only
// their loopback redirects in the ID and validate them again on every use.
// This keeps registrations usable across restarts without a registration DB.
const nativePrefix = "native."

func nativeRedirect(raw string) string {
	u, err := url.Parse(raw)
	if err != nil || len(raw) > 512 || u.Scheme != "http" || !validEndpoint(raw, false) || u.RawQuery != "" || u.ForceQuery || strings.Contains(raw, "\\") {
		return ""
	}
	// Native clients choose a free port on each login (RFC 8252 section 7.3).
	return u.Hostname() + "|" + u.EscapedPath()
}
func (o *mcpOAuth) registered(id, callback string) bool {
	if id == "" || callback == "" {
		return false
	}
	if fixed, ok := o.clients[id]; ok {
		return fixed == callback
	}
	if !strings.HasPrefix(id, nativePrefix) || len(id) > 4096 {
		return false
	}
	raw, err := base64.RawURLEncoding.DecodeString(strings.TrimPrefix(id, nativePrefix))
	var redirects []string
	if err != nil || json.Unmarshal(raw, &redirects) != nil {
		return false
	}
	key := nativeRedirect(callback)
	for _, uri := range redirects {
		if key != "" && nativeRedirect(uri) == key {
			return true
		}
	}
	return false
}
func registerNative(e *core.RequestEvent) error {
	var in struct {
		Redirects []string `json:"redirect_uris"`
	}
	if e.BindBody(&in) != nil || len(in.Redirects) == 0 || len(in.Redirects) > 4 {
		return e.JSON(400, map[string]string{"error": "invalid_client_metadata"})
	}
	for _, uri := range in.Redirects {
		if nativeRedirect(uri) == "" {
			return e.JSON(400, map[string]string{"error": "invalid_redirect_uri"})
		}
	}
	raw, _ := json.Marshal(in.Redirects)
	return e.JSON(201, map[string]any{"client_id": nativePrefix + base64.RawURLEncoding.EncodeToString(raw), "redirect_uris": in.Redirects, "token_endpoint_auth_method": "none", "grant_types": []string{"authorization_code", "refresh_token"}, "response_types": []string{"code"}})
}

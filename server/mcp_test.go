package main

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

func TestMCP(t *testing.T) {
	t.Setenv("MCP_ISSUER", testIssuer)
	t.Setenv("MCP_CLIENTS", `{"second":"https://second.test/oauth"}`)
	t.Setenv("MCP_REDIRECT_URI", testCallback)
	f := newFixture(t)
	user, token := f.user("member@example.com", "user")
	start := time.Now().UTC().Truncate(time.Second).Add(24 * time.Hour)
	visible := f.downtime(start, "pending")
	f.approver(visible, user)
	hidden := f.downtime(start, "approved")
	f.approver(f.downtime(start, "draft"), user)
	targets, _ := f.app.FindCollectionByNameOrId("targets")
	target := core.NewRecord(targets)
	target.Set("name", "Gateway")
	target.Set("kind", "service")
	f.save(target)
	severity, err := f.app.FindFirstRecordByFilter("severities", "1=1")
	if err != nil {
		t.Fatal(err)
	}
	affected, _ := f.app.FindCollectionByNameOrId("downtime_affected")
	row := core.NewRecord(affected)
	row.Set("downtime", visible.Id)
	row.Set("target", target.Id)
	row.Set("severity", severity.Id)
	f.save(row)

	request := func(auth, method, params string, want int) string {
		t.Helper()
		req := httptest.NewRequest("POST", "/mcp", strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"`+method+`","params":`+params+`}`))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept", "application/json, text/event-stream")
		if auth != "" {
			req.Header.Set("Authorization", "Bearer "+auth)
		}
		w := httptest.NewRecorder()
		f.mux.ServeHTTP(w, req)
		if w.Code != want {
			t.Fatalf("%s: %d %s", method, w.Code, w.Body)
		}
		return w.Body.String()
	}
	request("", "tools/list", "{}", 401)
	request(token, "tools/list", "{}", 401)
	token = mcpSignIn(t, f, user, "/mcp")
	admin, _ := f.app.FindAuthRecordByEmail("users", "admin@example.com")
	adminToken := mcpSignIn(t, f, admin, "/mcp")
	if body := request(token, "initialize", `{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"test","version":"1"}}`, 200); !strings.Contains(body, "serverInfo") {
		t.Fatal(body)
	}
	if body := request(token, "tools/list", "{}", 200); !strings.Contains(body, "get_downtime") || !strings.Contains(body, "list_downtimes") {
		t.Fatal(body)
	}
	list := func(auth, args string) schedulePage {
		t.Helper()
		body := request(auth, "tools/call", `{"name":"list_downtimes","arguments":`+args+`}`, 200)
		var res struct {
			Result struct{ StructuredContent *schedulePage }
		}
		if json.Unmarshal([]byte(body), &res) != nil || res.Result.StructuredContent == nil {
			t.Fatal(body)
		}
		return *res.Result.StructuredContent
	}
	if p := list(token, "{}"); len(p.Items) != 1 || p.Items[0].ID != visible.Id {
		t.Fatal(p)
	}
	if p := list(adminToken, "{}"); len(p.Items) != 3 {
		t.Fatal(p)
	}
	if p := list(token, `{"from":"`+start.Add(time.Hour).Format(time.RFC3339)+`"}`); len(p.Items) != 0 {
		t.Fatal(p)
	}
	get := func(id string) string {
		return request(token, "tools/call", `{"name":"get_downtime","arguments":{"id":"`+id+`"}}`, 200)
	}
	if body := get(hidden.Id); !strings.Contains(body, "downtime not found") {
		t.Fatal(body)
	}
	if body := get(visible.Id); !strings.Contains(body, "Gateway") {
		t.Fatal(body)
	}
	call := func(auth, name, args, expect string) {
		t.Helper()
		body := request(auth, "tools/call", `{"name":"`+name+`","arguments":`+args+`}`, 200)
		if !strings.Contains(body, expect) {
			t.Fatalf("%s: %s", name, body)
		}
	}
	call(token, "create_downtime", `{"name":"Demo"}`, "only Downtime admins")
	call(adminToken, "decide_downtime", `{"id":"`+visible.Id+`","decision":"approve"}`, "no open approval")
	call(token, "decide_downtime", `{"id":"`+visible.Id+`","decision":"approve"}`, "approved")
	if f.reload(visible).GetString("status") != "approved" {
		t.Fatal("approval not applied")
	}
	call(token, "decide_downtime", `{"id":"`+visible.Id+`","decision":"decline"}`, "no open approval")
	call(adminToken, "create_downtime", `{"name":"Demo","start":"`+start.Format(time.RFC3339)+`","end":"`+start.Add(time.Hour).Format(time.RFC3339)+`","approvers":["member@example.com"]}`, "draft")
	demo, err := f.app.FindFirstRecordByFilter("downtimes", "name='Demo'")
	if err != nil {
		t.Fatal(err)
	}
	call(token, "edit_downtime", `{"id":"`+demo.Id+`","name":"Edited"}`, "only Downtime admins")
	call(adminToken, "edit_downtime", `{"id":"`+demo.Id+`","tags":["Network"],"affected":[{"target":"Gateway","kind":"service","severity":"Degraded","note":"Slow"}],"informed":["admin@example.com"]}`, "draft")
	for _, want := range []string{"Network", "Gateway", "Degraded", "admin@example.com", "member@example.com"} {
		call(adminToken, "get_downtime", `{"id":"`+demo.Id+`"}`, want)
	}
	call(adminToken, "edit_downtime", `{"id":"`+demo.Id+`","tags":[],"affected":[],"informed":[]}`, "draft")
	call(adminToken, "get_downtime", `{"id":"`+demo.Id+`"}`, `"affected":[]`)
	call(adminToken, "edit_downtime", `{"id":"`+demo.Id+`","name":"Edited","publish":true}`, "pending")
	if p := list(token, `{"awaitingMe":true}`); len(p.Items) != 1 || p.Items[0].ID != demo.Id {
		t.Fatal(p)
	}
	for name, args := range map[string]string{
		"comment_downtime": `{"id":"` + demo.Id + `","text":"Called the team"}`,
		"remind_approvers": `{"id":"` + demo.Id + `"}`,
		"record_approval":  `{"id":"` + demo.Id + `","email":"member@example.com","how":"phone","decision":"approve"}`,
	} {
		call(token, name, args, "only Downtime admins")
	}
	call(adminToken, "remind_approvers", `{"id":"`+demo.Id+`"}`, `"sent":1`)
	call(adminToken, "comment_downtime", `{"id":"`+demo.Id+`","text":"Called the team"}`, "commented")
	comment, err := f.app.FindFirstRecordByFilter("activity", "type='comment' && text='Called the team'")
	if err != nil || comment.GetString("actor") != admin.Id {
		t.Fatal("missing comment or wrong actor")
	}
	call(token, "decide_downtime", `{"id":"`+demo.Id+`","decision":"decline","reason":"conflict"}`, "rejected")
	if f.reload(demo).GetString("status") != "attention" {
		t.Fatal("decline not applied")
	}
	call(adminToken, "record_approval", `{"id":"`+demo.Id+`","email":"member@example.com","how":"phone","decision":"approve"}`, "approved")
	if f.reload(demo).GetString("status") != "approved" {
		t.Fatal("manual response failed")
	}
	call(token, "delete_downtime", `{"id":"`+demo.Id+`","confirmName":"Edited"}`, "only Downtime admins")
	call(adminToken, "delete_downtime", `{"id":"`+demo.Id+`","confirmName":"Demo"}`, "exact name")
	call(adminToken, "delete_downtime", `{"id":"`+demo.Id+`","confirmName":"Edited"}`, "deleted")
	if _, err = f.app.FindRecordById("downtimes", demo.Id); err == nil {
		t.Fatal("not deleted")
	}
	user.Set("disabled", true)
	f.save(user)
	request(token, "tools/list", "{}", 403)
}

const testIssuer = "https://downtime.test"
const testCallback = "http://127.0.0.1:1234/callback"

func mcpSignIn(t *testing.T, f *fixture, u *core.Record, path string) string {
	t.Helper()
	u.SetPassword("test-password")
	u.Set("password_set", true)
	f.save(u)
	verifier := strings.Repeat("a", 43)
	sum := sha256.Sum256([]byte(verifier))
	code, reg := f.call("POST", "/oauth/register", "", `{"redirect_uris":["http://127.0.0.1:52817/callback"],"token_endpoint_auth_method":"none"}`)
	if code != 201 {
		t.Fatal(reg)
	}
	client, callback := reg["client_id"].(string), testCallback
	if u.GetString("role") == "admin" {
		client, callback = "second", "https://second.test/oauth"
	}
	q := url.Values{"client_id": {client}, "redirect_uri": {callback}, "resource": {testIssuer + path}, "state": {"test"}, "response_type": {"code"}, "code_challenge_method": {"S256"}, "code_challenge": {base64.RawURLEncoding.EncodeToString(sum[:])}}
	post := func(path string, data url.Values, want int) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest("POST", path, strings.NewReader(data.Encode()))
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
		req.Header.Set("Origin", testIssuer)
		res := httptest.NewRecorder()
		f.mux.ServeHTTP(res, req)
		if res.Code != want {
			t.Fatalf("expected %d got %d %s", want, res.Code, res.Body)
		}
		return res
	}
	credentials := url.Values{"username": {u.Email()}, "password": {"test-password"}, "action": {"allow"}}
	q.Set("redirect_uri", "https://other.test/callback")
	post("/oauth/authorize?"+q.Encode(), credentials, 400)
	q.Set("redirect_uri", callback)
	res := post("/oauth/authorize?"+q.Encode(), credentials, 303)
	dest, err := url.Parse(res.Header().Get("Location"))
	if err != nil || dest.Query().Get("state") != "test" || dest.Query().Get("code") == "" {
		t.Fatal("invalid redirect")
	}
	form := url.Values{"client_id": {client}, "redirect_uri": {callback}, "resource": {testIssuer + path}, "grant_type": {"authorization_code"}, "code": {dest.Query().Get("code")}, "code_verifier": {verifier}}
	form.Set("code_verifier", strings.Repeat("b", 43))
	post("/oauth/token", form, 400)
	res = post("/oauth/authorize?"+q.Encode(), credentials, 303)
	dest, _ = url.Parse(res.Header().Get("Location"))
	form.Set("code", dest.Query().Get("code"))
	form.Set("code_verifier", verifier)
	res = post("/oauth/token", form, 200)
	post("/oauth/token", form, 400)
	var grant struct {
		Token   string `json:"access_token"`
		Refresh string `json:"refresh_token"`
	}
	if json.Unmarshal(res.Body.Bytes(), &grant) != nil || grant.Token == "" {
		t.Fatal("missing access token")
	}
	refresh := url.Values{"client_id": {client}, "resource": {testIssuer + path}, "grant_type": {"refresh_token"}, "refresh_token": {grant.Refresh}}
	if client != "second" {
		refresh.Set("client_id", "second")
		post("/oauth/token", refresh, 400)
		refresh.Set("client_id", client)
	}
	res = post("/oauth/token", refresh, 200)
	old := grant
	if json.Unmarshal(res.Body.Bytes(), &grant) != nil || grant.Token == old.Token || grant.Refresh == old.Refresh {
		t.Fatal("tokens did not rotate")
	}
	return grant.Token
}

func TestMCPTransport(t *testing.T) {
	t.Setenv("MCP_ISSUER", testIssuer)
	t.Setenv("MCP_CLIENTS", "")
	t.Setenv("MCP_REDIRECT_URI", "")
	f := newFixture(t)
	for _, path := range []string{"/mcp", "/api/mcp"} {
		t.Run(path, func(t *testing.T) {
			user, _ := f.user(strings.ReplaceAll(path, "/", "-")+"@example.com", "user")
			token := mcpSignIn(t, f, user, path)
			for method, want := range map[string]int{"POST": 200, "GET": 405, "DELETE": 405} {
				req := httptest.NewRequest(method, path, strings.NewReader(`{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}`))
				req.Header.Set("Authorization", "Bearer "+token)
				req.Header.Set("Content-Type", "application/json")
				req.Header.Set("Accept", "application/json, text/event-stream")
				res := httptest.NewRecorder()
				f.mux.ServeHTTP(res, req)
				if res.Code != want || (method == "POST" && !strings.Contains(res.Body.String(), "list_downtimes")) {
					t.Errorf("%s %s: got %d %s", method, path, res.Code, res.Body)
				}
			}
		})
	}
}

package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// sentMail captures emails instead of sending them.
type sentMail struct {
	mu       sync.Mutex
	subjects []string
}

func (m *sentMail) take() []string {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := m.subjects
	m.subjects = nil
	return out
}

func captureMail(app core.App) *sentMail {
	m := &sentMail{}
	app.OnMailerSend().BindFunc(func(e *core.MailerEvent) error {
		m.mu.Lock()
		m.subjects = append(m.subjects, e.Message.Subject)
		m.mu.Unlock()
		return nil
	})
	return m
}

type fixture struct {
	t     *testing.T
	app   core.App
	mux   http.Handler
	admin string
	mail  *sentMail
}

func newFixture(t *testing.T) *fixture {
	app, mux, admin := newTestApp(t, true)
	return &fixture{t: t, app: app, mux: mux, admin: admin, mail: captureMail(app)}
}

func (f *fixture) call(method, path, token, body string) (int, map[string]any) {
	f.t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", token)
	}
	res := httptest.NewRecorder()
	f.mux.ServeHTTP(res, req)
	out := map[string]any{}
	_ = json.Unmarshal(res.Body.Bytes(), &out)
	return res.Code, out
}

func (f *fixture) user(email, role string) (*core.Record, string) {
	f.t.Helper()
	u, err := ensureUser(f.app, Person{Email: email, Name: email}, "local")
	if err != nil {
		f.t.Fatal(err)
	}
	u.Set("role", role)
	if err := f.app.Save(u); err != nil {
		f.t.Fatal(err)
	}
	token, err := u.NewAuthToken()
	if err != nil {
		f.t.Fatal(err)
	}
	return u, token
}

func (f *fixture) save(r *core.Record) {
	f.t.Helper()
	if err := f.app.Save(r); err != nil {
		f.t.Fatal(err)
	}
}

func (f *fixture) downtime(start time.Time, status string) *core.Record {
	f.t.Helper()
	col, _ := f.app.FindCollectionByNameOrId("downtimes")
	d := core.NewRecord(col)
	d.Set("name", "Core switch upgrade")
	d.Set("start", start)
	d.Set("end", start.Add(time.Hour))
	d.Set("status", status)
	f.save(d)
	return d
}

func (f *fixture) approver(d *core.Record, u *core.Record) *core.Record {
	f.t.Helper()
	col, _ := f.app.FindCollectionByNameOrId("downtime_participants")
	p := core.NewRecord(col)
	p.Set("downtime", d.Id)
	p.Set("user", u.Id)
	p.Set("kind", "approve")
	p.Set("state", "pending")
	f.save(p)
	return p
}

func (f *fixture) reload(r *core.Record) *core.Record {
	f.t.Helper()
	fresh, err := f.app.FindRecordById(r.Collection().Name, r.Id)
	if err != nil {
		f.t.Fatal(err)
	}
	return fresh
}

func (f *fixture) events(d *core.Record) []string {
	rows, _ := f.app.FindRecordsByFilter("activity", "downtime = {:d}", "created", 0, 0, map[string]any{"d": d.Id})
	out := []string{}
	for _, r := range rows {
		out = append(out, r.GetString("type"))
	}
	return out
}

func has(list []string, v string) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

func TestUndoOwnDecision(t *testing.T) {
	f := newFixture(t)
	dana, danaTok := f.user("dana@example.com", "user")
	omer, omerTok := f.user("omer@example.com", "user")
	d := f.downtime(time.Now().Add(48*time.Hour), "pending")
	pd, po := f.approver(d, dana), f.approver(d, omer)

	// Both approve: everyone approved. Undo takes it back to pending, quietly.
	f.call("POST", "/api/participants/"+pd.Id+"/decide", danaTok, `{"decision":"approved"}`)
	f.call("POST", "/api/participants/"+po.Id+"/decide", omerTok, `{"decision":"approved"}`)
	if s := f.reload(d).GetString("status"); s != "approved" {
		t.Fatalf("status %s, want approved", s)
	}
	f.mail.take()
	if code, _ := f.call("POST", "/api/participants/"+pd.Id+"/undo", danaTok, ""); code != 200 {
		t.Fatalf("undo: %d", code)
	}
	p := f.reload(pd)
	if p.GetString("state") != "pending" || p.GetString("via") != "" || !p.GetDateTime("decided_at").IsZero() {
		t.Fatalf("answer not cleared: %v", p)
	}
	if s := f.reload(d).GetString("status"); s != "pending" {
		t.Fatalf("status %s, want pending", s)
	}
	if mails := f.mail.take(); len(mails) != 0 {
		t.Fatalf("undoing an approval sent %v", mails)
	}
	if !has(f.events(d), "undone") {
		t.Fatal("no undone event")
	}

	// A decline flags the window and alerts admins; undoing it clears both, with one correction.
	f.call("POST", "/api/participants/"+pd.Id+"/decide", danaTok, `{"decision":"rejected"}`)
	f.call("POST", "/api/participants/"+pd.Id+"/reason", danaTok, `{"reason":"Night shift is short"}`)
	if r := f.reload(d); r.GetString("status") != "attention" || r.GetString("attention_reason") != "declined" {
		t.Fatalf("decline did not flag the window: %s", r.GetString("status"))
	}
	f.mail.take()
	f.call("POST", "/api/participants/"+pd.Id+"/undo", danaTok, "")
	if r := f.reload(d); r.GetString("status") != "pending" || r.GetString("attention_reason") != "" {
		t.Fatalf("status %s/%s after undoing the decline", r.GetString("status"), r.GetString("attention_reason"))
	}
	if f.reload(pd).GetString("reason") != "" {
		t.Fatal("decline reason kept")
	}
	mails := f.mail.take()
	if len(mails) != 1 || !strings.Contains(mails[0], "הדחייה בוטלה") {
		t.Fatalf("want one correction to the admin, got %v", mails)
	}

	// Nothing to undo, someone else's answer, and an admin undoing a non-recorded answer.
	if code, _ := f.call("POST", "/api/participants/"+pd.Id+"/undo", danaTok, ""); code != 400 {
		t.Fatalf("undo twice: %d", code)
	}
	if code, _ := f.call("POST", "/api/participants/"+po.Id+"/undo", danaTok, ""); code != 404 {
		t.Fatalf("undo someone else's: %d", code)
	}
	if code, _ := f.call("POST", "/api/participants/"+po.Id+"/undo", f.admin, ""); code != 404 {
		t.Fatalf("admin undoing an answer they did not record: %d", code)
	}

	// Not once the window is over.
	f.call("POST", "/api/participants/"+pd.Id+"/decide", danaTok, `{"decision":"approved"}`)
	r := f.reload(d)
	r.Set("status", "started")
	f.save(r)
	if code, _ := f.call("POST", "/api/participants/"+pd.Id+"/undo", danaTok, ""); code != 400 {
		t.Fatalf("undo after start: %d", code)
	}
}

func TestAdminUndoesRecordedAnswer(t *testing.T) {
	f := newFixture(t)
	dana, _ := f.user("dana@example.com", "user")
	other, otherTok := f.user("other@example.com", "user")
	_ = other
	d := f.downtime(time.Now().Add(48*time.Hour), "pending")
	p := f.approver(d, dana)
	f.call("POST", "/api/participants/"+p.Id+"/record", f.admin, `{"decision":"approved","how":"phone"}`)
	if f.reload(d).GetString("status") != "approved" {
		t.Fatal("recorded approval did not approve")
	}
	if code, _ := f.call("POST", "/api/participants/"+p.Id+"/undo", otherTok, ""); code != 404 {
		t.Fatalf("non-admin undo: %d", code)
	}
	if code, _ := f.call("POST", "/api/participants/"+p.Id+"/undo", f.admin, ""); code != 200 {
		t.Fatalf("admin undo: %d", code)
	}
	if f.reload(p).GetString("state") != "pending" || f.reload(d).GetString("status") != "pending" {
		t.Fatal("recorded answer not undone")
	}
}

func TestUndoGoAhead(t *testing.T) {
	f := newFixture(t)
	dana, danaTok := f.user("dana@example.com", "user")
	d := f.downtime(time.Now().Add(48*time.Hour), "pending")
	p := f.approver(d, dana)
	f.call("POST", "/api/participants/"+p.Id+"/decide", danaTok, `{"decision":"rejected"}`)
	if code, _ := f.call("POST", "/api/downtimes/"+d.Id+"/resolve", f.admin, `{"action":"undo_proceed"}`); code != 400 {
		t.Fatalf("undo without a go-ahead: %d", code)
	}
	f.call("POST", "/api/downtimes/"+d.Id+"/resolve", f.admin, `{"action":"proceed"}`)
	if r := f.reload(d); r.GetString("status") != "approved" || !r.GetBool("override") {
		t.Fatal("go ahead did not approve")
	}
	if code, _ := f.call("POST", "/api/downtimes/"+d.Id+"/resolve", danaTok, `{"action":"undo_proceed"}`); code != 403 {
		t.Fatalf("non-admin: %d", code)
	}
	f.mail.take()
	if code, _ := f.call("POST", "/api/downtimes/"+d.Id+"/resolve", f.admin, `{"action":"undo_proceed"}`); code != 200 {
		t.Fatalf("undo go ahead: %d", code)
	}
	r := f.reload(d)
	if r.GetString("status") != "attention" || r.GetString("attention_reason") != "declined" || r.GetBool("override") {
		t.Fatalf("got %s/%s override=%v", r.GetString("status"), r.GetString("attention_reason"), r.GetBool("override"))
	}
	if !has(f.events(d), "override_undone") {
		t.Fatal("no override_undone event")
	}
	if mails := f.mail.take(); len(mails) != 0 {
		t.Fatalf("undo go ahead sent %v", mails)
	}

	// Once the start time has passed it can't be taken back.
	f.call("POST", "/api/downtimes/"+d.Id+"/resolve", f.admin, `{"action":"proceed"}`)
	r = f.reload(d)
	r.Set("start", time.Now().Add(-time.Minute))
	f.save(r)
	if code, _ := f.call("POST", "/api/downtimes/"+d.Id+"/resolve", f.admin, `{"action":"undo_proceed"}`); code != 400 {
		t.Fatalf("undo after start time: %d", code)
	}
}

// After the end time nothing can approve a held downtime: it would close as finished without running.
func TestEndedWindowCannotBeApproved(t *testing.T) {
	f := newFixture(t)
	dana, danaTok := f.user("dana@example.com", "user")
	d := f.downtime(time.Now().Add(-2*time.Hour), "attention")
	d.Set("attention_reason", "unapproved")
	f.save(d)
	p := f.approver(d, dana)
	held := func(after string) {
		t.Helper()
		if r := f.reload(d); r.GetString("status") != "attention" || r.GetBool("override") {
			t.Fatalf("after %s: %s override=%v", after, r.GetString("status"), r.GetBool("override"))
		}
	}
	if code, _ := f.call("POST", "/api/downtimes/"+d.Id+"/resolve", f.admin, `{"action":"proceed"}`); code != 400 {
		t.Fatalf("proceed: %d", code)
	}
	held("proceed")
	if code, _ := f.call("POST", "/api/participants/"+p.Id+"/decide", danaTok, `{"decision":"approved"}`); code != 400 {
		t.Fatalf("decide: %d", code)
	}
	if code, _ := f.call("POST", "/api/participants/"+p.Id+"/record", f.admin, `{"decision":"approved","how":"phone"}`); code != 400 {
		t.Fatalf("record: %d", code)
	}
	held("answers")
	if code, _ := f.call("DELETE", "/api/collections/downtime_participants/records/"+p.Id, f.admin, ""); code != 204 {
		t.Fatalf("remove approver: %d", code)
	}
	held("removing the approver")

	// While the window is open an admin can still start it late.
	open := f.downtime(time.Now().Add(-10*time.Minute), "attention")
	if code, _ := f.call("POST", "/api/downtimes/"+open.Id+"/resolve", f.admin, `{"action":"proceed"}`); code != 200 {
		t.Fatalf("proceed in an open window: %d", code)
	}
}

func TestCancelWithoutEmail(t *testing.T) {
	f := newFixture(t)
	dana, danaTok := f.user("dana@example.com", "user")
	cancel := func(status, token, body string) (*core.Record, int) {
		t.Helper()
		d := f.downtime(time.Now().Add(24*time.Hour), status)
		f.approver(d, dana)
		f.mail.take()
		code, _ := f.call("POST", "/api/downtimes/"+d.Id+"/resolve", token, body)
		return f.reload(d), code
	}
	// Quiet: cancelled and logged with the reason, nobody emailed.
	d, code := cancel("pending", f.admin, `{"action":"cancel","reason":"Duplicate","notify":false}`)
	if code != 200 || d.GetString("status") != "cancelled" {
		t.Fatalf("quiet cancel: %d, %s", code, d.GetString("status"))
	}
	if mails := f.mail.take(); len(mails) != 0 {
		t.Fatalf("a quiet cancel sent %v", mails)
	}
	a, err := f.app.FindFirstRecordByFilter("activity", "downtime = {:d} && type = 'cancelled'", map[string]any{"d": d.Id})
	if err != nil || a.GetString("text") != "Duplicate" || !strings.Contains(a.GetString("data"), `"quiet":true`) {
		t.Fatalf("quiet cancel log: %v %v", a, err)
	}
	// Leaving notify out still emails.
	if _, code = cancel("pending", f.admin, `{"action":"cancel","reason":"No crew"}`); code != 200 || len(f.mail.take()) != 1 {
		t.Fatalf("a normal cancel should email the approver (%d)", code)
	}
	if d, code = cancel("pending", danaTok, `{"action":"cancel","notify":false}`); code != 403 || d.GetString("status") != "pending" {
		t.Fatalf("non-admin cancel: %d, %s", code, d.GetString("status"))
	}
}

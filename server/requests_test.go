package main

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

const downtimesPath = "/api/collections/downtimes/records"

func (f *fixture) want(status int, method, path, token string, body map[string]any) map[string]any {
	f.t.Helper()
	raw, err := json.Marshal(body)
	if err != nil {
		f.t.Fatal(err)
	}
	code, out := f.call(method, path, token, string(raw))
	if code != status {
		f.t.Fatalf("%s %s: got %d, want %d: %v", method, path, code, status, out)
	}
	return out
}

func (f *fixture) request(token string, extra map[string]any) *core.Record {
	f.t.Helper()
	start := time.Now().Add(48 * time.Hour).UTC()
	body := map[string]any{"name": "NetApp move", "start": start.Format(time.RFC3339), "end": start.Add(time.Hour).Format(time.RFC3339)}
	for key, value := range extra {
		body[key] = value
	}
	out := f.want(200, "POST", downtimesPath, token, body)
	d, err := f.app.FindRecordById("downtimes", out["id"].(string))
	if err != nil {
		f.t.Fatal(err)
	}
	return d
}

func (f *fixture) adminUser() *core.Record {
	f.t.Helper()
	admin, err := f.app.FindAuthRecordByEmail("users", "admin@example.com")
	if err != nil {
		f.t.Fatal(err)
	}
	return admin
}

func TestRequestIsReviewedThenApproved(t *testing.T) {
	for _, role := range []string{"user", "viewer"} {
		t.Run(role, func(t *testing.T) {
			f := newFixture(t)
			admin := f.adminUser()
			dana, token := f.user("dana@example.com", role)
			yossi, yossiToken := f.user("yossi@example.com", "user")
			d := f.request(token, nil)
			record := downtimesPath + "/" + d.Id
			action := "/api/downtimes/" + d.Id
			f.want(200, "POST", "/api/collections/downtime_participants/records", token,
				map[string]any{"downtime": d.Id, "user": yossi.Id, "kind": "approve"})

			f.want(400, "POST", action+"/request-review", token, map[string]any{"reviewer": yossi.Id})
			f.want(404, "POST", action+"/request-review", yossiToken, map[string]any{"reviewer": admin.Id})
			f.want(200, "POST", action+"/request-review", token, map[string]any{"reviewer": admin.Id})
			if mails := f.mail.take(); len(mails) != 1 || !strings.Contains(mails[0], "dana@example.com") {
				t.Fatalf("only the reviewer should be emailed, got %v", mails)
			}
			f.want(404, "PATCH", record, token, map[string]any{"name": "Changed in review"})
			f.want(404, "GET", record, yossiToken, nil)

			f.want(403, "POST", action+"/send-back", token, map[string]any{"note": "x"})
			f.want(400, "POST", action+"/send-back", f.admin, map[string]any{"note": " "})
			f.want(200, "POST", action+"/send-back", f.admin, map[string]any{"note": "Move it to Wednesday"})
			d = f.reload(d)
			if d.GetString("review_note") != "Move it to Wednesday" || d.GetString("reviewer") != "" || d.GetString("reviewed_by") != admin.Id {
				t.Fatalf("send back not stored: %v", d)
			}
			if mails := f.mail.take(); len(mails) != 1 {
				t.Fatalf("the requester should be emailed once, got %v", mails)
			}

			f.want(200, "PATCH", record, token, map[string]any{"name": "NetApp move, Wednesday"})
			f.want(200, "POST", action+"/request-review", token, map[string]any{"reviewer": admin.Id})
			f.want(200, "POST", action+"/take-back", token, nil)
			f.want(200, "POST", action+"/request-review", token, map[string]any{"reviewer": admin.Id})
			if f.reload(d).GetString("review_note") != "" {
				t.Fatal("the old note is still there after sending it again")
			}
			f.mail.take()

			f.want(200, "PATCH", record, f.admin, map[string]any{"status": "pending"})
			d = f.reload(d)
			if d.GetString("status") != "pending" || d.GetString("reviewed_by") != admin.Id || d.GetDateTime("reviewed_at").IsZero() {
				t.Fatalf("publish not stored: %v", d)
			}
			if mails := f.mail.take(); len(mails) != 2 {
				t.Fatalf("the approver and the requester should be emailed, got %v", mails)
			}
			for _, event := range []string{"review_requested", "sent_back", "review_withdrawn", "published"} {
				if !has(f.events(d), event) {
					t.Errorf("no %s event", event)
				}
			}

			f.want(200, "GET", record, token, nil)
			f.want(404, "PATCH", record, token, map[string]any{"name": "Too late"})
			f.want(404, "DELETE", record, token, nil)
			f.want(400, "POST", action+"/take-back", token, nil)
			f.want(200, "POST", "/api/collections/activity/records", token,
				map[string]any{"downtime": d.Id, "actor": dana.Id, "type": "comment", "text": "Thanks"})
		})
	}
}

func TestRequesterCannotSkipReview(t *testing.T) {
	f := newFixture(t)
	admin := f.adminUser()
	dana, token := f.user("dana@example.com", "user")
	yossi, yossiToken := f.user("yossi@example.com", "user")

	d := f.request(token, map[string]any{
		"status": "approved", "override": true, "creator": admin.Id, "contact": admin.Id, "reviewer": admin.Id, "reviewed_by": admin.Id,
	})
	assertOwnDraft := func(when string) {
		t.Helper()
		d = f.reload(d)
		if d.GetString("status") != "draft" || d.GetBool("override") || d.GetString("creator") != dana.Id ||
			d.GetString("contact") != dana.Id || d.GetString("reviewer") != "" || d.GetString("reviewed_by") != "" {
			t.Fatalf("%s: admin fields were accepted: %v", when, d)
		}
	}
	assertOwnDraft("create")
	f.want(200, "PATCH", downtimesPath+"/"+d.Id, token, map[string]any{"status": "pending", "override": true, "contact": admin.Id, "reviewer": admin.Id})
	assertOwnDraft("update")

	participants := "/api/collections/downtime_participants/records"
	out := f.want(200, "POST", participants, token, map[string]any{
		"downtime": d.Id, "user": yossi.Id, "kind": "approve", "state": "approved", "via": "app",
	})
	p, _ := f.app.FindRecordById("downtime_participants", out["id"].(string))
	if p.GetString("state") != "pending" || p.GetString("via") != "" {
		t.Fatalf("a requester answered for an approver: %v", p)
	}
	if code, _ := f.call("PATCH", participants+"/"+p.Id, token, `{"state":"approved"}`); code < 400 {
		t.Fatalf("a requester changed an answer: %d", code)
	}

	other := f.downtime(time.Now().Add(24*time.Hour), "pending")
	target := core.NewRecord(mustCollection(t, f, "targets"))
	target.Set("name", "Gateway")
	f.save(target)
	severity, err := f.app.FindFirstRecordByFilter("severities", "1=1")
	if err != nil {
		t.Fatal(err)
	}
	affected := "/api/collections/downtime_affected/records"
	row := f.want(200, "POST", affected, token, map[string]any{"downtime": d.Id, "target": target.Id, "severity": severity.Id})
	rowPath := fmt.Sprintf("%s/%v", affected, row["id"])
	f.want(200, "PATCH", rowPath, token, map[string]any{"downtime": d.Id, "note": "Slow"})
	f.want(404, "PATCH", rowPath, token, map[string]any{"downtime": other.Id})
	f.want(400, "POST", affected, token, map[string]any{"downtime": other.Id, "target": target.Id, "severity": severity.Id})
	f.want(400, "POST", participants, token, map[string]any{"downtime": other.Id, "user": dana.Id, "kind": "inform"})

	f.want(404, "GET", downtimesPath+"/"+d.Id, yossiToken, nil)
	f.want(404, "PATCH", downtimesPath+"/"+d.Id, yossiToken, map[string]any{"name": "Not mine"})
	f.want(400, "POST", downtimesPath, "", map[string]any{"name": "Signed out"})
	f.want(200, "POST", "/api/collections/targets/records", token, map[string]any{"name": "New system"})
	f.want(200, "POST", "/api/collections/tags/records", token, map[string]any{"name": "New tag"})
	f.want(204, "DELETE", downtimesPath+"/"+d.Id, token, nil)
}

func TestAdminPlansWithoutReview(t *testing.T) {
	f := newFixture(t)
	d := f.request(f.admin, map[string]any{"status": "draft"})
	f.want(200, "PATCH", downtimesPath+"/"+d.Id, f.admin, map[string]any{"status": "pending"})
	if d = f.reload(d); d.GetString("reviewed_by") != "" {
		t.Fatal("an admin's own downtime was marked as reviewed")
	}
	if mails := f.mail.take(); len(mails) != 0 {
		t.Fatalf("unexpected emails: %v", mails)
	}
}

func TestCancelledRequestTellsRequester(t *testing.T) {
	f := newFixture(t)
	_, token := f.user("dana@example.com", "user")
	d := f.request(token, nil)
	f.want(200, "POST", "/api/downtimes/"+d.Id+"/request-review", token, map[string]any{"reviewer": f.adminUser().Id})
	f.mail.take()
	f.want(200, "POST", "/api/downtimes/"+d.Id+"/resolve", f.admin, map[string]any{"action": "cancel", "reason": "Not needed"})
	if mails := f.mail.take(); len(mails) != 1 {
		t.Fatalf("the requester should hear that it was cancelled, got %v", mails)
	}
}

func mustCollection(t *testing.T, f *fixture, name string) *core.Collection {
	t.Helper()
	collection, err := f.app.FindCollectionByNameOrId(name)
	if err != nil {
		t.Fatal(err)
	}
	return collection
}

func TestAdminsCanTurnRequestsOff(t *testing.T) {
	f := newFixture(t)
	_, token := f.user("dana@example.com", "user")
	started := f.request(token, nil)
	settings := "/api/collections/app_settings/records/app000000000000"
	f.want(404, "PATCH", settings, token, map[string]any{"user_requests": false})
	f.want(200, "PATCH", settings, f.admin, map[string]any{"user_requests": false})

	f.want(403, "POST", downtimesPath, token, map[string]any{"name": "Not allowed", "start": started.GetString("start"), "end": started.GetString("end")})
	f.request(f.admin, nil)
	f.want(200, "POST", "/api/downtimes/"+started.Id+"/request-review", token, map[string]any{"reviewer": f.adminUser().Id})

	f.want(200, "PATCH", settings, f.admin, map[string]any{"user_requests": true})
	f.request(token, nil)
}

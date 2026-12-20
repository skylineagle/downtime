package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-ldap/ldap/v3"
	"github.com/pocketbase/pocketbase/core"
)

func TestGroupFilters(t *testing.T) {
	for _, filter := range []string{groupSearchFilter("R&D (core)*"), groupEmailFilter("r*d@corp.local")} {
		if _, err := ldap.CompileFilter(filter); err != nil {
			t.Errorf("%s: %v", filter, err)
		}
	}
}

func TestLinkGroupByEmail(t *testing.T) {
	app, mux, token := newTestApp(t, true)
	post := func(auth, path, body string, status int) string {
		t.Helper()
		req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", auth)
		res := httptest.NewRecorder()
		mux.ServeHTTP(res, req)
		if res.Code != status {
			t.Fatalf("%s: got %d, want %d: %s", path, res.Code, status, res.Body)
		}
		return strings.TrimSpace(res.Body.String())
	}

	col, err := app.FindCollectionByNameOrId("groups")
	if err != nil {
		t.Fatal(err)
	}
	manual := core.NewRecord(col)
	manual.Set("name", "network team")
	if err := app.Save(manual); err != nil {
		t.Fatal(err)
	}

	type linked struct {
		ID     string `json:"id"`
		Name   string `json:"name"`
		Expand struct {
			Members []struct {
				Email string `json:"email"`
			} `json:"members"`
		} `json:"expand"`
	}
	link := func(email string) linked {
		t.Helper()
		var g linked
		if err := json.Unmarshal([]byte(post(token, "/api/groups/link", `{"email":"`+email+`"}`, http.StatusOK)), &g); err != nil {
			t.Fatal(err)
		}
		return g
	}

	group := link(" Network-Team@Corp.Local ")
	if group.ID == manual.Id || group.Name != "network-team@corp.local" {
		t.Fatalf("a manual group with the same name was not kept apart: %+v", group)
	}
	if len(group.Expand.Members) != 2 || group.Expand.Members[0].Email == "" {
		t.Fatalf("expected two members with emails, got %+v", group.Expand.Members)
	}
	if again := link("network-team@corp.local"); again.ID != group.ID {
		t.Fatal("linked the same group twice")
	}
	if other := link("it-infra-managers@corp.local"); other.Name != "IT Infra Managers" {
		t.Fatalf("unexpected name %q", other.Name)
	}
	if body := post(token, "/api/groups/link", `{"email":"dana.levi@corp.local"}`, http.StatusOK); body != "null" {
		t.Fatalf("a person was linked as a group: %s", body)
	}

	post(token, "/api/directory/ensure-users", `{"people":[{"email":"network-team@corp.local","emailOnly":true}]}`, http.StatusBadRequest)
	if _, err := app.FindAuthRecordByEmail("users", "network-team@corp.local"); err == nil {
		t.Fatal("a group address became a user")
	}

	member, err := app.FindAuthRecordByEmail("users", "dana.levi@corp.local")
	if err != nil {
		t.Fatal(err)
	}
	memberToken, err := member.NewAuthToken()
	if err != nil {
		t.Fatal(err)
	}
	post(memberToken, "/api/groups/link", `{"email":"network-team@corp.local"}`, http.StatusForbidden)
}

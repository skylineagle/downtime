package main

import (
	"testing"
	"time"
)

// A downtime with no participants must not be visible to signed-out requests.
func TestDowntimesHiddenWhenSignedOut(t *testing.T) {
	f := newFixture(t)
	d := f.downtime(time.Now().Add(24*time.Hour), "pending")

	code, out := f.call("GET", "/api/collections/downtimes/records", "", "")
	if code != 200 || out["totalItems"] != float64(0) {
		t.Fatalf("signed-out list: code %d, body %v", code, out)
	}
	if code, _ := f.call("GET", "/api/collections/downtimes/records/"+d.Id, "", ""); code != 404 {
		t.Fatalf("signed-out view: want 404, got %d", code)
	}
	_, out = f.call("GET", "/api/collections/downtimes/records", f.admin, "")
	if out["totalItems"] != float64(1) {
		t.Fatalf("admin should still see it: %v", out)
	}
}

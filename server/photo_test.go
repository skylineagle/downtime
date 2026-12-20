package main

import (
	"bytes"
	"image"
	"image/png"
	"testing"

	"github.com/pocketbase/pocketbase/core"
)

func testPhoto(t *testing.T) []byte {
	t.Helper()
	var buffer bytes.Buffer
	if err := png.Encode(&buffer, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	return buffer.Bytes()
}

func TestWithDirectoryPhoto(t *testing.T) {
	f := newFixture(t)
	photo := testPhoto(t)
	stored := func(user *core.Record) string {
		record, err := f.app.FindRecordById("users", user.Id)
		if err != nil {
			t.Fatal(err)
		}
		return record.GetString("avatar")
	}

	created, err := ensureUser(f.app, Person{Email: "new@corp.local"}, "ad")
	if err != nil {
		t.Fatal(err)
	}
	for _, unusable := range [][]byte{nil, []byte("not an image")} {
		if got := withDirectoryPhoto(f.app, created, unusable); got.GetString("avatar") != "" || stored(created) != "" {
			t.Fatalf("unusable photo was saved: %q", stored(created))
		}
	}

	imported := withDirectoryPhoto(f.app, created, photo).GetString("avatar")
	if imported == "" || stored(created) != imported {
		t.Fatalf("photo not imported: %q %q", imported, stored(created))
	}

	existing, err := ensureUser(f.app, Person{Email: "new@corp.local"}, "ad")
	if err != nil {
		t.Fatal(err)
	}
	if got := withDirectoryPhoto(f.app, existing, photo).GetString("avatar"); got != imported || stored(existing) != imported {
		t.Fatalf("existing photo replaced: %q want %q", got, imported)
	}
}

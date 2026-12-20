package main

import (
	"bytes"
	"image"
	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
)

func withDirectoryPhoto(app core.App, user *core.Record, photo []byte) *core.Record {
	if len(photo) == 0 || user.GetString("avatar") != "" {
		return user
	}
	updated, err := savePhoto(app, user.Id, photo)
	if err != nil {
		app.Logger().Warn("directory photo import failed", "user", user.Id, "error", err)
		return user
	}
	return updated
}

func savePhoto(app core.App, userID string, photo []byte) (*core.Record, error) {
	_, format, err := image.DecodeConfig(bytes.NewReader(photo))
	if err != nil {
		return nil, err
	}
	file, err := filesystem.NewFileFromBytes(photo, "photo."+format)
	if err != nil {
		return nil, err
	}
	user, err := app.FindRecordById("users", userID)
	if err != nil || user.GetString("avatar") != "" {
		return user, err
	}
	user.Set("avatar", file)
	return user, app.Save(user)
}

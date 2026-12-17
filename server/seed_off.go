//go:build !devtools

package main

import "github.com/pocketbase/pocketbase"

// registerSeedCommand does nothing in normal builds. Build with -tags devtools
// (scripts/seed-dev.sh does) to get the seed-dev command; see seed_dev.go.
func registerSeedCommand(*pocketbase.PocketBase) {}

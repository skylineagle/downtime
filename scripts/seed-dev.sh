#!/usr/bin/env bash
# Fill the LOCAL dev database with realistic demo data (server/seed_dev.go).
#
#   scripts/seed-dev.sh           seed; running it again gives the same data
#   scripts/seed-dev.sh --reset   remove only the seeded records
#
# Safe by construction: the command needs --dev, works only on this checkout's
# server/pb_data, and is compiled only with -tags devtools (not in the Docker image).
# The dev server can keep running.
set -euo pipefail
cd "$(dirname "$0")/../server"
# go run logs every SQL statement in dev mode; keep the summary and any errors.
go run -tags devtools . seed-dev --dev "$@" 2>&1 | grep -v "^\[[0-9.]*ms\]"

#!/usr/bin/env bash
set -euo pipefail
export E2E_COVERAGE=1 GOCOVERDIR="$PWD/coverage/go"
rm -rf coverage .nyc_output
mkdir -p "$GOCOVERDIR" .nyc_output
touch coverage/routes.txt
bunx playwright test "$@"
node -e "if (!require('fs').readdirSync('.nyc_output').length) throw Error('Missing browser coverage')"
bunx nyc report --reporter=text --reporter=html --reporter=json-summary --report-dir=coverage/web
sort -u -o coverage/routes.txt coverage/routes.txt
bun -e "import { routeSummary } from './e2e/routes.ts'; routeSummary()"
cd ../server
if ! compgen -G "$GOCOVERDIR/covcounters.*" >/dev/null; then
  echo "Missing Go coverage counters after server shutdown" >&2
  exit 1
fi
go tool covdata textfmt -i="$GOCOVERDIR" -o="$GOCOVERDIR/profile.out"
go tool cover -func="$GOCOVERDIR/profile.out" | tee "$GOCOVERDIR/functions.txt"
go tool cover -html="$GOCOVERDIR/profile.out" -o "$GOCOVERDIR/index.html"
cd ../web
node e2e/summary.mjs

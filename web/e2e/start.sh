#!/usr/bin/env bash
set -eu
tmp=$(mktemp -d)
cleanup() {
  kill ${server:-} ${mail:-} 2>/dev/null || true
  wait || true
  rm -rf "$tmp"
}
trap cleanup EXIT
# Playwright signals the entire process group. Let PocketBase finish its
# shutdown and flush Go coverage before cleanup sends any further signals.
trap 'wait || true; exit 0' TERM INT
vite_flags=()
go_flags=()
if [[ ${E2E_COVERAGE:-} == 1 ]]; then
  vite_flags=(--config e2e/vite.coverage.ts)
  go_flags=(-cover)
fi
bun run vite build ${vite_flags[@]+"${vite_flags[@]}"} --outDir "$tmp/public" --emptyOutDir
node e2e/mail.mjs &
mail=$!
cp -R ../server/pb_hooks "$tmp/hooks"
cp e2e/tick.js "$tmp/hooks/tick.pb.js"
cd ../server
go build ${go_flags[@]+"${go_flags[@]}"} -o "$tmp/downtime" .
export DIRECTORY_MOCK=true DEV_ADMIN_EMAIL=noa.peretz@corp.local
export DEV_SMTP_HOST=127.0.0.1 DEV_SMTP_PORT=11025 APP_URL=http://127.0.0.1:18090
unset DEV_SUPERUSER_EMAIL DEV_SUPERUSER_PASSWORD
"$tmp/downtime" serve --http=127.0.0.1:18090 --dir="$tmp/data" --hooksDir="$tmp/hooks" --publicDir="$tmp/public" &
server=$!
while kill -0 "$server" 2>/dev/null && kill -0 "$mail" 2>/dev/null; do
  sleep 1
done
exit 1

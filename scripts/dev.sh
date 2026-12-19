#!/usr/bin/env bash
# Full dev environment on your Tailscale IP. Ctrl+C stops everything.
#
#   App        http://<tailscale-ip>:5173        (PocketBase stays on 127.0.0.1:8090, proxied)
#   Dashboard  http://<tailscale-ip>:5173/_/     admin@dev.local / devpassword123
#   Mailbox    http://<tailscale-ip>:8025        every email the app sends (Mailpit)
#   Replies    make reply TEXT="Yes, go ahead"   answers the newest approval email
#
# Outlook/AD is simulated by the mock directory: log in as any mock user
# (e.g. noa.peretz@corp.local or "nperetz") with password "password".
# Noa is made an app admin. Override with DEV_ADMIN_EMAIL=... make dev
set -euo pipefail
cd "$(dirname "$0")/.."

IP="$(tailscale ip -4 2>/dev/null | head -n1 || true)"
[[ -n "$IP" ]] || { echo "No Tailscale IPv4 found. Is tailscale up?" >&2; exit 1; }
command -v bun >/dev/null || { echo "bun not found (https://bun.sh)" >&2; exit 1; }
command -v docker >/dev/null || { echo "docker not found (needed for Mailpit)" >&2; exit 1; }
URL="http://$IP:5173"

cleanup() {
  trap - EXIT INT TERM
  docker rm -f downtime-mailpit downtime-replies >/dev/null 2>&1 || true
  kill 0 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "▶ Mailpit    http://$IP:8025"
docker rm -f downtime-mailpit >/dev/null 2>&1 || true
docker run -d --name downtime-mailpit -p "$IP:8025:8025" -p 127.0.0.1:1025:1025 axllent/mailpit >/dev/null

# Mailpit only catches mail. This one is the mailbox the app reads replies from; any login works.
echo "▶ Replies    make reply TEXT=\"Yes, go ahead\""
docker rm -f downtime-replies >/dev/null 2>&1 || true
docker run -d --name downtime-replies -p 127.0.0.1:3025:3025 -p 127.0.0.1:3143:3143 \
  -e GREENMAIL_OPTS='-Dgreenmail.setup.test.smtp -Dgreenmail.setup.test.imap -Dgreenmail.hostname=0.0.0.0 -Dgreenmail.auth.disabled' \
  greenmail/standalone:2.1.3 >/dev/null

echo "▶ PocketBase 127.0.0.1:8090"
(cd server && \
  APP_URL="$URL" \
  DIRECTORY_MOCK="${DIRECTORY_MOCK:-true}" \
  DEV_SMTP_HOST=127.0.0.1 DEV_SMTP_PORT=1025 \
  IMAP_HOST=127.0.0.1 IMAP_PORT=3143 IMAP_SECURITY=none REPLY_TO=downtime@corp.local \
  IMAP_USER=downtime@corp.local IMAP_PASSWORD=dev \
  DEV_SUPERUSER_EMAIL=admin@dev.local DEV_SUPERUSER_PASSWORD=devpassword123 \
  DEV_ADMIN_EMAIL="${DEV_ADMIN_EMAIL:-noa.peretz@corp.local}" \
  go run . serve --automigrate --dev --http=127.0.0.1:8090) &

# The first Go build can take a minute; open the app only once its API answers.
PB=$!
until curl -fs -o /dev/null http://127.0.0.1:8090/api/health; do
  kill -0 "$PB" 2>/dev/null || { echo "PocketBase failed to start" >&2; exit 1; }
  sleep 0.5
done

echo "▶ Web        $URL   (dashboard: $URL/_/)"
(cd web && { [[ -d node_modules ]] || bun install; } && bun run dev --host "$IP" --port 5173 --strictPort) &
WEB=$!

while kill -0 "$PB" 2>/dev/null && kill -0 "$WEB" 2>/dev/null; do
  sleep 1
done
echo "A dev server stopped, shutting everything down" >&2
exit 1

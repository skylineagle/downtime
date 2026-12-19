.PHONY: dev reply dev-server dev-web build up seed

# App, PocketBase and mailboxes for this branch, on their own URLs and ports (Ctrl+C stops all)
dev:
	@bun scripts/dev.ts

# Answer the newest approval email as its recipient (while `make dev` runs).
#   make reply TEXT="No, month end" FROM=dana.levi@corp.local
export TEXT FROM
reply:
	@bun scripts/reply.mjs

# Run PocketBase with --automigrate: collection changes made in the dashboard (/_/)
# are written to server/pb_migrations/*.js — commit those files.
dev-server:
	cd server && DIRECTORY_MOCK=true go run . serve --automigrate --dev

# Fill the local dev database with realistic demo data (idempotent).
#   make seed               seed
#   make seed ARGS=--reset  remove only the seeded records
seed:
	./scripts/seed-dev.sh $(ARGS)

dev-web:
	cd web && bun run dev

build:
	docker compose build

up:
	docker compose up -d

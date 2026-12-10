# syntax=docker/dockerfile:1
# Builds one self-contained image: PocketBase (Go, with LDAP + hooks) serving the SPA.
# Build where internet is available, then `docker save` / `docker load` into the airgapped network.

FROM oven/bun:1-alpine AS web
WORKDIR /src/web
COPY web/package.json web/bun.lock ./
RUN bun install --frozen-lockfile
COPY web/ ./
RUN bun run build   # outputs to /src/server/pb_public

FROM golang:1.27-alpine AS server
WORKDIR /src/server
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/downtime .

FROM alpine:3.22
RUN apk add --no-cache ca-certificates tzdata && adduser -D -u 1000 app
WORKDIR /app
COPY --from=server /out/downtime ./downtime
COPY server/pb_migrations ./pb_migrations
COPY --from=web /src/server/pb_public ./pb_public
COPY server/pb_hooks ./pb_hooks
RUN mkdir -p /app/pb_data && chown -R app /app
USER app
VOLUME /app/pb_data
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8090/api/health || exit 1
# Migrations in pb_migrations are applied automatically on start. --automigrate stays off in prod.
CMD ["./downtime", "serve", "--http=0.0.0.0:8090", "--dir=/app/pb_data", "--automigrate=false"]

<img src="assets/icon.svg" width="64" height="64" alt="">

# Downtime

Plan, approve and announce downtime for services, sites and systems. Self-hosted, works airgapped.

[Watch the 27-second walkthrough](media/downtime-launch.mp4) · [Preview sign-in](designs/sign-in.png)

## How it fits together

One container, one data volume:

- **server/**: PocketBase with a thin Go wrapper. It provides the database (SQLite), auth, realtime, the admin dashboard (`/_/`), and the custom logic:
  - Go (`directory.go`, `routes.go`) handles AD people search, participant registration by email and "Windows" login. PocketBase's JS runtime has no raw TCP/TLS sockets, so no LDAP client can run there.
  - `pb_hooks/approvals.pb.js`: approve links, in-app decisions, recording answers given by phone, re-send, setting a password
  - `pb_hooks/notifications.pb.js`: invite emails over SMTP, auto-approve once everyone says yes, a cron job every minute that moves approved → started → finished and sends personal reminders
  - `pb_migrations/`: the schema, as versioned JS migrations
- **web/**: Vite + React + shadcn/ui single-page app. It's built into `server/pb_public` and served by PocketBase from the same origin.

Sign-in is one form: username (or email) and password. The server tries Windows (AD) first when it's configured, then the app's own password, which people can set in **Settings** after their first sign-in. The answer is the same generic "Wrong username or password." whichever check failed, and repeated failures from one address or for one username are slowed down (10 per 10 minutes). People outside the directory need an app password to sign in; they can still answer approval requests from the email link without one.
Resending an approval request replaces its previous link. Approvers can change their answer using the current link, or take it back with **Undo** in the app. Undo returns the answer to pending; a withdrawn decline sends admins one short correction, an undone approval sends nothing. Admins can undo an answer they recorded and a "go ahead anyway" until the start time. Opening the link only shows the request; the decision is a button press on that page, so mail scanners can't approve by accident.

## Planning and closing a window

Use **Details**, **Schedule**, **Impact** and **People** to create or copy a downtime. Schedule uses local time and supports exact entry, 15-minute adjustments and duration presets. Changing the start keeps the selected duration. You can move between steps and save a draft from any step. Editing an existing record keeps all fields on one page.

The dashboard ring counts people who responded, including those who declined. Check the status badge to see whether the window is approved.

Downtime notifications default to Hebrew with right-to-left formatting. A recipient’s saved language takes priority. Admins can change **Settings → App defaults → Default email language** independently of the interface. The SMTP test follows the same preference.

## Requesting a downtime

Users and viewers can open **Request a downtime**, fill in the same form and pick an admin to review it. The requester is the contact. Only that admin is emailed.

- **Publish & send emails** starts the normal approvals. Publishing doesn't count as the admin's own approval.
- **Send back** returns the request with a note. The requester can fix it and send it again.

Any admin can review a request, not only the one who was picked. Requesters can take a request back until it is published. After that, only admins can change it.

To stop new requests, turn off **Settings → App defaults → Let users request downtimes**. Requests already started can still be finished.

## Adding someone outside the directory

Open **Add person or group** under **Needs to approve** or **Keep informed** and paste one email address. You can also type it and choose **Add by email**. The address appears immediately. Saving reuses a matching account or creates a regular user. Drafts send no invitations until published. Approvers can respond from their email. To sign in to the app, an external participant needs an app password. Check the address before publishing, since an external recipient will receive downtime details.

## Connecting an MCP client

The [official Go MCP SDK](https://github.com/modelcontextprotocol/go-sdk) runs inside PocketBase. The existing image includes the endpoint. No extra container, port, model or external service is required. For an air-gapped deployment, use an internal MCP client and model as well.

Set one variable in the deployment’s `.env` and recreate the container. MCP stays off if unconfigured.

```dotenv
MCP_ISSUER=https://downtime.something.corp
```

Use the origin without a path. Forward `/mcp`, `/.well-known/*` and `/oauth/*` to PocketBase over your existing reverse proxy. Preserve Authorization, Origin and WWW-Authenticate headers. Use HTTPS with an internal certificate trusted by both the agent and browser. For local testing, use `http://127.0.0.1:8090`.

Give everyone **https://downtime.something.corp/mcp**. Each user signs in on Downtime’s consent page with their own directory or local account. Only approve connections you initiated. Keep client confirmation enabled for writes. In an air gap, run the agent and model inside the network. Hosted connectors that call from outside cannot reach a private deployment.

For [Claude Code](https://code.claude.com/docs/en/mcp), run the following, then use `/mcp` to authenticate.

```sh
claude mcp add --transport http downtime https://downtime.something.corp/mcp
```

For [OpenCode](https://opencode.ai/docs/mcp-servers/), merge this into its configuration and run `opencode mcp auth downtime`.

```json
{"mcp":{"downtime":{"type":"remote","url":"https://downtime.something.corp/mcp"}}}
```

Local agents can discover OAuth and dynamically register HTTP loopback callbacks with variable ports. Use public clients with authorization code, S256 PKCE and the full endpoint URL as the resource. No client secret is needed. Clients running on a separate server with an HTTPS callback require explicit registration, for example `MCP_CLIENTS='{"assistant":"https://assistant.corp.local/oauth/callback"}'`. The optional `MCP_REDIRECT_URI` registers the fixed ID `downtime-mcp`. The older `/api/mcp` endpoint remains available with its own resource URL.

Single-use codes expire after one minute. Access tokens last up to one hour. To renew, post grant_type=refresh_token, refresh_token, client_id and resource to /oauth/token as form data. Save the new refresh token after each exchange. Reusing an old refresh token revokes that sign-in. Sign in again after 24 hours, a server restart, or PocketBase session expiry.

| Tool | Inputs and results |
|---|---|
| `list_downtimes` | Optional `status`, RFC3339 `from` and `until`, and `page` starting at 1. Returns up to 25 visible windows ordered by start, plus `hasMore`. Set `awaitingMe: true` to find open requests for your decision. |
| `get_downtime` | Pass an `id` from the list for purpose, meaning, rollback minutes, and affected targets with severity and notes. |
| `decide_downtime` | Pass the downtime `id`, `decision` of `approve` or `decline`, and optional `reason`. Only your own pending requests are eligible. |
| `remind_approvers` | Admin. Pass the downtime `id` to email pending approvers. Replaces previous links and returns the count sent. |
| `comment_downtime` | Admin. Pass `id` and `text` to post an activity comment under your own name. |
| `record_approval` | Admin. Supply `id`, approver `email`, `decision` (approve or decline), `how` (phone, in_person or other) and optional `note`. Can replace an earlier decision. |
| `create_downtime` | Admin. Supply `name`, RFC3339 `start` and `end`. Optional `approvers` and `informed` are lists of existing user emails. Saves a draft unless `publish: true`. If participant setup fails, inspect the reported draft before retrying. |
| `edit_downtime` | Admin. Pass `id` and changes to `name`, `purpose`, `meaning`, `rollbackMinutes`, or both schedule timestamps. These fields are also available at creation. Use `publish: true` on a draft to send invitations. Without approvers it auto-approves. Both create and edit accept the lists described below. |
| `delete_downtime` | Admin. Supply `id` and the exact current `confirmName`. Permanently deletes the window and related records without sending a cancellation. |

For edits, get the current window first. Each supplied list replaces that whole list. Omitted lists stay unchanged and `[]` clears one list. Unchanged approvers retain their decisions. To move someone between roles, supply both email lists. Participant changes on published windows can send emails and recompute approval status. Changes run through several app requests. If one fails, re-read the window before retrying.

Example edit using an existing user and a configured severity. New tag and target names are created as needed.

```json
{
  "id": "<downtime-id>",
  "tags": ["Network"],
  "affected": [{"target": "VPN", "kind": "service", "severity": "Degraded", "note": "Brief reconnects"}],
  "approvers": ["owner@corp.local"],
  "informed": []
}
```

## Development

Requires Go 1.27+, Bun, Docker (for the mailboxes) and [portless](https://github.com/vercel-labs/portless) (`bun add -g portless`). One command starts everything for the current checkout:

```sh
make dev
```

Every environment is named after its branch, so worktrees can run side by side. `main` has no prefix; a branch such as `feat/groups` becomes `feat-groups.`:

| What | `main` | `feat/groups` | Login |
|---|---|---|---|
| App | `https://downtime.localhost` | `https://feat-groups.downtime.localhost` | any mock user, password `password` |
| Mailbox (every email sent) | `https://downtime-mail.localhost` | `https://feat-groups.downtime-mail.localhost` | – |
| PocketBase dashboard | `https://downtime-pocketbase.localhost/_/` | `https://feat-groups.downtime-pocketbase.localhost/_/` | `admin@dev.local` / `devpassword123` |

- `make dev` prints the exact URLs. They include a port, such as `:1355`, unless the portless proxy runs on 443 (`portless proxy start`, asks for sudo).
- With Tailscale up, the app and mailbox are also served on `http://<tailscale-ip>:<port>`, and email links use that address so they open on any of your devices. The ports come from the checkout's path and stay the same between runs unless something else takes them. Override the links with `APP_URL=... make dev`.
- Each checkout has its own database in `server/pb_data`. A new worktree starts empty; fill it with `make seed`. Switching branches inside one checkout keeps the same database.
- Running `make dev` again in a checkout that is already running prints its URLs. The running environment is described in `.dev/environment.json`. Restart it after switching branches to get the new name.
- The mock directory stands in for AD/Outlook. Users: `nperetz`, `dlevi`, `okatz`, `ymizrahi`, `mcohen`, `afriedman` (all `@corp.local`). Groups: "IT Infra Managers", "Network Team".
- Mailpit can't reply. `make reply TEXT="Yes, go ahead"` answers the newest approval email as its recipient; add `FROM=dana.levi@corp.local` to pick whose. The card shows up within a minute, or at once if you run `mail_replies` under **Settings → Crons** in the dashboard.
- Noa Peretz is made an app admin. To pick someone else: `DEV_ADMIN_EMAIL=dana.levi@corp.local make dev`.
- SMTP, the superuser and the app URL are set up by `server/dev.go` from `DEV_*` variables. These are dev only; production never sets them.
- Localhost only, without Tailscale: `make dev-server` and `make dev-web` (fixed ports, one checkout at a time).
- Demo data for looking at the app with real volume: `make seed` (60 downtimes across every status, 24 people, 8 groups, 30 systems). It only writes to this checkout's `server/pb_data`, needs `--dev` (the script passes it), and is compiled in only with `-tags devtools`, so production images don't include it. Run it again to get the same data back. `make seed ARGS=--reset` removes only the seeded rows (ids start with `seedx`). Seeded people use `@example.test`; the password for the app accounts is `password`.

### End-to-end tests

With Go, Bun, Node.js and Bash installed, run the following from the repository root.

```sh
cd web
bun install --frozen-lockfile
bunx playwright install --with-deps chromium
bun run e2e
```

Playwright builds the app into a temporary directory, runs a fresh PocketBase database with the mock directory and captures SMTP locally. Leave loopback ports 18090, 11025 and 18025 free. Each run starts from scratch. Use `bun run e2e downtime` to focus on planning, or replace `downtime` with `additional`, `groups`, `login`, `settings` or `smtp`. Failure traces in `web/test-results` can contain temporary sign-in and approval links.

The Chromium suite covers admin planning and lifecycle actions, member and viewer permissions, email participation, directory groups, settings and sign-in. An isolated test hook runs the real scheduled job on demand. Live AD, external SMTP delivery and calendar clients require separate integration checks.

Run `bun run e2e:coverage` from `web/` to produce browser, Go and custom route reports. See the [coverage matrix](web/e2e/COVERAGE.md) for what the tests verify and where the measurements stop. GitHub Actions retains the reports for seven days.

### Schema changes and migrations

- The dev server runs with `--automigrate`. Any collection change made in the dashboard is written as a new file in `server/pb_migrations/`. **Commit those files.**
- In production, pending migrations are **applied automatically on startup**. To apply them by hand: `./downtime migrate up`. To roll back the last one: `./downtime migrate down 1`.
- You can also write migrations by hand: `go run . migrate create "add_x"`.

## Deploying to production

### 1. What you need

- A Linux host with Docker that your users can reach (for example `downtime.corp.local`).
- A **DNS name** and, ideally, a **TLS certificate** from your internal CA (see step 4).
- An **AD service account** with read access to users and groups. A normal domain user is enough; it only binds and searches.
- An **SMTP relay** that accepts mail from the host. Usually this is Exchange / Outlook, details below.
- Network access from the host to: the domain controller (636 for LDAPS, or 389 with StartTLS) and the mail server (25 or 587).

### 2. Get the image (airgapped networks)

Images are published to `ghcr.io/skylineagle/downtime` for amd64 and arm64:

| What happens | Image tags published |
| --- | --- |
| Push to `main` | `sha-<short commit>` |
| Tag `v1.2.0` | `1.2.0`, `1.2` |
| Tag `v1.3.0-rc.1` | `1.3.0-rc.1` |
| Stable GitHub release for `v1.2.0` | `1.2.0`, `1.2`, and `latest` if GitHub marks that release "Latest" |

`latest` means the newest stable release. Pushes to `main`, prereleases and ordinary manual runs never move it, and neither does a fix released for an older version line while a newer release is marked "Latest". A manual run of the workflow publishes `sha-<short commit>` from a branch, or the version tags from a version tag. Pull requests only build the image. To recover a failed release build, run Docker image from `main` with `retry_latest_release` enabled. This checks out the tag of GitHub’s current stable release and republishes its version tags and `latest`.

To cut a release, push a `vX.Y.Z` tag and publish a GitHub release for it (or let publishing the release create the tag). For production, pin a version. Pull where internet is available and copy it across:

```sh
docker pull ghcr.io/skylineagle/downtime:1.2.0        # the version you want
docker tag ghcr.io/skylineagle/downtime:1.2.0 downtime:latest
docker save downtime:latest | gzip > downtime.tar.gz
```

Or build it yourself:

```sh
docker compose build                                  # builds downtime:latest
docker save downtime:latest | gzip > downtime.tar.gz
# on the airgapped host:
docker load < downtime.tar.gz
```

The image needs no internet at runtime: fonts and all assets are bundled, and nothing calls an outside service.

### 3. Configure `.env`

Copy the project's `docker-compose.yml` and `.env.example` to the host, then:

```sh
cp .env.example .env
```

| Variable | Required | What it is |
|---|---|---|
| `APP_URL` | yes | Public URL users open, e.g. `https://downtime.corp.local`. Used in email links (approve buttons, reminders). Only read on first start; change it later in the app under Settings → App defaults. |
| `PORT` | no | Host port to publish (default `8090`). |
| `TZ` | yes | Time zone for emails, reminders and the calendar, e.g. `Asia/Jerusalem`. |
| `LDAP_URL` | yes | `ldaps://dc01.corp.local:636`, or `ldap://dc01.corp.local:389` with `LDAP_STARTTLS=true`. Leave empty to turn off AD (people search and Windows login). |
| `LDAP_BASE_DN` | yes | Where to search, e.g. `DC=corp,DC=local`. |
| `LDAP_BIND_DN` | yes | The service account's DN. |
| `LDAP_BIND_PASSWORD` | yes | The service account's password. |
| `LDAP_CA_FILE` | if needed | Your internal root CA in PEM format, so LDAPS certificates verify. Mount it in `docker-compose.yml` (the line is there, commented out). |
| `LDAP_STARTTLS` | no | `true` when using `ldap://…:389`. |
| `LDAP_USER_FILTER` | no | Which AD objects count as people. The default is enabled users that have an email address. |
| `LDAP_INSECURE_SKIP_VERIFY` | no | `true` skips certificate checks. Testing only. |

Never set `DIRECTORY_MOCK` or any `DEV_*` variable in production.

### 4. Start it and put HTTPS in front

```sh
docker compose up -d
docker compose logs -f downtime     # wait for "Server started"
```

The container serves plain HTTP on port 8090. Put your usual reverse proxy (IIS ARR, nginx, Traefik…) in front of it with your internal certificate, and forward everything to `http://<host>:8090`. The proxy must:
- allow **Server-Sent Events** for `/api/realtime` (turn off response buffering, e.g. nginx `proxy_buffering off;`), so the app updates live;
- pass `Host` and `X-Forwarded-*` headers;
- allow large uploads. Downtime attachments have no size limit of their own, so the proxy's limit is the one that applies (nginx `client_max_body_size`, IIS `maxAllowedContentLength`).

Then set `APP_URL` (or Settings → App defaults → App URL) to the HTTPS address.

### 5. First-time setup in the dashboard

Open `https://<host>/_/`. The first visit asks you to create a **superuser**. This account is for the dashboard only, not for the app; keep it to a few IT admins.

Then go through these settings:

1. **Settings → Mail settings**: configure SMTP (next section).
2. **Settings → Application**: set the app name and URL. PocketBase uses these in its own emails.
3. **Settings → Backups**: turn on scheduled backups (next sections).

### 6. Outlook / Exchange mail (SMTP)

The app sends every email (invites with calendar attachments, approval requests, reminders, cancellations) through **one SMTP connection**, set in **Dashboard → Settings → Mail settings**:

| Field | Value |
|---|---|
| Sender name | Shown as the "from" name in PocketBase emails. Downtime notifications and SMTP test emails use the sender name from the app's Settings → App defaults when set. |
| Sender address | A real mailbox or shared mailbox, e.g. `downtime@corp.local`. Replies go here, so a shared mailbox someone reads is best. |
| Use SMTP | on |
| Host / Port | See the options below. |
| Username / Password | Only if your option needs it. |
| TLS | `Auto (StartTLS)` for 587, or none for an internal port-25 relay. |

Pick **one** of these with your Exchange admin:

- **On-prem Exchange anonymous relay (most common in airgapped networks).** Ask the Exchange admin to add the Docker host's IP to a *Receive Connector* that allows anonymous relay to internal addresses. Then set host = the Exchange server, port `25`, no username, no TLS (or StartTLS if the connector supports it). The sender address must be allowed by the connector, usually any `@corp.local` address.
- **On-prem Exchange with a service mailbox.** Create a mailbox, e.g. `svc-downtime`. Set host = Exchange server, port `587`, StartTLS, username = `CORP\svc-downtime` or its UPN, and its password. The sender address must be that mailbox, or one it has *Send As* rights on.
- **Exchange Online / Microsoft 365** (only if the network can reach it). Host `smtp.office365.com`, port `587`, StartTLS, with a licensed mailbox's username and password. *SMTP AUTH* must be enabled for that mailbox. Microsoft is phasing out basic auth for SMTP, so a relay connector is the long-term choice.

Checks after setup:
- Sign in to Downtime as an app admin, open **Settings → SMTP test**, and click **Send test email**. The app uses the configured relay and sends only to your account email. When the relay accepts the message, check your inbox.
- Plan a test downtime with yourself as approver. The invite arrives with an **`invite.ics`** attachment. Opening it adds the downtime to your Outlook calendar, and later changes or cancellations update that same calendar entry.
- If mail lands in Junk, ask the Exchange admin to allow the sender address, or add it to safe senders through policy.
- If emails don't arrive, check `docker compose logs downtime` for SMTP errors. Most problems are a relay connector that doesn't include the host IP, or a sender address the account may not send as.

### Answers by email (Exchange or IMAP)

Approvers outside your network can't open the approval page, so they can answer by replying to the email. Downtime reads the mailbox those replies land in and shows each one to admins as a **Needs you** card, with the text and three choices: they approve, they decline, or it isn't an answer. An email never decides anything by itself. Recorded answers can be undone. Whoever created the downtime is emailed when a reply arrives; if they are no longer an admin, all admins are.

The mailbox is read in one of two ways. Set the variables in `.env`, then run `docker compose up -d` (`docker compose restart` doesn't read `.env` again). Without `EWS_URL` or `IMAP_HOST`, nothing is read and the emails don't mention replying. If both are set, `EWS_URL` is used.

**Exchange Web Services**, for on-prem Exchange. It uses HTTPS (port 443) and works when IMAP is off:

| Variable | What it is |
|---|---|
| `EWS_URL` | `https://mail.corp.local/EWS/Exchange.asmx` |
| `EWS_USER` / `EWS_PASSWORD` | The account to sign in with (NTLM), as `'CORP\svc-downtime'` or its UPN. |
| `EWS_MAILBOX` | Address of the mailbox to read, when it isn't the account's own. The account needs *Full Access* to it. |
| `EWS_CA_FILE` | Internal root CA in PEM format. `EWS_INSECURE_SKIP_VERIFY=true` skips the check; testing only. |

**IMAP**, for other mail servers:

| Variable | What it is |
|---|---|
| `IMAP_HOST` | The mail server, e.g. `mail.corp.local`. |
| `IMAP_USER` / `IMAP_PASSWORD` | Login for the mailbox. |
| `IMAP_SECURITY` | `tls` (default, port 993), `starttls` or `none` (port 143). |
| `IMAP_PORT`, `IMAP_FOLDER` | Only if they differ from the defaults (`INBOX`). |
| `IMAP_CA_FILE` | Internal root CA in PEM format. `IMAP_INSECURE_SKIP_VERIFY=true` skips the check; testing only. |

With either one, `REPLY_TO` is the address replies should go to, when it isn't the sender address. Put usernames and passwords in single quotes, because Compose changes a `$` or `#` otherwise.

To check the settings, run:

```sh
docker compose exec downtime ./downtime mail-check
```

It signs in, opens the mailbox and reads the newest message, and names the step that fails. It changes and stores nothing.

- The address must accept mail **from outside** the organization. Microsoft 365 only accepts OAuth, which isn't supported.
- The mailbox is checked every minute by the `mail_replies` job (dashboard → **Settings → Crons**, where you can also run it at once). Nothing is marked as read, moved or deleted.
- The first successful check, and the first failure, are written to `docker compose logs downtime` and the dashboard's **Logs**. When Exchange refuses the login over EWS, the next try is 30 minutes later, so a wrong password doesn't lock the account. After fixing it, recreate the container to try at once.
- A reply is matched by the email it answers, the approval link it quotes, or its sender. Out-of-office messages and bounces are skipped. Mail that fits no open request stays in the mailbox and is noted in the dashboard's **Logs**, so someone should still look there now and then.
- Sender addresses can be faked. The card shows the address when it isn't the approver's own; check with the person when an answer looks odd.


### 7. Active Directory and Outlook groups

- **People search and Windows login** use the `LDAP_*` settings. Anyone in AD who matches `LDAP_USER_FILTER` can sign in with their Windows username (or `user@domain`) and password. An app account is created on first sign-in, with role `user`.
- **Outlook distribution groups**: in the app, an admin opens **Groups → Link Outlook group**, searches by name, and links it. Members are read from AD, nested groups included, and re-synced every hour, so Outlook group changes show up automatically. The people picker on a downtime also finds Outlook groups by name or address, and links one when it's picked. Each member gets their own email, and later membership changes don't touch downtimes the group is already on. Only mail-enabled AD groups (with an email address) are listed.
- To check the bind account, from a machine with OpenLDAP tools:
  `ldapsearch -H ldaps://dc01.corp.local -D "<LDAP_BIND_DN>" -w '<password>' -b "DC=corp,DC=local" "(mail=someone@corp.local)" cn mail`

### 8. Sign-in methods

- **Windows (AD)**: needs the LDAP settings.
- **Emailed code**: works for anyone with an app account, and needs SMTP.
- **Password**: people can set one under Settings after their first sign-in.

### 9. Admins, roles and defaults

- **Make the first admin:** sign in to the app once, then in the dashboard go to **Collections → users**, open your record and set `role` to `admin`. After that, admins manage roles in the app's **Users** page.
- Roles: **admin** (plans and manages downtimes, groups, users and defaults), **viewer** (sees everything, can request downtimes, and answers the ones they're asked to approve), **user** (can request downtimes, and sees and answers the ones they're on).
- Admins set app-wide defaults in the app under **Settings → App defaults**: reminder times, default language (English or Hebrew), app URL and sender name. Severity levels live in the **severities** collection in the dashboard.

### 10. Backups, updates and monitoring

- **Backups:** Dashboard → Settings → Backups can run on a schedule and keep the last N copies inside the data volume. Copy them off the host too, or back up the `pb_data` Docker volume directly. A backup holds everything: database, settings and uploads.
- **Updating:** build and load the new image, then `docker compose up -d`. Schema migrations run automatically on start, so take a backup first.
- **Health check:** `GET /api/health` returns 200 (the container has a built-in Docker health check).
- **Logs:** `docker compose logs downtime`, or Dashboard → Logs for requests and errors.

## Design references

`designs/prototype.html` is the clickable prototype of the real screens, with review notes. Earlier style mockups are in `designs/option-*.html`. Option 3 ("Warm & Friendly") is the chosen style.

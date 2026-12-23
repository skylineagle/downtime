# What the browser suite checks

Run `bun run e2e:coverage` from `web/` to build an instrumented app and run Chromium against fresh PocketBase data, the mock directory and a local SMTP inbox. Use `bun run e2e` to test the ordinary production bundle.

| Area | Scenarios exercised | Remaining examples |
| --- | --- | --- |
| Large downtimes | Simulated 80 services, 270 participants, long text and capped expansions. Real local delivery with 36 services, RTL and English layouts, calendar contents, approval and sign-in links | Native Outlook and Gmail rendering |
| Planning | All four steps at five viewport sizes, mobile navigation, retained values, time adjustments across midnight, cleared fields, delayed save progress and retry, draft privacy, invalid times, overnight window, systems, severity defaults, tags, overlap warnings, edit, publish, copy, delete, focus on invalid step, sending without systems, target suggestions with historical groups | DST boundaries |
| Requests | Request by a user, admin review, send back with a note, resend, take back, publish and emails, draft by a viewer, missing reviewer, delete | Two admins acting on one request at the same moment |
| Admin decisions | Phone response, override, undoing a recorded answer and a go-ahead, reschedule, replacement, indefinite postponement, cancellation, individual and bulk reminders | Failed delivery and simultaneous edits |
| Directory users | Windows sign-in, failed login, comment, decline with reason, changed answer, undo from home and the downtime page, unanimous approval | Production LDAP and group membership changes |
| Email-only users | Mixed case, duplicate and malformed input, approval links, persisted decline reasons, mobile decision changes, invalidated links, app-password sign-in, informed-only account | Mail clients and real SMTP |
| Access | Mobile sign-in in Hebrew and dark mode, one form for directory and app-password accounts with a generic error, anonymous and unrelated account restrictions, viewer and user navigation, inactive account, admin-only operations | Complete per-endpoint permission matrix, session expiry |
| Communication | Hebrew RTL invitations, English language override, admin SMTP test with sender and recipient checks, unauthorized requests, simulated disabled and failed responses, invitation content, calendar attachment, replacement and cancellation notices, no draft mail, repeated reminder ticks | Calendar import, reply handling and bounce processing |
| Lifecycle | Actual scheduler job for start, finish, missing signoff and personal reminders | Wall-clock scheduling and outages spanning multiple ticks |
| Discovery | Response ring vs. approval status, calendar week navigation and overlapping windows, dashboard search, system and tag filters, persisted theme | Cross-browser and keyboard-only accessibility |
| Administration | Group CRUD, import, sync and member expansion, user search, role filters, sorting, pagination, activation, severity CRUD, sender and URL defaults | Live Outlook, scheduled directory sync |
| Easter eggs | How each one opens, the first find, one full run, the scoreboard as another person sees it, the one try at a daily run, a feat earned by playing, the film each kind of downtime gets, a way out of every rollback room | Playing the other games well; sound |
| Preferences | Local password, reminder offsets and defaults, email preferences, Hebrew RTL, English | All combinations of notification preferences and locales |

## Reading the reports

- `coverage/web/index.html` shows Istanbul statements, branches, functions and lines for instrumented source modules in the browser bundle. Unbundled files do not contribute. The counts come from snapshots before navigation and at page teardown.
- `coverage/go/index.html` and `coverage/go/functions.txt` show Go statements reached by the instrumented server during the browser run. Go unit tests run separately.
- `coverage/routes.txt` lists custom route templates that returned a successful response to a browser page. CI checks against literal Go and JS route declarations in the server and hook directories. A route hit does not demonstrate all response branches or access rules. Direct Playwright API setup calls are excluded. The optional `/api/mcp` alias is an agent transport. Go test `TestMCPTransport` checks both MCP paths, including methods that intentionally return 405 in stateless mode.
- PocketBase executes JS hooks outside the browser. The browser metrics do not measure those lines. The suite checks their observable effects through API responses, stored state and captured mail.

Use the HTML reports to choose the next uncovered branch. Add an assertion for the user-visible result or persisted change before treating a workflow as covered. Reports from a filtered run describe only that subset.

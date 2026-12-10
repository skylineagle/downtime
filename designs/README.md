# Downtime — UI design options

Static mockups that open directly in a browser. They use Tailwind via CDN and Google Fonts. Each one has a theme toggle (◐ / Theme button). Each maps onto shadcn/ui primitives: Sidebar, Table, Badge, Sheet, Card, Tabs, Command/Combobox, Dialog, Progress, ToggleGroup.

## Option 1 — Calm Neutral (`option-1-calm-neutral.html`)
**Rationale:** This is the most "stock shadcn" direction: a left sidebar, a KPI row, a filterable table and a right-hand Sheet for detail. Plain neutral surfaces with a single blue accent keep it professional and quiet. Colour only appears on status chips and severity badges. The approvers list shows the Re-send and "Record response…" actions inline, with a small yes/no dialog. The inform list has a dashed "quick-add group" well. Personal reminder chips sit in the sidebar footer. It is the lowest-risk choice and the easiest to build with the default shadcn tokens.
- **Palette:** slate neutrals (`--background` white / `222 47% 7%` dark), primary blue `hsl(221 83% 53%)`. Statuses: amber = pending, emerald = approved, sky = started, violet = postponed, slate = finished, red = cancelled.
- **Typography:** Inter (UI), JetBrains Mono (date windows).

## Option 2 — Ops Console (`option-2-ops-console.html`)
**Rationale:** A dark-first control-room look for NOC screens and power users. It has a top bar with a UTC clock and mail-health indicator, a mono KPI strip and a query-style filter bar with ⌘K. The table is dense, with a severity colour rail, segmented approval meters and IDs. The inspector panel has terse REC YES / REC NO / RE-SEND buttons, an `@group` autocomplete for the inform list and an audit log. It is efficient and very scannable, but less welcoming for occasional approvers.
- **Palette:** near-black `#090B0E` with panels `#101318` and lines `#242932`. Signal teal `#2DD4BF` is the accent. Status colours are the same family as Option 1 at -400 shades. A light mode is included.
- **Typography:** IBM Plex Sans + IBM Plex Mono (mono for data, labels and IDs).

## Option 3 — Warm & Friendly (`option-3-warm-friendly.html`)
**Rationale:** This one is aimed at the regular user who mostly approves. It opens with a greeting and a "your approval is needed" banner with one-click Approve / Not this time. Below that are card-based upcoming downtimes with progress, and a big friendly reminders picker. The right side shows a stepped "Plan a downtime" create form. Severity is written in plain language (Full outage / Degraded / Minor). Approvers use "Send again" and "They told you directly? Yes / No" instead of jargon. Groups are one-click pills. It uses pill-rounded surfaces and warm paper tones.
- **Palette:** warm paper `#FAF7F2`, stone ink `#292524`, brand orange `#EA580C` (`#FB923C` in dark), with soft pastel status pills. The dark mode is warm stone.
- **Typography:** Plus Jakarta Sans (400–800), with heavier weights for headings.

## Option 4 — Timeline (`option-4-timeline.html`)
**Rationale:** A schedule-centric, dense layout. The main view is a week Gantt grouped by system or site, so overlaps and conflicts are visible at a glance. Status is shown by fill style as well as colour: dashed = pending, solid = approved, blue = live with a "now" line, hatched = postponed, outlined = cancelled. A left severity stripe on each bar covers colour-blind users. An icon rail keeps the canvas wide. The compact drawer has a mini time bar, a segmented approval meter, inline Yes/No toggles and group chips. An agenda strip below the grid surfaces your approvals, conflicts and reminders.
- **Palette:** cool neutral `#F8F8FA` / `#0C0C10`, indigo accent `#4F46E5` (`#818CF8` dark). Status colours as in Option 1, plus a hatch pattern for postponed.
- **Typography:** Geist + Geist Mono.

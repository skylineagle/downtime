# Downtime — features every redesign mock must cover

Source of truth: `web/src/pages/*`, `web/src/lib/i18n.tsx` (EN + HE copy — reuse it verbatim).
A mock is the **Downtime app in a new style**, not a new product. Every screen below must exist and be reachable.

## Roles
Admin (everything), Viewer (sees all, read-only badge "Viewer · read only"), User (sees what they're on, approves).

## Statuses
Draft · Waiting for approval · Approved · Needs attention (Declined / Not approved in time) · In progress · Finished · Postponed (date TBD) · Cancelled.

## Screens
1. **Sign in** — 3 methods: Work account (AD username + Windows password), Email code (email → 6-digit code), App password.
2. **Home / dashboard** — greeting; summary "N in progress · N need attention · N waiting for approval"; "N waiting for your approval" (or "Nothing is waiting for you"); **Needs your decision** items for admins (who declined / start passed with x of y approvals); list with tabs Upcoming / In progress / Past / Drafts / All, filters (systems, tags), search; each row shows name, time, status, x/y approved, N declined, "starts in …".
3. **Calendar** — month/week view of downtimes, colored by status/severity.
4. **Downtime detail** — name, status, time range + length, planned by, Purpose, What it means, Rollback time ("roll back by HH:MM"), Contact, tags, **What's affected** (systems with severity + note, overlap warning "X is also in …"), **Approvals** list (each: Waiting/Approved/Declined, via email / in app / recorded by, emailed …, never signed in; groups expandable), **Kept informed** list, **Activity** feed + comment box, Handoff note (after finish).
   - My decision box: "Can this downtime go ahead?" Approve / Decline → optional reason; "You answered: … Change".
   - Admin actions: Edit, Duplicate, Publish & send emails (draft), Remind all waiting, Send again, Record answer (phone/in person/other + note), Reschedule…, Postpone…, Swap approver…, Cancel downtime… (reason), Delete.
   - Needs-attention panel: "An approver declined. Choose how to continue" → Go ahead anyway / Reschedule / Swap approver / Cancel. Unapproved → Start anyway.
5. **Plan / edit a downtime (form)** — 1. Details: name, starts/ends (±15 min nudges, quick lengths, All night), length, purpose, what it means, contact, rollback time, tags. 2. What's affected: systems (used-before picker or new), severity per system, note, overlap warning. 3. Who needs to know: Needs to approve / Keep informed, people picker (Outlook search, groups, paste email, "NOT IN APP YET"), suggestions "Usually on …". Summary of who gets emailed. Save as draft / Plan downtime & send emails.
6. **Approve page (from email link, no sign-in)** — "Hi {name}, {x} asked for your approval. Can this downtime go ahead?" short details; Approve / Decline; after: thanks / declined + optional reason; "Changed your mind?"; inform-only, closed and invalid-link states.
7. **Groups** — list; new group; link Outlook group (synced …, Sync now); members.
8. **Users** (admin) — list, roles.
9. **Settings** — password, language (also sets email language), reminders (times, start/finish emails, change emails, approve-only); admin: app defaults, email language, app URL, sender name, SMTP test, Severity levels (EN/HE name, color, order).
10. Global: Plan a downtime button, nav (Downtimes, Calendar, Groups, Users, Settings), light/dark, EN/עברית with full RTL, sign out.

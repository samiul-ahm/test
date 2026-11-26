<!-- Progress tracker: live build status. The agent updates this file at the end of every session, before stopping. -->

# Progress Tracker

**Last updated:** 2026-11-22
**Current phase:** Phase 4 — CCM, Merging and Anonymity
**Current feature:** 13 — Identity Reveal — Choose, Change and Reset
**Overall status:** Features 01–12 complete; Feature 07 preview route was removed during Feature 08
**Progress:** 12 / 21 features complete

---

## Context Files

| File | Status |
|------|--------|
| `build-plan.md` | Provided |
| `project-overview.md` | Read |
| `architecture.md` | Read |
| `ui-tokens.md` | Provided and applied as CSS theme variables |

---

## Completed
Feature 01 is complete. It includes an explicit mock route access matrix, an always-visible role switcher, and a complete landing-page explanation section. Shared tests and production build pass, route redirects and role-specific sidebars passed browser checks, and the person confirmed the visuals.

Feature 04 is complete. The submission flow is connected to the API and private Neon storage; tests passed on a child branch. The production bucket is private and its configured web origin can upload directly.

Feature 06 is complete. Dashboard counts, scoped complaint lists, filters, pagination, case details, remarks, tasks, and private attachment downloads use API data. Complaint access and complainer identity visibility are enforced server-side; identity is loaded separately and audited. Authorized read views include staff names/titles/roles, while timelines remain role-only and response schemas reject actor IDs and unauthorized complainer identity.

Feature 07 delivered its approved local workflow preview and the person confirmed the visuals. Feature 08 later removed `/workflow-preview` after connecting workflow actions to the live complaint detail.

Feature 08 is complete. Complaint transitions and remarks are API-backed with role/status authorization, transactional status/timeline writes, priority due dates, resolution outcomes, needs-info replies, and task-aware resolver actions. `Triaged → Assigned` delegation remains with Feature 10 as confirmed by the person. Tests and production build pass, and the person confirmed the workflow in the UI (2026-11-19).

Feature 10 is complete. Delegation and task reassignment enforce explicit component rules; forward, escalation, and Share + Subtasks update ownership, access, task assignments, timeline, analytics, and in-app notifications. Database-backed API tests pass for former-owner access, task-scoped writes, top-level escalation, anonymous identity reset, timeline events, and notifications. Shared/API tests and the production build pass.

2026-11-20 Feature 10 follow-up: Share + Subtasks now supports Academic and Administration components on the same complaint while preserving the complaint's original category. Forward remains category-scoped. Ownership options include all categories so the current Owner, task assignees, and hierarchy remain available after sharing. Integration coverage verifies cross-category tasks, owner selection, category preservation, and category-scoped forwarding. `npm test` (81 shared tests and all 6 API test files) and `npm run build` pass.

2026-11-20 ownership UI refinement: Added separate Academic and Administration filters to the Share + Subtasks dialog. Category switching preserves selections, which display in separate category groups with remove controls. Component results scroll within the dialog on narrow screens. `npm run build` and `git diff --check` pass.

2026-11-22 Feature 12 Forward UI refinement: Replaced the plain CCM destination select with a searchable single-choice dropdown grouped by Academic and Administration. Each option displays its component and active Senior Resolver title, and the selected destination previews the new Owner before the existing forward action. Server queue options now include only routing fields needed by this control. Forward ownership and CCM access behavior are unchanged.

2026-11-22 Feature 12 Merge picker refinement: Replaced the native survivor complaint select with a responsive searchable modal. CCM can search candidate tracking IDs, titles, components, and statuses; each result shows its status and co-signer count. Selecting a candidate previews it in the review panel, where the existing separate Merge duplicate action must still be confirmed. Merge behavior and permissions are unchanged.

2026-11-20 follow-up: Shared complaint status now follows the slowest task: any Assigned task keeps the complaint Assigned; the complaint becomes In progress after all tasks have started and Resolution proposed after all tasks have proposed. Resolvers can progress their own tasks independently while the complaint state waits for all tasks. Task-level events use dedicated timeline types. Regression coverage checks the aggregate status rule. `npm test` (81 shared tests and all 6 API test files) and `npm run build` pass.

Delegation rework correction (2026-11-20): Owner rework now resets proposed task states to `In progress` in the same transaction as the complaint status, notifies affected task assignees, and retains Owner supervisory task/ownership controls. The API and read model block direct Owner resolution proposals when delegated tasks exist. Workspace build passes; tests were not run.

Resolver and role identity display (2026-11-20): Authorized complaint readers now receive Owner and Assigned Resolver names, component titles, and member roles in complaint lists, the case overview, ownership/task panels, and remarks. Complainer/co-signer names and student titles remain subject to the separate identity access check. Timeline events remain role-only. Workspace build passes; tests were not run.

## In Progress
- No feature currently in progress.

## Up Next
- [x] **01** Monorepo, Shared Package and App Shell — complete
- [x] **02** Database, Seed and Authentication — complete
- [x] **03** Submit Form — Full UI
- [x] **04** Submit Complaint — Logic
- [x] **05** Dashboard, Complaint List and Case Detail — Full UI — complete
- [x] **06** Dashboard, Complaint List and Case Detail — Logic — complete
- [x] **07** Triage and Resolution — Full UI — complete
- [x] **08** Triage and Resolution — Logic — complete
- [x] **09** Delegation, Forward, Escalate and Share — Full UI — complete
- [x] **10** Ownership Changes — Logic — complete
- [x] **11** CCM Queue and Merging — Full UI — complete
- [ ] **12** CCM Queue and Merging — Logic — next

Feature 06 — Done when:
- [x] Access policy tests cover Complainer, Viewer, Assigned Resolver, Owner, CCM, Admin, identity grant, and unrelated-user denial
- [x] Admin is denied with 403 by all complaint content services before database access
- [x] Strict response-schema tests reject actor IDs, complainer identity in complaint lists, and names/actor IDs in timeline events
- [x] Identity audit entry tests prove one row per returned participant; identity is available only to the participant or authorized resolver

Implementation note (2026-11-19): Added server-derived complaint access, role-scoped dashboard/list/detail APIs, filters and pagination, sanitized timeline projections, a separate identity endpoint with transactional audit writes, and short-lived permission-checked attachment downloads. Connected dashboard, complaint list, and detail views through TanStack Query; query caches clear when the account changes. Added access, Admin-denial, identity-audit, and response privacy tests. `npm test` and `npm run build` pass.

## Blocked
- [ ] **Feature 19 (Public Dashboard logic)** — **Blocked by:** confirmation that the raw description is excluded from `PublicComplaintView`. Ask before building.

---

## Feature Checklist

Tick each *Done when* line only when it is proven (test passing, or visuals confirmed by the person).

### Phase 1 — Foundation and App Shell

**01 Monorepo, Shared Package and App Shell** — UI + logic
- [x] `npm run dev` at the repo root starts web and api (Vite and API startup observed)
- [x] Every route opens for allowed roles and redirects for others (mock auth) — 50 browser assertions passed across all five roles
- [x] Sidebar behavior verified for each role in the dev role switcher — all five role menus and switcher passed browser checks
- [x] `packages/shared` tests pass for each priority → due date value and every transition-table row (70 tests pass, including valid and invalid transition cases)
- [x] `ui-tokens.md` applied as CSS variables, no hex values or raw color classes in components
- [x] Person confirmed the visuals (2026-11-18)

**02 Database, Seed and Authentication** — logic + login UI
- [x] Schema and migration cover the planned data model, indexes, and database invariants
- [x] Idempotent seed uses an environment-provided password
- [x] Login visuals confirmed; authenticated shell removes the mock role switcher and includes logout
- [x] Workspace production build and seed-script TypeScript check pass
- [x] Each seeded user type logs in and lands on `/dashboard` (all five user types authenticated; frontend routes to the dashboard)
- [x] Protected API returns 401 logged out and 403 for the wrong role, regardless of frontend guards
- [x] Database rejects Admin as component member, component member as Admin, and a second `senior_resolver` in one component
- [x] Seed script is idempotent, passwords come from an environment variable
- [x] Dev role switcher removed, logout returns to `/`

### Phase 2 — Submit and Track

**03 Submit Form — Full UI**
- [x] Every validation and branch state visible with mock data
- [x] Page is responsive
- [x] Person confirmed the visuals (2026-11-19)

Implementation note (2026-11-19): Built `web/src/pages/SubmitComplaintPage.tsx` and connected it to the protected `/submit` route. The form includes category/component branches, description and priority hint, attachment checks and removable list, named/anonymous branches, identity acknowledgment and resolver choice, public opt-in, already-raised flag, disabled AI panel, valid-submit gating, and mock success feedback. The person confirmed the visuals.

**04 Submit Complaint — Logic**
- [x] Student can submit end to end with attachments and lands on the new case route
- [x] Tests: component outside affiliation rejected, 6th attachment rejected, oversize or wrong-type file rejected, Not sure → CCM ownership, anonymous grant created, another user's attachments rejected
- [x] Orphan job removes an unlinked upload older than 24 hours

Implementation note (2026-11-19): Added Neon S3 upload URL generation and HeadObject verification, affiliation-validated component/resolver APIs, transactional complaint/participant/grant/attachment/timeline creation, first-owner or CCM routing, in-app notifications, and hourly orphan cleanup. Connected the form to the APIs and new complaint route. Shared tests and production build pass. End-to-end acceptance checks passed against a temporary Neon child branch. The private `complaint-attachments` bucket was verified on the production branch with a text upload/list/readback proof; its CORS allows the configured web origin to PUT files. No credentials are stored in tracked files.

**05 Dashboard, Complaint List and Case Detail — Full UI**
- [x] Every status from the Fixed Definitions renders correctly
- [x] Each role sees the right action bar
- [x] Person confirmed the visuals (2026-11-19)

Implementation note (2026-11-19): Added role-specific dashboard summaries, a searchable and filterable case list, and a detailed mock case view with timeline, tasks, remarks, resolution, attachments, and role-specific action previews. The detail page previews every shared status and complaint role; only the Chosen resolver state displays the mock identity, while Admin preview hides complaint content. Visuals confirmed.

**06 Dashboard, Complaint List and Case Detail — Logic**
- [x] Access-matrix tests pass for Complainer, Viewer, Assigned Resolver, Owner, CCM, Admin
- [x] Admin gets 403 on any complaint content route
- [x] Test scans API responses and finds no `actor_id` or complainer identity in lists; timeline actors remain role-only
- [x] Identity read by the granted resolver writes exactly one audit row, no other role can read it

### Phase 3 — Resolver Workflow

**07 Triage and Resolution — Full UI**
- [x] Every row of the transition table has a visible control for the right mock role and none for the wrong ones
- [x] Person confirmed the visuals (2026-11-19)

Implementation note (2026-11-19): Added a protected `/workflow-preview` page with a local sample case, complaint-role and status switchers, transition controls generated from shared rules, action-specific fields and validation, local due-date updates, an in-progress remark form, and an in-browser preview timeline. Expanded Feature 07 to cover every shared transition per the person's direction. No API calls are made by preview actions. The person confirmed the visuals.

**08 Triage and Resolution — Logic**
- [x] Person confirmed the workflow in the UI (2026-11-19)
- [x] API tests cover each Feature 08 transition role, invalid and wrong-role responses, Needs-info resume, and priority-required validation after reopen/appeal
- [x] Timeline entries are append-only (database trigger rejects update and delete)

Implementation note (2026-11-19): Added shared request/response schemas, server-derived transition actions, transactional transition and remark endpoints, due-date and outcome updates, timeline and analytics events, and post-commit notifications. Connected the live complaint detail action/remark forms and task selection to the API; removed `/workflow-preview`. Delegation (`Triaged → Assigned`) remains deferred to Feature 10 per the person's direction. `npm test` and `npm run build` pass. The person confirmed the workflow in the UI.

**09 Delegation, Forward, Escalate and Share — Full UI**
- [x] All three ownership paths and both previous-owner states visible with mock data
- [x] Person confirmed the visuals (2026-11-19)

Implementation note (2026-11-19): Added local-only Delegate, Reassign task, Forward, Escalate, and Share + Subtasks dialogs, task status/assignee controls, derived complaint status, timeline preview, top-of-hierarchy escalation disable state, and previous-owner views. No API calls are made by these controls. The person confirmed the visuals and requested narrower action buttons; buttons now wrap within the card at mobile widths. Fixed the previous-owner preview toggle overflowing narrow cards by overriding its icon-sized button dimensions and stacking it below its label on small screens. Production build passed before this CSS adjustment.

**10 Ownership Changes — Logic**
- [x] Access tests: zero access after forward, Read only after escalation, Share = read all / write own task only
- [x] Escalating at the top returns 409
- [x] Forward, escalate, share each append a timeline event and notify the new owner and complainer

Implementation note (2026-11-19): Added server-authorized delegate, reassign, forward, escalate, and share services; explicit-rule-only delegation; transaction-scoped task, ownership, viewer, timeline, and analytics updates; anonymous grant reset; post-commit notifications; and live complaint-detail controls driven by authorized component options. Database-backed tests cover access after ownership changes, task-scoped writes, delegation rules, escalation at the top, timeline events, notifications, and anonymous grant reset. `npm test` and `npm run build` pass.

### Phase 4 — CCM, Merging and Anonymity

**11 CCM Queue and Merging — Full UI**
- [x] Queue, forward, merge, and reject states visible with mock data
- [x] AI routing placeholder hidden (feature-flagged off, not built)
- [x] Person confirmed the visuals (2026-11-21)

Implementation note (2026-11-21): Added the role-gated `/ccm/queue` mock UI with a selectable case list, already-raised badges, co-signer counts, case details, priority and due-date preview, forwarding to Academic or Administration components, cross-component merge candidate review, rejection reason, and local action feedback. Per the person's direction, merge UI is limited to the CCM queue; the non-CCM Owner merge preview was removed, and the merged-case detail display is deferred to Feature 12. CCM actions are local previews; Feature 12 connects them to the API. The AI routing placeholder remains hidden while the feature is off. The web production build passes. The person confirmed the visuals (2026-11-21).

**12 CCM Queue and Merging — Logic**
- [x] Not sure case goes student → CCM → component owner end to end
- [x] Tests: CCM keeps only non-content metadata after forwarding, `original_component_id` never changes after first set, merge adds a co-signer, merged cases count as not overdue

Implementation note (2026-11-21): Connected `/ccm/queue` to the CCM-only API, including queue data, component options, merge candidates, priority and due-date triage, forwarding, more-information requests, rejection, and merge actions. Forwarding sets `original_component_id` only once and exposes a strict routing/status metadata projection to CCM after ownership transfers. Merge preserves duplicate history, links the survivor, adds a flagged complainer as an anonymous-aware co-signer with a pending reveal grant when needed, and treats merged cases as not overdue. Added `complaint_routed` and `duplicate_flagged` analytics events. API integration coverage verifies submission through CCM routing, metadata-only access, repeated routing, co-signing, more-info resumption, Owner merge, and overdue handling. `npm test` and `npm run build` pass.

2026-11-22 Feature 12 merge visibility follow-up: The survivor keeps its Owner. Merges add a timeline event to both complaints. The permission-checked survivor view shows duplicate readers the tracking ID, status, Owner role/title, component and status for each task, and the resolution message when present. Assignees, due dates, remarks, rejection reason, description, attachments, timeline, and complainer identity remain hidden. The notification list, unread badge, and Feature 12 triage/merge alerts are deferred to Feature 17 in Phase 7; existing notification records and workflow writes from earlier features remain in place until then. Production builds passed before the task-status update; no tests or builds were run for the resolution-message update.

**13 Identity Reveal — Choose, Change and Reset** — UI + logic
- [ ] Tests prove only the granted resolver sees identity (not Owner, other resolvers, CCM, Admin) across detail, list, notifications, exports, analytics
- [ ] Forward, escalation, or appeal resets the grant to `pending`
- [ ] Second active grant for one participant rejected by the database
- [ ] Person confirmed the visuals

### Phase 5 — Close-out: Feedback, Reopen and Appeal

**14 Rating, Reopen and Appeal** — UI + logic
- [ ] Tests: rating outside 1–5 rejected, day 14 allowed and day 15 rejected, previous owner Read-only after appeal, appeal at the top goes to the appeals reviewer (409 if none), rating stored on the participant row never on `complaints`
- [ ] Reopened case cannot move to `Assigned` or `In progress` without a priority
- [ ] Person confirmed the visuals

### Phase 6 — Administration

**15 Admin Directory and Users — Full UI**
- [ ] All screens and error messages visible with mock data
- [ ] Person confirmed the visuals

**16 Admin Directory and Users — Logic**
- [ ] Tests prove Admin cannot read content or identity, cannot transition a case, cannot become a component member (service and database)
- [ ] Reassigning a vacant owner works end to end, new owner sees full case history

### Phase 7 — Notifications, AI, Public View and Analytics

**17 Notifications and Overdue Detection** — UI + logic
- [ ] Running the overdue job twice notifies once, a recomputed due date can notify again
- [ ] Test inspects every email body and finds no complaint content or identity
- [ ] Email failure does not fail the triggering action
- [ ] All earlier notification calls (Features 04, 10, 12, 13, 14, 16) moved onto `services/notifications.ts`
- [ ] Feature 12 triage alerts notify complaint participants after a case status change; merge alerts notify duplicate and survivor participants, Owners, and assigned resolvers, with the relevant complaint link and status only
- [ ] Person confirmed the visuals

**18 AI Writing Assistant** — UI + logic
- [ ] Mocked Gemini test proves only the body text is sent
- [ ] Form submits normally when AI is disabled or errors
- [ ] Gemini API key exists only in `/api`
- [ ] Person confirmed the visuals

**19 Public Dashboard** — UI + logic
- [ ] Tests: no identity or owner user fields, anonymous indistinguishable from named, opted-out never appear, logged-out request rejected
- [ ] Person confirmed the visuals

**20 Analytics** — UI + logic
- [ ] Numbers match a hand-calculated seed scenario
- [ ] A resolver cannot see another component's data
- [ ] Person confirmed the visuals

### Phase 8 — Hardening

**21 Hardening and Final Audit**
- [ ] Every success criterion in `project-overview.md` maps to a passing test or audit check
- [ ] Invariants audit script passes (no hardcoded statuses/roles/priorities, no `VITE_` secrets, no Prisma in routes or components, no hex or raw color classes, no `actor_id` in responses)
- [ ] Responsive pass at phone, tablet, desktop, with loading, empty, and error states everywhere
- [ ] Playwright smoke test (submit, resolve, results/appeal) passes from a fresh database
- [ ] README covers setup, environment variables, seeding, test commands

---

## Phase Summary

| Phase | Name | Features | Done |
|-------|------|----------|------|
| 1 | Foundation and App Shell | 01–02 | 2 / 2 |
| 2 | Submit and Track | 03–06 | 4 / 4 |
| 3 | Resolver Workflow | 07–10 | 4 / 4 |
| 4 | CCM, Merging and Anonymity | 11–13 | 2 / 3 |
| 5 | Close-out: Feedback, Reopen and Appeal | 14 | 0 / 1 |
| 6 | Administration | 15–16 | 0 / 2 |
| 7 | Notifications, AI, Public View and Analytics | 17–20 | 0 / 4 |
| 8 | Hardening | 21 | 0 / 1 |
| **Total** | | | **12 / 21** |

---

## Known Issues
- The production database schema was left unchanged. Deploy migration `20261119120000_attachment_rejected_status` before running this code against production; it was applied and the acceptance flow passed on the disposable `feature-04-submit` branch.

---

## Open Assumptions (confirm with the person before or when the feature is reached)

- **14** Any participant (complainer or co-signer) can rate, reopen, or appeal
- **15** "Vacant owner" tab lives on `/admin/components`
- **18** AI disclosure acknowledgment is remembered in the browser. `AI_ASSIST_ENABLED` env switch exists so the workflow runs with AI off
- **19** Raw description is excluded from `PublicComplaintView` (**confirm before building**)
- **20** recharts for charts. "Recurring issues" uses merged duplicates and co-signers as a proxy. Resolvers/owners see their own components, CCM and Admin see all
- **21** Playwright for the end-to-end smoke test

---

## Decisions Made
[Log important decisions here so the agent doesn't re-debate them.]

- **2026-11-06** — Every screen is built as a full-page mock-data UI and visually confirmed before its logic is written. There are no invisible backend phases.
- **2026-11-06** — Stack: npm workspaces monorepo with `/web` (React, Vite, TypeScript strict, React Router, Tailwind, shadcn/ui), `/api` (Express, TypeScript strict), `packages/shared` (Vitest, zod). Prisma + PostgreSQL, Passport local auth with PostgreSQL-backed sessions.
- **2026-11-06** — All domain rules live in `packages/shared` (`enums.ts`, `rules.ts`, `schemas.ts`) and are imported, never duplicated.
- **2026-11-06** — Admin never gets complaint content or anonymous identity. Enforced in services and by database constraints.
- **2026-11-06** — Ownership changes: Forward = previous owner loses all access. Escalate = previous owner keeps Read only. Share = highest `rank_level` becomes overall owner (tie → 409).
- **2026-11-06** — Notifications: in-app always, email via Resend only after commit, bodies contain tracking ID, status line, and link only.
- **2026-11-06** — Deferred, not in this plan: AI routing suggestions at CCM, duplicate-match hints, SMS/push.
- **2026-11-19** — Feature 04: university-level Academic components have no parent and no children; orphan attachment cleanup runs hourly via `node-cron`.
- **2026-11-19** — Feature 06: list scope comes from the signed-in user's complaint relationships; identity is read through a separate audited detail request; an active identity grant provides read-only case access to the chosen resolver. TanStack Query owns browser server state, and its cache clears when the account changes.
- **2026-11-19** — Feature 10: delegation and task reassignment require an explicit matching `delegation_rules` row. Share assigns each component's Senior Resolver to its task; the highest-ranked involved Senior Resolver owns the complaint. Forward and escalation revoke former shared viewers and task assignees; escalation retains read-only access only for the previous Owner.
- **2026-11-21** — Feature 11 UI: merge controls are limited to the CCM queue; merged-case detail display is deferred to Feature 12. No Academic or Administration Owner merge preview.

---

## Session Notes
[Brief notes from the last few sessions: what was done, what broke, what to watch for. Newest first.]

**2026-11-19**
- Added eight stable fictional complaints to the idempotent Prisma seed, covering academic and administrative routing, CCM triage, anonymity, varied priorities, and several workflow states. The configured Neon branch is `production`, so the seed was not run against it; demo rows will be added only when pointed at a non-production database.
- Feature 05 UI complete; the person confirmed visuals. Added dashboard, complaint filters, and detail preview states; updated UI registry patterns. No tests or builds were run.
- Complaint descriptions now require at least 150 non-whitespace characters in both the web form and shared API schema.
- Complaint submission validates required details, component selection, and anonymous identity requirements inline before sending; description length is capped at 20,000 characters.
- Complaint submission now reports success (including the tracking ID) or failure with an accessible, auto-dismissing toast.
- Feature 04 complete: implemented direct Neon uploads, API validation/routing/submission, notification rows, and hourly orphan cleanup; ran 76 shared tests and a production build. Nine end-to-end acceptance checks passed on a temporary child branch. Confirmed private storage bucket and CORS, then uploaded, listed, and read back a small proof file without exposing credentials.
- Feature 03 complete: implemented the mock-data submit form, recorded its visual patterns in `context/ui-registry.md`, and received visual confirmation.

**2026-11-18**
- Feature 02 complete: PostgreSQL migration applied; 21 seeded users across 15 components; seed rerun verified idempotent; all five user types passed login/profile/logout checks; anonymous API access returned 401, wrong-role access returned 403, and admin access succeeded. Rolled-back database checks confirmed all three component/Admin invariants. Prisma migration status is up to date. Production build, seed typecheck, schema validation pass; login visuals confirmed.
- Completed browser verification for Feature 01: 50 role-route access/redirect assertions and 5 role-specific sidebar/switcher assertions passed in headless Chrome. All Feature 01 done-when checks now pass.
- Built Feature 01 with npm workspaces, shared domain enums/rules/schemas, role-aware mock web shell, and Express health endpoint.
- Resolved review findings: added ownership-change transition rows and comprehensive valid/invalid transition tests; all 70 shared tests pass.
- Added a mock role route-access matrix and completed the landing-page “See how it works” section. Production build passes.
- The person confirmed Feature 01 visuals; Feature 01 is complete.

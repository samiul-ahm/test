<!-- Build plan: features broken into phases with clear done criteria -->

# Build Plan

## Core Principle

Every screen is built first as a full-page UI with mock data and verified visually. Only then is the logic written and wired to that UI, step by step. Every feature must be visible and testable before the next one starts. There are no invisible backend phases: even the scaffolding in Feature 01 ends with something you can open in the browser.

---

## Context Files (read before every feature)

| File                    | Holds                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `project-overview.md`   | Product rules, pages, flows, Fixed Definitions (statuses, roles, priorities, limits)        |
| `architecture.md`       | Stack, folder boundaries, data flows, database schema, invariants                           |
| `ui-tokens.md`          | colors, spacing, typography. To be provided in a later upload. Do not start UI work (Feature 01) until it exists. If it is missing, stop and ask. |

The Invariants section of `architecture.md` applies to every feature. This plan does not repeat it.

---

## Rules for the Agent

1. **One feature at a time, in order.** Do not start the next feature until the current one meets its done criteria. For UI features, stop and ask the person to confirm the visuals.
2. **UI features** use only `/web/src/mocks` and make no API calls. **Logic features** replace the mocks for that screen with `src/api` calls and delete the unused mock imports.
3. **Domain values** (statuses, roles, priorities, due-date rules, transition table, limits) are imported from `packages/shared`. Never hardcode them.
4. **Every logic feature ships automated tests** for the rules it adds. Access rules are tested per role.
5. **Ambiguity means stop and ask.** Do not invent behavior that neither context file nor this plan defines.
6. **No out-of-scope features** (see `project-overview.md`). AI routing suggestions at CCM, duplicate-match hints, and SMS/push are deferred and not part of this plan.

---

## Phase 1 — Foundation and App Shell

### 01 Monorepo, Shared Package and App Shell

Creates the monorepo, the single source of truth for domain rules, and a clickable app shell with mock users.

**UI:**

- Landing page `/` (what the system is, how it works, "Log in to submit or track a complaint" CTA) and `/login` (form only, not wired yet)
- Public navbar: Home, Login
- Authenticated layout with a role-aware sidebar following the Navigation section of `project-overview.md` (Dashboard, My Complaints / Assigned to Me / Owned by Me, Submit Complaint, CCM Queue, Public Dashboard, Analytics, Admin, Notifications)
- A titled placeholder page for every route in the Pages list, with route guards driven by mock auth
- Dev-only role switcher (Student, Assigned Resolver, Owner, CCM, Admin) that drives the mock auth state

**Logic:**

- npm workspaces monorepo with root `dev`, `build`, and `test` scripts: `/web` (React, Vite, TypeScript strict, React Router, Tailwind, shadcn/ui), `/api` (Express, TypeScript strict), `packages/shared` **(Vitest)**
- Apply `ui-tokens.md` as CSS variables. No hex values or raw color classes in components
- `packages/shared`: `enums.ts` (statuses, roles, priorities, categories), `rules.ts` (priority → due date, allowed-transitions table, attachment limits, rating range, 14-day window), `schemas.ts` (zod base schemas)
- `/web/src/mocks`: mock users per role and mock complaints covering every status
- Express skeleton with `GET /api/health` and startup validation of server-only environment variables

**Done when:**

- `npm run dev` at the repo starts web and api
- Every route opens for the roles allowed to see it and redirects for the others, using mock auth
- The sidebar matches the role chosen in the switcher
- `packages/shared` tests cover each priority → due date value and every row of the transition table (valid and invalid)

---

### 02 Database, Seed and Authentication

Adds the full database, seeded data, and real login.

**UI:**

- Login form wired to the API with error states (wrong credentials, inactive account)
- Logged-out users hitting a protected route go to `/login`, then return to the original route. After login go to `/dashboard`. After logout go to `/`
- Logout control in the layout. The dev role switcher is removed

**Logic:**

- Prisma schema for every table in `architecture.md`, plus the initial migration
- Raw SQL migration with: the two admin/member triggers, the unique index and check constraint on `identity_reveal_grants`, a partial unique index for one `senior_resolver` per component, and a partial unique index for one `is_appeals_reviewer` **(one at a time)**
- Idempotent seed script: Academic and Administration layers, Faculty → Department hierarchy, the components listed in `project-overview.md` with rank levels, members with titles and roles, one Admin, one CCM member, students with department and faculty affiliations, one appeals reviewer. Passwords come from an environment variable
- Passport local strategy, PostgreSQL-backed sessions, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`, auth middleware, coarse role guards, error handler, login rate limiting
- `services/analytics.ts` with an `emitEvent` helper that writes to `analytics_events` and rejects any property that looks like an identity field

**Done when:**

- Each seeded user type logs in and lands on `/dashboard`
- A protected API route returns 401 logged out and 403 for the wrong role, regardless of frontend guards
- Tests prove the database itself rejects: making an Admin a component member, making a component member an Admin, and a second `senior_resolver` in one component

---

## Phase 2 — Submit and Track

### 03 Submit Form — Full UI

Builds the whole `/submit` page with mock data. Nothing is saved yet.

**UI:**

- Category selector: Academic, Administration, Not sure
- Component selector: Academic defaults to the student's own Department and offers Faculty and university-level academic bodies; Administration lists admin components; Not sure disables it and explains CCM will route the case
- Description, priority hint (labeled as a hint only), and attachment dropzone with client-side checks (max 5 files, 10 MB each, PDF/PNG/JPG/DOCX) and a removable file list
- Named / Anonymous choice. Anonymous shows the identity-visibility explanation, a required acknowledgment checkbox, and (for Academic/Administration) a resolver picker. For Not sure it says the choice comes after CCM routes the case
- "Allow on public dashboard" checkbox (default off) and "Is this already raised?" checkbox
- AI assistant panel shown in a disabled placeholder state
- Submit button disabled until the form is valid, and a mock success state linking to a mock case

**Done when:** every validation and branch state above is visible with mock data, the page is responsive, and the person has confirmed the visuals.

---

### 04 Submit Complaint — Logic

Wires the form to real attachments, validation, routing, and storage.

**Logic:**

- `integrations/storage.ts` for Neon: `getUploadUrl` (presigned PUT, no `direct` mode to check), `verifyUpload` (replaces `confirmUpload`, uses `HeadObject`), `getDownloadUrl` (presigned GET), `deleteObject`
- `POST /api/attachments/upload-url`: validate type and size (max 10 MB), cap unlinked uploads at 5 per user, create the attachment row (pending), return a presigned PUT URL and headers
- `POST /api/attachments/:id/confirm`: check the row belongs to the caller and is pending, HeadObject to verify existence, size, and content type, delete the object and reject the row on mismatch, otherwise set status uploaded
- Shared rule and server-side check that the selected component is allowed for the student. Academic allows: the student's own department, the student's own faculty, and university-level academic components (no parent and no child components) **(Assumption)**. Administration allows any component in the Administration layer
- `GET /api/components/selectable` (for the form) and `GET /api/components/:id/resolvers` (name and title only, for the anonymous resolver picker)
- `POST /api/complaints`: in one transaction create the complaint (`Submitted`, tracking ID), the participant row, the reveal grant (anonymous: `granted` to the chosen resolver of the selected component, or `pending` for Not sure), link `uploaded` attachments, and append the timeline event
- First-owner rule: Academic/Administration → Senior Resolver of the selected component, with `original_component_id` and `component_id` set. Not sure → `owned_by_ccm = true`
- Create in-app notifications for the owner and complainer (email comes in Feature 17)
- Hourly orphan attachment cleanup job via `node-cron` **(Assumption)**, deleting storage objects before rows
- Replace the form mocks with real API calls

**Analytics events:** `complaint_submitted`, `complaint_routed` (method `direct`), `attachment_rejected`

**Done when:**

- A student can submit end to end with attachments and lands on the new case route
- Tests cover: component outside affiliation rejected, 6th attachment rejected, oversize or wrong-type file rejected, Not sure → CCM ownership, anonymous grant created, attachments of another user rejected
- The orphan job removes an unlinked upload older than 24 hours

---

### 05 Dashboard, Complaint List and Case Detail — Full UI

Builds the read-side screens with mock data for every role.

**UI:**

- `/dashboard`, role-based: student sees own cases, resolver sees assigned cases, owner sees owned cases, CCM sees the triage queue count, Admin sees system-wide counts only (no case content)
- `/complaints` list with filters (status, priority, component, overdue). Rows show status badge, authorized Owner name and title with role, due date, and overdue flag
- `/complaints/[id]` case detail: status, authorized Owner name and title with role, priority, due date and overdue flag, timeline (role labels only, never names), task cards and remarks with authorized staff names/titles and roles, resolution block, attachments list, identity card (visible only in the mock "chosen resolver" state)
- Role-specific action bar with visible but inert buttons (resolver actions, owner actions, student actions)
- A mock state switcher on the detail page to preview every status and role

**Done when:** every status from the Fixed Definitions renders correctly, each role sees the right action bar, and the person has confirmed the visuals.

---

### 06 Dashboard, Complaint List and Case Detail — Logic

Wires the read side and builds the central access policy.

**Logic:**

- `services/access.ts` `resolveComplaintAccess(userId, complaintId)` returning roles, `canRead`, `canWriteTask`, `canOwnerAct`, `canSeeIdentity`. Admin never gets content access
- `GET /api/dashboard` (role-based summaries; Admin gets aggregate counts only), `GET /api/complaints` (filters; may include authorized staff attribution, never complainer identity or `actor_id`), `GET /api/complaints/:id`
- Case detail identity rule: for anonymous complaints, identity appears only for the single granted resolver, only in this view, and every read writes to `identity_access_audit`
- Overdue flag computed at read time from `due_date` and `status`
- Timeline actors are role-only and never expose names or `actor_id`. Authorized complaint detail/task/remark views may include staff names, titles, and member roles; complainer identity remains separately access-controlled
- `GET /api/complaints/:id/attachments/:attachmentId/download`: access check first, then a presigned GET URL from Neon (S3 SDK, expiresIn 60). Never store or log the URL
- Replace the screen mocks with API calls

**Analytics events:** `complaint_viewed`

**Done when:**

- Access-matrix tests pass for Complainer, Viewer, Assigned Resolver, Owner, CCM, and Admin
- Admin gets 403 on any complaint content route
- Tests verify responses never expose `actor_id`, lists never include complainer identity, timelines remain role-only, and detail identity is returned only under the separate access policy
- An identity read by the granted resolver writes exactly one audit row, and no other role can read it

---

## Phase 3 — Resolver Workflow

### 07 Triage and Resolution — Full UI

Builds a separate interactive workflow preview using local mock data. The preview covers every row in the shared allowed-transitions table so all role and status controls can be reviewed before transition logic is connected.

**UI:**

- Triage panel: priority selector with a live due-date preview (from shared rules), Triage, Request info, and Reject-with-reason (required reason)
- Needs-info exchange: owner/resolver request form, and the student's reply box
- Resolver tools: Start work, add remark, Propose resolution form (what was decided, action to be taken, by when)
- Owner decision: Approve (Resolved), Reject (reason required), Request rework (with a remark), Close. Rework resets proposed task states to `In progress` and notifies affected resolvers; direct Owner proposals are only available when no delegated tasks exist.
- Include mock controls for every other shared transition, including merge, forward, escalation, Admin reassignment, reopen, appeal, and resuming after a reply
- Actions update local preview state and timeline only; they do not call the API
- Controls appear only for roles and statuses allowed by the shared transition table, in the mock state switcher

**Done when:** every row of the allowed-transitions table has a visible control for the right mock role and none for the wrong ones, local actions validate and update the preview, and the person has confirmed the visuals.

---

### 08 Triage and Resolution — Logic

Builds the single transition function and wires the forms.

**Logic:**

- `POST /api/complaints/:id/transitions { to, payload }` backed by one service function that checks `(from → to, role)` against the shared table. Wrong role returns 403, invalid transition returns 409. Feature 08 excludes `Triaged → Assigned` delegation (Feature 10), merge, reopen, appeal, forward, escalation, and Admin reassignment.
- Side effects: priority sets `due_date` (and recomputes on change, with a `priority_changed` timeline event); reason required for `Rejected`; `closed_at`, `outcome`, `resolution_text`, `resolution_reason` set on close; task status sync when tasks exist
- `Needs info from student`: store `resume_status` on entry, return to exactly that status on the complainer's reply, then clear it. The reply is saved as a remark
- Leaving `Reopened` or `Appealed` for `In progress` requires a priority in the payload and recomputes `due_date`; the `Assigned` path is part of Feature 10 delegation
- `POST /api/complaints/:id/remarks`: only the Assigned Resolver on that task, or the Owner when handling directly
- Every change plus its timeline event runs in one transaction
- Replace the form mocks with API calls

**Analytics events:** `complaint_status_changed`, `complaint_resolved`

**Done when:**

- A seeded Owner can take a case from `Submitted` to `Closed (Resolved)` and `(Rejected)` through the UI
- Tests cover every Feature 08 transition row, excluded rows return 409, wrong-role attempts return 403, Needs-info resume, and the priority-required rule after reopen/appeal using a fixture
- Timeline entries are append-only (no update or delete path exists)

---

### 09 Delegation, Forward, Escalate and Share — Full UI

Builds the ownership and task screens with mock data.

**UI:**

- Delegate dialog (pick an Assigned Resolver from the component) and a Reassign-task control
- Forward dialog (pick the receiving component) and an Escalate button, disabled with an explanation when the component is at the top
- Share + Subtasks dialog: pick additional components and preview which member becomes the overall owner (highest rank)
- Task cards per component showing resolver and task status. Complaint status shown as following its tasks
- Previous-owner states: "No access" after a forward, and a read-only banner after an escalation

**Done when:** all three ownership paths and both previous-owner states are visible with mock data, and the person has confirmed the visuals.

---

### 10 Ownership Changes — Logic

Wires delegation, forward, escalate, and share, with the access guarantees.

**Logic:**

- Delegate (`Triaged → Assigned`): create the task and allow it only when `delegation_rules` has a matching role pair (no rule means reject). Reassign task: Owner only and the same explicit rule applies. Resuming `Reopened` or `Appealed` into `Assigned` also requires a priority and recomputes the due date.
- `POST /api/complaints/:id/forward | /escalate | /share` following Flow 3 in `architecture.md`, each in one transaction
  - Forward: new owner is the receiving component's Senior Resolver; previous owner, assigned resolvers, and prior shared viewers lose case-content access; assignments cleared
  - Escalate: next-higher component by the `parent_component_id` chain (409 at the top); only the previous owner keeps Read only (`complaint_viewers.escalated_from`); other previous shared viewers and assignees lose access; assignments cleared
  - Share: one task per involved component, each assigned to that component's Senior Resolver; owner is the highest `rank_level` Senior Resolver; component members get Read and each resolver writes only their task. A rank tie returns 409
- Forward and escalate return the case to `Triaged`; Share sets new tasks to `Assigned`, so the complaint status follows the shared-task status rule. Priority and due date are kept unless a resumed case receives a new priority.
- Share + Subtasks is allowed while the complaint is `Triaged` or `Assigned`, so it cannot discard active task progress.
- For anonymous complaints, reset the reveal grant to `pending` and create an in-app notification prompting the complainer to choose again
- Complaint status follows its tasks per the shared rule. Only the overall owner can close
- Replace the mocks with API calls

**Analytics events:** `complaint_delegated`, `complaint_forwarded`, `complaint_escalated`, `complaint_shared`

**Done when:**

- Automated access tests prove: after a forward, the previous owner and their resolvers have zero access; after an escalation, the previous owner has Read only; with Share, each side reads everything and writes only its own task
- Escalating at the top returns 409
- Forward, escalate, and share each append a timeline event and notify the new owner and the complainer

---

## Phase 4 — CCM, Merging and Anonymity

### 11 CCM Queue and Merging — Full UI

Builds `/ccm/queue` and the merge experience with mock data.

**UI:**

- `/ccm/queue`: Not sure cases and cross-component duplicate candidates, with "already raised" badges and co-signer counts
- Per case: priority selector (with due-date preview), forward to a component, merge into another case (candidate picker), reject with reason
- Per the person's direction (2026-11-21), merge UI in Feature 11 is limited to the CCM queue; no non-CCM Owner merge preview
- Merged-case display on the detail page ("Merged into …") and co-signer count on the surviving case are deferred to Feature 12 per the person's direction (2026-11-21)
- Hidden placeholder where AI routing suggestions would go (feature-flagged off, not built)

**Done when:** the queue, forward, merge, and reject states are visible with mock data, and the person has confirmed the visuals.

---

### 12 CCM Queue and Merging — Logic

Wires CCM triage, routing, and duplicate merging.

**Logic:**

- CCM queue endpoint (CCM only, `owned_by_ccm` cases). CCM sees content but never anonymous identity
- CCM triage: set priority and due date, `Submitted → Triaged`, reject with reason, request more info
- CCM forward: set `component_id` (and `original_component_id` the first time only), set `owned_by_ccm = false`, owner becomes the component's Senior Resolver, add a `ccm_routing_metadata` viewer (non-content fields only)
- Merge: Owner within the component, CCM for Not sure and cross-component duplicates. Allowed from `Submitted`, `Triaged`, `Assigned`, `In progress`. Sets `merged_into_id` and status `Merged (duplicate)`. A flagged complaint's complainer becomes a co-signer of the surviving case, keeping their own named/anonymous choice (anonymous co-signers get a `pending` grant)
- Replace the mocks with API calls

Implementation note (2026-11-21): The CCM queue now uses live API queries and actions. CCM's post-forward projection contains routing/status metadata only; complaint detail, identity, attachments, and general complaint-list access remain unavailable through that relationship. Merges preserve the duplicate's records, add a flagged complainer to the survivor, and create a pending identity grant for an anonymous co-signer. CCM can request more information before triage; student replies resume at `Triaged` so CCM can continue routing.

**Analytics events:** `complaint_routed` (method `ccm`), `duplicate_flagged`

**Done when:**

- A Not sure case goes student → CCM → component owner end to end
- Tests cover: CCM keeps only non-content metadata after forwarding, `original_component_id` never changes after first set, merge adds a co-signer, merged cases count as not overdue

---

### 13 Identity Reveal — Choose, Change and Reset

Completes the anonymity flow after routing, forwards, escalations, and appeals.

**UI:**

- Banner on the student's case detail when the grant is `pending`, with a "Choose who can see your identity" dialog (resolvers of the current component, name and title)
- Change and revoke controls, plus a clear status line ("Your identity is hidden from everyone")
- Resolver-side identity card shown only to the granted resolver on the case detail view

**Logic:**

- `POST /api/complaints/:id/identity-grant { resolver_user_id }` and a revoke endpoint, participant only. The chosen user must be a member of the case's current component. Revoke the old grant and insert the new one in one transaction (one active grant per participant)
- In-app prompts to the complainer after any forward, escalation, appeal, or Admin reassignment on an anonymous case
- Per-co-signer grants follow the same rules

**Analytics events:** `complaint_identity_reveal`

**Done when:**

- Tests prove only the granted resolver can see the identity, and Owner, other resolvers, CCM, and Admin cannot, in detail, list, notifications, exports, and analytics
- A forward, escalation, or appeal resets the grant to `pending`
- A second active grant for one participant is rejected by the database

---

## Phase 5 — Close-out: Feedback, Reopen and Appeal

### 14 Rating, Reopen and Appeal

Builds and wires the student-side outcome flow.

**UI:**

- Rating (1–5) and feedback form on a closed case, per participant. A rating of 1–2 shows the appeal prompt
- Reopen and Appeal buttons with a 14-day countdown, disabled after the window
- Result states: reopened (back with the closing owner), appealed (with the new owner role)

**Logic:**

- `POST /api/complaints/:id/rate`: stored on the participant's own `complaint_participants` row, only when the case is `Closed`
- `POST /api/complaints/:id/reopen`: within 14 days of `closed_at`, status `Reopened`, returned to the owner at the time of closing
- `POST /api/complaints/:id/appeal`: within 14 days of `closed_at`, status `Appealed`, ownership to the next-higher component owner via the parent chain, or to the `is_appeals_reviewer` member at the top (409 if none is designated). Previous owner keeps Read only. Assignments cleared. Anonymous grant reset to `pending`
- Complainer and co-signers can rate, reopen, or appeal **(Assumption: any participant)**
- The next transition by the owner requires a priority (built in Feature 08)

**Analytics events:** `complaint_rated`, `complaint_appealed`

**Done when:**

- Tests cover: rating outside 1–5 rejected, reopen/appeal on day 14 allowed and day 15 rejected, previous owner Read-only after an appeal, appeal at the top goes to the appeals reviewer, rating lives on the participant row and never on `complaints`
- A reopened case cannot move to `Assigned` or `In progress` without a priority

---

## Phase 6 — Administration

### 15 Admin Directory and Users — Full UI

Builds the admin screens with mock data.

**UI:**

- `/admin/components`: tree of layers and components with rank levels, member lists with titles and roles, add/edit/remove, a delegation-rules editor, and an appeals-reviewer designation control
- "Vacant owner" tab: cases whose owner position is vacant, showing metadata only (tracking ID, component, status, due date) with a Reassign owner action **(Assumption: lives on this page)**
- `/admin/users`: searchable user table with role, affiliation (department, faculty), active toggle, create/edit form, and clear messages for the Admin-exclusivity rule

**Done when:** all screens and error messages are visible with mock data, and the person has confirmed the visuals.

---

### 16 Admin Directory and Users — Logic

Wires admin management and vacant-owner reassignment.

**Logic:**

- Admin-only CRUD in `services/directory` and `services/users` for layers, components, rank levels, members, roles, delegation rules, users, affiliations, and the appeals-reviewer designation
- Service-level checks for Admin exclusivity, one Senior Resolver per component, and one appeals reviewer. The database constraints from Feature 02 remain the backstop
- `GET` vacant-owner cases (metadata fields only) and `POST /api/complaints/:id/reassign-owner`: Admin only, target must be a `senior_resolver` member of the case's owner component. Metadata only: case returns to `Triaged`, a timeline event is appended, the anonymous grant is reset, the new owner and complainer are notified
- Replace the mocks with API calls

**Analytics events:** `complaint_owner_reassigned`

**Done when:**

- Tests prove Admin cannot read complaint content or anonymous identity, cannot transition a case, and cannot be made a component member (service and database)
- Reassigning a vacant owner works end to end and the new owner sees the full case history

---

## Phase 7 — Notifications, AI, Public View and Analytics

### 17 Notifications and Overdue Detection

Delivers in-app and email notifications and the overdue job.

**UI:**

- `/notifications` list (unread state, mark read, link to the case) and an unread badge in the sidebar
- Preferences: email toggle (default on). SMS and push shown as disabled "coming later"

**Logic:**

- `services/notifications.ts`: in-app notifications are always created; email goes out through Resend only after the transaction commits and only if `notification_preferences.email` is on. Emails contain tracking ID, a short status line, and a link to `{APP_BASE_URL}/complaints/[id]`, never the description, attachments, or identity
- A failed email is logged and never rolls back or fails a complaint action
- Move every earlier in-app notification call (Features 04, 10, 12, 13, 14, 16) onto this service
- Feature 12 triage alerts notify complaint participants after a case status change. Merge alerts notify duplicate and survivor participants, Owners, and assigned resolvers; each alert links to the relevant complaint and contains status metadata only
- Hourly overdue job (Flow 7): find overdue open cases without an `overdue_notifications` row for `(complaint_id, due_date)`, insert the row and notify the owner in one transaction

**Analytics events:** `complaint_overdue`

**Done when:**

- Running the overdue job twice notifies once; a recomputed due date can notify again
- A test inspects every email body and finds no complaint content or identity
- Email failure does not fail the triggering action

---

### 18 AI Writing Assistant

Turns on the optional Gemini assistant in the submit form.

**UI:**

- Panel buttons: Rewrite, Find missing details, Check anonymity
- First-use disclosure that the complaint text is sent to an AI service, acknowledged before the first call (remembered in the browser) **(Assumption)**
- Suggestion cards with Accept, Edit, and Dismiss. Nothing changes the text without the student's confirmation
- "Assistant unavailable" state that leaves the form fully usable

**Logic:**

- `POST /api/ai/assist { body, feature }` validated with zod and size-limited. `services/ai.ts` builds the prompt from the body only: no identity, category, component, or priority
- `integrations/gemini.ts` per the pattern in `architecture.md`, using `GEMINI_MODEL`. Any Gemini error returns a plain "assistant unavailable" response
- Environment switch `AI_ASSIST_ENABLED` so the workflow runs fully with AI off **(Assumption)**
- Endpoint to record the student's action on a suggestion (accepted, edited, dismissed)

**Analytics events:** `ai_assist_used`, `ai_suggestion_resolved`

**Done when:**

- A test with a mocked Gemini client proves only the body text is sent
- The form submits normally when AI is disabled or errors
- The Gemini API key exists only in `/api`

---

### 19 Public Dashboard

Builds the sanitized, login-only public view.

**UI:**

- `/public`: filterable list (component, status, category) of opted-in complaints, with sanitized detail cards. Empty state when nothing is opted in

**Logic:**

- `GET /api/public/complaints`: login required, returns only `public_opt_in = true` complaints
- A shared `PublicComplaintView` zod schema defines the only fields returned: category, component name, status, priority, dates, overdue flag, co-signer count, outcome and resolution text. The raw description is excluded **(Assumption: confirm before building)**. The response is built by parsing through that schema so unknown fields cannot leak
- Replace the mocks with API calls

**Done when:** tests prove no identity or owner user fields appear, an anonymous complaint is indistinguishable from a named one, opted-out complaints never appear, and a logged-out request is rejected.

---

### 20 Analytics

Builds `/analytics` with aggregated, identity-free data.

**UI:**

- Median turn-around-time per component, with a monthly trend (recharts **(Assumption)**)
- Recurring issues: components and categories with the most merged duplicates and co-signers **(Assumption: proxy, since there are no issue tags)**
- Workload per component: open cases, overdue cases, average open age
- Component filter. Resolvers and owners see their own components. CCM and Admin see all **(Assumption)**

**Logic:**

- Aggregation queries in services over `complaints`, never exposing identity or case content, using `closed_at − created_at` for turn-around
- Role-gated endpoint (resolvers, owners, CCM, Admin)
- Replace the mocks with API calls

**Done when:** numbers match a hand-calculated seed scenario, and a resolver cannot see another component's data.

---

## Phase 8 — Hardening

### 21 Hardening and Final Audit

Proves every success criterion in `project-overview.md`.

**UI:**

- Responsive pass on every page at phone, tablet, and desktop widths
- Loading, empty, and error states on every screen

**Logic:**

- Full access-test matrix covering every Success Criteria line: exactly one owner per case, zero access after a forward, Read-only after an escalation or appeal, Admin without content or identity, anonymous visibility rules, affiliation-validated component selection, due dates matching the priority table, 14-day window, attachment limits
- Invariants audit script: no hardcoded statuses/roles/priorities in `/*`, no `VITE_` secrets, no Prisma imports in routes or components, [no hex values or raw color classes], no `actor_id` in any API response
- End-to-end smoke test (Playwright **(Assumption)**) for the three flows: submit, resolve, and results/appeal
- README with setup, environment variables, seeding, and test commands

**Done when:** every success criterion maps to a passing test or audit check, and the smoke test passes from a fresh database.

---

## Feature Count

| Phase     | Name                                              | Features |
| --------- | ------------------------------------------------- | -------- |
| 1         | Foundation and App Shell                          | 2        |
| 2         | Submit and Track                                  | 4        |
| 3         | Resolver Workflow                                 | 4        |
| 4         | CCM, Merging and Anonymity                        | 3        |
| 5         | Close-out: Feedback, Reopen and Appeal            | 1        |
| 6         | Administration                                    | 2        |
| 7         | Notifications, AI, Public View and Analytics      | 4        |
| 8         | Hardening                                         | 1        |
| **Total** |                                                   | **21**   |

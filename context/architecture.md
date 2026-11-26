<!-- System architecture: how the app is structured and how data flows through it -->

# Architecture

University Grievance Management System. A monorepo with a React web app, an Express REST API, and a shared package. The API is the only place where business rules, RBAC, and identity-visibility are enforced. The web app only renders what the API returns.

Domain terms (statuses, roles, priorities, limits) are defined in `project-overview.md` and implemented once in `packages/shared`. Never redefine them elsewhere.

---

## Stack

| Layer          | Tool                                 | Purpose                                                              |
| -------------- | ------------------------------------ | -------------------------------------------------------------------- |
| Frontend       | React + Vite                         | Single-page web app (responsive web only, no native apps in v1)      |
| Backend        | Express (Node.js)                    | REST API. Enforces all RBAC and identity-visibility checks           |
| Database       | PostgreSQL                           | Primary data store                                                   |
| ORM            | Prisma                               | Typed DB access and migrations                                       |
| Auth           | Passport.js (JWT or session)         | Institutional email login for all users                              |
| File storage   | Neon Object Storage                     | Complaint attachments. Private bucket, presigned URLs                |
| AI             | Google Gemini (`@google/genai`)      | Complaint-body writing assistance. Optional CCM routing hints later  |
| Email          | Resend                               | Notification emails. Optional SMS/push provider later                |
| Styling        | Tailwind CSS + shadcn/ui             | UI components                                                        |
| Validation     | zod                                  | Request, response, and form schemas, shared by web and API           |
| Language       | TypeScript strict                    | Throughout (web, api, shared)                                        |

Neon Object Storage is used for **storage only**. Database (Prisma + PostgreSQL) and auth (Passport.js) stay as listed above. Confirm these before building:

- The Neon Object Storage project uses its **S3-compatible** storage backend. Presigned direct uploads only exist there. With the local backend the upload strategy returns `direct`, and the API would have to proxy the bytes.
- The Gemini model id (`GEMINI_MODEL`) and the Gemini data-use terms for the plan you use. Complaint text is sensitive, so use a paid tier whose terms do not use content for product improvement.
- The Resend sending domain is verified and the `from` address belongs to it.

---

## Folder Structure

```
/
├── context/                        # context files live here (project-overview.md, architecture.md, ui-tokens.md)
├── web/                        # React app (Vite)
│   └── src/
│       ├── pages/              # one file per route (/, /login, /submit, /dashboard, ...)
│       ├── components/
│       │   ├── ui/             # shadcn/ui primitives
│       │   ├── complaints/     # complaint list, detail, timeline, task cards
│       │   ├── submit/         # submit form, anonymity explainer, AI assistant panel
│       │   ├── ccm/            # triage queue components
│       │   ├── admin/          # directory and user management components
│       │   └── layout/         # navbar, role-aware sidebar
│       ├── api/                # typed API client (one function per endpoint)
│       ├── mocks/              # mock data for UI development
│       └── hooks/              # React hooks (data loading, auth state)   
├── api/                        # Express app
│   ├── prisma/                 # schema.prisma and migrations
│   └── src/
│      ├── routes/             # HTTP layer only: parse, validate, call a service, respond
│      ├── middleware/         # auth, role guards, error handling, rate limiting
│      ├── services/           # all business logic (workflow, access, identity, AI, notifications)
│      ├── db/                 # Prisma client and query helpers
│      ├── integrations/       # Gemini client, Neon storage client, Resend email client
│      └── jobs/               # scheduled jobs (overdue detection, orphan attachment cleanup)
└── packages/
    └── shared/                     # types, enums, zod schemas, Fixed Definitions
        └── src/
            ├── enums.ts            # statuses, roles, priorities, categories
            ├── rules.ts            # priority → due date, transition table, limits
            └── schemas.ts          # zod schemas for requests and responses
```

---

## System Boundaries

| Folder                              | Owns                                                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `packages/shared`                   | Fixed Definitions: statuses, roles, priorities, due-date rules, transition table, attachment limits, zod schemas. No runtime dependencies on web or api. |
| `web/src/pages`                | Route-level composition and data loading only. No business rules.                                                      |
| `web/src/components`           | UI only. No direct API calls (use `src/api` via hooks). Never decides permissions: it shows or hides what the API allows. |
| `web/src/api`                  | Typed HTTP client. The only place the web app talks to the API.                                                        |
| `api/src/routes`               | HTTP only. Validates input with zod, calls one service function, returns the result. No business logic, no Prisma calls. |
| `api/src/middleware`           | Authentication, coarse role guards, error handling. Fine-grained per-complaint permission checks live in services.     |
| `api/src/services`             | All business logic: state transitions, ownership, delegation, access policy, identity visibility, notifications.       |
| `api/src/db`                   | Prisma client and query helpers. Only `services` import from here.                                                     |
| `api/src/integrations`         | Third-party client initialisation only (Gemini, Neon Storage, Resend). No business rules.                                         |
| `api/src/jobs`                 | Scheduled work. Calls services, never writes to the DB directly.                                                       |

---

## Data Flows

### Flow 1 — Submit a complaint

```
Student fills /submit (category, component, description, anonymity choice)
        ↓
POST /api/attachments/upload-url  { file_name, mime_type, size }
        ↓
Service: validate type and size (max 10 MB, max 5 unlinked uploads per user),
         build key uploads/{user_id}/{uuid}-{name},
         create attachment row (status pending, complaint_id null)
        ↓
Service: presign PutObject locally (S3 SDK, Neon credential, expiresIn 300, ContentType signed)
        ↓
API returns { uploadUrl, headers, attachment_id } to the browser
        ↓
Browser PUTs the file directly to uploadUrl with the returned Content-Type header
        ↓
POST /api/attachments/:id/confirm
        ↓
Service: check the row belongs to the caller and is pending
        ↓
Service → Neon: HeadObject on the key
         verify exists, size <= 10 MB, size matches declared, content type matches
         on mismatch: DeleteObject, mark rejected, return error
        ↓
Service: attachment status → uploaded
        ↓
POST /api/complaints  { ..., attachment_ids }
        ↓
Service: validate component against student's affiliation (shared rules)
        ↓
Service: verify attachment_ids belong to the caller, are uploaded (not yet attached),
         number 5 or fewer, and re-check type and size from stored metadata
        ↓
DB transaction: create complaint (status Submitted) + participant row + identity reveal grant (if anonymous)
                + link attachments (complaint_id set, status attached) + timeline event
        ↓
Service: set first owner
   Academic / Administration → Senior Resolver of selected component
   Not sure                  → CCM (owner is the CCM queue)
        ↓
Notify owner and complainer (in-app now, email via Resend after commit). Redirect to /complaints/[id]
```

Attachments that are never linked to a complaint (abandoned form) are removed by the orphan cleanup job (see Flow 8).

### Flow 2 — Status transition (triage, assign, progress, propose, close)

```
User action in case detail
        ↓
POST /api/complaints/:id/transitions  { to, payload }
        ↓
Service: load complaint, resolve caller's per-complaint role
        ↓
Service: check (from → to, role) against the transition table in packages/shared
        ↓
Service: apply side effects (priority → due_date, reason required for Rejected, task status sync)
         Entering Needs info from student → store the current status in resume_status
         Complainer reply from Needs info → transition to resume_status, then clear it
        ↓
DB transaction: update complaint + append timeline event
        ↓
Notify affected users
```

Rejected transitions return 403 (role) or 409 (invalid transition). Never silently ignore.

### Flow 3 — Ownership change (forward, escalate, share + subtasks, Admin reassign)

```
Owner (or Admin for vacant owner position) triggers action
        ↓
POST /api/complaints/:id/forward | /escalate | /share | /reassign-owner
        ↓
Service: verify caller is Owner (Admin only for /reassign-owner, metadata only)
        ↓
DB transaction:
   Forward   → component_id = receiving component; new owner = its Senior Resolver; previous owner, assigned resolvers, and shared viewers lose content access; assignments cleared
   Escalate  → component_id = next-higher component; new owner = its Senior Resolver; previous owner keeps Read only; other prior assignees and shared viewers lose access; assignments cleared
   Share     → create one task per component and assign that component's Senior Resolver; owner = highest-ranking Senior Resolver involved (component_id = that member's component); involved component members get Read and each assigned resolver gets Write only on their task
   Reassign  → owner position replaced; timeline event only
        ↓
Forward and Escalate return the case to Triaged under the new owner (priority and due date kept unless changed). Share creates Assigned tasks. The overall complaint stays Assigned while any task is Assigned, becomes In progress when all tasks have started, and becomes Resolution proposed when every task has proposed. Each resolver can move their own task independently while the overall status waits for all tasks to catch up.
        ↓
If anonymous: reset reveal grant to pending and prompt complainer to choose again
        ↓
Append timeline event. Notify new owner and complainer
```

### Flow 4 — Anonymous identity visibility

```
Complainer submits as anonymous
        ↓
Identity stored in complaint_participants (separate from complaint content)
        ↓
identity_reveal_grants row: resolver chosen at submission (Academic/Administration) or status pending (Not sure)
        ↓
Case detail request
        ↓
Service: identity included in response ONLY if caller is the single granted resolver AND this is the case detail view
        ↓
Every identity read is written to identity_access_audit
        ↓
List views, exports, notifications, analytics, public dashboard, admin screens: identity never included
```

### Flow 5 — AI writing assistant

```
Student clicks assist in /submit (after first-use disclosure that text goes to an AI service)
        ↓
POST /api/ai/assist  { body text only, feature }
        ↓
Service: strip/never include identity fields, category, component, priority
        ↓
Gemini client call (server side only)
        ↓
Return suggestion (rewrite, missing-detail questions, or anonymity warning)
        ↓
Student accepts, edits, or dismisses. Nothing is applied automatically
        ↓
Analytics: ai_assist_used, ai_suggestion_resolved
```

### Flow 6 — Close, rate, reopen, appeal

```
Owner closes (Resolved or Rejected, written reason required for Rejected)
        ↓
Each participant (complainer and co-signers) may rate 1–5, stored on their own complaint_participants row.
A participant's rating of 1–2 prompts the appeal option for that participant
        ↓
POST /api/complaints/:id/reopen | /appeal   (within 14 days of closed_at)
        ↓
Service: check window and complainer
   Reopen → status Reopened, back to owner at time of closing
   Appeal → status Appealed, ownership to next-higher component owner, or the appeals reviewer if already at top; previous owner keeps Read only
        ↓
Append timeline event. Reset reveal grant if anonymous
```

### Flow 7 — Overdue detection

```
Scheduled job (hourly)
        ↓
Service: find complaints where due_date < now and status not in (Closed, Merged)
         and no row exists in overdue_notifications for (complaint_id, due_date)
        ↓
DB transaction: insert overdue_notifications row (unique on complaint_id + due_date)
        ↓
Emit complaint_overdue event and notify owner
```

The overdue flag shown in the UI is computed from `due_date` and `status` at read time. The job only handles notifications and analytics. Deduplication is per `(complaint_id, due_date)`: a case is notified once per due date, so a recomputed due date (priority change, reopen) can notify again, and a re-run of the job never notifies twice.

### Flow 8 — Orphan attachment cleanup

```
Scheduled job (hourly)
        ↓
Service: find attachments with status pending or uploaded, complaint_id null, and created_at older than 24 hours
        ↓
Service → Neon: DELETE /api/storage/buckets/complaint-attachments/objects/{key}
        ↓
Delete the attachment row (only after the object delete succeeds or returns not found)
```

---

## Database Schema

PostgreSQL via Prisma. All ids are `uuid`. All tables have `created_at`; mutable tables also have `updated_at`.

### `users`

| Column                   | Type        | Notes                                                      |
| ------------------------ | ----------- | ---------------------------------------------------------- |
| id                       | uuid        | Primary key                                                |
| email                    | text        | Unique. Institutional email                                |
| name                     | text        |                                                            |
| system_role              | enum        | `user` / `ccm` / `admin`. Admin cannot also be ccm or resolver |
| department_component_id  | uuid        | References `components`. Student affiliation               |
| faculty_component_id     | uuid        | References `components`. Student affiliation               |
| is_active                | boolean     |                                                            |
| created_at, updated_at   | timestamptz |                                                            |

**Admin exclusivity:** a user with `system_role = 'admin'` must never hold a resolver role (any `component_members` row). CCM members may also be component members; Admin may not. Enforced in two layers:

1. Application: `services/users` and `services/directory` reject role assignment and member creation that would break the rule.
2. Database: triggers in a raw SQL migration, so no code path can bypass it.

```sql
CREATE FUNCTION forbid_admin_as_member() RETURNS trigger AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM users WHERE id = NEW.user_id AND system_role = 'admin') THEN
    RAISE EXCEPTION 'Admin users cannot be component members';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER component_members_no_admin
  BEFORE INSERT OR UPDATE ON component_members
  FOR EACH ROW EXECUTE FUNCTION forbid_admin_as_member();

CREATE FUNCTION forbid_member_as_admin() RETURNS trigger AS $$
BEGIN
  IF NEW.system_role = 'admin'
     AND EXISTS (SELECT 1 FROM component_members WHERE user_id = NEW.id) THEN
    RAISE EXCEPTION 'Component members cannot be made Admin';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER users_no_member_admin
  BEFORE INSERT OR UPDATE OF system_role ON users
  FOR EACH ROW EXECUTE FUNCTION forbid_member_as_admin();
```

### `layers`

| Column | Type | Notes                          |
| ------ | ---- | ------------------------------ |
| id     | uuid | Primary key                    |
| name   | text | `Academic` or `Administration` |

### `components`

| Column              | Type | Notes                                                     |
| ------------------- | ---- | --------------------------------------------------------- |
| id                  | uuid | Primary key                                               |
| layer_id            | uuid | References `layers`                                       |
| parent_component_id | uuid | Nullable. Department → Faculty                            |
| name                | text | e.g. CSE Department, Registrar's Office                   |
| rank_level          | int  | Higher number outranks lower. Used to pick the overall owner |

### `component_members`

| Column               | Type    | Notes                                                    |
| -------------------- | ------- | -------------------------------------------------------- |
| id                   | uuid    | Primary key                                              |
| component_id         | uuid    | References `components`                                  |
| user_id              | uuid    | References `users`                                       |
| member_role          | enum    | `senior_resolver` (Owner) / `resolver` (Assigned Resolver) |
| title                | text    | e.g. Chairman, Dean, Senior Teacher                      |
| is_appeals_reviewer  | boolean | Designation set by Admin, not a separate role            |

### `delegation_rules`

| Column                | Type | Notes                                         |
| --------------------- | ---- | --------------------------------------------- |
| id                    | uuid | Primary key                                   |
| component_id          | uuid | References `components`                       |
| from_member_role      | enum | Who may delegate                              |
| to_member_role        | enum | Who may receive                               |

### `complaints`

Holds complaint content only. Complainer identity is **not** a column here.

| Column                 | Type        | Notes                                                                  |
| ---------------------- | ----------- | ---------------------------------------------------------------------- |
| id                     | uuid        | Primary key                                                            |
| tracking_id            | text        | Unique, human-readable                                                 |
| category               | enum        | `Academic` / `Administration` / `Not sure`                             |
| original_component_id  | uuid        | Component the case was first routed to. Set at submit, or when CCM first forwards a Not sure case. Never changed after |
| component_id           | uuid        | Component currently responsible. Updated on forward, escalate, and appeal. Nullable for Not sure until CCM routes |
| description            | text        |                                                                        |
| priority_hint          | enum        | Student's hint only                                                    |
| priority               | enum        | Nullable until triage. `Critical` / `High` / `Medium` / `Low`          |
| due_date               | timestamptz | Nullable until triage. Computed from priority                          |
| status                 | enum        | From Fixed Definitions                                                 |
| resume_status          | enum        | Nullable. Status the case came from (`Triaged` or `In progress`). Set when entering `Needs info from student`, used to resume, cleared on resume |
| outcome                | enum        | Nullable. `Resolved` / `Rejected`, set on Closed                       |
| resolution_text        | text        | What was decided, action, by when                                      |
| resolution_reason      | text        | Required when outcome is Rejected                                      |
| owner_user_id          | uuid        | Nullable when owned by the CCM queue                                   |
| owner_component_id     | uuid        | Nullable. Component the owner acts for                                 |
| owned_by_ccm           | boolean     | True for Not sure cases until forwarded                                |
| is_anonymous           | boolean     |                                                                        |
| public_opt_in          | boolean     | Default false                                                          |
| flagged_already_raised | boolean     | Merging complaint flag                                                 |
| merged_into_id         | uuid        | Nullable. References `complaints`                                      |
| closed_at              | timestamptz | Nullable. Starts the 14-day reopen/appeal window                       |
| created_at, updated_at | timestamptz |                                                                        |

### `complaint_participants`

Identity mapping. Kept separate from complaint content.

| Column       | Type    | Notes                                     |
| ------------ | ------- | ----------------------------------------- |
| id           | uuid    | Primary key                               |
| complaint_id | uuid    | References `complaints`                   |
| user_id      | uuid    | References `users`                        |
| kind         | enum    | `complainer` / `cosigner`                 |
| is_anonymous | boolean | Each co-signer chooses independently      |
| rating       | int     | Nullable. 1–5. Set after the case is Closed |
| feedback     | text    | Nullable                                  |
| rated_at     | timestamptz | Nullable                              |

### `identity_reveal_grants`

| Column               | Type        | Notes                                                        |
| -------------------- | ----------- | ------------------------------------------------------------ |
| id                   | uuid        | Primary key                                                  |
| participant_id       | uuid        | References `complaint_participants`                          |
| resolver_user_id     | uuid        | Nullable while pending. The single resolver who may see identity |
| status               | enum        | `pending` / `granted` / `revoked`                            |
| updated_at           | timestamptz |                                                              |

At most one active grant per participant, enforced by the database (Prisma cannot express partial indexes, so this lives in a raw SQL migration):

```sql
CREATE UNIQUE INDEX one_active_reveal_grant_per_participant
  ON identity_reveal_grants (participant_id)
  WHERE status IN ('pending', 'granted');

ALTER TABLE identity_reveal_grants
  ADD CONSTRAINT granted_requires_resolver
  CHECK (status <> 'granted' OR resolver_user_id IS NOT NULL);
```

Granting a new resolver sets the previous grant to `revoked` and inserts the new row in the same transaction.

### `identity_access_audit`

Append-only.

| Column         | Type        | Notes                                  |
| -------------- | ----------- | -------------------------------------- |
| id             | uuid        | Primary key                            |
| complaint_id   | uuid        | References `complaints`                |
| participant_id | uuid        | References `complaint_participants`    |
| accessed_by    | uuid        | References `users`                     |
| accessed_at    | timestamptz |                                        |

### `complaint_tasks`

| Column              | Type        | Notes                                                |
| ------------------- | ----------- | ---------------------------------------------------- |
| id                  | uuid        | Primary key                                          |
| complaint_id        | uuid        | References `complaints`                              |
| component_id        | uuid        | References `components`                              |
| assigned_resolver_id| uuid        | References `users`. Nullable when Owner handles it   |
| status              | enum        | `Assigned` / `In progress` / `Resolution proposed`   |
| due_date            | timestamptz |                                                      |

### `complaint_viewers`

Read access for shared components and escalation history.

| Column       | Type | Notes                                              |
| ------------ | ---- | -------------------------------------------------- |
| id           | uuid | Primary key                                        |
| complaint_id | uuid | References `complaints`                            |
| user_id      | uuid | References `users`                                 |
| reason       | enum | `shared` / `escalated_from` / `ccm_routing_metadata` |

`ccm_routing_metadata` grants only non-content fields (component, status, timestamps).

### `complaint_timeline_events`

Append-only. Never updated or deleted.

| Column       | Type        | Notes                                                              |
| ------------ | ----------- | ------------------------------------------------------------------ |
| id           | uuid        | Primary key                                                        |
| complaint_id | uuid        | References `complaints`                                            |
| type         | enum        | status_changed, delegated, forwarded, escalated, shared, merged, duplicate_merged, owner_reassigned, priority_changed, resolved, reopened, appealed |
| actor_id     | uuid        | References `users`. Internal audit only. Never returned by any API response |
| actor_role   | text        | Role at time of action. The only actor field shown in the UI       |
| from_value   | text        | Nullable                                                           |
| to_value     | text        | Nullable                                                           |
| note         | text        | Nullable                                                           |
| created_at   | timestamptz |                                                                    |

### `complaint_remarks`

| Column       | Type | Notes                                      |
| ------------ | ---- | ------------------------------------------ |
| id           | uuid | Primary key                                |
| complaint_id | uuid | References `complaints`                    |
| task_id      | uuid | Nullable. References `complaint_tasks`     |
| author_id    | uuid | References `users`                         |
| body         | text |                                            |

### `attachments`

| Column       | Type | Notes                                          |
| ------------ | ---- | ---------------------------------------------- |
| id           | uuid        | Primary key                                                  |
| uploaded_by  | uuid        | References `users`. Owner of an unlinked upload              |
| complaint_id | uuid        | Nullable until `attached`. References `complaints`           |
| status       | enum        | `pending` (URL issued) / `uploaded` (confirmed in Neon) / `attached` (linked to a complaint) |
| storage_key  | text        | Neon object key (`uploads/{user_id}/...`)                |
| file_name    | text        |                                                              |
| mime_type    | text        | PDF / PNG / JPG / DOCX only                                  |
| size_bytes   | int         | Max 10 MB. Max 5 attached per complaint                      |
| created_at   | timestamptz | Used by the orphan cleanup job                               |

### `overdue_notifications`

Deduplicates overdue alerts.

| Column       | Type        | Notes                                           |
| ------------ | ----------- | ----------------------------------------------- |
| id           | uuid        | Primary key                                     |
| complaint_id | uuid        | References `complaints`                         |
| due_date     | timestamptz | The due date that was missed                    |
| notified_at  | timestamptz |                                                 |

Unique on `(complaint_id, due_date)`.

### `notifications`

| Column       | Type        | Notes                              |
| ------------ | ----------- | ---------------------------------- |
| id           | uuid        | Primary key                        |
| user_id      | uuid        | References `users`                 |
| complaint_id | uuid        | Nullable                           |
| type         | text        |                                    |
| channel      | enum        | `in_app` / `email` / `sms` / `push` |
| read_at      | timestamptz | Nullable                           |

### `notification_preferences`

| Column  | Type    | Notes                          |
| ------- | ------- | ------------------------------ |
| user_id | uuid    | Primary key, references `users` |
| email   | boolean | Default true                   |
| sms     | boolean | Default false                  |
| push    | boolean | Default false                  |

### `analytics_events`

| Column     | Type        | Notes                                                       |
| ---------- | ----------- | ----------------------------------------------------------- |
| id         | uuid        | Primary key                                                 |
| name       | text        | Event name from project-overview.md Analytics Events        |
| properties | jsonb       | Event properties. Never contains identity fields            |
| created_at | timestamptz |                                                             |

---

## Storage

Neon Object Storage, accessed from the API with a server-side S3 credential. It is S3-compatible, so the API uses the AWS S3 SDK (`@aws-sdk/client-s3`) with `forcePathStyle: true` and generates presigned URLs locally with `@aws-sdk/s3-request-presigner`. There are no upload-strategy, download-strategy, or confirm-upload endpoints.

| Bucket                  | Key                               | Contents                                                    |
| ----------------------- | --------------------------------- | ----------------------------------------------------------- |
| `complaint-attachments` | `uploads/{user_id}/{uuid}-{name}` | Complaint attachments (PDF, PNG, JPG, DOCX). Private bucket |

- The bucket is created once as **private** (the default access level) via `neon.ts`, the Neon CLI, or the Console. The app never creates buckets at runtime. Neon allows `CreateBucket` over S3, so this is enforced by convention, not by Neon.
- Buckets are scoped to a Neon branch. Preview branches inherit the parent's objects at fork time and then diverge.
- Files are uploaded before the complaint exists, so the key is keyed by uploader, not by complaint. The link to a complaint lives only in the `attachments` table. Keys are never moved.
- **Upload:** the API validates, inserts a `pending` attachment row, and presigns a `PutObject` URL (`expiresIn` 300, `ContentType` signed). The browser uploads straight to storage. The browser then calls `complete`, and the API runs `HeadObject` to verify existence, size, and content type. On failure it deletes the object and rejects the row. The API never proxies bytes. Bucket CORS must allow the web origin.
- **Download:** the API presigns a `GetObject` URL only after `resolveComplaintAccess()` allows read. Expiry is chosen by the app (60 seconds), and `ResponseContentDisposition` sets the filename. Never store or log presigned URLs.
- The API validates type and size (10 MB) before presigning, caps unlinked uploads at 5 per user, and re-checks type, size, and the 5-per-complaint count when attachments are linked at submit. Presigned PUT cannot cap size, so `HeadObject` at `complete` is the enforcement. Storage is not trusted to enforce these limits.
- Unlinked attachments older than 24 hours are deleted by the orphan cleanup job (`DeleteObject`, then the row). Bucket lifecycle rules are stored but not enforced by Neon, so the job is required.
- The database stores only keys and metadata. Never store an object URL as the way to read a file; always presign through the API.
- A Postgres restore does not roll back objects, so handle a missing key on download gracefully.

---

## Authentication

- Provider: Express-based JWT or session auth with Passport.js
- Methods: institutional email login for all users (students, resolvers, CCM, admins). Affiliation data (department, faculty) is loaded into the user profile
- Protected routes: everything except `/` and `/login`. This includes `/submit`, `/dashboard`, `/complaints`, `/complaints/[id]`, `/ccm/queue`, `/public`, `/analytics`, `/admin/*`, `/notifications`
- Public routes: `/` (landing) and `/login` only. No logged-out access of any kind, including the public dashboard. No token-only anonymous access
- Role-gated routes:
  - `/ccm/queue`: CCM members only
  - `/admin/components`, `/admin/users`: Admin only
  - `/analytics`: resolvers, owners, CCM, admins
  - `/submit`: students
- Redirects: logged-out users hitting a protected route go to `/login`, then return to the original route. After login go to `/dashboard`. After logout go to `/`
- The API repeats every route check. Frontend guards are for UX only.

---

## Environment Variables

All secrets are server-side only (`api`). None may be exposed to `web` or appear in any `VITE_` variable.

| Variable                | Used by                          | Purpose                                              |
| ----------------------- | -------------------------------- | ---------------------------------------------------- |
| `AWS_REGION`     | `integrations/storage.ts`        | region of your Neon project                                  |
| `AWS_ENDPOINT_URL_S3`      | `integrations/storage.ts`        | your branch's storage endpoint
| `AWS_ACCESS_KEY_ID`| `integrations/storage.ts` | Neon credential (server-side only)
| `AWS_SECRET_ACCESS_KEY`| `integrations/storage.ts` | Neon credential (server-side only)
| `NEON_BUCKET`       | `integrations/storage.ts`        | `complaint-attachments`                              |
| `GEMINI_API_KEY`        | `integrations/gemini.ts`         | Gemini API key                                       |
| `GEMINI_MODEL`          | `integrations/gemini.ts`         | Model id, set per environment (check current Gemini model list) |
| `RESEND_API_KEY`        | `integrations/email.ts`          | Resend API key                                       |
| `EMAIL_FROM`            | `integrations/email.ts`          | Sender on the verified Resend domain                 |
| `APP_BASE_URL`          | `services/notifications.ts`      | Base URL for links in emails                         |

---

## Role Resolution Pattern

Per-complaint roles (Complainer, Viewer, Assigned Resolver, Owner) are derived at request time. System roles (CCM member, Admin) come from `users.system_role`. Every complaint endpoint goes through one policy function.

```typescript
// api/src/services/access.ts
// Used by every service that reads or modifies a complaint.
export async function resolveComplaintAccess(
  userId: string,
  complaintId: string
): Promise<ComplaintAccess> {
  // Returns { roles, canRead, canWriteTask(taskId), canOwnerAct, canSeeIdentity }
  // - Owner: matches complaints.owner_user_id (or CCM member while owned_by_ccm)
  // - Assigned Resolver: matches complaint_tasks.assigned_resolver_id
  // - Viewer: row in complaint_viewers
  // - Complainer: row in complaint_participants
  // - Admin: canRead = false for content, always
}
```

---

## Prisma Client Pattern

```typescript
// api/src/db/client.ts
// One shared client. Only services import it, via db helpers.
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
```

Multi-step changes (status + timeline event, ownership change + assignment clearing) always run inside `prisma.$transaction`.

---

## Gemini (AI) Client Pattern

```typescript
// api/src/integrations/gemini.ts
// Called only from api/src/services/ai.ts. Never from the browser.
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function assistComplaintBody(input: {
  body: string;
  feature: "rewrite" | "missing_info" | "anonymity_warning";
}): Promise<string> {
  // input contains complaint text only. No identity fields, no category,
  // component, or priority.
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL!,
    contents: buildPrompt(input), // prompt lives in services/ai.ts
  });
  return response.text ?? "";
}
```

The AI service returns suggestions only. It never writes to the database and never submits or alters a complaint. On any Gemini error, the API returns a plain "assistant unavailable" response and the form keeps working.

---

## Neon Object Storage Pattern



```typescript
// api/src/integrations/storage.ts
// S3 calls to Neon Object Storage with the server-side Neon credential. The bucket is private.
// Only services/attachments.ts imports this file.

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const BUCKET = process.env.ATTACHMENTS_BUCKET ?? "complaint-attachments";
const UPLOAD_URL_TTL_SECONDS = 300;
const DOWNLOAD_URL_TTL_SECONDS = 60;

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true, // Neon supports path-style addressing only
  maxAttempts: 4, // retries 503 SlowDown with backoff
});

function isNotFound(err: unknown): boolean {
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e?.name === "NotFound" || e?.$metadata?.httpStatusCode === 404;
}

export async function getUploadUrl(key: string, contentType: string): Promise<{
  method: "PUT";
  uploadUrl: string;
  headers: Record<string, string>;
  key: string;
}>;
// Presigned PUT, expiresIn 300. ContentType is signed, so the browser must send the same Content-Type.
// Size cannot be capped by a presigned PUT; verifyUpload() enforces it. Never log uploadUrl.
export async function getUploadUrl(key: string, contentType: string) {
  const uploadUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }),
    { expiresIn: UPLOAD_URL_TTL_SECONDS },
  );
  return { method: "PUT" as const, uploadUrl, headers: { "Content-Type": contentType }, key };
}

export async function verifyUpload(
  key: string,
  expectedSize: number,
  expectedContentType: string,
  maxSize: number,
): Promise<void>;
// Replaces confirm-upload. HeadObject, then check the object exists, size <= maxSize,
// size === expectedSize, and content type matches. On any mismatch, deleteObject(key) and throw.
export async function verifyUpload(
  key: string,
  expectedSize: number,
  expectedContentType: string,
  maxSize: number,
) {
  let head;
  try {
    head = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
  } catch (err) {
    if (isNotFound(err)) throw new Error("Upload not found");
    throw err;
  }

  const size = head.ContentLength ?? -1;
  const type = (head.ContentType ?? "").toLowerCase();

  if (size > maxSize || size !== expectedSize || type !== expectedContentType.toLowerCase()) {
    await deleteObject(key);
    throw new Error("Upload failed validation");
  }
}

export async function getDownloadUrl(key: string): Promise<string>;
// Presigned GET, expiresIn 60. Call only after resolveComplaintAccess() allows read.
// "/" in the key needs no special handling; the SDK encodes the path. Never store or log the URL.
export async function getDownloadUrl(key: string, downloadName?: string) {
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ...(downloadName && {
        ResponseContentDisposition: `attachment; filename="${downloadName.replace(/[^\w.\- ]/g, "_")}"`,
      }),
    }),
    { expiresIn: DOWNLOAD_URL_TTL_SECONDS },
  );
}

export async function deleteObject(key: string): Promise<void>;
// DeleteObject. Ignore "not found" so the orphan cleanup job stays idempotent.
export async function deleteObject(key: string) {
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
  } catch (err) {
    if (!isNotFound(err)) throw err;
  }
}
```

Uploading to an existing key replaces the object. The `{uuid}` in every key prevents collisions, and keys are never reused.

---

## Resend (Email) Client Pattern

```typescript
// api/src/integrations/email.ts
// Called only from api/src/services/notifications.ts.
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to,
    subject,
    html,
  });
  if (error) throw error; // caller logs and records failure; never rolls back the complaint action
}
```

Rules for email:

- Send only **after** the database transaction commits. A failed email never fails or rolls back a complaint action.
- Emails contain the tracking id, a short status line, and a link to `{APP_BASE_URL}/complaints/[id]`. They never contain the complaint description, attachments, or any identity information.
- Respect `notification_preferences.email`. In-app notifications are always created.

---

## Invariants

Rules the AI agent must never violate:

- Routes contain no business logic and no Prisma calls. Services contain no HTTP concerns. Components contain no data fetching or permission decisions.
- Every status, role, priority, limit, and due-date rule is imported from `packages/shared`. Never hardcode these values in `/web` or `/api`.
- Status changes go through the single transition function that checks the allowed-transitions table. Any other transition is rejected.
- Forward, escalate, and Admin reassignment are timeline events, not statuses.
- Every complaint endpoint calls `resolveComplaintAccess` before reading or writing. Never trust the client for role or ownership.
- One complaint has exactly one overall owner. Operational Write on a task belongs only to that task's Assigned Resolver (or the Owner when handling it directly).
- Share + Subtasks may include Academic and Administration components on the same complaint. Preserve the complaint's original category, allow the current component/owner and task components to belong to either category, and keep Forward restricted to the original category. Server-side sharing accepts only Academic or Administration components with an active Senior Resolver.
- Only the Owner may delegate, reassign tasks, forward, escalate, merge, approve/reject, or close. Admin's only exception is metadata-only ownership reassignment when the owner position is vacant.
- After a forward, the previous owner has no access. After an escalation or appeal, the previous owner has Read only. Cover both with automated access tests.
- Admin can never read complaint content or anonymous identity, and never acts as Owner or Resolver. A user cannot be Admin and also a component member (resolver). This is enforced by both service checks and the database triggers. Never bypass either.
- Complainer identity lives only in `complaint_participants`. Never add a complainer or user id column to `complaints` or any content table.
- For anonymous complaints, identity is returned only to the single granted resolver in the case detail view. Never in lists, exports, notifications, analytics, the public dashboard, or any admin screen. Every identity read writes to `identity_access_audit`.
- Reset the identity reveal grant to pending and notify the complainer after any forward, escalation, or appeal on an anonymous complaint.
- Identity fields are never sent to Gemini, never logged, never included in analytics event properties, and never included in any email.
- AI is called only from the Express backend, only on the complaint body, and never applies a change without student confirmation. At submission AI never suggests category, component, or priority. Optional CCM routing suggestions and duplicate-match hints are deferred, must sit behind a feature flag, and never replace a human decision. The workflow must work fully with AI disabled.
- `complaint_timeline_events` and `identity_access_audit` are append-only. Never update or delete rows.
- The public dashboard returns only sanitized fields for complaints with `public_opt_in = true`, and still requires login.
- Student component selection is validated server-side against their affiliation.
- Attachments: max 5 per complaint, 10 MB each, PDF/PNG/JPG/DOCX only. Enforce in the API, not only in the form; never rely on Neon Storage to enforce them. The Neon Storage bucket stays private. Attachment keys are never moved: the link to a complaint is the `attachments.complaint_id` column only. Files are read only through a download strategy requested after `resolveComplaintAccess()` allows it, and only `uploaded` attachments can be linked at submit.
- A `needs info` pause must record `resume_status`, and the reply must return the case to exactly that status.
- `original_component_id` is written once and never changed. `component_id` always means the component currently responsible.
- Ratings live on `complaint_participants`, never on `complaints`.
- Only one active identity reveal grant may exist per participant (database-enforced). Changing the resolver revokes the old grant in the same transaction.
- `complaint_timeline_events.actor_id` is internal only. No API response may include it, and complainer actors are never exposed through any timeline field.
- Overdue notifications are deduplicated by `(complaint_id, due_date)` through `overdue_notifications`. Never notify without inserting that row in the same transaction.
- Reopen and appeal are complainer-initiated and allowed only within 14 days of `closed_at`.
- Priority is set only by the Owner (or CCM for Not sure). `due_date` is always computed from priority at the time it is set, and recomputed only when priority changes.
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `GEMINI_API_KEY`, and `RESEND_API_KEY` exist only in `/api`. Never import them, or the integration files that use them, from `/web` or `packages/shared`.
- Emails are sent only after commit and contain no complaint content or identity (tracking id, status, link only).
- Multi-step writes use a database transaction.
- No hardcoded hex values or raw color classes in components. Use CSS variables from `ui-tokens.md`.
- Do not add features listed as out of scope in `project-overview.md` (logged-out access, chat, native apps, AI auto-resolution, Admin access to case content).

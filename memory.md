# Memory — Feature 12 CCM Merge and Visibility Handoff

Last updated: 2026-11-22 Asia/Dhaka

## What was built

- Completed Feature 12 CCM merge/routing logic and the restricted merged-complaint status view. Merge actions preserve the duplicate's history, keep the survivor's existing Owner, add a flagged complainer as a co-signer, and append timeline events to both cases.
- The duplicate's authorized readers can follow the survivor status link and see the survivor tracking ID, current status, Owner role/title, task statuses, and resolution message when present. Complaint description, attachments, timeline, and complainer identity remain hidden in that view.
- Replaced the CCM survivor native select with a searchable responsive modal in `web/src/pages/CcmQueuePage.tsx`. Results search tracking ID, title, component, and status, show status and co-signer count, and require a separate merge confirmation after choosing a candidate.
- Rolled back the early notification list/read UI and API, unread badge, and Feature 12 triage/merge alert creation so notifications can be implemented in Phase 7. `/notifications` remains a placeholder route. Existing notification storage and workflow writes from earlier features remain intact.
- Updated `context/progress-tracker.md`, `context/build-plan.md`, and `context/ui-registry.md` with merge-picker patterns and the Phase 7 notification handoff.

## Decisions made

- Duplicate-merge controls remain in the CCM queue; no Owner merge UI was added.
- The survivor retains its current Owner; the duplicate displays the survivor's Owner in its status view.
- A candidate selection only previews the survivor. CCM must separately confirm **Merge duplicate**.
- Notification list, unread badge, CCM triage alerts, and merge alerts are deferred to Feature 17 in Phase 7. Feature 17 should route triage notifications to complaint participants and merge alerts to duplicate/survivor participants, Owners, and assigned resolvers, using the relevant complaint link and status-only content.

## Problems solved

- The duplicate's survivor status URL is handled by a dedicated route and read request instead of falling through to the ordinary complaint detail route.
- The merge selector is now searchable and shows enough candidate metadata to compare survivor choices without changing the merge behavior.
- Removed Phase 12 notification presentation and alert writes while preserving merge timeline records and pre-existing workflow notification behavior.

## Current state

- Feature 12 is marked complete in `context/progress-tracker.md`; Feature 13 Identity Reveal is next.
- Workspace production build and `git diff --check` pass after the notification rollback. Tests were not run for the latest rollback.
- The working tree contains multiple uncommitted Feature 12 changes, including pre-existing implementation work. Preserve them; do not reset or clean the working tree.
- No secrets are stored here.

## Next session starts with

1. Read the nine context files in the order specified by `AGENTS.md` before implementation.
2. Review Feature 13 scope in `context/build-plan.md` and `context/progress-tracker.md`, then inspect the identity grant, access policy, complaint read, and workflow transition paths.
3. Keep notification list, unread badge, and Feature 12 triage/merge alerts deferred until Phase 7, as recorded in the build plan.

## Open questions

- Project assumption 19 remains unresolved: confirm whether the public dashboard must exclude raw complaint descriptions before Feature 19.
- Review the production migration note in `context/progress-tracker.md` before considering production deployment.

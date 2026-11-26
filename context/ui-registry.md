# UI Registry

Living document. Updated after every component is built. Read this before building any new component — match existing patterns exactly before inventing new ones.

---

## How to Use

Before building any component:

1. Check if a similar component already exists here
2. If yes — match its exact classes
3. If no — build it following ui-rules.md and ui-tokens.md, then add it here

After building any component — update this file with the component name, file path, and exact classes used.

---

## Components

### CCM Queue and Case Review Panel

File: `web/src/pages/CcmQueuePage.tsx` and CCM styles in `web/src/styles.css`
Last updated: 2026-11-22

| Property | Class / pattern |
| --- | --- |
| Background | `.ccm-queue-panel`, `.ccm-stat-card`, `.ccm-case-detail`, and `.ccm-actions-panel` use `var(--color-surface)`; selected queue row uses `var(--color-accent-muted)` |
| Border | Panels, queue dividers, filters, action previews, and candidate results use `var(--color-border)`; selected candidate uses `var(--color-accent-light)` |
| Border radius | 14px stat cards, 16px shared panels/dialog, 8–10px controls and callouts, 999px semantic badges |
| Text — primary | `var(--color-text-primary)`; detail titles use 18px/600, panel headings follow the shared 16px/600 scale, queue titles use 13px/600 |
| Text — secondary | `var(--color-text-secondary)` for 11–13px explanatory copy; muted token for 10–12px helper text and timestamps |
| Spacing | 18px panel padding, 15–18px queue rows, 13–17px detail rhythm, 20px dialog padding, compact 8–12px action controls |
| Hover state | Queue and candidate rows use secondary surface; selected candidate and action tabs use accent-muted; focus uses a 3px accent-light ring |
| Shadow | Shared `var(--shadow-card)` on stat cards, panels, and the candidate dialog |
| Accent usage | Accent marks selected case, active action, category, selected candidate, and priority preview; semantic warning/success tokens identify raised flags and co-signers |

**Pattern notes:** The queue stays scannable in a left column while case details and one focused action form appear in a second column. At tablet widths the search field spans the queue header; below 700px the review panel stacks above the queue and below 440px the summary cards stack. The queue and action controls use server data with loading, error, empty, and pending states. Keep AI routing suggestions hidden while that feature is off. Merge review is presented in the CCM queue; non-CCM Owner merge controls are outside this UI scope. Five action tabs share the available width, reflow to three columns on narrow phones, and keep the active state on the accent surface. CCM Forward is a searchable single-choice dropdown grouped by Academic and Administration; each option shows the component and active Senior Resolver title, and a compact preview confirms the chosen Owner before forwarding. The merge picker uses the shared 16px dialog pattern with surface background, border, shadow, 20px padding, and a scrollable bordered results area. Its search field has a 44px minimum height and a visible accent focus ring. Candidate rows use 8px corners and 10px padding; hover uses the secondary surface and selection uses the accent-muted surface with an accent border. Search covers tracking ID, title, component, and status; rows show tracking ID, title, component, status, and co-signer count. CCM confirms the selected survivor in the review panel before the separate merge action. Keep results keyboard-focusable and use the project color tokens.

### Global Readability Type Scale

File: `web/src/styles.css`
Last updated: 2026-11-18

| Property | Class / pattern |
| --- | --- |
| Base text | Browser default 16px; no root scaling |
| Body / navigation | 14px, following `ui-rules.md` |
| Secondary / muted | 12px, following `ui-rules.md` |
| Section headings | 16px; larger page and display headings use responsive 24–56px scales |
| Stat values | 30px |
| Layout | Spacing, widths, and control dimensions remain unchanged |
| Colors | Continue using the existing theme tokens |

**Pattern notes:** Follow the project's three-level typography hierarchy: 16px section headings, 14px body/navigation text, and 12px secondary labels. Use 16px input text for comfortable entry and preserve the larger responsive display scale for the landing hero.

### Feature 01 App Shell and Feature 05–06 Read Views

Files: `web/src/components/layout/AppFrame.tsx`, `web/src/components/dashboard/DashboardPreview.tsx`, `web/src/components/complaints/ComplaintPreview.tsx`, `web/src/components/complaints/ComplaintDetailPreview.tsx`, `web/src/components/shared/StatusBadge.tsx`, `web/src/components/landing/HowItWorksSection.tsx`, `web/src/pages/ProtectedPage.tsx`, `web/src/pages/LandingPage.tsx`, `web/src/pages/LoginPage.tsx`, and `web/src/styles.css`
Last updated: 2026-11-20

| Property | Class / pattern |
| --- | --- |
| Main shell | `.app-layout` with 250px sidebar; `.sidebar` and `.app-header` use token-backed surface and border colors |
| Sidebar | `border-r border-border`, compact `nav-link` rows; active uses `bg-accent-muted text-accent-dark` |
| Page shell | centered `max-w-[1440px]`, responsive horizontal padding, 24px section rhythm |
| Cards | `rounded-2xl border border-border bg-surface`, `shadow-card`, 18–20px padding |
| Buttons | `primary-button` token-backed accent, `secondary-button` bordered surface |
| Status | `status-badge` with semantic token classes and small `status-dot` |
| Account header | `.header-user` pairs a 34px token-backed avatar with 14px name and 12px muted role; `.logout-button` uses the shared `secondary-button` |
| Logout feedback | `.logout-error` uses the error token, secondary surface, compact padding, 14px text, and an alert role; button shows a disabled pending label while signing out |
| Auth loading | `.auth-loading` centers 14px muted status text on a full-height surface |
| Read-view card background | `.panel` uses `var(--color-surface)`; `.task-card` uses `var(--color-surface-secondary)` |
| Dashboard stat cards | `.stat-card` uses `1px solid var(--color-border)`, `16px` radius, `var(--color-surface)`, `var(--shadow-card)`, and `18px` padding; values use `30px/600`, labels use `12px` secondary text |
| Read-view border | `1px solid var(--color-border)` for panels, task cards, search, and filter controls |
| Read-view radius | `16px` panels, `11px` task cards, `8px` search/select controls, `999px` status and priority pills |
| Read-view text | Headings use 16px/600; body 14px; support copy 12px; filter labels 11px; all use theme text tokens |
| Read-view spacing | `.panel` padding 20px; `.complaint-filters` gap 12px and 14px vertical padding; `.task-card` padding 14px |
| Read-view interactive states | Search and selects use accent border plus `0 0 0 3px var(--color-accent-light)` focus ring; links change to accent on hover |
| Read-view shadow | `.panel` uses shared `var(--shadow-card)` |
| Read-view accent usage | Detail summary has a 3px accent top border; timeline role labels use accent-dark; statuses and priorities use semantic tokens |
| Detail layout | `.detail-layout` pairs a flexible case column with a 300px action rail; stacks at tablet widths |
| Preview controls | `.preview-controls` uses a compact panel and labeled selectors; on narrow screens selectors stack full-width |
| Timeline and task content | Role labels use accent text; event details and remarks use secondary text; separators use the border token |
| Priority and due state | Priority uses semantic priority classes; overdue dates use the error token |
| Live data states | `.complaint-loading` centers muted progress text; `.complaint-error` uses the error surface and alert role; empty views keep the existing centered `.complaint-empty` pattern |
| Complaint filters | Search and filters are server-backed; the table retains the same row and badge patterns and adds `.complaint-pagination` below results |
| Complaint pagination | `.complaint-pagination` uses a token-border top divider and 12px muted page text; `.pagination-button` reuses the 8px-radius `.secondary-button`, with 36px minimum height, 12px horizontal padding, and 8px icon gap |
| Pagination states | Disabled controls use `--color-surface-secondary` and muted text; keyboard focus uses a 3px `--color-accent-light` ring; enabled hover reuses the secondary-button surface hover |
| Identity detail | Identity loads separately from case detail and appears only when the API grants access; protected identity uses the existing lock icon and muted copy |
| Admin dashboard | Aggregate counts use the existing stat cards and rows; Admin complaint list/detail requests show the access error state |

**Pattern notes:** The authenticated shell uses a compact role-aware sidebar on desktop and a horizontally scrollable navigation row on small screens. Its header shows the authenticated name and role beside a secondary sign-out button; the user block hides on narrow screens while sign-out remains available. Keep logout errors inline below the header and expose them with `role="alert"`. The app shows centered muted text while restoring a session. The landing and login pages have a top-only public navbar. Dashboard summaries use the existing stat cards and panels; Admin receives aggregate counts only. Complaint list filters wrap on desktop and stack on narrow screens. Pagination places Previous at the left, the live page count in the center, and Next at the right; narrow screens put the count above equal-width buttons. Pagination buttons use inline-flex icon alignment, visible keyboard focus, and a distinct disabled state. Case detail uses a flexible main column and compact action rail. Timeline actors stay role-only; authorized complaint readers see staff names, titles, and roles in owner, task, and remark views. Complainer identity is fetched separately and shown only when the API allows it. Loading, empty, and error states reuse the muted text, border, and error tokens. The landing explainer uses three numbered steps, a privacy callout, and a login CTA. Keep all color references tied to tokens in `web/src/styles.css`.

### Landing How It Works Section

File: `web/src/components/landing/HowItWorksSection.tsx`
Last updated: 2026-11-18

| Property | Class / pattern |
| --- | --- |
| Background | White page surface with white step cards |
| Border | `var(--color-border)` around step cards and privacy callout |
| Border radius | 15px step cards, 13px privacy callout, 11px icon tiles |
| Text — primary | Token-backed heading and step titles |
| Text — secondary | Token-backed descriptions and helper copy |
| Spacing | Three equal desktop columns, stacked on mobile; section uses page-shell spacing |
| Hover state | Accent color on login CTA link |
| Shadow | `var(--shadow-card)` on step cards |
| Accent usage | Accent icon tiles, numbered labels and link; success privacy callout |

**Pattern notes:** The section explains reporting, review/routing, and tracking the outcome, then clarifies privacy and links to login. It stays static and mock-only in Feature 01.

### Shared Button

File: `web/src/components/ui/button.tsx`
Last updated: 2026-11-18

| Property | Class / pattern |
| --- | --- |
| Background | `primary-button`, `secondary-button`, or `icon-button` variants |
| Border | Variant styling from shared token-backed CSS |
| Border radius | 8–9px via shared CSS button classes |
| Text — primary | Inherited button typography; primary uses `--color-accent-foreground` |
| Spacing | Component accepts `className` for context-specific sizing |
| Hover state | Defined by the matching shared CSS variant |
| Shadow | Primary variant uses the shared primary-button shadow |
| Accent usage | Accent color comes from CSS variables |

**Pattern notes:** Use the shared button component for interactive buttons; use its `primary`, `secondary`, and `ghost` variants. The component preserves native button attributes and defaults to `type="button"` to avoid accidental form submission.

### Complaint Workflow Actions

File: `web/src/components/complaints/ComplaintDetailPreview.tsx` and workflow styles in `web/src/styles.css`
Last updated: 2026-11-20

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.panel` surface; selected action uses `--color-accent-muted` |
| Border | `--color-border` for panels and action options; `--color-accent` for selected action |
| Border radius | 16px panels, 10px action options, shared field/button radii |
| Text — primary | Existing 16px section headings and 13px action labels |
| Text — secondary | `--color-text-secondary` for status details; muted token for helper text |
| Spacing | 16px panel rhythm and 12px action option padding; mobile workflow footer stacks status and action with a 10px gap |
| Hover state | Action option uses accent border and muted accent surface; focus uses a 3px accent-light ring; confirmation button uses the shared primary hover |
| Shadow | Shared `.panel` shadow |
| Accent usage | Accent identifies the selected action; errors use the shared error token; buttons use shared variants |

**Pattern notes:** Actions are derived from server authorization hints and rechecked by the API. Keep fields grouped under the selected action, use existing `.field-block` styles, show mutation errors in the error token, and preserve the stacked layout on narrow screens. On phones, stack and center the workflow footer status and confirmation button; keep the button label on one line. Resolver actions identify the writable task they update. Rework returns proposed tasks to `In progress`; the Owner retains task reassignment and ownership controls while the assigned resolver resumes operational work.

### Login Card

File: `web/src/pages/LoginPage.tsx` and login styles in `web/src/styles.css`
Last updated: 2026-11-18

| Property         | Class / pattern |
| ---------------- | --- |
| Background       | `.login-page` uses `--color-background`; `.login-card` and inputs use `--color-surface` |
| Border           | `.login-card` and inputs use `--color-border`; errors use `--color-error` |
| Border radius    | 18px outer card, 7px inputs, 8px error callout, shared button radius |
| Text — primary   | 24px form heading, 32px service headline, 16px input text |
| Text — secondary | 14px supporting copy and labels; 12px muted placeholder and footer text |
| Spacing          | 42–44px desktop panel padding; 30px at 760px and 24px at 560px; 14px label rhythm |
| Hover state      | `.login-submit` uses the shared primary button hover; inputs use accent border and a 3px token-backed focus ring |
| Shadow           | `--shadow-card` on the outer login card |
| Accent usage     | Token-backed accent for lock icon, eyebrow marker, focused inputs, and primary action |

**Pattern notes:**
The left panel uses a muted accent gradient and lock tile for service/privacy copy; the right panel contains the university email/password form. Authentication errors appear inline above the submit action. The submit button spans the form width and shows a disabled wait state while signing in. Preserve labels, focus visibility, the project's 16/14/12px typography hierarchy, and the shared Button component; all colors use theme tokens.

### Landing Navbar

File: components/layout/Navbar.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                                             |
| Border           | `border-b border-border`                                                                                 |
| Border radius    | `rounded-md` on CTA only                                                                                 |
| Text — primary   | `text-sm font-medium text-text-dark`                                                                     |
| Text — secondary | `landing-button-primary` on CTA                                                                         |
| Spacing          | `mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8`             |
| Hover state      | `hover:text-text-primary` on nav links, shared hover from `landing-button-primary` on CTA               |
| Shadow           | `none`                                                                                                   |
| Accent usage     | `landing-button-primary` for the top-right CTA                                                          |

**Pattern notes:**
Top navigation is always a full-width white bar with a single bottom border and restrained typography. The only high-contrast element is the dark CTA on the right.

### Landing Hero

File: components/homepage/Hero.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| Background       | `border border-border bg-surface` with `landing-hero-glow`                                                     |
| Border           | `border border-border` with `border-b border-border` separating copy from preview                              |
| Border radius    | `landing-button-*` on buttons, `rounded-[26px]` on browser frame                                               |
| Text — primary   | `text-[clamp(2.75rem,7vw,4.625rem)] font-semibold leading-[0.94] tracking-[-0.045em] text-text-slate`         |
| Text — secondary | `text-base leading-7 text-text-secondary sm:text-lg`                                                           |
| Spacing          | `px-6 py-16 sm:px-10 sm:py-20 lg:px-16 lg:py-24`, buttons in `mt-9 flex ... gap-3`, preview in `px-4 pt-7`   |
| Hover state      | Shared hover from `landing-button-primary` and `landing-button-secondary`                                      |
| Shadow           | `landing-browser-shadow` on the dashboard image frame                                                          |
| Accent usage     | `landing-hero-glow` pastel band plus `landing-button-primary` primary CTA and `landing-button-secondary` secondary CTA |

**Pattern notes:**
Hero sections use the soft multicolor glow helper, centered headline copy, paired CTA buttons, and a large bordered product preview resting on a muted surface strip.

### Split Feature Panel

File: components/homepage/HowItWorks.tsx and components/homepage/Features.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| Background       | `landing-panel landing-grid` outer shell with `bg-surface` content and `bg-surface-tertiary` media side |
| Border           | `border border-border` outer shell with repeated `border-b border-border` item dividers        |
| Border radius    | `rounded-[22px]` to `rounded-[28px]` on inset media cards                                      |
| Text — primary   | `text-[clamp(2.2rem,5vw,3.6rem)] font-semibold ... text-text-slate`, item titles `text-lg font-semibold text-text-primary` |
| Text — secondary | `text-base leading-7 text-text-secondary`                                                      |
| Spacing          | Headings `px-9 py-9 sm:px-12 sm:py-12 lg:px-14 lg:py-16`, list rows `px-9 py-7`, media `px-6 py-10` |
| Hover state      | `none`                                                                                         |
| Shadow           | `landing-card-shadow` on image card in `HowItWorks`; plain bordered inset card in `Features`  |
| Accent usage     | `border-l-2 border-accent pl-5` for the first left-side callout, `border-l-2 border-success pl-5` for the middle right-side callout |

**Pattern notes:**
Feature storytelling panels alternate which side carries the visual. Copy stacks in bordered rows, and one row gets a colored left rule to anchor the section without changing the white card surfaces.

### Testimonial Section

File: components/homepage/SuccessStory.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Background       | `landing-panel bg-surface`                                                                    |
| Border           | `border border-border`                                                                        |
| Border radius    | `rounded-full` on avatar only                                                                 |
| Text — primary   | `text-[clamp(2rem,4.1vw,3.2rem)] font-medium leading-[1.18] tracking-[-0.04em] text-text-slate` |
| Text — secondary | `text-sm text-text-secondary`                                                                 |
| Spacing          | `px-6 py-16 sm:px-10 sm:py-20 lg:px-16 lg:py-24`, avatar row `mt-9 flex ... gap-3`           |
| Hover state      | `none`                                                                                        |
| Shadow           | `none`                                                                                        |
| Accent usage     | `text-xs font-semibold uppercase tracking-[0.22em] text-accent` for section eyebrow          |

**Pattern notes:**
Social proof is centered and quiet: one accent eyebrow, a large editorial quote, then a compact identity row with the avatar and role.

### CTA Banner

File: components/homepage/CTASection.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| Background       | `landing-panel landing-hero-glow`                                                                           |
| Border           | `border border-border`                                                                                      |
| Border radius    | `landing-button-*` on buttons                                                                                |
| Text — primary   | `text-[clamp(2.5rem,6vw,4.5rem)] font-semibold leading-[0.96] tracking-[-0.045em] text-text-slate`        |
| Text — secondary | `text-base leading-7 text-text-secondary sm:text-lg`                                                        |
| Spacing          | `px-6 py-16 sm:px-10 sm:py-20 lg:px-16 lg:py-24`, actions in `mt-9 flex ... gap-3`                         |
| Hover state      | Shared hover from `landing-button-primary` and `landing-button-secondary`                                  |
| Shadow           | `none`                                                                                                      |
| Accent usage     | Same dark primary CTA and pastel glow pattern as the hero                                                   |

**Pattern notes:**
Bottom conversion banners reuse the hero treatment exactly, only with tighter copy width and no embedded product screenshot.

### ConnectedAccounts

File: components/profile/ConnectedAccounts.tsx
Last updated: 2026-06-04

| Property      | Class                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| Section shell | `rounded-2xl border border-border bg-surface p-6 shadow-card`                                         |
| Row           | `flex items-center justify-between gap-4 rounded-xl border border-border p-4`                         |
| Icon wrapper  | `flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-linkedin-light`               |
| Connect btn   | `rounded-lg bg-linkedin px-4 py-2 text-sm font-medium text-linkedin-foreground transition-opacity hover:opacity-90 disabled:opacity-60` |
| Save btn      | `rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60` |
| Disconnect    | `text-xs text-text-muted underline underline-offset-2 hover:text-text-secondary`                      |
| Error text    | `text-xs text-error`                                                                                   |

**Pattern notes:**
Client component with 3 button states: Connect (no context) → "I'm Connected" (pending context, new tab open) → Disconnect (connected). State held locally; `isConnected` initialised from server-fetched `linkedinConnected` prop. Fetch pattern matches `handleGenerate` in ResumeSection — plain `fetch` with loading/error state, no `useTransition`.

---

### Landing Buttons

File: app/globals.css
Last updated: 2026-06-03

| Property         | Class                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Background       | `landing-button-primary` uses a dark token-based gradient, `landing-button-secondary` uses a soft surface fill |
| Border           | `landing-button-primary` has a dark mixed border, `landing-button-secondary` uses `var(--color-border)` |
| Border radius    | `var(--radius-md)`                                                                            |
| Text — primary   | `landing-button-primary` sets `color: var(--color-accent-foreground)`                        |
| Text — secondary | `landing-button-secondary` sets `color: var(--color-text-primary)`                           |
| Spacing          | `min-height: 3rem`, `padding: 0.75rem 1.5rem`, `font-size: 0.875rem`, `font-weight: 500`    |
| Hover state      | Primary lifts and brightens, secondary lightens and shifts border toward accent              |
| Shadow           | Primary gets depth shadow plus inset highlight, secondary gets a subtle card-like shadow     |
| Accent usage     | Focus ring uses `var(--color-accent)`                                                        |

**Pattern notes:**
All landing-page CTAs should use these shared semantic classes instead of duplicating button styling inline. This keeps contrast and polish consistent across navbar, hero, and footer CTA areas.

### Landing Footer

File: components/layout/Footer.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border-x border-b border-border`                                                     |
| Border radius    | `none`                                                                                |
| Text — primary   | `text-sm font-medium text-text-secondary`                                             |
| Text — secondary | `text-sm font-medium text-text-secondary`                                             |
| Spacing          | `mx-auto flex max-w-[1440px] flex-col gap-6 px-6 py-10 sm:px-8 md:flex-row ... lg:px-10` |
| Hover state      | `hover:text-text-primary`                                                             |
| Shadow           | `none`                                                                                |
| Accent usage     | `none`                                                                                |

**Pattern notes:**
Footer stays minimal and horizontal at larger sizes, using the same max-width and horizontal padding rhythm as the navbar.

### Analytics Logout Link

File: components/analytics/PostHogLogoutLink.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | Inherited through `className`; current usage passes `bg-surface`                      |
| Border           | Inherited through `className`; current usage passes `border border-border`            |
| Border radius    | Inherited through `className`; current usage passes `rounded-md`                      |
| Text — primary   | Inherited through `className`; current usage passes `text-sm font-medium text-text-primary` |
| Text — secondary | `none`                                                                                |
| Spacing          | Inherited through `className`; current usage passes `min-h-10 px-4 py-2`              |
| Hover state      | Inherited through `className`; current usage passes `hover:bg-surface-secondary`      |
| Shadow           | `none`                                                                                |
| Accent usage     | `none`                                                                                |

**Pattern notes:**
Analytics wrapper links should preserve the exact visual classes of the link or button they replace. The component owns only the PostHog reset behavior and must not introduce standalone styling.

---

### Profile Attention Banner

File: components/profile/ProfileAttentionBanner.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-2xl`                                                                         |
| Text — primary   | `text-sm font-semibold text-text-primary`                                             |
| Text — secondary | `text-sm text-text-secondary`                                                         |
| Spacing          | `p-6`, banner layout `flex items-start justify-between gap-6`                         |
| Hover state      | `none`                                                                                |
| Shadow           | `shadow-card`                                                                         |
| Accent usage     | SVG ring stroke uses `var(--color-accent)`; warning badges use `bg-warning text-warning-foreground` |

**Pattern notes:**
Completion ring is a pure SVG circle with `stroke-dashoffset` driven by the `completionPercent` prop. Missing field badges use `rounded-sm` (not pill) with warning color. Ring is 88×88px, radius 34, stroke-width 8.

---

### Connected Accounts

File: components/profile/ConnectedAccounts.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border` outer card; `border border-border` inner provider row          |
| Border radius    | `rounded-2xl` outer, `rounded-xl` provider row, `rounded-lg` icon box                |
| Text — primary   | `text-sm font-medium text-text-primary`                                               |
| Text — secondary | `text-xs text-text-muted`                                                             |
| Spacing          | `p-6` card, `p-4` provider row                                                        |
| Hover state      | `hover:opacity-90` on connect button                                                  |
| Shadow           | `shadow-card`                                                                         |
| Accent usage     | LinkedIn button uses `bg-linkedin text-linkedin-foreground`; icon box `bg-linkedin-light` |

**Pattern notes:**
Each provider row is a self-contained flex row with icon, name/status text, and an action button on the right. LinkedIn brand colors always come from the `linkedin` token, never hardcoded.

---

### Resume Section

File: components/profile/ResumeSection.tsx
Last updated: 2026-06-04

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface` card, `bg-surface-secondary` drop zone default                           |
| Border           | `border border-border` card; `border-2 border-dashed border-border` drop zone         |
| Border radius    | `rounded-2xl` card, `rounded-xl` drop zone, `rounded-full` upload icon ring           |
| Text — primary   | `text-sm font-medium text-text-primary`                                               |
| Text — secondary | `text-xs text-text-muted`                                                              |
| Spacing          | `p-6` card, `py-10` drop zone, `mt-4 flex flex-col gap-3` footer area                 |
| Hover state      | `hover:bg-surface-secondary` Select Resume + Generate buttons; `hover:opacity-90` Extract button |
| Shadow           | `shadow-card` card, `shadow-card` upload icon ring                                    |
| Accent usage     | `border-accent bg-accent-muted` when dragging; Extract button `bg-accent text-accent-foreground` |

**Pattern notes:**
Drop zone switches from `border-border bg-surface-secondary` to `border-accent bg-accent-muted` on `isDragging`. Hidden `<input type="file">` triggered by the Select Resume button via a `ref`. Only PDF files accepted. `Extract Profile` button only renders when a resume exists (`existingResumeUrl || fileName`). Accepts `onExtracted` callback prop. Uses separate `useTransition` instances: `isExtracting` for the extract flow, `isGenerating` for the generate flow. Generate button calls `POST /api/resume/generate`, then opens `/api/resume/download` in a new tab on success. Both action rows show error/success feedback below the button using `text-sm text-error` / `text-sm text-success`.

### Profile Page Client

File: components/profile/ProfilePageClient.tsx
Last updated: 2026-06-04

Thin client wrapper that owns the `useRef<ProfileFormHandle>` connecting `ResumeSection.onExtracted` to `ProfileForm.applyExtracted`. Has no visible UI of its own — renders `<ResumeSection>` then `<ProfileForm>` with the ref wired between them.

---

### Profile Form

File: components/profile/ProfileForm.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border` card; `border-t border-border` section dividers; `border border-border` work entry cards |
| Border radius    | `rounded-2xl` outer card, `rounded-xl` work entry cards, `rounded-lg` inputs/selects/buttons |
| Text — primary   | `text-sm font-semibold text-text-primary` section headings; `text-sm text-text-primary` body |
| Text — secondary | `text-xs font-medium uppercase tracking-wide text-text-secondary` form labels         |
| Spacing          | `p-6` body, `px-6 py-5` header, `px-6 py-4` footer, `space-y-8` section gaps         |
| Hover state      | `hover:bg-surface-secondary` secondary buttons; `hover:opacity-90` primary/Save button |
| Shadow           | `shadow-card`                                                                         |
| Accent usage     | `focus:ring-1 focus:ring-accent` on all inputs; `bg-accent-light text-accent` skill tags; `bg-accent text-accent-foreground` Save button |

**Pattern notes:**
Form labels use `text-xs font-medium uppercase tracking-wide` — all caps with letter-spacing, not sentence case. Tag inputs render removable pill chips with `bg-accent-light text-accent`. Work Experience entries are individually bordered sub-cards inside the main form card. Month/Year pickers use two adjacent `<select>` elements. Save Profile button is full-width at the bottom of the card.

---

### SearchControls

File: components/find-jobs/SearchControls.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-2xl` card, `rounded-lg` inputs and button                                   |
| Text — primary   | `text-sm text-text-primary`                                                           |
| Text — secondary | `text-xs font-medium uppercase tracking-wide text-text-secondary` labels              |
| Spacing          | `p-6` card, `gap-4` grid                                                              |
| Hover state      | `hover:opacity-90` Find Jobs button                                                   |
| Shadow           | `shadow-[0px_1px_3px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)]`             |
| Accent usage     | `bg-accent text-accent-foreground` button; `focus:ring-accent` inputs; `bg-success-lightest border-success-light text-success-foreground` success banner |

**Pattern notes:**
Three-column grid at `sm:` breakpoint — job title (with search icon), location, Find Jobs button aligned to bottom. Success banner uses `✨` emoji + green pill. Button disabled when job title empty or search in progress.

---

### JobFilters

File: components/find-jobs/JobFilters.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border` on inputs and selects                                          |
| Border radius    | `rounded-lg`                                                                          |
| Text — primary   | `text-sm font-medium text-text-primary`                                               |
| Text — secondary | `text-text-muted` placeholder and chevron icons                                       |
| Spacing          | `gap-3` layout, `gap-2` dropdown row                                                  |
| Hover state      | `none`                                                                                |
| Shadow           | `none`                                                                                |
| Accent usage     | `focus:ring-accent focus:border-accent`                                               |

**Pattern notes:**
`appearance-none` on `<select>` with absolute `ChevronDown` icon overlay. Filter/sort dropdowns sit in a flex row on the right; text search stretches to fill the left. All filter/sort changes reset pagination to page 1 (handled by parent).

---

### JobsTable

File: components/find-jobs/JobsTable.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`, `hover:bg-surface-secondary` rows                                       |
| Border           | `border border-border` card, `border-b border-border` row separators                 |
| Border radius    | `rounded-2xl` card, `rounded-full` score bar, `rounded-lg` company icon box          |
| Text — primary   | `text-sm font-medium text-text-primary` company; `text-sm text-text-primary` role    |
| Text — secondary | `text-xs font-medium uppercase tracking-wide text-text-secondary` column headers; `text-sm text-text-muted` date |
| Spacing          | `px-6 py-3` headers, `px-6 py-4` cells                                               |
| Hover state      | `hover:bg-surface-secondary` on `<tr>`                                                |
| Shadow           | `shadow-[0px_1px_3px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)]`             |
| Accent usage     | Score bar fill: `bg-success` (≥80), `bg-info` (60-79), `bg-warning` (<60); source badge `bg-accent-light text-accent` for Search |

**Pattern notes:**
Each cell wraps its content in `<Link href="/find-jobs/{id}">` for full-row clickability. Score bar is `h-1 w-24 bg-border-light` track with colored fill div driven by `style={{ width: \`${score}%\` }}`. Company icon uses `Building2` from lucide as a placeholder. Source badge is pill-shaped. Accepts optional `isLoading` prop — dims table with `opacity-60 transition-opacity` during server fetch and skips empty-state when loading.

---

### JobsPagination

File: components/find-jobs/JobsPagination.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface` on page number and Previous/Next buttons                                 |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-lg`                                                                          |
| Text — primary   | `text-sm font-medium text-text-primary`                                               |
| Text — secondary | `text-sm text-text-muted` "Showing X to Y of Z" label                                |
| Spacing          | `gap-1` between page buttons, `h-8 w-8` page number buttons                          |
| Hover state      | `hover:bg-surface-secondary` on Previous/Next and inactive page numbers               |
| Shadow           | `none`                                                                                |
| Accent usage     | `bg-accent text-accent-foreground` active page button                                 |

**Pattern notes:**
`getPageNumbers()` returns ellipsis items as `"..."` strings alongside page numbers. Always shows first/last page; ellipsis collapses middle range. `disabled:opacity-40` on Previous/Next at boundaries. Returns `null` when `totalCount === 0`.

---

### Job Details Page

File: app/find-jobs/[id]/page.tsx and components/job-details/*
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Page shell       | `mx-auto flex min-h-[calc(100vh-4rem)] max-w-[820px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-0` |
| Cards            | `rounded-2xl border border-border bg-surface p-6 shadow-card`; research card uses `overflow-hidden` and a `border-b border-border` header |
| Header icon      | `flex h-14 w-14 ... rounded-2xl border border-border bg-surface-secondary`; info icons use `h-10 w-10 rounded-xl` with token backgrounds |
| Text — primary   | Page title `text-2xl font-semibold leading-8 text-text-primary`; card headings `text-base font-semibold leading-6 text-text-primary`; body `whitespace-pre-line text-sm font-medium leading-6 text-text-primary` |
| Text — secondary | Section eyebrows `text-xs font-semibold uppercase leading-4 tracking-wide text-text-secondary`; labels `text-xs font-medium uppercase leading-4 tracking-wide text-text-muted` |
| Buttons          | Primary CTA `min-h-12 w-full rounded-lg bg-accent px-4 py-3 text-sm font-medium text-accent-foreground`; secondary external link `min-h-10 rounded-lg border border-border bg-surface px-4 py-2` |
| Badges           | Match score `rounded-full bg-success-lightest px-3 py-1 text-xs font-medium text-success-foreground`; matched skills `bg-success-lightest text-success-foreground`; gap skills `bg-accent-muted text-accent` |
| Empty state      | `flex min-h-64 flex-col items-center justify-center px-6 py-14 text-center` with `h-12 w-12 rounded-2xl bg-surface-secondary` icon shell and `bg-accent-muted text-accent` helper badge |

**Pattern notes:**
Job detail pages use a narrow centered column rather than the full dashboard width. Job descriptions render the complete stored text with `whitespace-pre-line`, append any populated structured bullet sections, and show a bordered `View Full Job Post` notice when the saved Adzuna preview ends with `…` or `...`. Company research now renders a saved 9-field dossier read-only; once research exists, the generate action is hidden. Authenticated app pages pass `isAuthenticated` to `Navbar` so the top-right user icon and sign-out action match the signed-in designs.

### Company Research Dossier

File: components/job-details/CompanyResearch.tsx and components/job-details/ResearchCompanyButton.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface` outer card; `bg-surface-secondary` inner dossier panels                  |
| Border           | `border border-border` outer card and inner panels; `border-b border-border` header; `border-t border-border` sources footer |
| Border radius    | `rounded-2xl` outer card, `rounded-xl` panels, `rounded-lg` section icons and button, `rounded-full` tags |
| Text — primary   | `text-base font-semibold leading-6 text-text-primary` card heading; `text-sm font-semibold leading-5 text-text-primary` section headings; `text-sm font-medium leading-6 text-text-primary` body |
| Text — secondary | `text-xs font-medium uppercase tracking-wide text-text-muted` source label; `text-xs text-error` and `text-xs text-success` button feedback |
| Spacing          | Header `p-6`, body `p-6` with `gap-6`, inner panels `p-4`, list items `space-y-2`     |
| Hover state      | Research button `hover:opacity-90`; source links `hover:text-text-primary`            |
| Shadow           | `shadow-card` on outer card only                                                      |
| Accent usage     | Button `bg-accent text-accent-foreground`; tech tags `bg-accent-muted text-accent`; section icon shells rotate between `bg-accent-muted`, `bg-success-lightest`, and `bg-info-lightest` token backgrounds |

**Pattern notes:**
The research card preserves the Feature 12 card shell and header, then swaps between an empty state with a client action and a dense read-only dossier. The client action lives in its own component, uses plain `fetch` plus `useTransition`, and calls `router.refresh()` after the API saves research. Dossier sections should stay compact, token-driven, and source-linked; do not add a refresh action unless Feature 13 scope changes.

---

### StatsBar

File: components/dashboard/StatsBar.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-2xl`                                                                         |
| Text — primary   | `text-3xl font-semibold leading-9 text-text-primary` stat value                       |
| Text — secondary | `text-sm font-medium text-text-secondary` label; `text-xs text-text-muted` sub-label  |
| Spacing          | `p-6` card, `mt-2` between value and trend row, `gap-2` trend row                    |
| Trend badge      | `rounded-sm bg-success-lightest px-2 py-0.5 text-xs font-medium text-success-darker` |
| Shadow           | `shadow-card`                                                                         |

**Pattern notes:**
Four cards in a responsive grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`). Trend badge only renders when a `trend` string is present. Badge uses `TrendingUp` lucide icon at `h-3 w-3`.

---

### RecentActivity

File: components/dashboard/RecentActivity.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-2xl`                                                                         |
| Text — primary   | `text-sm font-medium leading-5 text-text-primary` activity text                       |
| Text — secondary | `text-xs text-text-muted` timestamp                                                   |
| Spacing          | `p-6` card, `mt-5 space-y-5` list, `gap-3` item row                                  |
| Shadow           | `shadow-card`                                                                         |
| Dot — job_found  | outer `h-4 w-4 rounded-full bg-success-light`, inner `h-2 w-2 rounded-full bg-success-alt` |
| Dot — researched | outer `h-4 w-4 rounded-full bg-info-light`, inner `h-2 w-2 rounded-full bg-info`     |

**Pattern notes:**
Activity dots use inline `style` with CSS variables for the exact token colors (success-light/success-alt, info-light/info) since Tailwind v4 generates classes from these tokens but the dot outer ring needs the `background` shorthand. `mt-0.5` on the dot aligns it with the first line of multi-line activity text.

---

### Analytics Charts

File: components/dashboard/AnalyticsCharts.tsx
Last updated: 2026-06-05

| Property      | Value                                                                           |
| ------------- | ------------------------------------------------------------------------------- |
| Library       | `recharts` — `BarChart`, `AreaChart`, `ResponsiveContainer`                     |
| Chart height  | `h-55` (220px) container, `ResponsiveContainer width="100%" height="100%"`      |
| Grid lines    | `vertical={false}`, `stroke="var(--color-border)"`, `strokeDasharray="4 4"`    |
| Axis labels   | `fill: "#9CA3AF"`, `fontSize: 12`, `axisLine={false}`, `tickLine={false}`       |
| Tooltip       | `borderRadius: 8`, `border: "1px solid var(--color-border)"`, `fontSize: 12`   |
| Research bars | `fill="var(--color-info)"`, `radius={[4,4,0,0]}`, `maxBarSize={40}`             |
| Jobs area     | `stroke="var(--color-accent)"`, `strokeWidth={3}`, gradient fill id `jobsGradient` (opacity 0.2→0) |
| Match bars    | `fill="var(--color-success)"`, `radius={[4,4,0,0]}`, `maxBarSize={60}`          |
| Card shell    | `rounded-2xl border border-border bg-surface p-6 shadow-card`                  |

**Pattern notes:**
Three named exports from one file — `CompanyResearchChart`, `JobsOverTimeChart`, `MatchDistributionChart`. All are `"use client"` (recharts needs browser). Colors use CSS variable references (`var(--color-*)`) so they stay token-driven inside recharts props. Left margin is `left: -20` on all charts to trim excess YAxis whitespace. Area gradient defined in `<defs>` with id `jobsGradient`.

### Submit Complaint Form

File: `web/src/pages/SubmitComplaintPage.tsx` and submit form styles in `web/src/styles.css`
Last updated: 2026-11-19

| Property         | Class / pattern |
| ---------------- | --------------- |
| Background       | `var(--color-surface)` form cards; subtle token surfaces for notices and selected states |
| Border           | `var(--color-border)`; accent token for selected fields and focus |
| Border radius    | 16px cards, 10px choice cards, 8–9px fields and file rows |
| Text — primary   | `var(--color-text-primary)` headings, `var(--color-text-dark)` labels |
| Text — secondary | `var(--color-text-secondary)` helper copy; `var(--color-text-muted)` hints |
| Spacing          | 20px card padding, 16px between major sections, 12px choice-card padding, 9px choice gap, 7px field gap |
| Hover state      | Choice cards and upload zone use accent-light border with accent-muted surface |
| Shadow           | `var(--shadow-card)` on form cards |
| Accent usage     | Accent token for selected radio, focus, step indicators, links; semantic success/info/error tokens for messages |

**Pattern notes:** Keep the submit form in a one-column content layout with a sticky desktop side rail; collapse to a stacked layout on narrower screens. Category and identity choices use bordered selectable cards. Group optional choices with native checkbox controls. Inputs share an 8px radius and 10–11px internal padding; use a 3px accent-light focus halo. Keep validation text next to the related control, expose errors and confirmation with live-region semantics, and use only project CSS variables for color.

Feature 04 preserves these visual patterns while replacing mock selectors and confirmation with API-backed component/resolver choices, per-file upload status, inline request errors, and navigation to the created complaint route.

Submission results use the shared `ToastProvider`: a fixed, dismissible token-styled notification remains mounted across route changes, announces success politely and failure assertively, and dismisses automatically after five seconds.

Validation appears beside the affected control after the first submit attempt. Required complaint details, the selected component, and anonymous sharing acknowledgment/resolver use `aria-invalid` and linked descriptions. The description requires at least 150 non-whitespace characters, is limited to 20,000 characters, and shows progress in a live count. Keep the submit action available so users can trigger and understand validation.

### Ownership and Task Controls

File: `web/src/components/complaints/ComplaintOwnershipPreview.tsx` and ownership styles in `web/src/styles.css`
Last updated: 2026-11-20

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.panel`; task cards use `var(--color-surface-secondary)`; dialogs and controls use `var(--color-surface)` |
| Border | `var(--color-border)` for task cards, controls, and dialog |
| Border radius | 16px panel/dialog, 11px task cards, 8px selects |
| Text — primary | Existing 16px panel headings, 13px task and owner labels |
| Text — secondary | `var(--color-text-secondary)` for descriptions and task labels; muted token for helper copy |
| Spacing | 16px panel rhythm, 13px task padding, 20px dialog padding; action buttons use a responsive grid and wrap labels |
| Interactive state | Selects use accent border and a 3px `var(--color-accent-light)` focus ring; action buttons use shared button variants |
| Shadow | Shared `var(--shadow-card)` on dialog |
| Accent usage | Info tokens identify task status; errors use the shared workflow error token |
| Share filters and selections | 8px bordered category buttons; active category uses accent border and muted accent surface; selected components use a secondary surface and removable rows |

**Pattern notes:** Ownership actions are API-backed and are shown only when the server grants ownership control. Use the responsive action grid: two columns on narrow screens, one column on very small screens, with wrapping labels kept inside the card. Dialogs use the shared panel and button patterns. Share + Subtasks uses two persistent category filters; changing the filter preserves selections, which appear in a separate category-grouped section with remove controls. Keep the component list independently scrollable inside the dialog. Authorized complaint readers see names, component titles, and roles for the Owner and Assigned Resolvers in ownership, people, task, and remark views. Student names remain behind the identity access check. Keep timeline actor labels role-only. After a successful change, refresh complaint data so access and task state match the server.

Share + Subtasks lists active Senior Resolver components from the selected category and shows chosen components separately under Academic and Administration. The selection preserves the complaint's original category. Forward continues to show only components in the complaint's category; ownership options include all categories so task assignments and the current Owner's hierarchy still resolve after a cross-category share.

### Merge Status Summary

Files: `web/src/components/complaints/ComplaintDetailPreview.tsx`, `web/src/pages/MergedComplaintStatusPage.tsx`, and merge styles in `web/src/styles.css`
Last updated: 2026-11-22

| Property | Class / pattern |
| --- | --- |
| Background | Merge summary uses `var(--color-accent-muted)`; status facts use shared `.panel` and `var(--color-surface-secondary)` |
| Border | `var(--color-accent-light)` for the merge callout; `var(--color-border)` for status facts |
| Border radius | 12px summary callout, 10px status facts |
| Text — primary | `var(--color-text-primary)` for merge labels; 12–13px emphasis |
| Text — secondary | `var(--color-text-secondary)` for status explanation |
| Spacing | 12–18px panel and row padding |
| Interactive state | Survivor status link uses accent-dark with underline |
| Shadow | Shared panel shadow on summary cards |
| Accent usage | Accent tokens identify merge relationships and unread items; status remains rendered by shared `StatusBadge` |
| Task status rows | `.merged-status-task-row` uses a 1px `var(--color-border)` border, 10px radius, secondary surface, and 10px 12px padding; `.task-state` uses the existing info foreground token |

**Pattern notes:** The merged duplicate shows a banner linking to a restricted survivor status view. That view reveals survivor tracking ID, current status, Owner role/title, component-labeled task statuses, and the resolution message when present to authorized readers of the duplicate. Task rows wrap on narrow widths and pair the component label with the current status. The view does not show assignees, due dates, remarks, rejection reason, description, attachments, timeline, or complainer identity. The notification list, unread indicator, and merge alerts are deferred to Feature 17 in Phase 7.

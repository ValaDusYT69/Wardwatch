# WardWatch implementation and database pre-flight status

## Local implementation

- Next.js 16 App Router, Supabase SSR integration, role-aware pages and API handlers are present.
- Citizen report submission, detail, profile, notification and reopening flows are present.
- Admin report verification/rejection/assignment/reopening and authority/department/user/analytics/audit views are present.
- Authority assignment acceptance, work start, media upload and resolution submission are present.
- Report media uses a private bucket configuration, Storage policies and short-lived signed previews in checked-in code.
- The seed script contains departments, wards and categories and creates no account.

## Static database audit

All six existing migrations were reviewed in filename order, followed by `supabase/seed.sql`; the additive seventh migration is also reviewed locally. No `.env.local` values were read. No remote project was contacted, no SQL was executed, no objects were changed, and there was no deployment or GitHub push.

### Remediation implemented locally; not applied to a database

1. Owner-only, one-time `bootstrap_first_admin(uuid)` checks SQL Editor `session_user`, takes an advisory transaction lock, confirms there are no Admins and validates the existing Auth profile. The profile trigger permits only its transaction-local bootstrap marker; no app endpoint or API-role grant is added.
2. `admin_approve_resolution(uuid)` locks and validates the exact submission, associated assignment and report, checks awaiting-review/current status, and rejects superseded submissions. It updates only the exact pending submission.
3. Approval rejects both submitter and assigned authority IDs, independent of the current role.
4. Migration `20261128170000_critical_database_security.sql` forces the bucket private and sets a 5 MiB limit plus JPEG/PNG/WebP restrictions without deleting objects. It replaces only named WardWatch Storage policies.
5. Media metadata insertion now verifies Storage object existence, documented `owner_id` ownership, report/uploader path shape, status and permitted media kind through a narrow security-definer predicate (avoiding Storage RLS hiding the just-uploaded object). Storage reads are Admin-only or authorized through report metadata, not uploader ownership alone.
6. An insert trigger creates one initial `SUBMITTED` history entry; the existing update trigger handles later transitions.
7. Admin review-start transitions `SUBMITTED → UNDER_REVIEW`; a database allowlist now rejects unsupported transitions.
8. RPC execution and table privileges are narrowed. Notification updates are limited to `read_at`; workflow notifications and audit entries were added for missing events.

The initial migration was also changed to cast `auth.uid()` to text for the documented Storage `owner_id` column. This is necessary for clean installs; do not rerun modified initial DDL against a project that already recorded it.

Further findings, exact migration inventory, grants/policy verification SQL, setup instructions, and test procedures are in [SUPABASE_SETUP_AND_TEST.md](./SUPABASE_SETUP_AND_TEST.md).

## Migration and seed status

The manual order is `20261128120000_initial_schema.sql`, `20261128130000_workflow_operations.sql`, `20261128140000_admin_management_policies.sql`, `20261128150000_report_media_policies.sql`, `20261128160000_completion_policies.sql`, `20261128170000_critical_database_security.sql`, then `seed.sql`.

Migrations were not applied to any database. They are one-time SQL files; migration 1600 drops/recreates a media-kind constraint, and migration 1700 updates the bucket configuration and replaces WardWatch-named policies. Run first in a disposable project, review each result, and do not blindly rerun after partial failure.

## Workflow/security findings

- Admin role checks and database RPC checks protect verification, rejection, assignment and resolution decisions. Approval validates the exact current submission and prevents self-approval.
- Assignment RPCs require the current AUTHORITY role and matching assignment; RLS removes access when an account is no longer an authority.
- First Admin requires the one-time owner-only SQL Editor function and only works when no Admin exists.
- Workflow RPCs lock stateful rows and perform status change, history, audit and notifications in one database transaction.
- `REJECTED` is terminal; supported workflow transitions are explicitly checked. `UNDER_REVIEW` can now be entered through an Admin RPC/API.
- Storage access depends on private-bucket and owner/path policies; bucket and policy state must still be verified in the target project.
- Table/function grants are narrowed in migration 1700; no anon workflow RPC grants are retained.

## Local validation

Validation completed after this remediation:

- `npm.cmd run lint` — passed.
- `npx.cmd tsc --noEmit` — passed.
- `npm.cmd run test` — passed, 5 test files / 18 tests. The new database-contract cases are static source checks, not live Postgres/RLS tests.
- `npm.cmd run build` — passed.

The migration has been reviewed statically but was not parsed or executed by PostgreSQL. There are no local PostgreSQL parser/server tools available in this environment. No live database, Storage, RLS or full Playwright verification is claimed.

## UI modernization audit

- Node.js 24.18.0 and npm 11.16.0 satisfy the requested modern runtime.
- Supabase CLI 3.4.0 is installed locally and `supabase/config.jsonc` is present.
- No CLI login, project link, migration status, remote schema inspection, migration repair or database push was performed.
- Reusable design tokens, polished public navigation, landing page, split-layout auth pages, dashboard shell, responsive mobile workspace navigation, citizen dashboard, authority dashboard, admin dashboard, and About page have been implemented.
- Existing authentication, role routes, report APIs, workflow RPC calls, private media, signed URLs and notification components were preserved.

The UI redesign now extends through report list/detail pages, authority task list/detail pages, citizen profile/notifications, reset-password, and the Admin authority/department/user/analytics/audit routes.

Role hierarchy status:
- The deployed application uses only `ADMIN`, `AUTHORITY`, and `CITIZEN` profile roles.
- SUPER_ADMIN and Authority-application migrations are not deployed and are not referenced by the runnable application.
- Google PKCE callback and Google auth buttons are implemented; live OAuth provider setup remains manual.

Database automation status:
- Supabase CLI is installed locally and pinned as `supabase` 3.4.0.
- `supabase/config.jsonc` exists; existing migrations and seed remain preserved.
- Docker 29.9.3 is available, but the local Supabase stack is not running.
- No remote login, project link, migration history query, repair, push or SQL execution occurred.
- Remote migration reconciliation remains explicitly unapproved.
- Safe package scripts for CLI version, local and linked migration status, linked type generation, local migration inspection and linked dry-run preview are present.

UI and browser status:
- Public landing, auth, dashboard, report, authority task, profile, notification, and management routes received a premium first implementation pass.
- Working report search/status filtering and active dashboard navigation are implemented.
- Playwright Chromium was installed and 12 local browser tests passed. These tests cover public pages, Google button presence, validation, mobile overflow and unauthenticated route blocking; they do not cover live authenticated roles or database workflows.

Final local validation:
- `npm.cmd run lint` — passed.
- `npx.cmd tsc --noEmit` — passed.
- `npm.cmd run test` — 18 tests passed across 5 test files.
- `npm.cmd run build` — passed.
- `npm.cmd run test:e2e` — 12 Playwright tests passed.

Citizen report submission workflow:
- Preserved the existing Leaflet click and marker behavior and added draggable-marker latitude/longitude updates.
- Added required JPEG/PNG/WebP photographs, 5 MB validation, previews, removal and upload progress.
- The report API saves selected latitude/longitude with the existing report fields.
- Initial evidence uploads use `<report-id>/<user-id>/<uuid>.<jpg|png|webp>` in `report-media`.
- `report_media` stores `INITIAL`, the report ID, storage path and authenticated uploader ID.
- Photograph failures keep the user on the form and report an incomplete submission rather than success.
- Exact recent duplicate submissions reuse the existing report to avoid accidental duplicate report rows.
- Citizen and Admin report details display the selected location and authorized signed photographs.
- Live Storage upload and cross-account verification remain dependent on a configured disposable project.

## Required manual actions

1. Apply migrations 1200–1810 only to a disposable project first; inspect every result.
2. In SQL Editor, verify `session_user = 'postgres'`, select the existing registered user by email, and call `bootstrap_first_admin('<uuid>'::uuid)` exactly once.
3. Verify the bucket is private with its file-size/MIME limits and inspect all policies, including any pre-existing ones. The migration deliberately leaves unrelated policies untouched.
4. Seed lookup data and configure Auth Site URL/redirect allow-list.
5. Perform the documented cross-account RLS, stale-resolution, self-approval, Storage ownership and full workflow tests using regular user sessions, not SQL Editor owner context.
6. Complete Google Cloud/Supabase OAuth provider configuration and test a real callback.
7. Execute the owner-only first-Super-Admin bootstrap exactly once after verifying the existing first Admin.

No live integration, hosted migration, or deployment is claimed.

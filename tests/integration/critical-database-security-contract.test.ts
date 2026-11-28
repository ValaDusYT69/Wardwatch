import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128170000_critical_database_security.sql"),
  "utf8",
);
const initialSchema = readFileSync(
  resolve(process.cwd(), "supabase/migrations/20261128120000_initial_schema.sql"),
  "utf8",
);
const approvalRoute = readFileSync(
  resolve(process.cwd(), "src/app/api/resolutions/[resolutionId]/approve/route.ts"),
  "utf8",
);

describe("critical database security migration contract (static; not live Postgres tests)", () => {
  it("limits first-admin bootstrap to a one-time database-owner operation", () => {
    expect(migration).toMatch(/function public\.bootstrap_first_admin\(p_user_id uuid\)/i);
    expect(migration).toMatch(/session_user <> 'postgres'/i);
    expect(migration).toMatch(/pg_advisory_xact_lock/i);
    expect(migration).toMatch(/where role = 'ADMIN'/i);
    expect(migration).toMatch(/wardwatch\.first_admin_bootstrap/i);
    expect(migration).toMatch(/revoke all on function public\.bootstrap_first_admin\(uuid\) from public, anon, authenticated, service_role/i);
    expect(migration).not.toMatch(/grant execute on function public\.bootstrap_first_admin/i);
  });

  it("locks and validates the exact current resolution and its assignment before review", () => {
    expect(migration).toMatch(/from public\.resolution_submissions\s+where id = p_resolution_id\s+for update/i);
    expect(migration).toMatch(/where id = s\.assignment_id and report_id = s\.report_id\s+for update/i);
    expect(migration).toMatch(/r\.status <> 'RESOLUTION_SUBMITTED'/i);
    expect(migration).toMatch(/newer\.created_at, newer\.id\) > \(s\.created_at, s\.id\)/i);
    expect(migration).toMatch(/where id = s\.id and reviewed_by is null and approved_at is null/i);
    expect(migration).toMatch(/s\.reviewed_by is not null or s\.approved_at is not null/i);
    expect(approvalRoute).toMatch(/admin_approve_resolution/);
    expect(approvalRoute).toMatch(/p_resolution_id:await routeId\(params,"resolutionId"\)/);
    expect(migration).toMatch(/revoke all on function public\.admin_approve_resolution\(uuid\) from public, anon, authenticated, service_role/i);
    expect(migration).toMatch(/grant execute on function public\.admin_approve_resolution\(uuid\) to authenticated/i);
  });

  it("denies approval by either the resolution submitter or assigned authority", () => {
    expect(migration).toMatch(/auth\.uid\(\) = s\.submitted_by/i);
    expect(migration).toMatch(/auth\.uid\(\) = a\.authority_id/i);
    expect(migration).toMatch(/a\.authority_id is distinct from s\.submitted_by/i);
  });

  it("forces a private constrained bucket and binds metadata to the authenticated object's owner and path", () => {
    expect(migration).toMatch(/set public = false/i);
    expect(migration).toMatch(/file_size_limit = excluded\.file_size_limit/i);
    expect(migration).toMatch(/allowed_mime_types = excluded\.allowed_mime_types/i);
    expect(migration).toContain("5242880");
    expect(migration).toMatch(/owner_id = auth\.uid\(\)::text/i);
    expect(migration).toMatch(/storage\.foldername\(o\.name\)/i);
    expect(migration).toMatch(/function public\.can_insert_report_media/i);
    expect(migration).toMatch(/can_insert_report_media\(report_id, storage_path, kind, uploaded_by\)/i);
    expect(migration).toMatch(/bucket_id = 'report-media' and public\.is_admin\(\)/i);
    expect(migration).toMatch(/kind = 'INITIAL'/i);
    expect(migration).toMatch(/kind in \('BEFORE', 'AFTER', 'RESOLUTION'\)/i);
    expect(migration).toMatch(/drop policy if exists report_media_storage_related_read on storage\.objects/i);
    expect(migration).not.toMatch(/getPublicUrl|public = true/i);
  });

  it("records initial status with audit/notification and only permits enumerated transitions", () => {
    expect(migration).toMatch(/after insert on public\.reports/i);
    expect(migration).toMatch(/where h\.report_id = new\.id and h\.from_status is null/i);
    expect(migration).toMatch(/audit_event\('REPORT_SUBMITTED', 'report', new\.id\)/i);
    expect(migration).toMatch(/notify_user\(admin_profile\.id, 'New report submitted'/i);
    expect(migration).toMatch(/function public\.admin_start_report_review\(p_report_id uuid\)/i);
    expect(migration).toMatch(/r\.status = 'SUBMITTED' and p_to in \('UNDER_REVIEW', 'VERIFIED', 'REJECTED'\)/i);
    expect(migration).toMatch(/r\.status = 'REOPEN_REQUESTED' and p_to in \('REOPENED', 'RESOLVED'\)/i);
    expect(migration).toMatch(/if not valid_transition then/i);
  });

  it("restricts notification writes to the recipient read marker and emits workflow notifications", () => {
    expect(migration).toMatch(/grant update \(read_at\) on public\.notifications to authenticated/i);
    expect(migration).toMatch(/revoke update on public\.notifications from public, anon, authenticated/i);
    expect(migration).toMatch(/revoke all on function public\.notify_user\(uuid, text, text, text\) from public, anon, authenticated, service_role/i);
    expect(initialSchema).toMatch(/notifications_own on public\.notifications for select using\(recipient_id=auth\.uid\(\)\)/i);
    for (const event of ["REPORT_REVIEW_STARTED", "REPORT_ASSIGNED", "ASSIGNMENT_ACCEPTED", "WORK_STARTED", "RESOLUTION_SUBMITTED", "RESOLUTION_APPROVED", "REVISION_REQUESTED", "REOPEN_REQUESTED", "REOPEN_APPROVED", "REOPEN_REJECTED"]) {
      expect(migration).toContain(event);
    }
  });

  it("uses the documented text type for Supabase Storage ownership metadata", () => {
    expect(initialSchema).toMatch(/owner_id=auth\.uid\(\)::text/i);
  });
});

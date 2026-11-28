-- WardWatch critical security remediation. Apply after 20261128160000_completion_policies.sql.
-- Storage schema references are based on Supabase's documented storage.objects.owner_id text column.
begin;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-media',
  'report-media',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'ADMIN'
  )
$$;

create or replace function public.is_authority_for(p_report uuid)
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.assignments a
    join public.profiles p on p.id = a.authority_id
    where a.report_id = p_report
      and a.authority_id = auth.uid()
      and p.role = 'AUTHORITY'
  )
$$;

create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if new.role is distinct from old.role
     or new.department_id is distinct from old.department_id then
    if public.is_admin() then
      return new;
    end if;

    if session_user = 'postgres'
       and old.role is distinct from 'ADMIN'::public.user_role
       and new.role = 'ADMIN'
       and new.department_id is not distinct from old.department_id
       and pg_catalog.current_setting('wardwatch.first_admin_bootstrap', true) = new.id::text
       and not exists (
         select 1 from public.profiles where role = 'ADMIN'
       ) then
      return new;
    end if;

    raise exception 'Only an administrator or the owner-only first-admin bootstrap may change roles or departments'
      using errcode = '42501';
  end if;
  return new;
end
$$;

create or replace function public.assert_admin()
returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare admin_profile_id uuid;
begin
  select id into admin_profile_id
  from public.profiles
  where id = auth.uid() and role = 'ADMIN'
  for share;
  if not found then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
end
$$;

create or replace function public.bootstrap_first_admin(p_user_id uuid)
returns uuid
language plpgsql security definer
set search_path = pg_catalog, public
as $$
begin
  if session_user <> 'postgres' then
    raise exception 'This operation is available only to the database owner through SQL Editor'
      using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20261128, 1);

  if exists (select 1 from public.profiles where role = 'ADMIN') then
    raise exception 'An administrator already exists; bootstrap is one-time only'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from auth.users u
    join public.profiles p on p.id = u.id
    where u.id = p_user_id
      and p.role in ('CITIZEN', 'AUTHORITY')
  ) then
    raise exception 'The target must be an existing registered user with a non-admin profile'
      using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.first_admin_bootstrap', p_user_id::text, true);

  update public.profiles
  set role = 'ADMIN'
  where id = p_user_id
    and role in ('CITIZEN', 'AUTHORITY');

  if not found then
    raise exception 'The target profile could not be promoted'
      using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.first_admin_bootstrap', '', true);

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (
    null,
    'FIRST_ADMIN_BOOTSTRAPPED',
    'profile',
    p_user_id,
    jsonb_build_object('method', 'owner-only SQL Editor bootstrap')
  );

  return p_user_id;
end
$$;

create or replace function public.record_initial_report_status()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare admin_profile record;
begin
  insert into public.status_history(report_id, from_status, to_status, changed_by, remarks)
  select new.id, null, new.status, auth.uid(), 'Report submitted'
  where not exists (
    select 1 from public.status_history h
    where h.report_id = new.id and h.from_status is null
  );
  perform public.audit_event('REPORT_SUBMITTED', 'report', new.id);
  for admin_profile in select id from public.profiles where role = 'ADMIN' loop
    perform public.notify_user(admin_profile.id, 'New report submitted', 'A citizen submitted a report for review', '/admin/reports/' || new.id);
  end loop;
  return new;
end
$$;

drop trigger if exists reports_initial_status_history on public.reports;
create trigger reports_initial_status_history
after insert on public.reports
for each row execute function public.record_initial_report_status();

create or replace function public.can_insert_report_media(
  p_report_id uuid, p_storage_path text, p_kind text, p_uploaded_by uuid
)
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.reports r
    join storage.objects o
      on o.bucket_id = 'report-media'
     and o.name = p_storage_path
     and o.owner_id = auth.uid()::text
    where r.id = p_report_id
      and p_uploaded_by = auth.uid()
      and (storage.foldername(o.name))[1] = r.id::text
      and (storage.foldername(o.name))[2] = auth.uid()::text
      and pg_catalog.array_length(storage.foldername(o.name), 1) = 2
      and pg_catalog.split_part(o.name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|png|webp)$'
      and (
        (
          r.citizen_id = auth.uid()
          and r.status = 'SUBMITTED'
          and p_kind = 'INITIAL'
          and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'CITIZEN')
        )
        or (
          p_kind in ('BEFORE', 'AFTER', 'RESOLUTION')
          and r.status in ('IN_PROGRESS', 'REVISION_REQUESTED')
          and public.is_authority_for(r.id)
        )
      )
  )
$$;

create or replace function public.transition_report(
  p_report_id uuid,
  p_from public.report_status[],
  p_to public.report_status,
  p_remarks text default null
)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  r public.reports;
  valid_transition boolean;
begin
  select * into r
  from public.reports
  where id = p_report_id
  for update;

  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  if p_from is null or p_to is null or not (r.status = any(p_from)) then
    raise exception 'Invalid transition from %', r.status using errcode = '22023';
  end if;

  valid_transition :=
    (r.status = 'SUBMITTED' and p_to in ('UNDER_REVIEW', 'VERIFIED', 'REJECTED'))
    or (r.status = 'UNDER_REVIEW' and p_to in ('VERIFIED', 'REJECTED'))
    or (r.status = 'VERIFIED' and p_to = 'ASSIGNED')
    or (r.status = 'ASSIGNED' and p_to = 'ACCEPTED')
    or (r.status = 'ACCEPTED' and p_to = 'IN_PROGRESS')
    or (r.status = 'IN_PROGRESS' and p_to = 'RESOLUTION_SUBMITTED')
    or (r.status = 'REVISION_REQUESTED' and p_to = 'RESOLUTION_SUBMITTED')
    or (r.status = 'RESOLUTION_SUBMITTED' and p_to in ('RESOLVED', 'REVISION_REQUESTED'))
    or (r.status = 'RESOLVED' and p_to = 'REOPEN_REQUESTED')
    or (r.status = 'REOPEN_REQUESTED' and p_to in ('REOPENED', 'RESOLVED'))
    or (r.status = 'REOPENED' and p_to = 'IN_PROGRESS');

  if not valid_transition then
    raise exception 'Invalid workflow transition: % to %', r.status, p_to using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.remarks', coalesce(p_remarks, ''), true);
  update public.reports
  set status = p_to
  where id = p_report_id
  returning * into r;
  return r;
end
$$;

create or replace function public.admin_start_report_review(p_report_id uuid)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare r public.reports;
begin
  perform public.assert_admin();
  r := public.transition_report(p_report_id, array['SUBMITTED']::public.report_status[], 'UNDER_REVIEW', 'Review started');
  perform public.audit_event('REPORT_REVIEW_STARTED', 'report', r.id);
  perform public.notify_user(r.citizen_id, 'Report under review', 'An administrator is reviewing your report', '/citizen/reports/' || r.id);
  return r;
end
$$;

create or replace function public.admin_assign_report(
  p_report_id uuid, p_authority_id uuid, p_department_id uuid, p_remarks text default null
)
returns public.assignments
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  a public.assignments;
  r public.reports;
  target_authority public.profiles;
begin
  perform public.assert_admin();
  select * into target_authority
  from public.profiles
  where id = p_authority_id and role = 'AUTHORITY' and department_id = p_department_id
  for update;
  if not found then
    raise exception 'Authority is not assigned to this department' using errcode = '22023';
  end if;
  r := public.transition_report(p_report_id, array['VERIFIED']::public.report_status[], 'ASSIGNED', p_remarks);
  insert into public.assignments(report_id, authority_id, department_id, assigned_by)
  values (r.id, p_authority_id, p_department_id, auth.uid())
  returning * into a;
  perform public.audit_event('REPORT_ASSIGNED', 'assignment', a.id);
  perform public.notify_user(p_authority_id, 'New assignment', 'A report has been assigned to you', '/authority/tasks/' || a.id);
  perform public.notify_user(r.citizen_id, 'Report assigned', 'Your report has been assigned to a department', '/citizen/reports/' || r.id);
  return a;
end
$$;

create or replace function public.authority_accept_assignment(p_assignment_id uuid)
returns public.assignments
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  a public.assignments;
  r public.reports;
  authority_profile public.profiles;
begin
  select * into authority_profile
  from public.profiles
  where id = auth.uid() and role = 'AUTHORITY'
  for share;
  if not found then
    raise exception 'Authority required' using errcode = '42501';
  end if;
  select * into a from public.assignments where id = p_assignment_id for update;
  if not found or a.authority_id <> auth.uid() then
    raise exception 'Assignment not found' using errcode = '42501';
  end if;
  r := public.transition_report(a.report_id, array['ASSIGNED']::public.report_status[], 'ACCEPTED', 'Assignment accepted');
  update public.assignments set accepted_at = now() where id = a.id returning * into a;
  perform public.audit_event('ASSIGNMENT_ACCEPTED', 'assignment', a.id);
  perform public.notify_user(r.citizen_id, 'Assignment accepted', 'An authority has accepted your report', '/citizen/reports/' || r.id);
  return a;
end
$$;

create or replace function public.authority_start_work(p_assignment_id uuid)
returns public.assignments
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  a public.assignments;
  r public.reports;
  authority_profile public.profiles;
begin
  select * into authority_profile
  from public.profiles
  where id = auth.uid() and role = 'AUTHORITY'
  for share;
  if not found then
    raise exception 'Authority required' using errcode = '42501';
  end if;
  select * into a from public.assignments where id = p_assignment_id for update;
  if not found or a.authority_id <> auth.uid() then
    raise exception 'Assignment not found' using errcode = '42501';
  end if;
  r := public.transition_report(a.report_id, array['ACCEPTED', 'REOPENED']::public.report_status[], 'IN_PROGRESS', 'Work started');
  update public.assignments set started_at = now() where id = a.id returning * into a;
  perform public.audit_event('WORK_STARTED', 'assignment', a.id);
  perform public.notify_user(r.citizen_id, 'Work started', 'An authority has started work on your report', '/citizen/reports/' || r.id);
  return a;
end
$$;

create or replace function public.authority_submit_resolution(p_assignment_id uuid, p_description text)
returns public.resolution_submissions
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  a public.assignments;
  r public.reports;
  s public.resolution_submissions;
  admin_profile record;
  authority_profile public.profiles;
begin
  select * into authority_profile
  from public.profiles
  where id = auth.uid() and role = 'AUTHORITY'
  for share;
  if not found then
    raise exception 'Authority required' using errcode = '42501';
  end if;
  select * into a from public.assignments where id = p_assignment_id for update;
  if not found or a.authority_id <> auth.uid() then
    raise exception 'Assignment not found' using errcode = '42501';
  end if;
  if p_description is null or pg_catalog.length(pg_catalog.btrim(p_description)) < 20
     or pg_catalog.length(p_description) > 4000 then
    raise exception 'Resolution description must be between 20 and 4000 characters' using errcode = '22023';
  end if;
  r := public.transition_report(
    a.report_id,
    array['IN_PROGRESS', 'REVISION_REQUESTED']::public.report_status[],
    'RESOLUTION_SUBMITTED',
    p_description
  );
  insert into public.resolution_submissions(report_id, assignment_id, description, submitted_by)
  values (r.id, a.id, p_description, auth.uid())
  returning * into s;
  perform public.audit_event('RESOLUTION_SUBMITTED', 'resolution', s.id);
  perform public.notify_user(r.citizen_id, 'Resolution submitted', 'Work evidence is awaiting administrative review', '/citizen/reports/' || r.id);
  for admin_profile in select id from public.profiles where role = 'ADMIN' loop
    perform public.notify_user(admin_profile.id, 'Resolution awaiting review', 'A resolution was submitted for review', '/admin/reports/' || r.id);
  end loop;
  return s;
end
$$;

create or replace function public.admin_verify_report(p_report_id uuid, p_remarks text)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  r public.reports;
begin
  perform public.assert_admin();
  if p_remarks is null or pg_catalog.length(pg_catalog.btrim(p_remarks)) < 3
     or pg_catalog.length(p_remarks) > 2000 then
    raise exception 'Review remarks must be between 3 and 2000 characters' using errcode = '22023';
  end if;
  r := public.transition_report(
    p_report_id,
    array['SUBMITTED', 'UNDER_REVIEW']::public.report_status[],
    'VERIFIED',
    p_remarks
  );
  update public.reports set review_remarks = p_remarks where id = r.id;
  perform public.audit_event('REPORT_VERIFIED', 'report', r.id);
  perform public.notify_user(r.citizen_id, 'Report verified', 'Your report is ready for assignment', '/citizen/reports/' || r.id);
  return r;
end
$$;

create or replace function public.admin_reject_report(p_report_id uuid, p_remarks text)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  r public.reports;
begin
  perform public.assert_admin();
  if p_remarks is null or pg_catalog.length(pg_catalog.btrim(p_remarks)) < 3
     or pg_catalog.length(p_remarks) > 2000 then
    raise exception 'Rejection remarks must be between 3 and 2000 characters' using errcode = '22023';
  end if;
  r := public.transition_report(
    p_report_id,
    array['SUBMITTED', 'UNDER_REVIEW']::public.report_status[],
    'REJECTED',
    p_remarks
  );
  update public.reports set review_remarks = p_remarks where id = r.id;
  perform public.audit_event('REPORT_REJECTED', 'report', r.id);
  perform public.notify_user(r.citizen_id, 'Report rejected', p_remarks, '/citizen/reports/' || r.id);
  return r;
end
$$;

create or replace function public.admin_approve_resolution(p_resolution_id uuid)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  s public.resolution_submissions;
  a public.assignments;
  r public.reports;
begin
  perform public.assert_admin();

  select * into s
  from public.resolution_submissions
  where id = p_resolution_id
  for update;
  if not found then
    raise exception 'Resolution not found' using errcode = 'P0002';
  end if;

  select * into a
  from public.assignments
  where id = s.assignment_id and report_id = s.report_id
  for update;
  if not found or a.authority_id is distinct from s.submitted_by then
    raise exception 'Resolution does not match its assignment' using errcode = '22023';
  end if;

  select * into r from public.reports where id = s.report_id for update;
  if not found then
    raise exception 'Resolution report not found' using errcode = 'P0002';
  end if;
  if r.status <> 'RESOLUTION_SUBMITTED' then
    raise exception 'Report is not awaiting resolution review' using errcode = '22023';
  end if;
  if s.reviewed_by is not null or s.approved_at is not null then
    raise exception 'Resolution has already been reviewed' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.resolution_submissions newer
    where newer.report_id = s.report_id
      and (newer.created_at, newer.id) > (s.created_at, s.id)
  ) then
    raise exception 'Resolution has been superseded by a newer submission' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.resolution_submissions pending
    where pending.report_id = s.report_id
      and pending.id <> s.id
      and pending.reviewed_by is null
      and pending.approved_at is null
  ) then
    raise exception 'More than one resolution is awaiting review' using errcode = '22023';
  end if;
  if auth.uid() = s.submitted_by or auth.uid() = a.authority_id then
    raise exception 'An authority cannot approve its own resolution' using errcode = '42501';
  end if;

  r := public.transition_report(
    r.id,
    array['RESOLUTION_SUBMITTED']::public.report_status[],
    'RESOLVED',
    'Resolution approved'
  );
  update public.resolution_submissions
  set reviewed_by = auth.uid(), approved_at = now(), review_remarks = 'Resolution approved'
  where id = s.id and reviewed_by is null and approved_at is null;
  if not found then
    raise exception 'Resolution is no longer awaiting review' using errcode = '22023';
  end if;

  perform public.audit_event('RESOLUTION_APPROVED', 'resolution', s.id);
  perform public.notify_user(r.citizen_id, 'Report resolved', 'Your report has been resolved', '/citizen/reports/' || r.id);
  perform public.notify_user(a.authority_id, 'Resolution approved', 'Your resolution evidence was approved', '/authority/tasks/' || a.id);
  return r;
end
$$;

create or replace function public.admin_request_revision(p_resolution_id uuid, p_remarks text)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  s public.resolution_submissions;
  a public.assignments;
  r public.reports;
begin
  perform public.assert_admin();
  if p_remarks is null or pg_catalog.length(pg_catalog.btrim(p_remarks)) < 3
     or pg_catalog.length(p_remarks) > 2000 then
    raise exception 'Revision remarks must be between 3 and 2000 characters' using errcode = '22023';
  end if;
  select * into s from public.resolution_submissions where id = p_resolution_id for update;
  if not found then
    raise exception 'Resolution not found' using errcode = 'P0002';
  end if;
  select * into a from public.assignments where id = s.assignment_id and report_id = s.report_id for update;
  if not found or a.authority_id is distinct from s.submitted_by then
    raise exception 'Resolution does not match its assignment' using errcode = '22023';
  end if;
  select * into r from public.reports where id = s.report_id for update;
  if not found or r.status <> 'RESOLUTION_SUBMITTED' then
    raise exception 'Report is not awaiting resolution review' using errcode = '22023';
  end if;
  if s.reviewed_by is not null or s.approved_at is not null
     or exists (
       select 1 from public.resolution_submissions newer
       where newer.report_id = s.report_id
         and (newer.created_at, newer.id) > (s.created_at, s.id)
     ) then
    raise exception 'Resolution has already been reviewed or superseded' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.resolution_submissions pending
    where pending.report_id = s.report_id
      and pending.id <> s.id
      and pending.reviewed_by is null
      and pending.approved_at is null
  ) then
    raise exception 'More than one resolution is awaiting review' using errcode = '22023';
  end if;

  r := public.transition_report(
    r.id,
    array['RESOLUTION_SUBMITTED']::public.report_status[],
    'REVISION_REQUESTED',
    p_remarks
  );
  update public.resolution_submissions
  set reviewed_by = auth.uid(), review_remarks = p_remarks, updated_at = now()
  where id = s.id and reviewed_by is null and approved_at is null;
  if not found then
    raise exception 'Resolution is no longer awaiting review' using errcode = '22023';
  end if;
  perform public.audit_event('REVISION_REQUESTED', 'resolution', s.id, jsonb_build_object('remarks', p_remarks));
  perform public.notify_user(s.submitted_by, 'Revision requested', p_remarks, '/authority/tasks/' || a.id);
  perform public.notify_user(r.citizen_id, 'Resolution needs revision', 'An administrator requested more work evidence', '/citizen/reports/' || r.id);
  return r;
end
$$;

create or replace function public.citizen_request_reopening(p_report_id uuid, p_remarks text)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  r public.reports;
  admin_profile record;
  citizen_profile public.profiles;
begin
  select * into citizen_profile
  from public.profiles
  where id = auth.uid() and role = 'CITIZEN'
  for share;
  if not found then
    raise exception 'Citizen required' using errcode = '42501';
  end if;
  if p_remarks is null or pg_catalog.length(pg_catalog.btrim(p_remarks)) < 3
     or pg_catalog.length(p_remarks) > 2000 then
    raise exception 'Reopening remarks must be between 3 and 2000 characters' using errcode = '22023';
  end if;
  select * into r from public.reports where id = p_report_id for update;
  if not found or r.citizen_id <> auth.uid() then
    raise exception 'Report not found' using errcode = '42501';
  end if;
  r := public.transition_report(r.id, array['RESOLVED']::public.report_status[], 'REOPEN_REQUESTED', p_remarks);
  perform public.audit_event('REOPEN_REQUESTED', 'report', r.id, jsonb_build_object('remarks', p_remarks));
  for admin_profile in select id from public.profiles where role = 'ADMIN' loop
    perform public.notify_user(admin_profile.id, 'Reopening request', 'A citizen requested that a resolved report be reopened', '/admin/reports/' || r.id);
  end loop;
  return r;
end
$$;

create or replace function public.admin_approve_reopening(p_report_id uuid, p_remarks text)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  r public.reports;
  a public.assignments;
begin
  perform public.assert_admin();
  if p_remarks is null or pg_catalog.length(pg_catalog.btrim(p_remarks)) < 3
     or pg_catalog.length(p_remarks) > 2000 then
    raise exception 'Review remarks must be between 3 and 2000 characters' using errcode = '22023';
  end if;
  r := public.transition_report(p_report_id, array['REOPEN_REQUESTED']::public.report_status[], 'REOPENED', p_remarks);
  perform public.audit_event('REOPEN_APPROVED', 'report', r.id, jsonb_build_object('remarks', p_remarks));
  perform public.notify_user(r.citizen_id, 'Reopening approved', 'Your report has been reopened', '/citizen/reports/' || r.id);
  select * into a from public.assignments where report_id = r.id;
  if found then
    perform public.notify_user(a.authority_id, 'Report reopened', 'A report assigned to you has been reopened', '/authority/tasks/' || a.id);
  end if;
  return r;
end
$$;

create or replace function public.admin_reject_reopening(p_report_id uuid, p_remarks text)
returns public.reports
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare r public.reports;
begin
  perform public.assert_admin();
  if p_remarks is null or pg_catalog.length(pg_catalog.btrim(p_remarks)) < 3
     or pg_catalog.length(p_remarks) > 2000 then
    raise exception 'Review remarks must be between 3 and 2000 characters' using errcode = '22023';
  end if;
  r := public.transition_report(p_report_id, array['REOPEN_REQUESTED']::public.report_status[], 'RESOLVED', p_remarks);
  perform public.audit_event('REOPEN_REJECTED', 'report', r.id, jsonb_build_object('remarks', p_remarks));
  perform public.notify_user(r.citizen_id, 'Reopening request rejected', p_remarks, '/citizen/reports/' || r.id);
  return r;
end
$$;

drop policy if exists reports_read on public.reports;
create policy reports_read on public.reports for select to authenticated
using (citizen_id = auth.uid() or public.is_admin() or public.is_authority_for(id));

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated
with check (
  citizen_id = auth.uid()
  and status = 'SUBMITTED'
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'CITIZEN')
);

drop policy if exists assignments_read on public.assignments;
create policy assignments_read on public.assignments for select to authenticated
using (public.is_admin() or (authority_id = auth.uid() and public.is_authority_for(report_id)));

drop policy if exists resolution_read on public.resolution_submissions;
create policy resolution_read on public.resolution_submissions for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.assignments a
    where a.id = resolution_submissions.assignment_id
      and a.report_id = resolution_submissions.report_id
      and a.authority_id = auth.uid()
      and public.is_authority_for(resolution_submissions.report_id)
  )
  or exists (
    select 1 from public.reports r
    where r.id = resolution_submissions.report_id and r.citizen_id = auth.uid()
  )
);

drop policy if exists history_read on public.status_history;
create policy history_read on public.status_history for select to authenticated
using (
  exists (
    select 1 from public.reports r
    where r.id = report_id
      and (r.citizen_id = auth.uid() or public.is_admin() or public.is_authority_for(r.id))
  )
);

drop policy if exists media_read on public.report_media;
create policy media_read on public.report_media for select to authenticated
using (
  exists (
    select 1 from public.reports r
    where r.id = report_id
      and (r.citizen_id = auth.uid() or public.is_admin() or public.is_authority_for(r.id))
  )
);

drop policy if exists report_media_insert on public.report_media;
create policy report_media_insert on public.report_media for insert to authenticated
with check (public.can_insert_report_media(report_id, storage_path, kind, uploaded_by));

drop policy if exists report_media_storage_read on storage.objects;
drop policy if exists report_media_storage_related_read on storage.objects;
drop policy if exists report_media_storage_insert on storage.objects;

create policy report_media_storage_read on storage.objects for select to authenticated
using (bucket_id = 'report-media' and public.is_admin());

create policy report_media_storage_related_read on storage.objects for select to authenticated
using (
  bucket_id = 'report-media'
  and exists (
    select 1
    from public.report_media m
    join public.reports r on r.id = m.report_id
    where m.storage_path = name
      and (r.citizen_id = auth.uid() or public.is_admin() or public.is_authority_for(r.id))
  )
);

create policy report_media_storage_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'report-media'
  and (storage.foldername(name))[2] = auth.uid()::text
  and pg_catalog.array_length(storage.foldername(name), 1) = 2
  and split_part(name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|png|webp)$'
  and exists (
    select 1
    from public.reports r
    where r.id::text = (storage.foldername(name))[1]
      and (
        (
          r.citizen_id = auth.uid()
          and r.status = 'SUBMITTED'
          and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'CITIZEN')
        )
        or (
          r.status in ('IN_PROGRESS', 'REVISION_REQUESTED')
          and public.is_authority_for(r.id)
        )
      )
  )
);

revoke all on function public.bootstrap_first_admin(uuid) from public, anon, authenticated, service_role;
revoke all on function public.assert_admin() from public, anon, authenticated, service_role;
revoke all on function public.record_initial_report_status() from public, anon, authenticated, service_role;
revoke all on function public.can_insert_report_media(uuid, text, text, uuid) from public, anon, authenticated, service_role;
revoke all on function public.prevent_profile_role_change() from public, anon, authenticated, service_role;
revoke all on function public.transition_report(uuid, public.report_status[], public.report_status, text) from public, anon, authenticated, service_role;
revoke all on function public.audit_event(text, text, uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.notify_user(uuid, text, text, text) from public, anon, authenticated, service_role;
revoke all on function public.updated_at() from public, anon, authenticated, service_role;
revoke all on function public.create_profile() from public, anon, authenticated, service_role;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_authority_for(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_authority_for(uuid) to authenticated;
grant execute on function public.can_insert_report_media(uuid, text, text, uuid) to authenticated;

revoke all on function public.admin_start_report_review(uuid) from public, anon, authenticated, service_role;
revoke all on function public.admin_verify_report(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.admin_reject_report(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.admin_assign_report(uuid, uuid, uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.authority_accept_assignment(uuid) from public, anon, authenticated, service_role;
revoke all on function public.authority_start_work(uuid) from public, anon, authenticated, service_role;
revoke all on function public.authority_submit_resolution(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.admin_approve_resolution(uuid) from public, anon, authenticated, service_role;
revoke all on function public.admin_request_revision(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.citizen_request_reopening(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.admin_approve_reopening(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.admin_reject_reopening(uuid, text) from public, anon, authenticated, service_role;

grant execute on function public.admin_start_report_review(uuid) to authenticated;
grant execute on function public.admin_verify_report(uuid, text) to authenticated;
grant execute on function public.admin_reject_report(uuid, text) to authenticated;
grant execute on function public.admin_assign_report(uuid, uuid, uuid, text) to authenticated;
grant execute on function public.authority_accept_assignment(uuid) to authenticated;
grant execute on function public.authority_start_work(uuid) to authenticated;
grant execute on function public.authority_submit_resolution(uuid, text) to authenticated;
grant execute on function public.admin_approve_resolution(uuid) to authenticated;
grant execute on function public.admin_request_revision(uuid, text) to authenticated;
grant execute on function public.citizen_request_reopening(uuid, text) to authenticated;
grant execute on function public.admin_approve_reopening(uuid, text) to authenticated;
grant execute on function public.admin_reject_reopening(uuid, text) to authenticated;

alter function public.create_profile() set search_path = pg_catalog, public;
alter function public.track_status() set search_path = pg_catalog, public;
alter function public.updated_at() set search_path = pg_catalog, public;
alter function public.audit_event(text, text, uuid, jsonb) set search_path = pg_catalog, public;
alter function public.notify_user(uuid, text, text, text) set search_path = pg_catalog, public;
alter function public.assert_admin() set search_path = pg_catalog, public;
alter function public.admin_verify_report(uuid, text) set search_path = pg_catalog, public;
alter function public.admin_reject_report(uuid, text) set search_path = pg_catalog, public;

revoke all on public.profiles, public.wards, public.departments, public.categories,
  public.reports, public.report_media, public.assignments, public.resolution_submissions,
  public.status_history, public.notifications, public.audit_logs
from public, anon, authenticated;
grant usage on schema public to authenticated;
revoke create on schema public from public, anon, authenticated;
grant select on public.profiles, public.wards, public.departments, public.categories,
  public.reports, public.report_media, public.assignments, public.resolution_submissions,
  public.status_history, public.notifications, public.audit_logs to authenticated;
grant insert on public.reports, public.report_media, public.departments to authenticated;
grant update (full_name, phone, role, department_id) on public.profiles to authenticated;
revoke update on public.notifications from public, anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

commit;

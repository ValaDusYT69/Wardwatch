begin;

alter table public.profiles
  add column if not exists is_active boolean not null default true;

create table if not exists public.authority_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  organization_name text not null,
  designation text not null,
  official_email text not null,
  contact_phone text not null,
  department_id uuid not null references public.departments(id),
  ward_id uuid not null references public.wards(id),
  jurisdiction_description text not null,
  justification text not null,
  status text not null default 'PENDING'
    check (status in ('PENDING','APPROVED','REJECTED','NEEDS_INFORMATION')),
  review_notes text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists authority_applications_one_pending_per_applicant
  on public.authority_applications(applicant_id)
  where status = 'PENDING';
create index if not exists authority_applications_department_idx
  on public.authority_applications(department_id, status);
create index if not exists authority_applications_applicant_created_idx
  on public.authority_applications(applicant_id, created_at desc);

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'SUPER_ADMIN'
      and is_active
  )
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('ADMIN', 'SUPER_ADMIN')
      and is_active
  )
$$;

create or replace function public.is_active_profile()
returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and is_active
  )
$$;

create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  bootstrap_target text;
  admin_target text;
  admin_operation text;
  application_id uuid;
begin
  if new.role is not distinct from old.role
     and new.department_id is not distinct from old.department_id
     and new.is_active is not distinct from old.is_active then
    return new;
  end if;

  if new.role is distinct from old.role
     or new.department_id is distinct from old.department_id then
    bootstrap_target := pg_catalog.current_setting('wardwatch.first_super_admin_bootstrap', true);
    if session_user = 'postgres'
       and bootstrap_target = new.id::text
       and old.role = 'ADMIN'
       and new.role = 'SUPER_ADMIN'
       and not exists (select 1 from public.profiles where role = 'SUPER_ADMIN')
       and exists (select 1 from auth.users u where u.id = new.id) then
      return new;
    end if;

    application_id := null;
    begin
      application_id := pg_catalog.current_setting('wardwatch.authority_application_id', true)::uuid;
    exception when others then
      application_id := null;
    end;
    if application_id is not null
       and public.is_admin()
       and old.role = 'CITIZEN'
       and new.role = 'AUTHORITY'
       and exists (
         select 1
         from public.authority_applications a
         where a.id = application_id
           and a.applicant_id = new.id
           and a.status = 'APPROVED'
           and a.reviewed_by = auth.uid()
           and a.department_id = new.department_id
       ) then
      return new;
    end if;

    admin_target := pg_catalog.current_setting('wardwatch.admin_target_id', true);
    admin_operation := pg_catalog.current_setting('wardwatch.admin_operation', true);
    if public.is_super_admin()
       and admin_target = new.id::text
       and admin_operation in ('APPOINT','REVOKE') then
      if admin_operation = 'APPOINT'
         and old.role = 'CITIZEN'
         and new.role = 'ADMIN'
         and new.department_id is not distinct from old.department_id then
        return new;
      end if;
      if admin_operation = 'REVOKE'
         and old.role = 'ADMIN'
         and new.role = 'CITIZEN'
         and new.department_id is not distinct from old.department_id then
        return new;
      end if;
    end if;

    raise exception 'Only an authorized database operation may change roles or departments'
      using errcode = '42501';
  end if;

  if new.is_active is distinct from old.is_active then
    if not public.is_super_admin()
       or pg_catalog.current_setting('wardwatch.account_status_target_id', true) <> new.id::text then
      raise exception 'Only Super Admin account management may change account status'
        using errcode = '42501';
    end if;
  end if;

  return new;
end
$$;

drop trigger if exists profiles_role_guard on public.profiles;
create trigger profiles_role_guard
before update on public.profiles
for each row execute function public.prevent_profile_role_change();

create or replace function public.bootstrap_first_super_admin(p_user_id uuid)
returns uuid
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
begin
  if session_user <> 'postgres' then
    raise exception 'Only the database owner can bootstrap the first Super Admin'
      using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20261128, 2);

  if exists (select 1 from public.profiles where role = 'SUPER_ADMIN') then
    raise exception 'A Super Admin already exists' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'Target must be an existing Supabase Auth user'
      using errcode = '22023';
  end if;

  select p.* into target
  from public.profiles p
  where p.id = p_user_id
    and p.role = 'ADMIN'
    and p.is_active
  for update;
  if not found then
    raise exception 'Target must be an existing active first ADMIN profile'
      using errcode = '22023';
  end if;

  perform pg_catalog.set_config('wardwatch.first_super_admin_bootstrap', p_user_id::text, true);
  update public.profiles
  set role = 'SUPER_ADMIN', updated_at = now()
  where id = p_user_id and role = 'ADMIN';
  if not found then
    raise exception 'Super Admin promotion failed' using errcode = '22023';
  end if;
  perform pg_catalog.set_config('wardwatch.first_super_admin_bootstrap', '', true);

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
  values (null, 'FIRST_SUPER_ADMIN_BOOTSTRAPPED', 'profile', p_user_id,
          jsonb_build_object('method', 'owner-only SQL Editor bootstrap'));
  perform public.notify_user(p_user_id, 'Platform administrator', 'Your account is now a Super Admin', '/super-admin/dashboard');
  return p_user_id;
end
$$;

create or replace function public.submit_authority_application(
  p_organization_name text,
  p_designation text,
  p_official_email text,
  p_contact_phone text,
  p_department_id uuid,
  p_ward_id uuid,
  p_jurisdiction_description text,
  p_justification text
)
returns public.authority_applications
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  applicant public.profiles;
  application public.authority_applications;
  reviewer public.profiles;
begin
  select * into applicant
  from public.profiles
  where id = auth.uid() and role = 'CITIZEN' and is_active
  for share;
  if not found then
    raise exception 'Only an active Citizen can submit an Authority application'
      using errcode = '42501';
  end if;
  if pg_catalog.length(pg_catalog.btrim(p_organization_name)) < 2
     or pg_catalog.length(pg_catalog.btrim(p_designation)) < 2
     or pg_catalog.length(pg_catalog.btrim(p_official_email)) < 5
     or pg_catalog.length(pg_catalog.btrim(p_justification)) < 20
     or pg_catalog.length(pg_catalog.btrim(p_jurisdiction_description)) < 10 then
    raise exception 'Required Authority application fields are invalid'
      using errcode = '22023';
  end if;
  if not exists (select 1 from public.departments where id = p_department_id)
     or not exists (select 1 from public.wards where id = p_ward_id) then
    raise exception 'Invalid department or ward' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.authority_applications
    where applicant_id = auth.uid() and status = 'PENDING'
  ) then
    raise exception 'A pending Authority application already exists'
      using errcode = '22023';
  end if;

  insert into public.authority_applications(
    applicant_id, organization_name, designation, official_email, contact_phone,
    department_id, ward_id, jurisdiction_description, justification
  ) values (
    auth.uid(), pg_catalog.btrim(p_organization_name), pg_catalog.btrim(p_designation),
    lower(pg_catalog.btrim(p_official_email)), pg_catalog.btrim(p_contact_phone),
    p_department_id, p_ward_id, pg_catalog.btrim(p_jurisdiction_description),
    pg_catalog.btrim(p_justification)
  ) returning * into application;

  perform public.audit_event('AUTHORITY_APPLICATION_SUBMITTED', 'authority_application', application.id,
    jsonb_build_object('department_id', p_department_id, 'ward_id', p_ward_id));
  for reviewer in
    select p.* from public.profiles p
    where p.role in ('ADMIN','SUPER_ADMIN') and p.is_active
  loop
    perform public.notify_user(reviewer.id, 'Authority application submitted',
      'A Citizen submitted a new Authority application.', '/admin/authority-applications');
  end loop;
  return application;
end
$$;

create or replace function public.resubmit_authority_application(
  p_application_id uuid,
  p_organization_name text,
  p_designation text,
  p_official_email text,
  p_contact_phone text,
  p_department_id uuid,
  p_ward_id uuid,
  p_jurisdiction_description text,
  p_justification text
)
returns public.authority_applications
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  application public.authority_applications;
begin
  select * into application
  from public.authority_applications
  where id = p_application_id and applicant_id = auth.uid()
  for update;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if application.status not in ('NEEDS_INFORMATION','REJECTED') then
    raise exception 'Only rejected or information-requested applications may be updated'
      using errcode = '22023';
  end if;
  update public.authority_applications
  set organization_name = pg_catalog.btrim(p_organization_name),
      designation = pg_catalog.btrim(p_designation),
      official_email = lower(pg_catalog.btrim(p_official_email)),
      contact_phone = pg_catalog.btrim(p_contact_phone),
      department_id = p_department_id,
      ward_id = p_ward_id,
      jurisdiction_description = pg_catalog.btrim(p_jurisdiction_description),
      justification = pg_catalog.btrim(p_justification),
      status = 'PENDING',
      review_notes = null,
      reviewed_by = null,
      reviewed_at = null,
      updated_at = now()
  where id = p_application_id
  returning * into application;
  perform public.audit_event('AUTHORITY_APPLICATION_RESUBMITTED', 'authority_application', application.id,
    jsonb_build_object('department_id', p_department_id, 'ward_id', p_ward_id));
  return application;
end
$$;

create or replace function public.review_authority_application(
  p_application_id uuid,
  p_decision text,
  p_review_notes text default null
)
returns public.authority_applications
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  application public.authority_applications;
  applicant public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Administrator required' using errcode = '42501';
  end if;
  if p_decision not in ('APPROVED','REJECTED','NEEDS_INFORMATION') then
    raise exception 'Invalid application decision' using errcode = '22023';
  end if;
  if p_decision in ('REJECTED','NEEDS_INFORMATION')
     and (p_review_notes is null or pg_catalog.length(pg_catalog.btrim(p_review_notes)) < 3) then
    raise exception 'A review reason is required' using errcode = '22023';
  end if;

  select * into application
  from public.authority_applications
  where id = p_application_id
  for update;
  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if application.status <> 'PENDING' then
    raise exception 'Application is no longer pending' using errcode = '22023';
  end if;
  if application.applicant_id = auth.uid() then
    raise exception 'An applicant cannot review their own application'
      using errcode = '42501';
  end if;

  select * into applicant
  from public.profiles
  where id = application.applicant_id and role = 'CITIZEN' and is_active
  for update;
  if not found then
    raise exception 'Applicant is not an active Citizen' using errcode = '22023';
  end if;

  if p_decision = 'APPROVED' then
    perform pg_catalog.set_config('wardwatch.authority_application_id', application.id::text, true);
    update public.authority_applications
    set status = 'APPROVED',
        review_notes = pg_catalog.nullif(pg_catalog.btrim(p_review_notes), ''),
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        updated_at = now()
    where id = p_application_id
    returning * into application;
    update public.profiles
    set role = 'AUTHORITY', department_id = application.department_id, updated_at = now()
    where id = application.applicant_id and role = 'CITIZEN';
    if not found then
      raise exception 'Authority promotion failed' using errcode = '22023';
    end if;
  else
    update public.authority_applications
    set status = p_decision,
        review_notes = pg_catalog.nullif(pg_catalog.btrim(p_review_notes), ''),
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        updated_at = now()
    where id = p_application_id
    returning * into application;
  end if;

  perform public.audit_event(
    'AUTHORITY_APPLICATION_' || p_decision,
    'authority_application',
    application.id,
    jsonb_build_object('applicant_id', application.applicant_id,
                       'department_id', application.department_id,
                       'review_notes', application.review_notes)
  );
  perform public.notify_user(
    application.applicant_id,
    'Authority application ' || lower(p_decision),
    coalesce(application.review_notes,
      case p_decision
        when 'APPROVED' then 'Your Authority application was approved.'
        when 'REJECTED' then 'Your Authority application was rejected.'
        else 'Additional information was requested.'
      end),
    '/citizen/authority-application'
  );
  return application;
end
$$;

create or replace function public.appoint_admin(p_user_id uuid)
returns public.profiles
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
begin
  if not public.is_super_admin() then
    raise exception 'Only Super Admin can appoint Admin accounts'
      using errcode = '42501';
  end if;
  select * into target
  from public.profiles
  where id = p_user_id and role = 'CITIZEN' and is_active
  for update;
  if not found then
    raise exception 'Target must be an existing active Citizen'
      using errcode = '22023';
  end if;
  perform pg_catalog.set_config('wardwatch.admin_target_id', p_user_id::text, true);
  perform pg_catalog.set_config('wardwatch.admin_operation', 'APPOINT', true);
  update public.profiles
  set role = 'ADMIN', department_id = null, updated_at = now()
  where id = p_user_id and role = 'CITIZEN';
  if not found then
    raise exception 'Admin appointment failed' using errcode = '22023';
  end if;
  perform public.audit_event('ADMIN_APPOINTED', 'profile', p_user_id,
    jsonb_build_object('appointed_by', auth.uid()));
  perform public.notify_user(p_user_id, 'Administrator role granted',
    'Your account has been granted the Administrator role.', '/admin/dashboard');
  select * into target from public.profiles where id = p_user_id;
  return target;
end
$$;

create or replace function public.revoke_admin(p_user_id uuid)
returns public.profiles
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
begin
  if not public.is_super_admin() then
    raise exception 'Only Super Admin can revoke Admin accounts'
      using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Super Admin cannot revoke the current Super Admin through Admin revocation'
      using errcode = '42501';
  end if;
  select * into target
  from public.profiles
  where id = p_user_id and role = 'ADMIN' and is_active
  for update;
  if not found then
    raise exception 'Target must be an active Admin' using errcode = '22023';
  end if;
  perform pg_catalog.set_config('wardwatch.admin_target_id', p_user_id::text, true);
  perform pg_catalog.set_config('wardwatch.admin_operation', 'REVOKE', true);
  update public.profiles
  set role = 'CITIZEN', department_id = null, updated_at = now()
  where id = p_user_id and role = 'ADMIN';
  if not found then
    raise exception 'Admin revocation failed' using errcode = '22023';
  end if;
  perform public.audit_event('ADMIN_REVOKED', 'profile', p_user_id,
    jsonb_build_object('revoked_by', auth.uid()));
  perform public.notify_user(p_user_id, 'Administrator role revoked',
    'Your Administrator role has been revoked.', '/citizen/dashboard');
  select * into target from public.profiles where id = p_user_id;
  return target;
end
$$;

create or replace function public.set_account_status(p_user_id uuid, p_is_active boolean)
returns public.profiles
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare
  target public.profiles;
begin
  if not public.is_super_admin() then
    raise exception 'Only Super Admin can change account status'
      using errcode = '42501';
  end if;
  select * into target
  from public.profiles
  where id = p_user_id
  for update;
  if not found then
    raise exception 'User not found' using errcode = 'P0002';
  end if;
  if target.role = 'SUPER_ADMIN' and not p_is_active then
    raise exception 'A Super Admin cannot be deactivated' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() and not p_is_active then
    raise exception 'Super Admin cannot deactivate its own account'
      using errcode = '42501';
  end if;
  perform pg_catalog.set_config('wardwatch.account_status_target_id', p_user_id::text, true);
  update public.profiles
  set is_active = p_is_active, updated_at = now()
  where id = p_user_id;
  perform public.audit_event(
    case p_is_active when true then 'ACCOUNT_REACTIVATED' else 'ACCOUNT_DEACTIVATED' end,
    'profile', p_user_id,
    jsonb_build_object('changed_by', auth.uid())
  );
  select * into target from public.profiles where id = p_user_id;
  return target;
end
$$;

alter table public.authority_applications enable row level security;

drop policy if exists authority_applications_own on public.authority_applications;
create policy authority_applications_own on public.authority_applications
for select to authenticated
using (applicant_id = auth.uid());

drop policy if exists authority_applications_insert on public.authority_applications;
create policy authority_applications_insert on public.authority_applications
for insert to authenticated
with check (applicant_id = auth.uid());

drop policy if exists authority_applications_admin_read on public.authority_applications;
create policy authority_applications_admin_read on public.authority_applications
for select to authenticated
using (public.is_admin());

drop policy if exists authority_applications_applicant_update on public.authority_applications;
create policy authority_applications_applicant_update on public.authority_applications
for update to authenticated
using (applicant_id = auth.uid() and status in ('NEEDS_INFORMATION','REJECTED'))
with check (applicant_id = auth.uid() and status = 'PENDING');

revoke all on public.authority_applications from public, anon, authenticated;
grant select, insert on public.authority_applications to authenticated;
grant update (organization_name, designation, official_email, contact_phone, department_id, ward_id,
              jurisdiction_description, justification, status, updated_at)
  on public.authority_applications to authenticated;

revoke all on function public.bootstrap_first_super_admin(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.submit_authority_application(text,text,text,text,uuid,uuid,text,text)
  from public, anon, service_role;
revoke all on function public.resubmit_authority_application(uuid,text,text,text,text,uuid,uuid,text,text)
  from public, anon, service_role;
revoke all on function public.review_authority_application(uuid,text,text)
  from public, anon, service_role;
revoke all on function public.appoint_admin(uuid)
  from public, anon, service_role;
revoke all on function public.revoke_admin(uuid)
  from public, anon, service_role;
revoke all on function public.set_account_status(uuid,boolean)
  from public, anon, service_role;

grant execute on function public.submit_authority_application(text,text,text,text,uuid,uuid,text,text)
  to authenticated;
grant execute on function public.resubmit_authority_application(uuid,text,text,text,text,uuid,uuid,text,text)
  to authenticated;
grant execute on function public.review_authority_application(uuid,text,text)
  to authenticated;
grant execute on function public.appoint_admin(uuid) to authenticated;
grant execute on function public.revoke_admin(uuid) to authenticated;
grant execute on function public.set_account_status(uuid,boolean) to authenticated;

grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_active_profile() to authenticated;

alter table public.profiles
  alter column is_active set default true;

revoke update on public.profiles from public, anon, authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

commit;

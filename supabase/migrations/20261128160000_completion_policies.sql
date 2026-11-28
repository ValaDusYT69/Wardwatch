-- Add reopening rejection and broaden media evidence metadata without changing existing RPC names.
alter table public.report_media drop constraint if exists report_media_kind_check;
alter table public.report_media add constraint report_media_kind_check check(kind in ('INITIAL','BEFORE','AFTER','RESOLUTION'));

create or replace function public.admin_reject_reopening(p_report_id uuid,p_remarks text)
returns public.reports language plpgsql security definer set search_path=public as $$
declare r public.reports;
begin
  if not public.is_admin() then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  r := public.transition_report(p_report_id,array['REOPEN_REQUESTED']::public.report_status[],'RESOLVED',p_remarks);
  perform public.audit_event('REOPEN_REJECTED','report',r.id,jsonb_build_object('remarks',p_remarks));
  perform public.notify_user(r.citizen_id,'Reopening request rejected',p_remarks,'/citizen/reports/'||r.id);
  return r;
end $$;

revoke all on function public.admin_reject_reopening(uuid,text) from public;
grant execute on function public.admin_reject_reopening(uuid,text) to authenticated;

-- Private report-media bucket remains private. This only authorizes related users to read objects and insert metadata.
create policy report_media_insert on public.report_media for insert with check(
  uploaded_by=auth.uid() and exists(select 1 from public.reports r where r.id=report_id and (r.citizen_id=auth.uid() or public.is_authority_for(r.id)))
);
create policy report_media_storage_related_read on storage.objects for select using(
  bucket_id='report-media' and exists(select 1 from public.report_media m join public.reports r on r.id=m.report_id where m.storage_path=name and (r.citizen_id=auth.uid() or public.is_admin() or public.is_authority_for(r.id)))
);

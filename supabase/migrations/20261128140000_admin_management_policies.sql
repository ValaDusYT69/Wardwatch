-- Enables the authenticated ADMIN management APIs without weakening row-level security.
create policy profiles_admin_manage on public.profiles for update using(public.is_admin()) with check(public.is_admin());
create policy departments_admin_manage on public.departments for all using(public.is_admin()) with check(public.is_admin());
create policy categories_admin_manage on public.categories for all using(public.is_admin()) with check(public.is_admin());
create policy wards_admin_manage on public.wards for all using(public.is_admin()) with check(public.is_admin());
revoke all on public.profiles, public.departments, public.categories, public.wards from anon;

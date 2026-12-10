create or replace function public.user_room_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select room_id from public.room_members where user_id = auth.uid()
$$;
revoke execute on function public.user_room_ids() from public, anon;
grant execute on function public.user_room_ids() to authenticated, service_role;

drop policy "Profiles readable by signed-in" on public.profiles;
create policy "Profiles readable by self, master or roommates" on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or (select public.has_role((select auth.uid()), 'master'))
  or id in (select rm.user_id from public.room_members rm where rm.room_id in (select public.user_room_ids()))
);
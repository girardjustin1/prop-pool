-- Prop Pool: "Delete account" from the profile screen.
--
-- Your picks stay on past cards (the group's record of who picked what), shown as "Former member": the profile
-- row is emptied of your name, handle, bio, photo and favourites, and you leave every group. Your sign-in
-- (Clerk) is deleted by the app right after. If you were a group's only organizer, the longest-standing
-- member becomes its organizer, so no group is left without one.

create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
declare me text := public.uid();
begin
  if me is null then raise exception 'Sign in first.'; end if;

  update public.pool_members m set role = 'organizer'
  from (
    select distinct on (o.pool_id) o.pool_id, o.person_id
    from public.pool_members o
    where o.person_id <> me
      and exists (select 1 from public.pool_members x where x.pool_id = o.pool_id and x.person_id = me and x.role = 'organizer')
      and not exists (select 1 from public.pool_members y where y.pool_id = o.pool_id and y.person_id <> me and y.role = 'organizer')
    order by o.pool_id, o.joined_at
  ) heir
  where m.pool_id = heir.pool_id and m.person_id = heir.person_id;

  delete from public.pool_members where person_id = me;
  delete from public.account_settings where person_id = me;
  update public.profiles
     set name = 'Former member', handle = 'former_' || substr(md5(me), 1, 8), color = '#8a94a6',
         bio = null, photo_url = null, favorite_sports = '{}', favorite_teams = '{}'
   where id = me;
end $$;

revoke execute on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

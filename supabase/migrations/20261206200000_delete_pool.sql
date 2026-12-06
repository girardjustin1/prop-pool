-- Prop Pool: delete a group (owner, 12-06).
--
-- An organizer can delete the whole group: its members, every card and every pick on them, and so the group's
-- record, for everyone. The app asks for the group's name typed out first. Leaving a group (remove_member on
-- yourself) was already possible in the database; the app now offers it too.

create or replace function public.delete_pool(p_pool uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.pools where id = p_pool) then raise exception 'No such group.'; end if;
  if not public.is_organizer(p_pool) then raise exception 'Only an organizer can delete the group.'; end if;
  -- Members, cards, picks and cached FanDuel links go with it (on delete cascade).
  delete from public.pools where id = p_pool;
end $$;

revoke execute on function public.delete_pool(uuid) from public, anon;
grant execute on function public.delete_pool(uuid) to authenticated;

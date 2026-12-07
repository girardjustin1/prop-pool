-- Prop Pool: rename a group (owner, 12-06). Organizers only; 2 to 32 letters, like the name a group starts with.
-- Groups join the live feed so a new name reaches every open phone at once.

create or replace function public.rename_pool(p_pool uuid, p_name text) returns public.pools
language plpgsql security definer set search_path = '' as $$
declare
  clean text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  p     public.pools;
begin
  if not exists (select 1 from public.pools where id = p_pool) then raise exception 'No such group.'; end if;
  if not public.is_organizer(p_pool) then raise exception 'Only an organizer can rename the group.'; end if;
  if char_length(clean) not between 2 and 32 then raise exception 'Give the group a name (2 to 32 letters).'; end if;
  update public.pools set name = clean where id = p_pool returning * into p;
  return p;
end $$;

revoke execute on function public.rename_pool(uuid, text) from public, anon;
grant execute on function public.rename_pool(uuid, text) to authenticated;

alter publication supabase_realtime add table public.pools;

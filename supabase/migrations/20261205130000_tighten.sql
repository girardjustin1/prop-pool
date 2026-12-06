-- Prop Pool: tighten access after the first security check (2026-12-05).
--
-- 1. Invite codes become six random characters (no 0/O/1/I/L), not the group's name plus two digits,
--    so nobody can guess their way into a group.
-- 2. Supabase had given every table full access to signed-out visitors and signed-in users. Row level
--    security already blocked those writes; this removes the access itself, leaving only what the app uses:
--    signed-in people read through the policies, write their own profile and settings, and change
--    groups, cards and picks only through the checked functions.
-- 3. Tables and functions added later start with no access, so each one is opened on purpose.

create or replace function public.create_pool(p_name text, p_rules jsonb) returns public.pools
language plpgsql security definer set search_path = '' as $$
declare
  me text := public.uid();
  new_pool public.pools;
  new_code text;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  loop
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', (floor(random() * 31) + 1)::int, 1), '')
      into new_code from generate_series(1, 6);
    exit when not exists (select 1 from public.pools where code = new_code);
  end loop;
  insert into public.pools (name, code, rules, created_by) values (p_name, new_code, p_rules, me) returning * into new_pool;
  insert into public.pool_members (pool_id, person_id, role) values (new_pool.id, me, 'organizer');
  return new_pool;
end $$;

revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate, references, trigger on public.pools, public.pool_members, public.cards, public.legs from authenticated;
revoke delete, truncate, references, trigger on public.profiles from authenticated;
revoke truncate, references, trigger on public.account_settings from authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

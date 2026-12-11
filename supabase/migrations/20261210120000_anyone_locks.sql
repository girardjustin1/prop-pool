-- Prop Pool: let anyone in a group lock its cards (owner, 12-10).
--
-- A group rule, `anyoneLocks` in pools.rules: when true, any member can lock a card, not just organizers.
-- Unset or false keeps today's rule (organizers only). Everything else about locking stays: two legs or more,
-- and a locked card can't change.

create or replace function public.lock_card(p_card uuid) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  select * into c from public.cards where id = p_card for update;
  if c.id is null then raise exception 'No such card.'; end if;
  if not (public.is_organizer(c.pool_id)
          or (public.is_member(c.pool_id) and coalesce((select (rules->>'anyoneLocks')::boolean from public.pools where id = c.pool_id), false))) then
    raise exception 'Only an organizer can lock the card.';
  end if;
  if c.status in ('published', 'settled') then raise exception 'Already locked.'; end if;
  if (select count(*) from public.legs where card_id = p_card) < 2 then raise exception 'A parlay needs at least two legs.'; end if;
  update public.cards set status = 'published', published_at = now(), published_by = public.uid() where id = p_card returning * into c;
  return c;
end $$;

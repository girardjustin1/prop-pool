-- Prop Pool: a group can keep starting cards to organizers (owner, 12-10).
--
-- A group rule, `organizersStartCards` in pools.rules: when true, only organizers can start a new card; members
-- still pick on every card. Unset or false keeps today's rule (anyone in the group). The day's first card
-- ("Today's card", made by card_for) is unaffected.

create or replace function public.create_card(p_pool uuid, p_name text, p_rules jsonb, p_date date) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare
  c     public.cards;
  clean text := btrim(coalesce(p_name, ''));
  today date := (now() at time zone 'America/New_York')::date;
  kept  jsonb;
begin
  if not public.is_member(p_pool) then raise exception 'You are not in this group.'; end if;
  if not public.is_organizer(p_pool)
     and coalesce((select (rules->>'organizersStartCards')::boolean from public.pools where id = p_pool), false) then
    raise exception 'Only an organizer can start a card in this group.';
  end if;
  if char_length(clean) not between 1 and 24 then raise exception 'Give the card a name (up to 24 letters).'; end if;
  if p_date not between today - 1 and today + 1 then raise exception 'Cards are for today.'; end if;
  if (select count(*) from public.cards where pool_id = p_pool and date = p_date) >= 8 then raise exception 'That''s the most cards for one day (8).'; end if;
  if lower(clean) in ('today''s card', 'today’s card')
     or exists (select 1 from public.cards where pool_id = p_pool and date = p_date and lower(btrim(name)) = lower(clean)) then
    raise exception 'There''s already a card called that today.';
  end if;

  -- Only the rules a card may change, with sane values.
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into kept from jsonb_each(coalesce(p_rules, '{}'::jsonb))
   where key in ('legsPerMember', 'maxLegs', 'lock', 'sports', 'marketTypes', 'minPrice', 'maxPrice', 'oneLegPerGame');
  if kept ? 'legsPerMember' and (kept->>'legsPerMember')::int not between 1 and 5 then raise exception 'Legs per person: 1 to 5.'; end if;
  if kept ? 'maxLegs' and (kept->>'maxLegs')::int not between 2 and 20 then raise exception 'Legs on a card: 2 to 20.'; end if;
  if kept ? 'sports' and (jsonb_typeof(kept->'sports') <> 'array' or jsonb_array_length(kept->'sports') = 0) then raise exception 'Pick at least one sport.'; end if;
  if kept ? 'marketTypes' and (jsonb_typeof(kept->'marketTypes') <> 'array' or jsonb_array_length(kept->'marketTypes') = 0) then raise exception 'Pick at least one market.'; end if;

  insert into public.cards (pool_id, date, name, rules, created_by)
  values (p_pool, p_date, clean, nullif(kept, '{}'::jsonb), public.uid())
  returning * into c;
  return c;
exception when unique_violation then
  raise exception 'There''s already a card called that today.';
end $$;

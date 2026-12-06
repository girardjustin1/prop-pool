-- Prop Pool: more than one card a day (owner, 12-06).
--
-- A group's day starts with one card, as before (card_for makes it, unnamed: "Today's card"). Anyone in the group
-- can start more (create_card), each with a name ("Late games") and, if they want, its own rules: only what it
-- changes from the group's ("NBA only", "+200 or longer"). Each card has its own picks and its own lock
-- (organizers still lock), and every card counts on the record. Names don't repeat in a group's day.

alter table public.cards drop constraint cards_pool_id_date_key;
alter table public.cards
  add column name       text check (name is null or char_length(btrim(name)) between 1 and 24),
  add column rules      jsonb check (rules is null or jsonb_typeof(rules) = 'object'),
  add column created_by text references public.profiles (id) on delete set null;
-- One unnamed card a day (the day's first), and no two cards with the same name.
create unique index cards_one_name_a_day on public.cards (pool_id, date, (coalesce(lower(btrim(name)), '')));

-- The day's first card, made on first use.
create or replace function public.card_for(p_pool uuid, p_date date) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  if not public.is_member(p_pool) then raise exception 'You are not in this group.'; end if;
  insert into public.cards (pool_id, date) values (p_pool, p_date) on conflict do nothing;
  select * into c from public.cards where pool_id = p_pool and date = p_date and name is null;
  return c;
end $$;

-- Start another card for the day. p_rules: what it changes from the group's rules (or null: the group's).
create or replace function public.create_card(p_pool uuid, p_name text, p_rules jsonb, p_date date) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare
  c     public.cards;
  clean text := btrim(coalesce(p_name, ''));
  today date := (now() at time zone 'America/New_York')::date;
  kept  jsonb;
begin
  if not public.is_member(p_pool) then raise exception 'You are not in this group.'; end if;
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

-- Add your pick: the same checks as before, with the card's own rules applied.
create or replace function public.add_leg(p_card uuid, p_pick jsonb, p_note text default null) returns public.legs
language plpgsql security definer set search_path = '' as $$
declare
  me    text := public.uid();
  c     public.cards;
  r     jsonb;
  mine  int;
  total int;
  price int  := (p_pick->>'price')::int;
  leg   public.legs;
begin
  select * into c from public.cards where id = p_card for update;
  if c.id is null then raise exception 'No such card.'; end if;
  if not public.is_member(c.pool_id) then raise exception 'You are not in this group.'; end if;
  if c.status <> 'open' then raise exception 'The card was locked before your pick went in.'; end if;
  -- The group's rules with the card's own changes on top ("NBA only").
  select p.rules || coalesce(c.rules, '{}'::jsonb) into r from public.pools p where p.id = c.pool_id;

  if r->'lock'->>'kind' = 'time' and now() >= (r->'lock'->>'at')::timestamptz then raise exception 'Picks are closed for today.'; end if;
  if r->'lock'->>'kind' = 'firstGame' and now() >= (select min((l.pick->>'startsAt')::timestamptz) from public.legs l where l.card_id = p_card) then
    raise exception 'Picks are closed for today.';
  end if;

  select count(*) into total from public.legs where card_id = p_card;
  select count(*) into mine  from public.legs where card_id = p_card and person_id = me;
  if total >= (r->>'maxLegs')::int then raise exception 'The card is full (% legs).', r->>'maxLegs'; end if;
  if mine >= (r->>'legsPerMember')::int then raise exception 'You already added your leg.'; end if;
  if now() >= (p_pick->>'startsAt')::timestamptz then raise exception 'That game has started.'; end if;
  if not (r->'sports') ? (p_pick->>'sport') then raise exception 'That sport isn''t allowed on this card.'; end if;
  if not (r->'marketTypes') ? (p_pick->>'marketType') then raise exception 'That market isn''t allowed on this card.'; end if;
  if jsonb_typeof(r->'minPrice') = 'number' and price < (r->>'minPrice')::int then raise exception 'Too short for this card.'; end if;
  if jsonb_typeof(r->'maxPrice') = 'number' and price > (r->>'maxPrice')::int then raise exception 'Too long for this card.'; end if;
  if exists (select 1 from public.legs where card_id = p_card and pick->>'selectionId' = p_pick->>'selectionId') then
    raise exception 'That bet is already on the card.';
  end if;
  if (r->>'oneLegPerGame')::boolean and exists (select 1 from public.legs where card_id = p_card and pick->>'gameId' = p_pick->>'gameId') then
    raise exception 'That game already has a leg on the card.';
  end if;
  if p_pick->>'marketType' <> 'player_prop' and exists (
    select 1 from public.legs where card_id = p_card and pick->>'gameId' = p_pick->>'gameId' and pick->>'marketName' = p_pick->>'marketName'
  ) then
    raise exception 'The other side of that market is on the card.';
  end if;

  insert into public.legs (card_id, person_id, pick, note) values (p_card, me, p_pick, p_note) returning * into leg;
  return leg;
end $$;

revoke execute on function public.create_card(uuid, text, jsonb, date) from public, anon;
grant execute on function public.create_card(uuid, text, jsonb, date) to authenticated;

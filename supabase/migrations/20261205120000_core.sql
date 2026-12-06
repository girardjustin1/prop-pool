-- Prop Pool: the core tables, who can see what, and the actions that change a card.
--
-- Sign-in is Clerk (phone + texted code). Supabase trusts Clerk's session token (third-party auth), so
-- auth.jwt()->>'sub' is the Clerk user id ("user_..."). Phone numbers stay in Clerk: none are stored here.
--
-- Reading is plain SELECT under row level security: you see your own profile, the people in your groups,
-- and your groups' cards and legs. Every change to a group, a card or a leg goes through a function below,
-- so the organizer's rules are checked by the database, not only by the app, and a lock always beats a
-- late pick (the card row is locked while a pick is checked).
--
-- No money anywhere: a card records who picked what. Betting it is up to each person, outside the app.

-- ── helpers ─────────────────────────────────────────────────────────────────────────────────────────

create or replace function public.uid() returns text
language sql stable set search_path = '' as $$
  select nullif(auth.jwt()->>'sub', '')
$$;

-- ── tables ──────────────────────────────────────────────────────────────────────────────────────────

-- What your groups see about you.
create table public.profiles (
  id              text primary key default public.uid(),
  name            text not null check (char_length(name) between 1 and 40),
  handle          text not null check (handle ~ '^[a-z0-9_]{3,20}$'),
  color           text not null default '#1493ff',
  photo_url       text,
  bio             text check (char_length(bio) <= 120),
  favorite_sports text[] not null default '{}',
  favorite_teams  text[] not null default '{}',
  created_at      timestamptz not null default now()
);
create unique index profiles_handle_key on public.profiles (lower(handle));

-- Only you see these.
create table public.account_settings (
  person_id  text primary key references public.profiles (id) on delete cascade default public.uid(),
  notify     jsonb not null default '{"picks": true, "lock": true, "results": true, "nudges": true}',
  updated_at timestamptz not null default now()
);

-- A group ("pool"). rules: the organizer's settings, same shape as the app's Rules.
create table public.pools (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 40),
  code       text not null unique check (code ~ '^[A-Z0-9]{4,10}$'),
  rules      jsonb not null,
  created_by text not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.pool_members (
  pool_id   uuid not null references public.pools (id) on delete cascade,
  person_id text not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('organizer', 'member')),
  joined_at timestamptz not null default now(),
  primary key (pool_id, person_id)
);
create index pool_members_person_idx on public.pool_members (person_id);

-- One card a group a day. status: open → published (shown as "Locked") → settled.
create table public.cards (
  id           uuid primary key default gen_random_uuid(),
  pool_id      uuid not null references public.pools (id) on delete cascade,
  date         date not null,
  status       text not null default 'open' check (status in ('open', 'locked', 'published', 'settled')),
  published_at timestamptz,
  published_by text references public.profiles (id),
  created_at   timestamptz not null default now(),
  unique (pool_id, date)
);

-- A pick on a card. pick: the app's Pick (selection, game, market, FanDuel price when added).
create table public.legs (
  id         uuid primary key default gen_random_uuid(),
  card_id    uuid not null references public.cards (id) on delete cascade,
  person_id  text not null references public.profiles (id) on delete cascade,
  pick       jsonb not null,
  note       text check (char_length(note) <= 140),
  added_at   timestamptz not null default now(),
  result     text not null default 'pending' check (result in ('pending', 'won', 'lost', 'push'))
);
create index legs_card_idx on public.legs (card_id);
create unique index legs_one_selection on public.legs (card_id, (pick->>'selectionId'));

-- ── membership checks (security definer so policies don't recurse) ─────────────────────────────────

create or replace function public.is_member(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pool_members m where m.pool_id = p and m.person_id = public.uid())
$$;

create or replace function public.is_organizer(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pool_members m where m.pool_id = p and m.person_id = public.uid() and m.role = 'organizer')
$$;

create or replace function public.shares_pool(other text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pool_members a join public.pool_members b on a.pool_id = b.pool_id
    where a.person_id = public.uid() and b.person_id = other
  )
$$;

-- ── row level security ──────────────────────────────────────────────────────────────────────────────

alter table public.profiles         enable row level security;
alter table public.account_settings enable row level security;
alter table public.pools            enable row level security;
alter table public.pool_members     enable row level security;
alter table public.cards            enable row level security;
alter table public.legs             enable row level security;

create policy "see yourself and your groups' people" on public.profiles
  for select to authenticated using (id = public.uid() or public.shares_pool(id));
create policy "create your own profile" on public.profiles
  for insert to authenticated with check (id = public.uid());
create policy "edit your own profile" on public.profiles
  for update to authenticated using (id = public.uid()) with check (id = public.uid());

create policy "your own settings" on public.account_settings
  for all to authenticated using (person_id = public.uid()) with check (person_id = public.uid());

create policy "see your groups" on public.pools
  for select to authenticated using (public.is_member(id));

create policy "see your groups' members" on public.pool_members
  for select to authenticated using (public.is_member(pool_id));

create policy "see your groups' cards" on public.cards
  for select to authenticated using (public.is_member(pool_id));

create policy "see your groups' legs" on public.legs
  for select to authenticated using (
    exists (select 1 from public.cards c where c.id = card_id and public.is_member(c.pool_id))
  );

-- Grants: "grant API access to new tables automatically" is off, so each is given here.
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.account_settings to authenticated;
grant select on public.pools, public.pool_members, public.cards, public.legs to authenticated;

-- ── actions ─────────────────────────────────────────────────────────────────────────────────────────

-- A new group; you are its organizer. Returns the group.
create or replace function public.create_pool(p_name text, p_rules jsonb) returns public.pools
language plpgsql security definer set search_path = '' as $$
declare
  me text := public.uid();
  new_pool public.pools;
  new_code text;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  loop
    new_code := upper(substr(regexp_replace(p_name, '[^A-Za-z]', '', 'g') || 'POOL', 1, 4))
                || (floor(random() * 90) + 10)::int::text;
    exit when not exists (select 1 from public.pools where code = new_code);
  end loop;
  insert into public.pools (name, code, rules, created_by) values (p_name, new_code, p_rules, me) returning * into new_pool;
  insert into public.pool_members (pool_id, person_id, role) values (new_pool.id, me, 'organizer');
  return new_pool;
end $$;

-- What an invite link shows before you join (or even sign up): name, size, rules. Nothing about people.
create or replace function public.pool_preview(p_code text)
returns table (name text, code text, members int, rules jsonb)
language sql stable security definer set search_path = '' as $$
  select p.name, p.code, (select count(*)::int from public.pool_members m where m.pool_id = p.id), p.rules
  from public.pools p where p.code = upper(p_code)
$$;

-- Join with a code. Cards before today don't count for or against you (joined_at).
create or replace function public.join_pool(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me text := public.uid();
  pid uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select id into pid from public.pools where code = upper(p_code);
  if pid is null then raise exception 'No group has that code.'; end if;
  insert into public.pool_members (pool_id, person_id) values (pid, me) on conflict do nothing;
  return pid;
end $$;

-- Organizer: change the rules.
create or replace function public.save_rules(p_pool uuid, p_rules jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_organizer(p_pool) then raise exception 'Only an organizer can change the rules.'; end if;
  update public.pools set rules = p_rules where id = p_pool;
end $$;

-- Organizer: make someone an organizer or a member. Leave the last organizer in place.
create or replace function public.set_role(p_pool uuid, p_person text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_organizer(p_pool) then raise exception 'Only an organizer can change roles.'; end if;
  if p_role not in ('organizer', 'member') then raise exception 'Unknown role.'; end if;
  if p_role = 'member' and (select count(*) from public.pool_members where pool_id = p_pool and role = 'organizer') <= 1
     and exists (select 1 from public.pool_members where pool_id = p_pool and person_id = p_person and role = 'organizer') then
    raise exception 'A group needs at least one organizer.';
  end if;
  update public.pool_members set role = p_role where pool_id = p_pool and person_id = p_person;
end $$;

-- Organizer removes someone, or you leave. Their past legs stay on past cards.
create or replace function public.remove_member(p_pool uuid, p_person text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_person <> public.uid() and not public.is_organizer(p_pool) then raise exception 'Only an organizer can remove someone.'; end if;
  if exists (select 1 from public.pool_members where pool_id = p_pool and person_id = p_person and role = 'organizer')
     and (select count(*) from public.pool_members where pool_id = p_pool and role = 'organizer') <= 1
     and (select count(*) from public.pool_members where pool_id = p_pool) > 1 then
    raise exception 'Make someone else an organizer first.';
  end if;
  delete from public.pool_members where pool_id = p_pool and person_id = p_person;
end $$;

-- Today's card for a group, made on first use. p_date: the group's day ("2026-12-06").
create or replace function public.card_for(p_pool uuid, p_date date) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  if not public.is_member(p_pool) then raise exception 'You are not in this group.'; end if;
  insert into public.cards (pool_id, date) values (p_pool, p_date) on conflict (pool_id, date) do nothing;
  select * into c from public.cards where pool_id = p_pool and date = p_date;
  return c;
end $$;

-- Add your pick. The same rules as the app's canAdd, checked with the card row locked, so a pick that
-- arrives after the organizer locked the card is refused.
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
  select rules into r from public.pools where id = c.pool_id;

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

-- Take your own pick back while the card is open.
create or replace function public.remove_leg(p_leg uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  select cards.* into c from public.cards join public.legs on legs.card_id = cards.id where legs.id = p_leg for update of cards;
  if c.id is null then raise exception 'No such pick.'; end if;
  if c.status <> 'open' then raise exception 'The card is locked.'; end if;
  delete from public.legs where id = p_leg and person_id = public.uid();
end $$;

-- Organizer locks the card: its legs are final. Needs at least two legs.
create or replace function public.lock_card(p_card uuid) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  select * into c from public.cards where id = p_card for update;
  if c.id is null then raise exception 'No such card.'; end if;
  if not public.is_organizer(c.pool_id) then raise exception 'Only an organizer can lock the card.'; end if;
  if c.status in ('published', 'settled') then raise exception 'Already locked.'; end if;
  if (select count(*) from public.legs where card_id = p_card) < 2 then raise exception 'A parlay needs at least two legs.'; end if;
  update public.cards set status = 'published', published_at = now(), published_by = public.uid() where id = p_card returning * into c;
  return c;
end $$;

-- Functions are callable only by who should call them.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.uid(), public.is_member(uuid), public.is_organizer(uuid), public.shares_pool(text),
  public.create_pool(text, jsonb), public.join_pool(text), public.save_rules(uuid, jsonb),
  public.set_role(uuid, text, text), public.remove_member(uuid, text), public.card_for(uuid, date),
  public.add_leg(uuid, jsonb, text), public.remove_leg(uuid), public.lock_card(uuid),
  public.pool_preview(text)
to authenticated;
grant execute on function public.pool_preview(text) to anon;

-- ── live updates ────────────────────────────────────────────────────────────────────────────────────
-- Picks, locks and joins reach every open phone at once; each phone only hears about rows it may see.
alter publication supabase_realtime add table public.cards, public.legs, public.pool_members;

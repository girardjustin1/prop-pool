-- Prop Pool: running a card's crew (owner, 12-06).
--
-- * Take someone off a card: they sit this one out. They aren't waited on, it isn't a missed card on their record,
--   and any pick of theirs on it comes off. Organizers can take anyone off; anyone can sit out themselves. Adding a
--   pick puts you back on.
-- * Delete a card that hasn't been locked: organizers, or whoever started it. Its picks go with it. A locked card
--   stays on the record.
-- * Organizers can take a friend's pick off an open card (the app offered it, the database only let you remove your own).
-- * The day's first card is made only when the day has no card at all, so a deleted first card stays deleted.

alter table public.cards add column sitting_out text[] not null default '{}';

create or replace function public.card_for(p_pool uuid, p_date date) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  if not public.is_member(p_pool) then raise exception 'You are not in this group.'; end if;
  if not exists (select 1 from public.cards where pool_id = p_pool and date = p_date) then
    insert into public.cards (pool_id, date) values (p_pool, p_date) on conflict do nothing;
  end if;
  select * into c from public.cards where pool_id = p_pool and date = p_date order by (name is not null), created_at limit 1;
  return c;
end $$;

-- Take someone off a card (p_out true) or put them back (false).
create or replace function public.set_out(p_card uuid, p_person text, p_out boolean) returns public.cards
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  select * into c from public.cards where id = p_card for update;
  if c.id is null then raise exception 'No such card.'; end if;
  if not public.is_member(c.pool_id) then raise exception 'You are not in this group.'; end if;
  if c.status <> 'open' then raise exception 'The card is locked.'; end if;
  if p_person <> public.uid() and not public.is_organizer(c.pool_id) then raise exception 'Only an organizer can take someone else off a card.'; end if;
  if not exists (select 1 from public.pool_members where pool_id = c.pool_id and person_id = p_person) then raise exception 'They aren''t in this group.'; end if;
  if p_out then
    delete from public.legs where card_id = p_card and person_id = p_person;
    update public.cards set sitting_out = array(select distinct x from unnest(sitting_out || array[p_person]) x) where id = p_card returning * into c;
  else
    update public.cards set sitting_out = array_remove(sitting_out, p_person) where id = p_card returning * into c;
  end if;
  return c;
end $$;

-- Adding a pick puts you back on the card.
create or replace function public.back_on_card() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.cards set sitting_out = array_remove(sitting_out, new.person_id) where id = new.card_id and new.person_id = any(sitting_out);
  return new;
end $$;
create trigger legs_back_on_card after insert on public.legs for each row execute function public.back_on_card();

-- Delete a card nobody has locked.
create or replace function public.delete_card(p_card uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  select * into c from public.cards where id = p_card for update;
  if c.id is null then raise exception 'No such card.'; end if;
  if not public.is_member(c.pool_id) then raise exception 'You are not in this group.'; end if;
  if c.status <> 'open' then raise exception 'A locked card stays on the record.'; end if;
  if not public.is_organizer(c.pool_id) and c.created_by is distinct from public.uid() then
    raise exception 'Only an organizer or whoever started the card can delete it.';
  end if;
  delete from public.cards where id = p_card;
end $$;

-- Take a pick back while the card is open: your own, or anyone's if you're an organizer.
create or replace function public.remove_leg(p_leg uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  select cards.* into c from public.cards join public.legs on legs.card_id = cards.id where legs.id = p_leg for update of cards;
  if c.id is null then raise exception 'No such pick.'; end if;
  if c.status <> 'open' then raise exception 'The card is locked.'; end if;
  delete from public.legs where id = p_leg and (person_id = public.uid() or public.is_organizer(c.pool_id));
  if not found then raise exception 'Only an organizer can remove someone else''s pick.'; end if;
end $$;

revoke execute on function public.set_out(uuid, text, boolean), public.delete_card(uuid), public.back_on_card() from public, anon;
grant execute on function public.set_out(uuid, text, boolean), public.delete_card(uuid) to authenticated;

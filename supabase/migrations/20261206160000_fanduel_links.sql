-- Prop Pool: one tap to FanDuel's betslip with every leg of a card.
--
-- The `fanduel-link` Edge Function finds FanDuel's betslip ids for a card's legs at The Odds API and returns one
-- link. fanduel_links keeps the last answer per card (reused for 10 minutes while the legs are the same), and
-- odds_usage counts The Odds API credits per New York day, so Prop Pool stays under its share of the plan.
-- Only the Edge Function (service role) reads or writes these.

create table public.fanduel_links (
  card_id  uuid primary key references public.cards (id) on delete cascade,
  legs_key text not null,                          -- the legs it was made for (ids, sorted)
  result   jsonb not null,                         -- the app's SlipResult
  made_at  timestamptz not null default now()
);

create table public.odds_usage (
  day     date primary key,                        -- New York day
  credits bigint not null default 0,               -- The Odds API's x-requests-last, summed
  calls   int not null default 0
);

alter table public.fanduel_links enable row level security;
alter table public.odds_usage enable row level security;
revoke all on public.fanduel_links, public.odds_usage from anon, authenticated;
grant all on public.fanduel_links, public.odds_usage to service_role;

create or replace function public.add_odds_usage(p_credits bigint) returns bigint
language sql security definer set search_path = '' as $$
  insert into public.odds_usage as u (day, credits, calls)
  values ((now() at time zone 'America/New_York')::date, greatest(p_credits, 0), 1)
  on conflict (day) do update set credits = u.credits + excluded.credits, calls = u.calls + 1
  returning credits
$$;

revoke execute on function public.add_odds_usage(bigint) from public, anon, authenticated;
grant execute on function public.add_odds_usage(bigint) to service_role;

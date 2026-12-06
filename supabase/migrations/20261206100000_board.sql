-- Prop Pool: FanDuel's board from TheRundown, cached here so every phone reads one copy.
--
-- The `board` Edge Function (supabase/functions/board) refreshes it while people are using the app: main lines every
-- minute, every line (alternate ladders included) every 15 minutes, NFL / NBA / NHL only. TheRundown bills one point
-- per price on a plan the owner shares with other projects, so Prop Pool stops refreshing for the day at a cap
-- (1,000,000 points, counted in New York days) and the app keeps showing the last prices.
--
-- Signed-in people read the board. Only the Edge Function (service role) writes it or the usage counter.

create table public.board (
  sport       text not null check (sport in ('NFL', 'NBA', 'NHL')),
  date        date not null,                       -- the day in New York
  games       jsonb not null default '[]',          -- what the app shows: the full read with the latest main prices
  full_games  jsonb not null default '[]',          -- the last full read (alternates), merged under each main read
  main_at     timestamptz,                          -- when the main lines were last read
  full_at     timestamptz,
  main_claim  timestamptz,                          -- a refresh in progress (or done) since then: one caller at a time
  full_claim  timestamptz,
  primary key (sport, date)
);

create table public.rundown_usage (
  day     date primary key,                         -- New York day
  points  bigint not null default 0,                -- TheRundown's x-datapoints, summed
  calls   int not null default 0
);

alter table public.board enable row level security;
alter table public.rundown_usage enable row level security;

create policy "signed-in people read the board" on public.board for select to authenticated using (true);
grant select (sport, date, games, main_at, full_at) on public.board to authenticated;
grant all on public.board, public.rundown_usage to service_role;

-- Claim a refresh: true for exactly one caller once the last one is older than `p_every`, and only under the cap.
create or replace function public.claim_board(p_sport text, p_date date, p_kind text, p_every interval, p_cap bigint)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare got boolean;
begin
  if coalesce((select points from public.rundown_usage where day = (now() at time zone 'America/New_York')::date), 0) >= p_cap then
    return false;
  end if;
  insert into public.board (sport, date) values (p_sport, p_date) on conflict do nothing;
  if p_kind = 'main' then
    update public.board set main_claim = now()
     where sport = p_sport and date = p_date and (main_claim is null or main_claim < now() - p_every)
    returning true into got;
  else
    update public.board set full_claim = now()
     where sport = p_sport and date = p_date and (full_claim is null or full_claim < now() - p_every)
    returning true into got;
  end if;
  return coalesce(got, false);
end $$;

-- Count what a TheRundown call cost.
create or replace function public.add_rundown_usage(p_points bigint) returns bigint
language sql security definer set search_path = '' as $$
  insert into public.rundown_usage as u (day, points, calls)
  values ((now() at time zone 'America/New_York')::date, greatest(p_points, 0), 1)
  on conflict (day) do update set points = u.points + excluded.points, calls = u.calls + 1
  returning points
$$;

revoke execute on function public.claim_board(text, date, text, interval, bigint) from public, anon, authenticated;
revoke execute on function public.add_rundown_usage(bigint) from public, anon, authenticated;
grant execute on function public.claim_board(text, date, text, interval, bigint) to service_role;
grant execute on function public.add_rundown_usage(bigint) to service_role;

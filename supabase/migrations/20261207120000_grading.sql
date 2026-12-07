-- Prop Pool: grade picks (owner, 12-07). Picks were saved as pending and nothing ever settled them.
--
-- The `grade` Edge Function (supabase/functions/grade) marks each pending pick won, lost or push from ESPN's public
-- scores and box scores once ESPN calls the game final, with a short note for the card ("Final 117–110", "35 points",
-- "didn't play: no action"). A locked card whose picks are all graded becomes settled. The app calls the function
-- every few minutes while it's open; a run is claimed here so many phones calling at once make one run.
--
-- Only the Edge Function (service role) writes results or claims a run.

alter table public.legs add column graded_at timestamptz, add column grade_note text;

create table public.grade_runs (
  id          int primary key check (id = 1),
  claimed_at  timestamptz not null default 'epoch'
);
insert into public.grade_runs (id) values (1);
alter table public.grade_runs enable row level security;
revoke all on public.grade_runs from anon, authenticated;

-- The board's teams for the games picks are on (the grader matches them to ESPN's games by name).
create or replace function public.board_teams(p_ids text[])
returns table (id text, sport text, starts_at text, away jsonb, home jsonb)
language sql stable security definer set search_path = '' as $$
  select distinct on (g->>'id') g->>'id', b.sport, g->>'startsAt', g->'away', g->'home'
  from public.board b, jsonb_array_elements(b.games) g
  where g->>'id' = any (p_ids)
  order by g->>'id', b.date desc
$$;
revoke execute on function public.board_teams(text[]) from public, anon, authenticated;
grant execute on function public.board_teams(text[]) to service_role;
grant select, update on public.grade_runs to service_role;

/**
 * `board`: today's FanDuel board for NFL, NBA and NHL, from TheRundown, cached in the `board` table.
 *
 * The app calls this every minute while it's open. Each call may refresh a sport — main lines when the last read is
 * a minute old, every line (alternate ladders) when it's 15 minutes old — then returns the cached board. Refreshes
 * are claimed in the database, so many phones calling at once still make one TheRundown call per sport. Prop Pool
 * stops refreshing for the day at CAP points (TheRundown bills a point per price; the plan is shared) and keeps
 * serving the last prices, with `capped: true`.
 *
 * Secrets: THERUNDOWN_API_KEY (an Edge Function secret; never sent to the app). SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY come with the function.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { COLLEGE, SPORTS, etOffsetMinutes, mergeBoards, toGames, type Game, type Sport } from '../_shared/rundown.ts';

const CAP = 1_000_000;
/** How often each read may run. College main lines every 3 minutes: 100+ basketball games would eat the daily cap. */
const EVERY = { main: '55 seconds', full: '15 minutes' } as const;
const EVERY_COLLEGE_MAIN = '175 seconds';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const todayET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

type Db = ReturnType<typeof createClient>;

async function fetchRundown(db: Db, key: string, url: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { 'X-TheRundown-Key': key }, signal: AbortSignal.timeout(20000) });
    await db.rpc('add_rundown_usage', { p_points: Number(res.headers.get('x-datapoints') ?? 0) });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, (Number(res.headers.get('retry-after')) || 1) * 1000)); continue; }
    if (!res.ok) throw new Error(`TheRundown HTTP ${res.status}`);
    return (await res.json()) as { events?: unknown[] };
  }
  throw new Error('TheRundown kept refusing (429)');
}

async function refresh(db: Db, key: string, sport: Sport, date: string, kind: 'main' | 'full') {
  const s = SPORTS[sport];
  const ids = kind === 'main' ? s.main : s.full;
  const url = `https://therundown.io/api/v2/sports/${s.id}/events/${date}?affiliate_ids=23&market_ids=${ids.join(',')}&offset=${etOffsetMinutes(date)}${kind === 'main' ? '&main_line=true' : ''}`;
  const body = await fetchRundown(db, key, url);
  const games = toGames((body.events ?? []) as Parameters<typeof toGames>[0]);
  const now = new Date().toISOString();
  if (kind === 'full') {
    // A full read has every line, main ones included: it is the board as of now.
    await db.from('board').update({ games, full_games: games, full_at: now, main_at: now }).eq('sport', sport).eq('date', date);
  } else {
    const { data } = await db.from('board').select('full_games').eq('sport', sport).eq('date', date).single();
    const merged = mergeBoards(((data?.full_games ?? []) as Game[]), games);
    await db.from('board').update({ games: merged, main_at: now }).eq('sport', sport).eq('date', date);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const key = Deno.env.get('THERUNDOWN_API_KEY');
  const date = todayET();
  const errors: string[] = [];

  for (const sport of Object.keys(SPORTS) as Sport[]) {
    for (const kind of ['full', 'main'] as const) {
      const { data: claimed } = await db.rpc('claim_board', { p_sport: sport, p_date: date, p_kind: kind, p_every: kind === 'main' && COLLEGE.has(sport) ? EVERY_COLLEGE_MAIN : EVERY[kind], p_cap: CAP });
      if (!claimed) continue;
      if (!key) { errors.push('THERUNDOWN_API_KEY is not set'); continue; }
      try { await refresh(db, key, sport, date, kind); } catch (e) { errors.push(`${sport} ${kind}: ${(e as Error).message}`); }
    }
  }

  const { data: rows } = await db.from('board').select('sport, games, main_at, full_at').eq('date', date);
  const { data: usage } = await db.from('rundown_usage').select('points').eq('day', date).maybeSingle();
  const games = (rows ?? []).flatMap((r) => (r.games ?? []) as Game[]).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return json({
    date,
    games,
    updatedAt: Object.fromEntries((rows ?? []).map((r) => [r.sport, r.main_at])),
    capped: Number(usage?.points ?? 0) >= CAP,
    errors,
  });
});

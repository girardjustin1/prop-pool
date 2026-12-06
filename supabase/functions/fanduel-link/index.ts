/**
 * `fanduel-link`: one FanDuel betslip link with every leg of a card.
 *
 * POST { cardId } → SlipResult. For each leg that hasn't started: what it is (from the pick), its game on today's
 * board (team names), The Odds API's game, then FanDuel's outcome with its betslip ids (`includeLinks=true`).
 * One Odds API read per game, asking only for the markets the card uses (1 credit per market, FanDuel only).
 * The answer is kept 10 minutes per card while the legs stay the same, and Prop Pool stops reading for the day
 * at CAP credits (the plan is shared with other projects).
 *
 * Secrets: ODDS_API_KEY (an Edge Function secret; never sent to the app). SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY come with the function.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { ODDS_SPORT, findEvent, findOutcome, slipLink, wantOf, type OddsEvent, type OddsMarket, type Pick, type SlipIds, type SlipResult, type Want } from '../_shared/fanduel.ts';
import type { Game } from '../_shared/rundown.ts';

const CAP = 1_500;
const FRESH_MS = 10 * 60_000;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const { cardId } = await req.json().catch(() => ({}));
  if (typeof cardId !== 'string' || !UUID.test(cardId)) return json({ error: 'cardId is required' }, 400);
  const key = Deno.env.get('ODDS_API_KEY');
  if (!key) return json({ error: 'ODDS_API_KEY is not set' }, 500);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const { data: card } = await db.from('cards').select('id, date, legs(id, pick)').eq('id', cardId).maybeSingle();
  if (!card) return json({ error: 'No such card' }, 404);
  const legs = ((card.legs ?? []) as { id: string; pick: Pick }[]).sort((a, b) => a.pick.startsAt.localeCompare(b.pick.startsAt) || a.id.localeCompare(b.id));
  const legsKey = legs.map((l) => `${l.id}:${l.pick.selectionId}`).sort().join(',');

  // The last answer, if it's for these legs and recent.
  const { data: cached } = await db.from('fanduel_links').select('legs_key, result, made_at').eq('card_id', cardId).maybeSingle();
  if (cached && cached.legs_key === legsKey && Date.now() - new Date(cached.made_at).getTime() < FRESH_MS) return json(cached.result);

  const result: SlipResult = { url: null, found: 0, total: legs.length, legs: [], madeAt: new Date().toISOString() };
  const { data: usage } = await db.from('odds_usage').select('credits').eq('day', today()).maybeSingle();
  if (Number(usage?.credits ?? 0) >= CAP) return json({ ...result, capped: true, legs: legs.map((l) => ({ legId: l.id, ok: false, reason: 'Daily limit reached' })) });

  // Each leg: what it is and its game on the board.
  const { data: rows } = await db.from('board').select('games').eq('date', card.date);
  const board = new Map((rows ?? []).flatMap((r) => (r.games ?? []) as Game[]).map((g) => [g.id, g]));
  const now = Date.now();
  type Todo = { legId: string; pick: Pick; want: Want; game: Game; event?: OddsEvent };
  const todo: Todo[] = [];
  const reason = new Map<string, string>();
  for (const l of legs) {
    if (new Date(l.pick.startsAt).getTime() <= now) { reason.set(l.id, 'Game started'); continue; }
    const w = wantOf(l.pick);
    if ('unsupported' in w) { reason.set(l.id, `${w.unsupported} can’t be sent yet`); continue; }
    const game = board.get(l.pick.gameId);
    if (!game) { reason.set(l.id, 'Game not on today’s board'); continue; }
    todo.push({ legId: l.id, pick: l.pick, want: w, game });
  }

  // The Odds API's games for each sport (free), then one odds read per game for the markets it needs.
  let spent = 0;
  const count = async (res: Response) => { const c = Number(res.headers.get('x-requests-last') ?? 0); if (c > 0) { spent += c; await db.rpc('add_odds_usage', { p_credits: c }); } };
  const events = new Map<string, OddsEvent[]>();
  for (const sport of new Set(todo.map((t) => t.pick.sport))) {
    const res = await fetch(`https://api.the-odds-api.com/v4/sports/${ODDS_SPORT[sport]}/events?apiKey=${key}`);
    await count(res);
    events.set(sport, res.ok ? await res.json() : []);
  }
  const markets = new Map<string, Set<string>>();
  for (const t of todo) {
    t.event = findEvent(events.get(t.pick.sport) ?? [], { away: t.game.away.name, home: t.game.home.name, startsAt: t.game.startsAt }) ?? undefined;
    if (!t.event) { reason.set(t.legId, 'Game not found at FanDuel'); continue; }
    markets.set(t.event.id, (markets.get(t.event.id) ?? new Set()).add(t.want.market));
  }
  const odds = new Map<string, OddsMarket[]>();
  for (const [eventId, mk] of markets) {
    const sportKey = todo.find((t) => t.event?.id === eventId)!.event!.sport_key;
    const res = await fetch(`https://api.the-odds-api.com/v4/sports/${sportKey}/events/${eventId}/odds?apiKey=${key}&regions=us&bookmakers=fanduel&markets=${[...mk].join(',')}&oddsFormat=american&includeLinks=true&includeSids=true`);
    await count(res);
    const body = res.ok ? await res.json() : null;
    odds.set(eventId, body?.bookmakers?.find((b: { key: string }) => b.key === 'fanduel')?.markets ?? []);
  }

  // Each leg's FanDuel outcome, in the card's order.
  const found = new Map<string, SlipIds & { moved: boolean }>();
  for (const t of todo) {
    if (!t.event) continue;
    const market = odds.get(t.event.id)?.find((m) => m.key === t.want.market);
    const hit = findOutcome(t.want, market, { away: t.event.away_team, home: t.event.home_team });
    if (hit) found.set(t.legId, hit);
    else reason.set(t.legId, market ? 'FanDuel isn’t offering this bet now' : 'FanDuel has no market for this yet');
  }
  const ids: SlipIds[] = [];
  for (const l of legs) {
    const hit = found.get(l.id);
    if (hit) { ids.push({ marketId: hit.marketId, selectionId: hit.selectionId }); result.legs.push({ legId: l.id, ok: true, ...(hit.moved ? { moved: true } : {}) }); }
    else result.legs.push({ legId: l.id, ok: false, reason: reason.get(l.id) ?? 'Not found' });
  }
  result.found = ids.length;
  result.url = ids.length ? slipLink(ids) : null;
  await db.from('fanduel_links').upsert({ card_id: cardId, legs_key: legsKey, result, made_at: result.madeAt });
  console.log(`card ${cardId}: ${ids.length} of ${legs.length} legs, ${spent} credits`);
  return json(result);
});

/**
 * `grade`: marks pending picks won, lost or push from ESPN's public scores and box scores, and settles locked cards
 * whose picks are all graded.
 *
 * The app calls this every few minutes while it's open (no group data in or out). A run is claimed in the database,
 * so many phones calling at once make one run every two minutes. A pick is looked at an hour after its game starts
 * and graded once ESPN calls the game final; until then it stays pending. ESPN needs no key.
 *
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY come with the function.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import type { Pick } from '../_shared/fanduel.ts';
import type { Sport, Team } from '../_shared/rundown.ts';
import {
  espnBox, espnGames, findGame, gradeLeg, nameKey, nflRosterUrl, scoreboardUrls, summaryUrl,
  type Box, type EspnGame, type EspnSummary, type Grade,
} from '../_shared/grade.ts';

const EVERY_MS = 2 * 60_000;
const LOOK_AFTER_MS = 60 * 60_000;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const dayET = (iso: string, plusDays = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(new Date(iso).getTime() + plusDays * 86_400_000));

/** Failed ESPN reads this run, by reason (HTTP status or error name), reported in the reply. */
const failures: Record<string, number> = {};
async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; PropPool/1.0)' } });
    if (!res.ok) { failures[`HTTP ${res.status}`] = (failures[`HTTP ${res.status}`] ?? 0) + 1; return null; }
    return (await res.json()) as T;
  } catch (e) { const k = (e as Error).name || 'Error'; failures[k] = (failures[k] ?? 0) + 1; return null; }
}

interface LegRow { id: string; card_id: string; pick: Pick & { game?: string } }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const now = new Date();
  for (const k of Object.keys(failures)) delete failures[k];

  // One run at a time, at most every two minutes.
  const claim = await db.from('grade_runs').update({ claimed_at: now.toISOString() }).eq('id', 1)
    .lt('claimed_at', new Date(now.getTime() - EVERY_MS).toISOString()).select('id');
  if (claim.error) return json({ error: claim.error.message }, 500);
  if (!claim.data?.length) return json({ ran: false });

  const { data: rows, error } = await db.from('legs').select('id, card_id, pick').eq('result', 'pending').limit(2000);
  if (error) return json({ error: error.message }, 500);
  const legs = ((rows ?? []) as LegRow[]).filter((l) => new Date(l.pick.startsAt).getTime() + LOOK_AFTER_MS < now.getTime());
  if (!legs.length) return json({ ran: true, looked: 0 });

  // Our games' teams (from the board cache), else the abbreviations in the pick's "AWAY @ HOME".
  const ids = [...new Set(legs.map((l) => l.pick.gameId))];
  const { data: teamRows, error: teamError } = await db.rpc('board_teams', { p_ids: ids });
  const ours = new Map<string, { away: Team; home: Team; startsAt: string }>();
  for (const t of (teamRows ?? []) as { id: string; starts_at: string; away: Team; home: Team }[]) ours.set(t.id, { away: t.away, home: t.home, startsAt: t.starts_at });
  for (const l of legs) {
    if (ours.has(l.pick.gameId)) continue;
    const m = (l.pick.game ?? '').match(/^(.+?) @ (.+)$/);
    if (m) ours.set(l.pick.gameId, { away: { name: m[1], abbr: m[1] }, home: { name: m[2], abbr: m[2] }, startsAt: l.pick.startsAt });
  }

  // ESPN: a day's scoreboard per sport (the game's New York day, then the days either side), box scores as needed.
  const boards = new Map<string, Promise<EspnGame[]>>();
  const scoreboard = (sport: Sport, day: string) => {
    const k = `${sport}|${day}`;
    if (!boards.has(k)) boards.set(k, Promise.all(scoreboardUrls(sport, day).map((u) => getJson<{ events?: [] }>(u))).then((r) => r.flatMap((x) => espnGames(x))));
    return boards.get(k)!;
  };
  const games = new Map<string, EspnGame | null>();
  for (const gameId of ids) {
    const leg = legs.find((l) => l.pick.gameId === gameId)!;
    const target = ours.get(gameId);
    let found: EspnGame | null = null;
    if (target) {
      for (const shift of [0, -1, 1]) {
        found = findGame(await scoreboard(leg.pick.sport, dayET(target.startsAt, shift)), target);
        if (found) break;
      }
    }
    games.set(gameId, found);
  }
  const boxes = new Map<string, Promise<Box | null>>();
  const boxOf = (sport: Sport, g: EspnGame) => {
    if (!boxes.has(g.id)) boxes.set(g.id, getJson<EspnSummary>(summaryUrl(sport, g.id)).then((s) => (s ? espnBox(sport, s) : null)));
    return boxes.get(g.id)!;
  };

  // NFL box scores list only players with a stat: ESPN's game roster says who dressed (via our ESPN player index).
  let nflIndex: Promise<Map<string, string[]>> | null = null;
  const nflIds = () => (nflIndex ??= getJson<{ players?: { id: string; name: string }[] }>(`${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/assets/index/players-nfl.json`)
    .then((j) => { const m = new Map<string, string[]>(); for (const p of j?.players ?? []) m.set(nameKey(p.name), [...(m.get(nameKey(p.name)) ?? []), String(p.id)]); return m; }));
  const rosters = new Map<string, Promise<Map<string, boolean> | null>>();
  const nflRoster = (g: EspnGame) => {
    if (!rosters.has(g.id)) {
      rosters.set(g.id, Promise.all([g.away.teamId, g.home.teamId].map((t) => getJson<{ entries?: { playerId?: number; didNotPlay?: boolean }[] }>(nflRosterUrl(g.id, t))))
        .then((rs) => {
          if (rs.some((r) => !r)) return null;
          const m = new Map<string, boolean>();
          for (const r of rs) for (const e of r?.entries ?? []) m.set(String(e.playerId), !e.didNotPlay);
          return m;
        }));
    }
    return rosters.get(g.id)!;
  };

  // Grade.
  const tally: Record<string, number> = {};
  const touched = new Set<string>();
  let graded = 0;
  for (const l of legs) {
    const g = games.get(l.pick.gameId) ?? null;
    const needsBox = g?.state === 'final' && !/-(ml|sp|asp|tot|atot|dc)-/.test(l.pick.selectionId);
    const box = needsBox && g ? await boxOf(l.pick.sport, g) : null;
    let played: ((name: string) => boolean | undefined) | undefined = () => false;
    if (l.pick.sport === 'NFL' && g && needsBox) {
      const [index, roster] = await Promise.all([nflIds(), nflRoster(g)]);
      played = (name) => {
        if (!roster) return undefined;
        const hits = (index.get(nameKey(name)) ?? []).filter((id) => roster.has(id));
        if (hits.length === 1) return roster.get(hits[0]);
        return (index.get(nameKey(name)) ?? []).length ? false : undefined;
      };
    }
    if (needsBox && !box) { tally['No box score yet'] = (tally['No box score yet'] ?? 0) + 1; continue; }
    const grade: Grade = gradeLeg(l.pick, g, box, now, played);
    if ('wait' in grade) { tally[grade.wait] = (tally[grade.wait] ?? 0) + 1; continue; }
    const up = await db.from('legs').update({ result: grade.result, grade_note: grade.note, graded_at: now.toISOString() }).eq('id', l.id).eq('result', 'pending');
    if (up.error) { tally['Write failed'] = (tally['Write failed'] ?? 0) + 1; continue; }
    graded++;
    tally[grade.result] = (tally[grade.result] ?? 0) + 1;
    touched.add(l.card_id);
  }

  // A locked card with every pick graded is settled.
  let settled = 0;
  if (touched.size) {
    const { data: cards } = await db.from('cards').select('id, status, legs(result)').in('id', [...touched]);
    for (const c of (cards ?? []) as { id: string; status: string; legs: { result: string }[] }[]) {
      if (c.status === 'published' && c.legs.length && c.legs.every((x) => x.result !== 'pending')) {
        const up = await db.from('cards').update({ status: 'settled' }).eq('id', c.id).eq('status', 'published');
        if (!up.error) settled++;
      }
    }
  }
  const espn = [...boards.values()].length;
  return json({ ran: true, looked: legs.length, graded, settled, tally, games: ids.length, teams: ours.size, teamError: teamError?.message, scoreboards: espn, failures });
});

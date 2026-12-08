/**
 * Grading: did a card's leg win, lose or push? Decided from ESPN's public scoreboard and box scores once ESPN
 * calls the game final, by FanDuel's usual rules (overtime counts; a player who doesn't play is no action; a team
 * bet that ties is a push, except a Premier League "to win", which loses on a draw).
 *
 * This file is the pure part: reading ESPN's replies, finding our game in them, and grading one leg. The `grade`
 * Edge Function fetches and writes; the app's tests run this file directly.
 */
import { wantOf, playerKey, type Pick } from './fanduel.ts';
import type { Sport, Team } from './rundown.ts';

export type Result = 'won' | 'lost' | 'push';

// ---- ESPN ---------------------------------------------------------------------------------------------------------

/** ESPN's league path, and the scoreboard queries that list every game of a day (college needs its divisions). */
export const ESPN: Record<Sport, { path: string; queries: string[] }> = {
  NFL: { path: 'football/nfl', queries: [''] },
  NBA: { path: 'basketball/nba', queries: [''] },
  NHL: { path: 'hockey/nhl', queries: [''] },
  NCAAB: { path: 'basketball/mens-college-basketball', queries: ['&groups=50&limit=500'] },
  NCAAF: { path: 'football/college-football', queries: ['&groups=80&limit=300', '&groups=81&limit=300'] },
  EPL: { path: 'soccer/eng.1', queries: [''] },
};
const SITE = 'https://site.api.espn.com/apis/site/v2/sports';
export const scoreboardUrls = (sport: Sport, day: string) => ESPN[sport].queries.map((q) => `${SITE}/${ESPN[sport].path}/scoreboard?dates=${day.replaceAll('-', '')}${q}`);
export const summaryUrl = (sport: Sport, eventId: string) => `${SITE}/${ESPN[sport].path}/summary?event=${eventId}`;
/** Who dressed for an NFL game, by ESPN player id (the box score lists only players with a stat). */
export const nflRosterUrl = (eventId: string, teamId: string) =>
  `https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/events/${eventId}/competitions/${eventId}/competitors/${teamId}/roster?limit=200`;

interface EspnTeam { id?: string; abbreviation?: string; name?: string; location?: string; displayName?: string; shortDisplayName?: string }
interface EspnCompetitor { homeAway?: string; score?: string; team?: EspnTeam }
interface EspnStatus { type?: { name?: string; state?: string; completed?: boolean } }
export interface EspnEvent { id: string; date: string; status?: EspnStatus; competitions?: { status?: EspnStatus; competitors?: EspnCompetitor[] }[] }

export interface GameSide { teamId: string; score: number; names: string[] }
/** One ESPN game. `off`: postponed, cancelled or suspended. */
export interface EspnGame { id: string; startsAt: string; state: 'pre' | 'in' | 'final' | 'off'; away: GameSide; home: GameSide }

const OFF = /POSTPONED|CANCELED|CANCELLED|SUSPENDED|ABANDONED|DELAYED/;

/** A scoreboard reply → its games. */
export function espnGames(json: { events?: EspnEvent[] } | null | undefined): EspnGame[] {
  const out: EspnGame[] = [];
  for (const e of json?.events ?? []) {
    const c = e.competitions?.[0];
    const side = (k: string): GameSide | null => {
      const t = c?.competitors?.find((x) => x.homeAway === k);
      if (!t?.team) return null;
      const names = [t.team.abbreviation, t.team.name, t.team.location, t.team.displayName, t.team.shortDisplayName].filter((x): x is string => !!x);
      return { teamId: String(t.team.id ?? ''), score: Number(t.score ?? NaN), names };
    };
    const away = side('away'), home = side('home');
    if (!away || !home) continue;
    const type = (c?.status ?? e.status)?.type ?? {};
    const state = type.completed ? 'final' : OFF.test(type.name ?? '') ? 'off' : type.state === 'in' ? 'in' : 'pre';
    out.push({ id: e.id, startsAt: e.date, state, away, home });
  }
  return out;
}

/** Letters and digits only, accents dropped: "Trail Blazers" = "Trailblazers", "Brighton & Hove" = "Brighton and Hove". */
const flat = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const fits = (ours: Team, side: GameSide) => side.names.some((n) => flat(n) === flat(ours.name) || flat(n) === flat(ours.abbr));

/** ESPN's game for one of ours: both teams fit and it starts within six hours of ours (one team will do at the same minute). */
export function findGame(games: EspnGame[], ours: { away: Team; home: Team; startsAt: string }): EspnGame | null {
  const t = new Date(ours.startsAt).getTime();
  let best: EspnGame | null = null, bestGap = Infinity;
  for (const g of games) {
    const gap = Math.abs(new Date(g.startsAt).getTime() - t);
    const both = fits(ours.away, g.away) && fits(ours.home, g.home);
    const one = fits(ours.away, g.away) || fits(ours.home, g.home);
    if ((both && gap <= 6 * 3600_000) || (one && gap <= 15 * 60_000)) {
      if (gap < bestGap) { best = g; bestGap = gap; }
    }
  }
  return best;
}

// ---- Box scores ---------------------------------------------------------------------------------------------------

export interface PlayerLine { id: string; name: string; played: boolean; stats: Record<string, number> }
export interface Box {
  players: PlayerLine[];
  /** Premier League: the first goalscorer (own goals don't count); null when nobody scored. */
  firstGoal?: string | null;
}

interface EspnAthleteRow { athlete?: { id?: string; displayName?: string }; stats?: string[]; didNotPlay?: boolean }
interface EspnStatGroup { name?: string; keys?: string[]; athletes?: EspnAthleteRow[] }
interface EspnRosterRow { athlete?: { id?: string; displayName?: string }; starter?: boolean; subbedIn?: unknown; stats?: { name?: string; value?: number }[] }
interface EspnKeyEvent { type?: { text?: string }; participants?: { athlete?: { displayName?: string } }[] }
export interface EspnSummary {
  boxscore?: { players?: { statistics?: EspnStatGroup[] }[] };
  rosters?: { roster?: EspnRosterRow[] }[];
  keyEvents?: EspnKeyEvent[];
}

/** "14-24" under "made-attempted" gives both; "23/38" the same; "-6" is a number; "20:16" is skipped. */
function addStat(stats: Record<string, number>, key: string, value: string) {
  const ks = key.split(/[-/]/);
  const vs = ks.length > 1 ? value.split(/[-/]/) : [value];
  if (vs.length !== ks.length) return;
  ks.forEach((k, i) => {
    const n = Number(vs[i]);
    if (k && Number.isFinite(n) && vs[i] !== '' && !(k in stats)) stats[k] = n;
  });
}

const GOAL = /goal|penalty - scored/i;
const NOT_GOAL = /own goal|missed|saved|disallowed|no goal/i;

/** A summary reply → every player's stat line. Basketball, football and hockey from the box score; soccer from the squads. */
export function espnBox(sport: Sport, json: EspnSummary | null | undefined): Box {
  const lines = new Map<string, PlayerLine>();
  if (sport === 'EPL') {
    for (const team of json?.rosters ?? []) {
      for (const r of team.roster ?? []) {
        const id = String(r.athlete?.id ?? r.athlete?.displayName ?? '');
        if (!id) continue;
        const stats: Record<string, number> = {};
        for (const s of r.stats ?? []) if (s.name && Number.isFinite(s.value)) stats[s.name] = Number(s.value);
        lines.set(id, { id, name: r.athlete?.displayName ?? '', played: r.starter === true || (stats.appearances ?? 0) > 0 || r.subbedIn === true, stats });
      }
    }
    const first = (json?.keyEvents ?? []).find((k) => GOAL.test(k.type?.text ?? '') && !NOT_GOAL.test(k.type?.text ?? ''));
    return { players: [...lines.values()], firstGoal: first?.participants?.[0]?.athlete?.displayName ?? null };
  }
  for (const team of json?.boxscore?.players ?? []) {
    for (const group of team.statistics ?? []) {
      for (const a of group.athletes ?? []) {
        const id = String(a.athlete?.id ?? a.athlete?.displayName ?? '');
        if (!id) continue;
        const line = lines.get(id) ?? { id, name: a.athlete?.displayName ?? '', played: true, stats: {} };
        if (a.didNotPlay) line.played = false;
        (a.stats ?? []).forEach((v, i) => { const k = group.keys?.[i]; if (k) addStat(line.stats, k, String(v)); });
        lines.set(id, line);
      }
    }
  }
  return { players: [...lines.values()] };
}

/** Player names compared without accents, punctuation or suffixes ("Luka Dončić" = "Luka Doncic", "Chris Rodriguez Jr." = "Chris Rodriguez"). */
export const nameKey = (s: string) => playerKey(s.normalize('NFD').replace(/[̀-ͯ]/g, ''));

/** The player's line in a box score: the same name, else the same last name and first initial (one match only). */
export function findPlayer(box: Box, name: string): PlayerLine | null {
  const key = nameKey(name);
  const exact = box.players.filter((p) => nameKey(p.name) === key);
  if (exact.length === 1) return exact[0];
  const last = key.split(' ').pop(), first = key[0];
  const near = box.players.filter((p) => { const k = nameKey(p.name); return k.split(' ').pop() === last && k[0] === first; });
  return near.length === 1 ? near[0] : null;
}

// ---- Grading ------------------------------------------------------------------------------------------------------

/** A graded leg (with a note for the card: "Final 117–113", "35 points"), or why it waits. */
export type Grade = { result: Result; note: string } | { wait: string };

/** Each player market's number from a stat line (missing stats are 0 for a player who played). */
const STAT: Record<string, { word: string; one?: string; of: (s: Record<string, number>) => number }> = {
  player_points: { word: 'points', of: (s) => s.points ?? 0 },
  player_rebounds: { word: 'rebounds', of: (s) => s.rebounds ?? 0 },
  player_assists: { word: 'assists', of: (s) => s.assists ?? 0 },
  player_threes: { word: 'threes', of: (s) => s.threePointFieldGoalsMade ?? 0 },
  player_points_rebounds_assists: { word: 'pts + reb + ast', of: (s) => (s.points ?? 0) + (s.rebounds ?? 0) + (s.assists ?? 0) },
  player_steals: { word: 'steals', one: 'steal', of: (s) => s.steals ?? 0 },
  player_blocks: { word: 'blocks', one: 'block', of: (s) => s.blocks ?? 0 },
  player_pass_yds: { word: 'passing yards', of: (s) => s.passingYards ?? 0 },
  player_pass_tds: { word: 'passing TDs', one: 'passing TD', of: (s) => s.passingTouchdowns ?? 0 },
  player_rush_yds: { word: 'rushing yards', of: (s) => s.rushingYards ?? 0 },
  player_reception_yds: { word: 'receiving yards', of: (s) => s.receivingYards ?? 0 },
  player_receptions: { word: 'receptions', one: 'reception', of: (s) => s.receptions ?? 0 },
  player_shots_on_goal: { word: 'shots on goal', one: 'shot on goal', of: (s) => s.shotsTotal ?? 0 },
  player_goals: { word: 'goals', one: 'goal', of: (s) => s.goals ?? s.totalGoals ?? 0 },
  player_shots_on_target: { word: 'shots on target', one: 'shot on target', of: (s) => s.shotsOnTarget ?? 0 },
  // Yes-bets: the count that has to be 1 or more.
  player_anytime_td: {
    word: 'TDs', one: 'TD',
    of: (s) => (s.rushingTouchdowns ?? 0) + (s.receivingTouchdowns ?? 0) + (s.kickReturnTouchdowns ?? 0) + (s.puntReturnTouchdowns ?? 0)
      + Math.max(s.interceptionTouchdowns ?? 0, s.defensiveTouchdowns ?? 0),
  },
  player_goal_scorer_anytime: { word: 'goals', one: 'goal', of: (s) => s.goals ?? s.totalGoals ?? 0 },
  player_assist_anytime: { word: 'assists', one: 'assist', of: (s) => s.goalAssists ?? 0 },
  player_goal_or_assist: { word: 'goals + assists', of: (s) => (s.totalGoals ?? 0) + (s.goalAssists ?? 0) },
};
const said = (n: number, m: { word: string; one?: string }) => `${n} ${n === 1 ? m.one ?? m.word.replace(/s$/, '') : m.word}`;

/** Premier League player bets the FanDuel link doesn't cover yet but grading does. */
const MORE_YES: { ending: string; market: string }[] = [
  { ending: 'anytime assist', market: 'player_assist_anytime' },
  { ending: 'to score or assist', market: 'player_goal_or_assist' },
];

const cmp = (x: number, line: number, over: boolean): Result => (x === line ? 'push' : (x > line) === over ? 'won' : 'lost');

/**
 * One leg against ESPN's game (and box score, for player bets). `played`: for NFL players missing from the box
 * score, whether ESPN's game roster says they played (true), sat (false), or couldn't be told (undefined).
 */
export function gradeLeg(pick: Pick, game: EspnGame | null, box: Box | null, now: Date, played?: (name: string) => boolean | undefined): Grade {
  if (!game) return { wait: 'No ESPN game found yet' };
  if (game.state === 'off') {
    return now.getTime() - new Date(pick.startsAt).getTime() > 48 * 3600_000 ? { result: 'push', note: 'Game not played: no action' } : { wait: 'Game postponed' };
  }
  if (game.state !== 'final') return { wait: 'Game not final' };
  const a = game.away.score, h = game.home.score;
  if (!Number.isFinite(a) || !Number.isFinite(h)) return { wait: 'No final score' };
  const final = `Final ${a}–${h}`;

  const id = pick.selectionId;
  const dc = id.match(/-dc-([12x]{2})$/);
  if (dc) {
    const hit = (dc[1].includes('1') && h > a) || (dc[1].includes('x') && h === a) || (dc[1].includes('2') && a > h);
    return { result: hit ? 'won' : 'lost', note: final };
  }

  let want = wantOf(pick);
  if ('unsupported' in want) {
    const label = pick.label.toLowerCase();
    const more = MORE_YES.find((y) => pick.sport === 'EPL' && label.endsWith(` ${y.ending}`));
    if (!more) return { wait: `Can't grade ${want.unsupported} yet` };
    want = { market: more.market, outcome: 'Yes', player: pick.label.slice(0, -(more.ending.length + 1)) };
  }

  // Team bets.
  if (want.market === 'h2h') {
    if (want.outcome === 'Draw') return { result: a === h ? 'won' : 'lost', note: final };
    const diff = want.team === 'away' ? a - h : h - a;
    return { result: diff > 0 ? 'won' : diff < 0 ? 'lost' : pick.sport === 'EPL' ? 'lost' : 'push', note: final };
  }
  if (want.market === 'spreads' || want.market === 'alternate_spreads') {
    if (want.point === undefined) return { wait: 'No spread on the pick' };
    const diff = want.team === 'away' ? a - h : h - a;
    return { result: cmp(diff + want.point, 0, true), note: final };
  }
  if (want.market === 'totals' || want.market === 'alternate_totals') {
    if (want.point === undefined) return { wait: 'No total on the pick' };
    return { result: cmp(a + h, want.point, want.outcome === 'Over'), note: `Final ${a}–${h} · ${a + h} total` };
  }

  // Player bets.
  if (!want.player) return { wait: `Can't grade ${pick.marketName} yet` };
  const first = want.market === 'player_first_goal_scorer';
  const stat = STAT[want.market.replace(/_alternate$/, '')];
  if (!stat && !first) return { wait: `Can't grade ${pick.marketName} yet` };
  if (!box) return { wait: 'No box score yet' };
  const line = findPlayer(box, want.player);
  let stats: Record<string, number> = line?.stats ?? {};
  if (!line || !line.played) {
    const p = line ? false : played?.(want.player);
    if (p === undefined) return { result: 'push', note: `Couldn't confirm ${want.player} played: no action` };
    if (!p) return { result: 'push', note: `${want.player} didn't play: no action` };
    stats = {};
  }
  if (first) {
    if (box.firstGoal === undefined) return { wait: 'No goal list yet' };
    const hit = !!box.firstGoal && nameKey(box.firstGoal) === nameKey(want.player);
    return { result: hit ? 'won' : 'lost', note: box.firstGoal ? `First goal: ${box.firstGoal}` : 'No goals' };
  }
  const n = stat.of(stats);
  if (want.outcome === 'Yes') return { result: n >= 1 ? 'won' : 'lost', note: said(n, stat) };
  if (want.point === undefined) return { wait: 'No line on the pick' };
  return { result: cmp(n, want.point, want.outcome !== 'Under'), note: said(n, stat) };
}

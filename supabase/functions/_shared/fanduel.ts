/**
 * One tap to FanDuel's betslip with every leg of a card (tested on a real 8-leg card, 12-06).
 *
 * FanDuel's own "share my bet" link takes several legs at once:
 *   https://sportsbook.fanduel.com/addToBetslip?marketId[0]=42.1…&selectionId[0]=5…&marketId[1]=…
 * FanDuel then groups them (same-game parlays, plain parlay) and prices the bet itself.
 * TheRundown gives FanDuel's market ids but not selection ids, so the ids come from The Odds API,
 * whose FanDuel outcomes carry a betslip link (`includeLinks=true`). This file is the pure part:
 * what to look up for each leg, which Odds API game and outcome it is, and the link.
 * Used by the `fanduel-link` Edge Function and by the app's tests.
 */
import type { Sport } from './rundown.ts';

/** The parts of a card leg's pick this needs (the app's Pick, as stored in legs.pick). */
export interface Pick { selectionId: string; gameId: string; sport: Sport; label: string; short: string; marketName: string; startsAt: string }

/** The Odds API's sport keys. */
export const ODDS_SPORT: Record<Sport, string> = {
  NFL: 'americanfootball_nfl',
  NBA: 'basketball_nba',
  NHL: 'icehockey_nhl',
  NCAAB: 'basketball_ncaab',
  NCAAF: 'americanfootball_ncaaf',
  EPL: 'soccer_epl',
};

/** Board stat (lower case, as in the leg's label) → The Odds API's player market. Alternates add `_alternate`. */
const STAT: Partial<Record<Sport, Record<string, string>>> = {
  NFL: { 'passing yards': 'player_pass_yds', 'passing tds': 'player_pass_tds', 'rushing yards': 'player_rush_yds', 'receiving yards': 'player_reception_yds', receptions: 'player_receptions' },
  NBA: { points: 'player_points', rebounds: 'player_rebounds', assists: 'player_assists', threes: 'player_threes', 'pts + reb + ast': 'player_points_rebounds_assists', steals: 'player_steals', blocks: 'player_blocks' },
  NHL: { 'shots on goal': 'player_shots_on_goal', goals: 'player_goals' },
};
/** Yes-bets ("Allen anytime touchdown"): the label's ending → market (outcome "Yes", or Over 0.5 for shots). */
const YES: { ending: string; sports: Sport[]; market: string; over?: number }[] = [
  { ending: 'anytime touchdown', sports: ['NFL'], market: 'player_anytime_td' },
  { ending: 'anytime goal', sports: ['NHL'], market: 'player_goal_scorer_anytime' },
  { ending: 'anytime goalscorer', sports: ['EPL'], market: 'player_goal_scorer_anytime' },
  { ending: 'first goalscorer', sports: ['EPL'], market: 'player_first_goal_scorer' },
  { ending: '1+ shots on target', sports: ['EPL'], market: 'player_shots_on_target', over: 0.5 },
  { ending: '2+ shots on target', sports: ['EPL'], market: 'player_shots_on_target', over: 1.5 },
];

/** What to find at The Odds API for one leg. */
export interface Want {
  market: string;
  /** Team bets: which side. */
  team?: 'away' | 'home';
  /** The outcome's name when it isn't a team: Over, Under, Yes, Draw. */
  outcome?: string;
  player?: string;
  point?: number;
}

const lastNumber = (s: string) => { const m = s.match(/([+-]?\d+(?:\.\d+)?)\s*$/); return m ? Number(m[1]) : undefined; };

/** A leg → what to look up, or a reason it can't be (yet). */
export function wantOf(pick: Pick): Want | { unsupported: string } {
  const id = pick.selectionId;
  let m: RegExpMatchArray | null;
  if ((m = id.match(/-ml-([ahd])$/))) return m[1] === 'd' ? { market: 'h2h', outcome: 'Draw' } : { market: 'h2h', team: m[1] === 'a' ? 'away' : 'home' };
  if ((m = id.match(/-sp-([ah])$/))) return { market: 'spreads', team: m[1] === 'a' ? 'away' : 'home', point: lastNumber(pick.short) };
  if ((m = id.match(/-asp-([ah])-(-?[\d.]+)$/))) return { market: 'alternate_spreads', team: m[1] === 'a' ? 'away' : 'home', point: Number(m[2]) };
  if ((m = id.match(/-tot-([ou])$/))) return { market: 'totals', outcome: m[1] === 'o' ? 'Over' : 'Under', point: lastNumber(pick.short.replace(/^[ou]/, '')) };
  if ((m = id.match(/-atot-([ou])-([\d.]+)$/))) return { market: 'alternate_totals', outcome: m[1] === 'o' ? 'Over' : 'Under', point: Number(m[2]) };
  if (/-dc-/.test(id)) return { unsupported: 'Double chance' };

  const label = pick.label;
  for (const y of YES) {
    if (y.sports.includes(pick.sport) && label.toLowerCase().endsWith(` ${y.ending}`)) {
      const player = label.slice(0, -(y.ending.length + 1));
      return y.over !== undefined ? { market: y.market, outcome: 'Over', player, point: y.over } : { market: y.market, outcome: 'Yes', player };
    }
  }
  const stats = STAT[pick.sport] ?? {};
  if ((m = label.match(/^(.+) (Over|Under) ([\d.]+) (.+)$/)) && stats[m[4].toLowerCase()]) return { market: stats[m[4].toLowerCase()], outcome: m[2], player: m[1], point: Number(m[3]) };
  if ((m = label.match(/^(.+) (\d+(?:\.\d+)?)\+ (.+)$/)) && stats[m[3].toLowerCase()]) return { market: `${stats[m[3].toLowerCase()]}_alternate`, outcome: 'Over', player: m[1], point: Number(m[2]) - 0.5 };
  return { unsupported: pick.marketName };
}

// ---- Matching ------------------------------------------------------------------------------

const norm = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
/** Player names without punctuation or suffixes: "Chris Rodriguez Jr." = "Chris Rodriguez", "D.J. Moore" = "DJ Moore". */
export const playerKey = (s: string) => s.toLowerCase().replace(/[.'’]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const samePlayer = (a: string, b: string) => {
  const x = playerKey(a), y = playerKey(b);
  return x === y || (x.split(' ').pop() === y.split(' ').pop() && x[0] === y[0]);
};

/** How well our team name fits The Odds API's: 3 same, 2 nickname ("Chiefs" ↔ "Kansas City Chiefs"), 1 school ("Duke" ↔ "Duke Blue Devils"), 0 no. */
export function teamFit(ours: string, theirs: string): number {
  const a = norm(ours), b = norm(theirs);
  if (a === b) return 3;
  if (b.endsWith(` ${a}`)) return 2;
  if (b.startsWith(`${a} `)) return 1;
  return 0;
}

export interface OddsEvent { id: string; sport_key: string; commence_time: string; home_team: string; away_team: string }
export interface OddsOutcome { name: string; description?: string; price?: number; point?: number; link?: string; sid?: string }
export interface OddsMarket { key: string; link?: string; outcomes: OddsOutcome[] }

/** The Odds API's game for one of ours: both teams fit and it starts within three hours of ours. */
export function findEvent(events: OddsEvent[], game: { away: string; home: string; startsAt: string }): OddsEvent | null {
  const t = new Date(game.startsAt).getTime();
  let best: OddsEvent | null = null, score = 0;
  for (const e of events) {
    if (Math.abs(new Date(e.commence_time).getTime() - t) > 3 * 3600_000) continue;
    const a = teamFit(game.away, e.away_team), h = teamFit(game.home, e.home_team);
    if (a && h && a + h > score) { best = e; score = a + h; }
  }
  return best;
}

export interface SlipIds { marketId: string; selectionId: string }
const idsIn = (link?: string): SlipIds | null => {
  if (!link) return null;
  try {
    const u = new URL(link);
    const marketId = u.searchParams.get('marketId'), selectionId = u.searchParams.get('selectionId');
    return marketId && selectionId ? { marketId, selectionId } : null;
  } catch { return null; }
};

/** The outcome for a leg in a FanDuel market, with its slip ids. `moved`: the exact line is gone, this is the nearest. */
export function findOutcome(want: Want, market: OddsMarket | undefined, teamNames: { away: string; home: string }): (SlipIds & { moved: boolean; point?: number }) | null {
  if (!market) return null;
  const named = market.outcomes.filter((o) => {
    if (want.team) return teamFit(teamNames[want.team], o.name) > 0;
    if (o.name !== want.outcome) return false;
    return !want.player || (!!o.description && samePlayer(o.description, want.player));
  });
  if (!named.length) return null;
  const exact = want.point === undefined ? named[0] : named.find((o) => o.point === want.point);
  const pick = exact ?? [...named].sort((a, b) => Math.abs((a.point ?? 0) - want.point!) - Math.abs((b.point ?? 0) - want.point!))[0];
  const ids = idsIn(pick.link) ?? idsIn(market.link);
  return ids ? { ...ids, moved: !exact, point: pick.point } : null;
}

/** FanDuel's betslip link for several legs (web; FanDuel's app opens it when installed). */
export function slipLink(legs: SlipIds[]): string {
  return `https://sportsbook.fanduel.com/addToBetslip?${legs.map((l, i) => `marketId[${i}]=${l.marketId}&selectionId[${i}]=${l.selectionId}`).join('&')}`;
}

/** What the app gets back for a card. */
export interface SlipResult {
  /** FanDuel's betslip with every leg found; null when none was. */
  url: string | null;
  found: number;
  total: number;
  legs: { legId: string; ok: boolean; reason?: string; moved?: boolean }[];
  madeAt: string;
  /** Prop Pool's daily Odds API budget is spent: try again tomorrow. */
  capped?: boolean;
}

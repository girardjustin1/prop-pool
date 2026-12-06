/**
 * TheRundown v2 → Prop Pool's board. FanDuel only (affiliate 23). Pure: no network, no Deno or Node APIs, so the
 * Edge Function runs it and the web tests (web/src/domain/rundown.test.ts) check it.
 *
 * The output matches the app's Game type (web/src/domain/types.ts) field for field, with the same selection ids
 * the sample board uses (`-ml-a`, `-sp-h`, `-tot-o` …), so every screen and search works unchanged.
 *
 * Shapes, checked against the live API on 2026-12-05 (patterns only):
 *   moneyline (1)  TYPE_TEAM participants (id = team_id), one line with value "".
 *   handicap (2)   TYPE_TEAM, value "+3.5" / "-7"; one main line per team, the rest alternates.
 *   totals (3)     TYPE_RESULT "Over" / "Under", value "47.5".
 *   player props   TYPE_PLAYER (participant = player), value "Over 24.5" / "Under 24.5"; main + alternates.
 *   touchdowns (55) TYPE_PLAYER, value "Yes" (anytime touchdown).
 *   player_goals (86) "Over 0.5" is the anytime goal; Over 1.5+ are 2+ goals rungs.
 * A price: { price (American), is_main_line, closed_at? }. Closed prices are shown with the CLOSED tag.
 */

// ---- the app's types (same shape as web/src/domain/types.ts) --------------------------------------------------

export type Sport = 'NFL' | 'NBA' | 'NHL' | 'NCAAB' | 'NCAAF';
export type MarketType = 'moneyline' | 'spread' | 'total' | 'player_prop' | 'game_prop';
export interface Team { name: string; abbr: string }
export interface Selection { id: string; label: string; short: string; price: number; player?: string; closed?: boolean; line?: number; side?: 'over' | 'under' | 'yes' | 'away' | 'home' | 'draw' }
export interface Market { id: string; type: MarketType; name: string; player?: string; stat?: string; alt?: boolean; selections: Selection[] }
export interface Game { id: string; sport: Sport; away: Team; home: Team; startsAt: string; label?: string; fanduelUrl?: string; markets: Market[] }

// ---- TheRundown's shapes ---------------------------------------------------------------------------------------

export interface RdPrice { price: number; is_main_line?: boolean; closed_at?: string | null }
export interface RdLine { value: string; prices: Record<string, RdPrice> }
export interface RdParticipant { id: number; type?: string; name: string; lines?: RdLine[] }
export interface RdMarket { market_id: number; name: string; participants?: RdParticipant[] }
export interface RdTeam { team_id: number; name: string; mascot: string; abbreviation: string; is_home: boolean; is_away: boolean }
export interface RdEvent {
  event_id: string;
  sport_id: number;
  event_date: string;
  teams?: RdTeam[];
  markets?: RdMarket[];
  affiliate_deep_links?: Record<string, string>;
  affiliate_deep_link_types?: Record<string, string>;
}

export const FANDUEL = '23';

/** The sports Prop Pool shows, their TheRundown ids, and the markets asked for. */
export const SPORTS: Record<Sport, { id: number; label: string; main: number[]; full: number[] }> = {
  NFL: { id: 2, label: 'NFL', main: [1, 2, 3, 51, 52, 53, 55, 57, 58], full: [2, 3, 51, 53, 57, 58] },
  NBA: { id: 4, label: 'NBA', main: [1, 2, 3, 29, 35, 38, 39, 93], full: [2, 3, 29, 35, 38, 39, 93] },
  NHL: { id: 6, label: 'NHL', main: [1, 2, 3, 86, 97], full: [2, 3, 86, 97] },
  // College: game lines and alternates only. Many states (Massachusetts among them) ban college player props.
  NCAAB: { id: 5, label: 'NCAAB', main: [1, 2, 3], full: [2, 3] },
  NCAAF: { id: 1, label: 'NCAAF', main: [1, 2, 3], full: [2, 3] },
};
const SPORT_BY_ID: Record<number, Sport> = { 2: 'NFL', 4: 'NBA', 6: 'NHL', 5: 'NCAAB', 1: 'NCAAF' };
/** College teams go by school ("Duke"); pro teams by nickname ("Chiefs"). Mascots repeat across schools. */
export const COLLEGE: ReadonlySet<Sport> = new Set(['NCAAB', 'NCAAF']);

/** Player markets: the stat as the board names it (matches the sample board, so search words line up). */
const PROPS: Record<number, { stat: string; kind: 'ou' | 'yes' | 'goals' }> = {
  29: { stat: 'Points', kind: 'ou' },
  35: { stat: 'Rebounds', kind: 'ou' },
  39: { stat: 'Assists', kind: 'ou' },
  38: { stat: 'Threes', kind: 'ou' },
  93: { stat: 'Pts + Reb + Ast', kind: 'ou' },
  51: { stat: 'Passing yards', kind: 'ou' },
  52: { stat: 'Passing TDs', kind: 'ou' },
  53: { stat: 'Rushing yards', kind: 'ou' },
  57: { stat: 'Receiving yards', kind: 'ou' },
  58: { stat: 'Receptions', kind: 'ou' },
  55: { stat: 'Anytime touchdown', kind: 'yes' },
  86: { stat: 'Goals', kind: 'goals' },
  97: { stat: 'Shots on goal', kind: 'ou' },
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lastName = (p: string) => p.split(' ').slice(1).join(' ') || p;
const signed = (x: number) => (x > 0 ? `+${x}` : `${x}`);
const order = (side?: string) => ['away', 'over', 'home', 'under'].indexOf(side ?? '');
const bySide = (x: Selection, y: Selection) => order(x.side) - order(y.side);
const num = (v: string) => { const n = Number(String(v).replace(/[^0-9.+-]/g, '')); return Number.isFinite(n) ? n : null; };

/** FanDuel's price on a line, or null when FanDuel doesn't offer it. */
const fd = (l: RdLine) => l.prices?.[FANDUEL] ?? null;
const priced = (p: RdPrice | null): p is RdPrice => !!p && Number.isFinite(p.price) && p.price !== 0;
const closed = (p: RdPrice) => (p.closed_at ? { closed: true } : {});

function teams(e: RdEvent, sport: Sport): { away: Team; home: Team; awayId: number; homeId: number } | null {
  const a = e.teams?.find((t) => t.is_away);
  const h = e.teams?.find((t) => t.is_home);
  if (!a || !h) return null;
  const nameOf = (t: RdTeam) => (COLLEGE.has(sport) ? t.name || t.mascot : t.mascot || t.name);
  return { away: { name: nameOf(a), abbr: a.abbreviation }, home: { name: nameOf(h), abbr: h.abbreviation }, awayId: a.team_id, homeId: h.team_id };
}

/** One TheRundown event → one board game (null when it has no teams or isn't one of our sports). */
export function toGame(e: RdEvent): Game | null {
  const sport = SPORT_BY_ID[e.sport_id];
  const t = sport ? teams(e, sport) : null;
  if (!sport || !t) return null;
  const id = `rd-${e.event_id}`;
  const link = e.affiliate_deep_links?.[FANDUEL];
  const game: Game = {
    id, sport, away: t.away, home: t.home, startsAt: e.event_date, label: SPORTS[sport].label,
    fanduelUrl: link && e.affiliate_deep_link_types?.[FANDUEL] !== 'catalog' ? link : undefined,
    markets: [],
  };
  const main: Market[] = [];
  const props: Market[] = [];
  const alts: Market[] = [];
  const goalWord = sport === 'NHL' ? 'goals' : 'points';
  const sideOf = (pid: number) => (pid === t.awayId ? 'away' : pid === t.homeId ? 'home' : null);
  const teamOf = (side: 'away' | 'home') => (side === 'away' ? t.away : t.home);
  const tag = (side: 'away' | 'home') => (side === 'away' ? 'a' : 'h');

  for (const m of e.markets ?? []) {
    const parts = m.participants ?? [];
    if (m.market_id === 1) {
      const sels: Selection[] = [];
      for (const p of parts) {
        const side = sideOf(p.id);
        const pr = p.lines?.map(fd).find(priced);
        if (!side || !pr) continue;
        sels.push({ id: `${id}-ml-${tag(side)}`, label: `${teamOf(side).name} moneyline`, short: `${teamOf(side).abbr} ML`, price: pr.price, side, ...closed(pr) });
      }
      if (sels.length) main.push({ id: `${id}-ml`, type: 'moneyline', name: 'Moneyline', selections: sels.sort(bySide) });
    } else if (m.market_id === 2) {
      const name = sport === 'NHL' ? 'Puck line' : 'Spread';
      const mainSels: Selection[] = [];
      const altSels: Selection[] = [];
      for (const p of parts) {
        const side = sideOf(p.id);
        if (!side) continue;
        for (const l of p.lines ?? []) {
          const pr = fd(l);
          const v = num(l.value);
          if (!priced(pr) || v === null) continue;
          const base: Omit<Selection, 'id'> = { label: `${teamOf(side).name} ${signed(v)}`, short: `${teamOf(side).abbr} ${signed(v)}`, price: pr.price, line: v, side, ...closed(pr) };
          if (pr.is_main_line) mainSels.push({ id: `${id}-sp-${tag(side)}`, ...base });
          else altSels.push({ id: `${id}-asp-${tag(side)}-${v}`, ...base });
        }
      }
      if (mainSels.length) main.push({ id: `${id}-sp`, type: 'spread', name, selections: mainSels.sort(bySide) });
      if (altSels.length) alts.push({ id: `${id}-alt-sp`, type: 'spread', name: `Alternate ${name.toLowerCase()}`, alt: true, selections: altSels.sort((x, y) => (x.line ?? 0) - (y.line ?? 0)) });
    } else if (m.market_id === 3) {
      const name = sport === 'NHL' ? 'Total goals' : 'Total points';
      const mainSels: Selection[] = [];
      const altSels: Selection[] = [];
      for (const p of parts) {
        const side = /^over/i.test(p.name) ? 'over' : /^under/i.test(p.name) ? 'under' : null;
        if (!side) continue;
        for (const l of p.lines ?? []) {
          const pr = fd(l);
          const v = num(l.value);
          if (!priced(pr) || v === null) continue;
          const word = side === 'over' ? 'Over' : 'Under';
          const base: Omit<Selection, 'id'> = { label: `${word} ${v} ${goalWord}`, short: `${side === 'over' ? 'o' : 'u'}${v}`, price: pr.price, line: v, side, ...closed(pr) };
          if (pr.is_main_line) mainSels.push({ id: `${id}-tot-${side === 'over' ? 'o' : 'u'}`, ...base });
          else altSels.push({ id: `${id}-atot-${side === 'over' ? 'o' : 'u'}-${v}`, ...base });
        }
      }
      if (mainSels.length) main.push({ id: `${id}-tot`, type: 'total', name, selections: mainSels.sort(bySide) });
      if (altSels.length) alts.push({ id: `${id}-alt-tot`, type: 'total', name: `Alternate ${name.toLowerCase()}`, alt: true, selections: altSels.sort((x, y) => (x.line ?? 0) - (y.line ?? 0) || bySide(x, y)) });
    } else if (PROPS[m.market_id] && !COLLEGE.has(sport)) { // never college player props, even if the feed sends them
      const { stat, kind } = PROPS[m.market_id];
      const yesSels: Selection[] = [];
      const yesId = `${id}-${slug(kind === 'goals' ? 'Anytime goal' : stat)}`;
      for (const p of parts) {
        const player = p.name;
        if (!player) continue;
        const k = `${id}-${slug(player)}-${slug(stat)}`;
        const lines = (p.lines ?? []).map((l) => ({ l, pr: fd(l) })).filter((x): x is { l: RdLine; pr: RdPrice } => priced(x.pr));
        if (kind === 'yes') {
          const y = lines.find((x) => /^yes$/i.test(x.l.value.trim()));
          if (y) yesSels.push({ id: `${yesId}-${slug(player)}`, label: `${player} anytime touchdown`, short: `${lastName(player)} TD`, price: y.pr.price, player, side: 'yes', ...closed(y.pr) });
          continue;
        }
        const overs = lines.filter((x) => /^over/i.test(x.l.value)).map((x) => ({ ...x, v: num(x.l.value) })).filter((x) => x.v !== null) as { l: RdLine; pr: RdPrice; v: number }[];
        const unders = lines.filter((x) => /^under/i.test(x.l.value)).map((x) => ({ ...x, v: num(x.l.value) })).filter((x) => x.v !== null) as { l: RdLine; pr: RdPrice; v: number }[];
        let ladderFrom = 0;
        if (kind === 'goals') {
          const any = overs.find((x) => x.v === 0.5);
          if (any) yesSels.push({ id: `${yesId}-${slug(player)}`, label: `${player} anytime goal`, short: `${lastName(player)} goal`, price: any.pr.price, player, side: 'yes', ...closed(any.pr) });
          ladderFrom = 1; // 2+ goals and up
        } else {
          const mo = overs.find((x) => x.pr.is_main_line);
          const mu = mo && unders.find((x) => x.v === mo.v && x.pr.is_main_line);
          if (mo) {
            const sels: Selection[] = [{ id: `${k}-o`, label: `${player} Over ${mo.v} ${stat.toLowerCase()}`, short: `${lastName(player)} o${mo.v}`, price: mo.pr.price, player, line: mo.v, side: 'over', ...closed(mo.pr) }];
            if (mu) sels.push({ id: `${k}-u`, label: `${player} Under ${mu.v} ${stat.toLowerCase()}`, short: `${lastName(player)} u${mu.v}`, price: mu.pr.price, player, line: mu.v, side: 'under', ...closed(mu.pr) });
            props.push({ id: k, type: 'player_prop', name: stat, player, stat, selections: sels });
          }
        }
        // FanDuel's "N+" ladder: each rung is the Over (N − 0.5) line, alternates only (and 2+ goals for hockey).
        const rungs = overs
          .filter((x) => (kind === 'goals' ? x.v >= ladderFrom : !x.pr.is_main_line) && Math.abs((x.v + 0.5) % 1) < 1e-9)
          .sort((x, y) => x.v - y.v);
        if (rungs.length) {
          const lk = `${id}-${slug(player)}-alt-${slug(stat)}`;
          alts.push({
            id: lk, type: 'player_prop', name: `Alt ${stat.toLowerCase()}`, player, stat, alt: true,
            selections: rungs.map((x) => ({ id: `${lk}-${x.v + 0.5}`, label: `${player} ${x.v + 0.5}+ ${stat.toLowerCase()}`, short: `${lastName(player)} ${x.v + 0.5}+`, price: x.pr.price, player, line: x.v, side: 'over' as const, ...closed(x.pr) })),
          });
        }
      }
      if (yesSels.length) props.push({ id: yesId, type: 'player_prop', name: kind === 'goals' ? 'Anytime goal' : stat, stat: kind === 'goals' ? 'Anytime goal' : stat, selections: yesSels });
    }
  }
  game.markets = [...main, ...props, ...alts];
  return game;
}

export const toGames = (events: RdEvent[]): Game[] => events.map(toGame).filter((g): g is Game => !!g && g.markets.length > 0);

/**
 * The board after a refresh. `full` (every line, alternates included; refreshed every 15 minutes) gives the ladders;
 * `main` (main lines only; refreshed every minute) is newer, so its markets replace the same markets in `full`.
 * Games only `main` has (posted since the last full read) are added; games only `full` has are kept (main reads
 * drop closed lines, and the app hides games that have started).
 */
export function mergeBoards(full: Game[], main: Game[]): Game[] {
  const byId = new Map(full.map((g) => [g.id, g]));
  const out: Game[] = [];
  for (const m of main) {
    const f = byId.get(m.id);
    byId.delete(m.id);
    if (!f) { out.push(m); continue; }
    const fresh = new Map(m.markets.map((x) => [x.id, x]));
    const kept = f.markets.filter((x) => !fresh.has(x.id));
    const mainMarkets = m.markets;
    // Keep the order: main game lines, props, then the alternates from the full read.
    out.push({ ...f, ...m, markets: [...mainMarkets.filter((x) => !x.alt), ...kept.filter((x) => !x.alt), ...kept.filter((x) => x.alt), ...mainMarkets.filter((x) => x.alt)] });
  }
  for (const f of byId.values()) out.push(f);
  return out.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** TheRundown's `offset` (minutes behind UTC) for New York on a date, so a date means that day in Eastern time. */
export function etOffsetMinutes(date: string): number {
  const noon = new Date(`${date}T12:00:00Z`);
  const ny = new Date(noon.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const utc = new Date(noon.toLocaleString('en-US', { timeZone: 'UTC' }));
  return Math.round((utc.getTime() - ny.getTime()) / 60000);
}

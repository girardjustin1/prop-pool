/**
 * Search the way people type at FanDuel. An index over the board (players with their
 * nicknames and initials, teams with cities and nicknames, every market's stat) and a query
 * parser that reads intent:
 *
 *   "luka 30+ pts"            player Luka Doncic · Points · the 30+ rung (Over 29.5) first
 *   "mahomes over 250 pass yds" player · Passing yards · Over, 250+ rung first
 *   "jokick"                  typo → Nikola Jokic (Damerau–Levenshtein ≤ 1, ≤ 2 for long words)
 *   "sga" / "kat"             initials → Shai Gilgeous-Alexander / Karl-Anthony Towns
 *   "wemby boards"            nickname + stat synonym → Victor Wembanyama rebounds
 *   "chiefs ml"               team + market → Chiefs moneyline first
 *   "over 47.5"               the total at that number
 *   "anytime td"              every anytime touchdown market
 *
 * Ranking: exact name > prefix > nickname > typo; a player in the query puts that player's
 * markets first, main lines before alt rungs unless a milestone (30+) asks for a rung.
 * Pure: nothing here knows about the UI.
 */
import type { Game, Market, Selection, Sport, Team } from './types';
import { PLAYER_NICKNAMES, STAT_LABEL, STAT_PHRASES, TEAM_ALIASES, sportKey, type StatKey } from './aliases';

export interface Hit {
  game: Game;
  market: Market;
  selection: Selection;
}

/** Lower case, accents off, apostrophes and dots in names dropped, hyphens between letters split. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, '')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/-(?!\d)/g, ' ')
    .replace(/[^a-z0-9.+\- ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Optimal-string-alignment distance (Damerau–Levenshtein with adjacent swaps). */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Typos allowed for a word of this length: none under 4 letters, 1 up to 6, 2 from 7. */
const allowedTypos = (len: number) => (len < 4 ? 0 : len < 7 ? 1 : 2);

/** Match quality, best first. */
export const Q = { exact: 4, prefix: 3, alias: 2, typo: 1 } as const;

// ---- The index -----------------------------------------------------------------------------

export interface PlayerEntry {
  kind: 'player';
  name: string;
  sport: Sport;
  gameIds: string[];
  /** Folded name forms that count as exact: full, first, last, each part. */
  names: string[];
  /** Folded nicknames and initials. */
  aliases: string[];
}

export interface TeamEntry {
  kind: 'team';
  key: string;
  team: Team;
  sport: Sport;
  city: string;
  /** gameId → which side this team is in that game. */
  sides: Record<string, 'away' | 'home'>;
  names: string[];
  aliases: string[];
}

export interface SearchIndex {
  players: PlayerEntry[];
  teams: TeamEntry[];
  /** Stats present on the board, with how many games offer each. */
  stats: Map<StatKey, Set<string>>;
}

const MARKET_STAT: Record<string, StatKey> = {
  points: 'points', rebounds: 'rebounds', assists: 'assists', threes: 'threes', blocks: 'blocks', steals: 'steals',
  'passing yards': 'passing yards', 'rushing yards': 'rushing yards', 'receiving yards': 'receiving yards', receptions: 'receptions',
  'anytime touchdown': 'touchdown', 'anytime goal': 'goal', 'anytime goalscorer': 'goal', 'shots on goal': 'shots on goal',
  moneyline: 'moneyline', 'match result': 'moneyline', spread: 'spread', 'puck line': 'spread', 'total points': 'total', 'total goals': 'total',
};

/** Which stat a market measures (an alt ladder: the stat its rungs climb). */
export function statOf(m: Market): StatKey | null {
  return MARKET_STAT[fold(m.stat ?? m.name)] ?? null;
}

function playerForms(name: string): { names: string[]; aliases: string[] } {
  const full = fold(name);
  const parts = full.split(' ');
  const names = new Set([full, parts[0], parts.slice(1).join(' '), ...parts.filter((p) => p.length >= 3)]);
  const aliases = new Set((PLAYER_NICKNAMES[name] ?? []).map(fold));
  if (parts.length >= 3) aliases.add(parts.map((p) => p[0]).join('')); // SGA, KAT
  return { names: [...names].filter(Boolean), aliases: [...aliases].filter((a) => !names.has(a)) };
}

const cache = new WeakMap<Game[], SearchIndex>();

export function indexOf(games: Game[]): SearchIndex {
  const hit = cache.get(games);
  if (hit) return hit;
  const players = new Map<string, PlayerEntry>();
  const teams = new Map<string, TeamEntry>();
  const stats = new Map<StatKey, Set<string>>();
  for (const g of games) {
    for (const [t, side] of [[g.away, 'away'], [g.home, 'home']] as const) {
      const key = sportKey(g.sport, t.abbr);
      const extra = TEAM_ALIASES[key];
      const entry = teams.get(key) ?? {
        kind: 'team' as const, key, team: t, sport: g.sport, city: extra?.city ?? '', sides: {},
        names: [...new Set([fold(t.abbr), fold(t.name), ...(extra ? [fold(extra.city), fold(`${extra.city} ${t.name}`)] : []), fold(`${t.abbr} ${t.name}`)])],
        aliases: (extra?.aliases ?? []).map(fold),
      };
      entry.sides[g.id] = side;
      teams.set(key, entry);
    }
    for (const m of g.markets) {
      const st = statOf(m);
      if (st) stats.set(st, (stats.get(st) ?? new Set()).add(g.id));
      for (const s of m.selections) {
        const name = s.player ?? m.player;
        if (!name) continue;
        const entry = players.get(name) ?? { kind: 'player' as const, name, sport: g.sport, gameIds: [], ...playerForms(name) };
        if (!entry.gameIds.includes(g.id)) entry.gameIds.push(g.id);
        players.set(name, entry);
      }
    }
  }
  const idx = { players: [...players.values()], teams: [...teams.values()], stats };
  cache.set(games, idx);
  return idx;
}

/** How well a typed phrase names this entry (0 = not at all). `prefixMin`: shortest word a prefix may be. */
export function matchQuality(e: { names: string[]; aliases: string[] }, phrase: string, prefixMin = 3): number {
  if (e.names.includes(phrase)) return Q.exact;
  const words = e.names.flatMap((n) => n.split(' '));
  if (phrase.length >= prefixMin && (e.names.some((n) => n.startsWith(phrase)) || words.some((w) => w.startsWith(phrase)))) return Q.prefix;
  if (e.aliases.includes(phrase)) return Q.alias;
  if (phrase.length >= prefixMin && e.aliases.some((a) => a.startsWith(phrase))) return Q.alias;
  const typos = allowedTypos(phrase.length);
  if (typos && !phrase.includes(' ') && [...words, ...e.aliases].some((w) => Math.abs(w.length - phrase.length) <= typos && editDistance(w, phrase) <= typos)) return Q.typo;
  return 0;
}

// ---- The parser ----------------------------------------------------------------------------

export interface ParsedQuery {
  raw: string;
  tokens: string[];
  players: { name: string; q: number }[];
  teams: { key: string; q: number }[];
  stat?: StatKey;
  side?: 'over' | 'under';
  line?: number;
  /** "30+" (or "over 250"): the N+ rung, i.e. Over N − 0.5. */
  milestone?: number;
  /** Words nothing understood. */
  rest: string[];
  /** Names found through a typo, for "Showing results for …". */
  corrected: string[];
}

export function parseQuery(games: Game[], raw: string): ParsedQuery {
  const idx = indexOf(games);
  const tokens = fold(raw).split(' ').filter(Boolean);
  const used = tokens.map(() => false);
  const out: ParsedQuery = { raw, tokens, players: [], teams: [], rest: [], corrected: [] };

  // 1. Numbers and sides: 30+, o47.5, over / under, a bare line, a price (ignored).
  tokens.forEach((t, i) => {
    let m: RegExpMatchArray | null;
    if ((m = t.match(/^(\d+)\+$/))) { out.milestone = Number(m[1]); used[i] = true; }
    else if ((m = t.match(/^([ou])(\d+(?:\.\d+)?)$/))) { out.side = m[1] === 'o' ? 'over' : 'under'; out.line = Number(m[2]); used[i] = true; }
    else if (t === 'over' || t === 'o' || t === 'overs') { out.side = 'over'; used[i] = true; }
    else if (t === 'under' || t === 'u' || t === 'unders') { out.side = 'under'; used[i] = true; }
    else if (/^[+-]\d{3,}$/.test(t)) used[i] = true; // a price like +150: not a line
    else if (/^-?\d+(\.\d+)?$/.test(t)) {
      if (tokens[i + 1] === '+') { out.milestone = Number(t); used[i] = used[i + 1] = true; }
      else { out.line = Number(t); used[i] = true; }
    } else if (t === '+' || t === 'plus') used[i] = true;
  });
  if (out.milestone === undefined && out.side === 'over' && out.line !== undefined && Number.isInteger(out.line) && out.line > 0) out.milestone = out.line;

  // 2. Stat phrases, longest first ("pass yds" before "pass").
  const runs = (n: number) => tokens.map((_, i) => i).filter((i) => i + n <= tokens.length && used.slice(i, i + n).every((u) => !u));
  for (let n = 3; n >= 1 && !out.stat; n--) {
    for (const i of runs(n)) {
      const phrase = tokens.slice(i, i + n).join(' ');
      const hit = STAT_PHRASES.find(([p]) => p === phrase);
      if (hit) { out.stat = hit[1]; for (let k = i; k < i + n; k++) used[k] = true; break; }
    }
  }

  // 3. Players and teams by exact name or nickname, longest phrase first.
  const take = (i: number, n: number, minQ: number, prefixMin: number) => {
    const phrase = tokens.slice(i, i + n).join(' ');
    const ps = idx.players.map((e) => ({ e, q: matchQuality(e, phrase, prefixMin) })).filter((x) => x.q >= minQ);
    const ts = idx.teams.map((e) => ({ e, q: matchQuality(e, phrase, prefixMin) })).filter((x) => x.q >= minQ);
    const best = Math.max(0, ...ps.map((x) => x.q), ...ts.map((x) => x.q));
    if (!best) return false;
    for (const x of ps) if (x.q === best && !out.players.some((p) => p.name === x.e.name)) out.players.push({ name: x.e.name, q: x.q });
    for (const x of ts) if (x.q === best && !out.teams.some((t) => t.key === x.e.key)) out.teams.push({ key: x.e.key, q: x.q });
    if (best === Q.typo) out.corrected.push(...ps.filter((x) => x.q === best).map((x) => x.e.name), ...ts.filter((x) => x.q === best).map((x) => `${x.e.team.abbr} ${x.e.team.name}`));
    for (let k = i; k < i + n; k++) used[k] = true;
    return true;
  };
  for (let n = 3; n >= 1; n--) for (const i of runs(n)) if (used.slice(i, i + n).every((u) => !u)) take(i, n, Q.alias, 99);
  // 4. Then single words by prefix or typo.
  for (const i of runs(1)) take(i, 1, Q.typo, 3);

  // A player named in the query beats a team matched by the same kind of guess.
  if (out.players.length && out.teams.length) {
    const pq = Math.max(...out.players.map((p) => p.q));
    out.teams = out.teams.filter((t) => t.q > pq);
  }
  out.rest = tokens.filter((_, i) => !used[i]);
  return out;
}

// ---- Ranking -------------------------------------------------------------------------------

export interface ScoredHit extends Hit {
  score: number;
}

function statMatches(q: StatKey, m: Market, hasPlayer: boolean): boolean {
  const ms = statOf(m);
  if (!ms) return false;
  if (q === ms) return true;
  if (q === 'yards') return ms.endsWith('yards');
  if (!hasPlayer && q === 'points' && ms === 'total') return /points/i.test(m.name); // "over 224.5 points"
  if (!hasPlayer && q === 'goal' && ms === 'total') return /goals/i.test(m.name);
  return false;
}

const haystack = (g: Game, m: Market, s: Selection) => fold([g.away.name, g.away.abbr, g.home.name, g.home.abbr, g.sport, g.label ?? '', m.name, m.player ?? '', s.label, s.short].join(' '));

/** Run a parsed query over the board. */
export function runSearch(games: Game[], p: ParsedQuery, sport: Sport | 'ALL' = 'ALL', limit = 60): ScoredHit[] {
  const idx = indexOf(games);
  const players = new Map(p.players.map((x) => [x.name, x.q]));
  const teams = p.teams.map((t) => ({ ...t, entry: idx.teams.find((e) => e.key === t.key)! }));
  const anyIntent = players.size || teams.length || p.stat || p.side || p.line !== undefined || p.milestone !== undefined;
  if (!anyIntent && !p.rest.length) return [];
  const out: (ScoredHit & { order: number })[] = [];
  let order = 0;
  for (const game of games) {
    if (sport !== 'ALL' && game.sport !== sport) continue;
    for (const market of game.markets) {
      for (const selection of market.selections) {
        order++;
        const who = selection.player ?? market.player;
        let score = 0;
        if (!anyIntent) {
          // Plain words: every word must appear somewhere (team, market, label).
          const hay = haystack(game, market, selection);
          if (!p.rest.every((w) => hay.includes(w))) continue;
          score = p.rest.filter((w) => fold(selection.label).includes(w)).length * 2;
          out.push({ game, market, selection, score, order });
          continue;
        }
        if (players.size) {
          if (!who || !players.has(who)) continue;
          score += 1000 + players.get(who)! * 100;
        } else if (teams.length) {
          const t = teams.find((x) => x.entry.sides[game.id]);
          if (!t) continue;
          score += 500 + t.q * 50;
          const side = t.entry.sides[game.id];
          if (selection.side === side) score += 60;
          if (market.type === 'player_prop') score -= 40;
        }
        if (p.stat) {
          if (!statMatches(p.stat, market, players.size > 0)) continue;
          score += 200;
        }
        if (p.milestone !== undefined) {
          const target = p.milestone - 0.5;
          if (selection.line === target && selection.side === 'over') score += 300;
          else if (!market.alt && selection.side === 'over') score += 40;
          else if (market.alt) score -= 50 + Math.abs((selection.line ?? 0) - target);
        } else if (p.line !== undefined) {
          if (selection.line === undefined) { if (!players.size && !teams.length && !p.stat) continue; }
          else {
            const d = Math.abs(selection.line - p.line);
            if (!players.size && !teams.length && !p.stat && d > 0.5) continue;
            score += d === 0 ? 300 : Math.max(0, 100 - d * 10);
          }
          if (market.alt) score -= 30;
        } else if (market.alt) score -= 60; // main lines first
        if (p.side) {
          if (selection.side === p.side) score += 80;
          else if (selection.side === 'over' || selection.side === 'under') {
            if (!players.size && !teams.length && !p.stat && p.line === undefined) continue;
            score -= 80;
          } else if (!players.size && !teams.length && !p.stat && p.line === undefined) continue;
        }
        if (p.rest.length) {
          const hay = haystack(game, market, selection);
          score += p.rest.filter((w) => hay.includes(w)).length * 10;
        }
        out.push({ game, market, selection, score, order });
      }
    }
  }
  return out
    .sort((a, b) => b.score - a.score || a.game.startsAt.localeCompare(b.game.startsAt) || a.order - b.order)
    .slice(0, limit)
    .map(({ order: _o, ...h }) => h);
}

// ---- Suggestions ---------------------------------------------------------------------------

export interface Suggestion {
  kind: 'player' | 'team' | 'market';
  /** What the row says ("Luka Doncic", "KC Chiefs", "Luka Doncic · Points"). */
  label: string;
  /** What tapping it searches for. */
  query: string;
  sport?: Sport;
  gameId?: string;
  team?: Team;
  /** Games offering this market (market rows). */
  count?: number;
  q: number;
}

/**
 * FanDuel's suggestions as you type, grouped. Players and teams by prefix (then nickname, then
 * typo); markets by stat word. Once a player is typed, the next word suggests their markets
 * ("luka p" → Luka Doncic · Points, Luka Doncic · Alt points).
 */
export function suggest(games: Game[], raw: string, max = 6): { players: Suggestion[]; teams: Suggestion[]; markets: Suggestion[] } {
  const idx = indexOf(games);
  const q = fold(raw);
  const none = { players: [], teams: [], markets: [] };
  if (!q) return none;
  const words = q.split(' ');
  const last = words[words.length - 1];

  // A player already typed: suggest their markets.
  if (words.length > 1) {
    const head = parseQuery(games, words.slice(0, -1).join(' '));
    if (head.players.length === 1) {
      const name = head.players[0].name;
      const entry = idx.players.find((e) => e.name === name)!;
      const markets = games.filter((g) => entry.gameIds.includes(g.id)).flatMap((g) => g.markets.filter((m) => (m.player ?? m.selections[0]?.player) === name || m.selections.some((s) => s.player === name)).map((m) => ({ g, m })));
      const rows = markets
        .filter(({ m }) => {
          const st = statOf(m);
          const label = fold(m.name);
          return label.startsWith(last) || label.split(' ').some((w) => w.startsWith(last)) || (st && STAT_PHRASES.some(([ph, k]) => k === st && ph.startsWith(last)));
        })
        .map(({ g, m }): Suggestion => ({ kind: 'market', label: `${name} · ${m.name}`, query: `${name} ${m.alt ? `alt ${m.stat}` : m.stat ?? m.name}`, sport: g.sport, gameId: g.id, q: Q.prefix }));
      if (rows.length) return { players: [], teams: [], markets: rows.slice(0, max) };
    }
  }

  const scoreP = idx.players.map((e) => ({ e, q: matchQuality(e, q, 1) })).filter((x) => x.q);
  const scoreT = idx.teams.map((e) => ({ e, q: matchQuality(e, q, 1) })).filter((x) => x.q);
  const best = Math.max(0, ...scoreP.map((x) => x.q), ...scoreT.map((x) => x.q));
  const keep = <T extends { q: number }>(xs: T[]) => xs.filter((x) => x.q >= Math.min(best, Q.alias) || x.q === best);
  const players = keep(scoreP)
    .sort((a, b) => b.q - a.q || Number(!fold(a.e.name).startsWith(q)) - Number(!fold(b.e.name).startsWith(q)) || a.e.name.localeCompare(b.e.name))
    .slice(0, max)
    .map(({ e, q: qq }): Suggestion => ({ kind: 'player', label: e.name, query: e.name, sport: e.sport, gameId: e.gameIds[0], q: qq }));
  const teams = keep(scoreT)
    .sort((a, b) => b.q - a.q || a.e.team.name.localeCompare(b.e.team.name))
    .slice(0, max)
    .map(({ e, q: qq }): Suggestion => ({ kind: 'team', label: `${e.team.abbr} ${e.team.name}`, query: `${e.team.abbr} ${e.team.name}`, sport: e.sport, gameId: Object.keys(e.sides)[0], team: e.team, q: qq }));
  const statHits = new Map<StatKey, number>();
  for (const [ph, k] of STAT_PHRASES) {
    if (!idx.stats.has(k) || statHits.has(k)) continue;
    if (ph.startsWith(q) || (q.length >= 3 && ph.split(' ').some((w) => w.startsWith(q)))) statHits.set(k, ph === q ? Q.exact : Q.prefix);
  }
  const markets = [...statHits.entries()]
    .map(([k, qq]): Suggestion => ({ kind: 'market', label: STAT_LABEL[k], query: STAT_LABEL[k], count: idx.stats.get(k)!.size, q: qq }))
    .slice(0, max);
  return { players, teams, markets };
}

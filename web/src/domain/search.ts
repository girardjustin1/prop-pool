/**
 * Search across every market on the board: teams, players, market names.
 * "mahomes yds" finds Patrick Mahomes' passing yards; "chiefs" finds every Chiefs line.
 */
import type { Game, Market, Selection, Sport } from './types';
import { SPORT_LABEL } from './rules';

export interface Hit {
  game: Game;
  market: Market;
  selection: Selection;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9.+ -]/g, ' ');

/** Words people type for market names. */
const ALIASES: Record<string, string> = {
  yds: 'yards', yd: 'yards', td: 'touchdown', tds: 'touchdown', pts: 'points', reb: 'rebounds', rebs: 'rebounds', ast: 'assists',
  ml: 'moneyline', o: 'over', u: 'under', '3s': 'threes', '3pm': 'threes', sog: 'shots', pass: 'passing', rush: 'rushing', rec: 'receiving',
};

function haystack(g: Game, m: Market, s: Selection): string {
  return norm([g.away.name, g.away.abbr, g.home.name, g.home.abbr, g.sport, SPORT_LABEL[g.sport], g.label ?? '', m.name, m.player ?? '', s.label, s.short].join(' '));
}

export function search(games: Game[], query: string, sport: Sport | 'ALL' = 'ALL', limit = 60): Hit[] {
  const words = norm(query).split(/\s+/).filter(Boolean).map((w) => ALIASES[w] ?? w);
  if (!words.length) return [];
  const hits: (Hit & { score: number })[] = [];
  for (const game of games) {
    if (sport !== 'ALL' && game.sport !== sport) continue;
    for (const market of game.markets) {
      for (const selection of market.selections) {
        const hay = haystack(game, market, selection);
        if (!words.every((w) => hay.includes(w))) continue;
        // Player and selection-name matches rank above team-only matches.
        const label = norm(selection.label);
        const score = words.filter((w) => label.includes(w)).length * 2 + (market.player && words.some((w) => norm(market.player!).includes(w)) ? 3 : 0);
        hits.push({ game, market, selection, score });
      }
    }
  }
  return hits.sort((a, b) => b.score - a.score || a.game.startsAt.localeCompare(b.game.startsAt)).slice(0, limit);
}

/** How many markets each sport has on the board (the filter chips' counts). */
export function countBySport(games: Game[]): Partial<Record<Sport, number>> {
  const out: Partial<Record<Sport, number>> = {};
  for (const g of games) out[g.sport] = (out[g.sport] ?? 0) + 1;
  return out;
}

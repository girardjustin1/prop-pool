/**
 * Search across every market on the board. The work is in searchIndex.ts (index, parser,
 * ranking, suggestions); this keeps the simple entry point the screens and tests use.
 *   search(games, 'mahomes pass yds') → Patrick Mahomes' passing yards, main line first
 *   search(games, 'chiefs')           → every line in the Chiefs' game
 */
import type { Game, Sport } from './types';
import { parseQuery, runSearch, type Hit } from './searchIndex';

export type { Hit, ParsedQuery, Suggestion } from './searchIndex';
export { parseQuery, runSearch, suggest, indexOf, statOf, fold } from './searchIndex';

export function search(games: Game[], query: string, sport: Sport | 'ALL' = 'ALL', limit = 60): Hit[] {
  if (!query.trim()) return [];
  return runSearch(games, parseQuery(games, query), sport, limit);
}

/** How many markets each sport has on the board (the filter chips' counts). */
export function countBySport(games: Game[]): Partial<Record<Sport, number>> {
  const out: Partial<Record<Sport, number>> = {};
  for (const g of games) out[g.sport] = (out[g.sport] ?? 0) + 1;
  return out;
}

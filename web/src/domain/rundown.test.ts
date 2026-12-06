/**
 * The TheRundown → board converter (supabase/functions/_shared/rundown.ts), on made-up events shaped like the live
 * API's (no real prices). The output has to look like the sample board, so search and every screen keep working.
 */
import { describe, expect, it } from 'vitest';
import { etOffsetMinutes, mergeBoards, toGame, type RdEvent } from '../../../supabase/functions/_shared/rundown.ts';
import { search } from './search';
import type { Game } from './types';

const fd = (price: number, main = false, closed = false) => ({ '23': { price, is_main_line: main, ...(closed ? { closed_at: '2026-12-06T17:00:00Z' } : {}) } });

const nfl: RdEvent = {
  event_id: 'abc123',
  sport_id: 2,
  event_date: '2026-12-06T18:00:00Z',
  teams: [
    { team_id: 10, name: 'Buffalo', mascot: 'Bills', abbreviation: 'BUF', is_away: true, is_home: false },
    { team_id: 20, name: 'Kansas City', mascot: 'Chiefs', abbreviation: 'KC', is_away: false, is_home: true },
  ],
  affiliate_deep_links: { '23': 'https://sportsbook.fanduel.com/football/nfl/buffalo-bills-@-kansas-city-chiefs-123' },
  markets: [
    { market_id: 1, name: 'moneyline', participants: [{ id: 20, type: 'TYPE_TEAM', name: 'Kansas City Chiefs', lines: [{ value: '', prices: fd(-140, true) }] }, { id: 10, type: 'TYPE_TEAM', name: 'Buffalo Bills', lines: [{ value: '', prices: fd(120, true) }] }] },
    { market_id: 2, name: 'handicap', participants: [
      { id: 10, type: 'TYPE_TEAM', name: 'Buffalo Bills', lines: [{ value: '+2.5', prices: fd(-110, true) }, { value: '+6.5', prices: fd(-250) }] },
      { id: 20, type: 'TYPE_TEAM', name: 'Kansas City Chiefs', lines: [{ value: '-2.5', prices: fd(-110, true) }] },
    ] },
    { market_id: 3, name: 'totals', participants: [
      { id: 1, type: 'TYPE_RESULT', name: 'Over', lines: [{ value: '47.5', prices: fd(-108, true) }] },
      { id: 2, type: 'TYPE_RESULT', name: 'Under', lines: [{ value: '47.5', prices: fd(-112, true) }] },
    ] },
    { market_id: 51, name: 'passing_yards', participants: [{ id: 501, type: 'TYPE_PLAYER', name: 'Patrick Mahomes', lines: [
      { value: 'Over 265.5', prices: fd(-114, true) }, { value: 'Under 265.5', prices: fd(-114, true) },
      { value: 'Over 249.5', prices: fd(-190) }, { value: 'Over 299.5', prices: fd(210) }, { value: 'Over 274.5', prices: fd(130, false, true) },
    ] }] },
    { market_id: 55, name: 'touchdowns', participants: [{ id: 502, type: 'TYPE_PLAYER', name: 'James Cook', lines: [{ value: 'Yes', prices: fd(-125, true) }] }] },
    { market_id: 58, name: 'player_receptions', participants: [{ id: 503, type: 'TYPE_PLAYER', name: 'Travis Kelce', lines: [{ value: 'Over 5.5', prices: { '19': { price: -120, is_main_line: true } } }] }] },
  ],
};

const nhl: RdEvent = {
  event_id: 'hk1', sport_id: 6, event_date: '2026-12-07T00:00:00Z',
  teams: [
    { team_id: 1, name: 'Edmonton', mascot: 'Oilers', abbreviation: 'EDM', is_away: true, is_home: false },
    { team_id: 2, name: 'Toronto', mascot: 'Maple Leafs', abbreviation: 'TOR', is_away: false, is_home: true },
  ],
  affiliate_deep_link_types: { '23': 'catalog' }, affiliate_deep_links: { '23': 'https://sportsbook.fanduel.com/' },
  markets: [{ market_id: 86, name: 'player_goals', participants: [{ id: 9, type: 'TYPE_PLAYER', name: 'Connor McDavid', lines: [
    { value: 'Over 0.5', prices: fd(140, true) }, { value: 'Under 0.5', prices: fd(-180, true) }, { value: 'Over 1.5', prices: fd(600) },
  ] }] }],
};

describe('TheRundown → board', () => {
  const g = toGame(nfl) as unknown as Game;

  it('makes a game the board understands: teams, kickoff, FanDuel link', () => {
    expect(g.id).toBe('rd-abc123');
    expect(g.sport).toBe('NFL');
    expect(g.away).toEqual({ name: 'Bills', abbr: 'BUF' });
    expect(g.home).toEqual({ name: 'Chiefs', abbr: 'KC' });
    expect(g.fanduelUrl).toContain('fanduel.com');
  });

  it('game lines use the sample board ids, away first, main lines only in the main markets', () => {
    const ml = g.markets.find((m) => m.type === 'moneyline')!;
    expect(ml.selections.map((s) => [s.id, s.price])).toEqual([['rd-abc123-ml-a', 120], ['rd-abc123-ml-h', -140]]);
    const sp = g.markets.find((m) => m.id === 'rd-abc123-sp')!;
    expect(sp.selections.map((s) => s.short)).toEqual(['BUF +2.5', 'KC -2.5']);
    const tot = g.markets.find((m) => m.id === 'rd-abc123-tot')!;
    expect(tot.selections.map((s) => [s.id, s.label])).toEqual([['rd-abc123-tot-o', 'Over 47.5 points'], ['rd-abc123-tot-u', 'Under 47.5 points']]);
    expect(g.markets.find((m) => m.id === 'rd-abc123-alt-sp')?.selections.map((s) => s.short)).toEqual(['BUF +6.5']);
  });

  it('a player prop: the main Over/Under, plus an N+ ladder from the alternates (closed ones tagged)', () => {
    const ou = g.markets.find((m) => m.id === 'rd-abc123-patrick-mahomes-passing-yards')!;
    expect(ou.selections.map((s) => s.label)).toEqual(['Patrick Mahomes Over 265.5 passing yards', 'Patrick Mahomes Under 265.5 passing yards']);
    const ladder = g.markets.find((m) => m.id === 'rd-abc123-patrick-mahomes-alt-passing-yards')!;
    expect(ladder.alt).toBe(true);
    expect(ladder.selections.map((s) => [s.short, s.line, !!s.closed])).toEqual([['Mahomes 250+', 249.5, false], ['Mahomes 275+', 274.5, true], ['Mahomes 300+', 299.5, false]]);
  });

  it('anytime touchdown is a yes-market; lines FanDuel does not price are left out', () => {
    const td = g.markets.find((m) => m.name === 'Anytime touchdown')!;
    expect(td.selections.map((s) => [s.label, s.side])).toEqual([['James Cook anytime touchdown', 'yes']]);
    expect(g.markets.some((m) => m.player === 'Travis Kelce')).toBe(false);
  });

  it('hockey goals: Over 0.5 is the anytime goal, higher lines are 2+ goals; a catalog link is no link', () => {
    const h = toGame(nhl) as unknown as Game;
    expect(h.fanduelUrl).toBeUndefined();
    expect(h.markets.find((m) => m.name === 'Anytime goal')!.selections.map((s) => s.label)).toEqual(['Connor McDavid anytime goal']);
    expect(h.markets.find((m) => m.alt)!.selections.map((s) => s.short)).toEqual(['McDavid 2+']);
  });

  it('search finds real-board bets the way it finds sample ones', () => {
    expect(search([g], 'mahomes 300+ pass yds')[0]?.selection.short).toBe('Mahomes 300+');
    expect(search([g], 'cook anytime td')[0]?.selection.label).toBe('James Cook anytime touchdown');
    expect(search([g], 'chiefs ml')[0]?.selection.id).toBe('rd-abc123-ml-h');
  });

  it('a main-lines read replaces the same markets and keeps the full read’s ladders', () => {
    const full = [g];
    const fresh = structuredClone(g);
    fresh.markets = fresh.markets.filter((m) => !m.alt);
    fresh.markets.find((m) => m.type === 'moneyline')!.selections[0].price = 135;
    const merged = mergeBoards(full as never, [fresh] as never)[0] as unknown as Game;
    expect(merged.markets.find((m) => m.type === 'moneyline')!.selections[0].price).toBe(135);
    expect(merged.markets.some((m) => m.id === 'rd-abc123-patrick-mahomes-alt-passing-yards')).toBe(true);
  });

  it('college: teams go by school, game lines only (any player prop in the feed is ignored)', () => {
    const cbb: RdEvent = {
      event_id: 'cb1', sport_id: 5, event_date: '2026-12-06T00:00:00Z',
      teams: [
        { team_id: 1, name: 'Duke', mascot: 'Blue Devils', abbreviation: 'DUKE', is_away: true, is_home: false },
        { team_id: 2, name: 'North Carolina', mascot: 'Tar Heels', abbreviation: 'UNC', is_away: false, is_home: true },
      ],
      markets: [
        { market_id: 1, name: 'moneyline', participants: [{ id: 1, type: 'TYPE_TEAM', name: 'Duke', lines: [{ value: '', prices: fd(-150, true) }] }, { id: 2, type: 'TYPE_TEAM', name: 'North Carolina', lines: [{ value: '', prices: fd(130, true) }] }] },
        { market_id: 29, name: 'points', participants: [{ id: 9, type: 'TYPE_PLAYER', name: 'Some Player', lines: [{ value: 'Over 20.5', prices: fd(-110, true) }] }] },
      ],
    };
    const c = toGame(cbb) as unknown as Game;
    expect(c.sport).toBe('NCAAB');
    expect([c.away.name, c.home.name]).toEqual(['Duke', 'North Carolina']);
    expect(c.markets.map((m) => m.type)).toEqual(['moneyline']);
  });

  it('soccer: three-way result, double chance, and yes-or-no player bets', () => {
    const epl: RdEvent = {
      event_id: 'ep1', sport_id: 11, event_date: '2026-12-06T16:30:00Z',
      teams: [
        { team_id: 1, name: 'Chelsea', mascot: '', abbreviation: 'CHE', is_away: true, is_home: false },
        { team_id: 2, name: 'Arsenal', mascot: '', abbreviation: 'ARS', is_away: false, is_home: true },
      ],
      markets: [
        { market_id: 1, name: 'moneyline', participants: [
          { id: 2, type: 'TYPE_TEAM', name: 'Arsenal', lines: [{ value: '', prices: fd(-120, true) }] },
          { id: 99, type: 'TYPE_RESULT', name: 'Draw', lines: [{ value: '', prices: fd(260, true) }] },
          { id: 1, type: 'TYPE_TEAM', name: 'Chelsea', lines: [{ value: '', prices: fd(320, true) }] },
        ] },
        { market_id: 331, name: 'double_chance', participants: [{ id: 5, type: 'TYPE_RESULT', name: 'Double chance', lines: [{ value: '1X', prices: fd(-400, true) }, { value: '12', prices: fd(-300, true) }] }] },
        { market_id: 410, name: 'to_score', participants: [{ id: 7, type: 'TYPE_PLAYER', name: 'Bukayo Saka', lines: [{ value: '', prices: fd(150, true) }] }] },
        { market_id: 405, name: 'first_goal_scorer', participants: [{ id: 8, type: 'TYPE_PLAYER', name: 'Bukayo Saka', lines: [{ value: '', prices: fd(550, true) }] }, { id: 9, type: 'TYPE_RESULT', name: 'No goalscorer', lines: [{ value: '', prices: fd(1100, true) }] }] },
      ],
    };
    const g = toGame(epl) as unknown as Game;
    expect([g.away.name, g.home.name]).toEqual(['Chelsea', 'Arsenal']);
    const res = g.markets.find((m) => m.type === 'moneyline')!;
    expect(res.name).toBe('Match result');
    expect(res.selections.map((x) => x.short)).toEqual(['CHE win', 'Draw', 'ARS win']);
    expect(g.markets.find((m) => m.name === 'Double chance')!.selections.map((x) => x.short)).toEqual(['ARS/Draw', 'No draw']);
    expect(g.markets.find((m) => m.name === 'Anytime goalscorer')!.selections.map((x) => x.label)).toEqual(['Bukayo Saka anytime goalscorer']);
    expect(g.markets.find((m) => m.name === 'First goalscorer')!.selections.map((x) => x.player)).toEqual(['Bukayo Saka']);
    expect(search([g], 'saka anytime goal')[0]?.selection.label).toBe('Bukayo Saka anytime goalscorer');
    expect(search([g], 'saka').length).toBeGreaterThan(0);
  });

  it('dates mean New York days: 300 minutes in winter, 240 in summer', () => {
    expect(etOffsetMinutes('2026-12-06')).toBe(300);
    expect(etOffsetMinutes('2026-07-04')).toBe(240);
  });
});

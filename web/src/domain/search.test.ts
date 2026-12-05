import { describe, expect, it } from 'vitest';
import { editDistance, fold, parseQuery, suggest } from './searchIndex';
import { search } from './search';
import { GAMES } from '../fixtures/games';

const top = (q: string, n = 1) => search(GAMES, q).slice(0, n).map((h) => h.selection.label);

describe('fold and typos', () => {
  it('folds names the way people type them', () => {
    expect(fold("Ja'Marr Chase")).toBe('jamarr chase');
    expect(fold('Amon-Ra St. Brown')).toBe('amon ra st brown');
    expect(fold('Luka Dončić')).toBe('luka doncic');
    expect(fold('Chiefs -2.5')).toBe('chiefs -2.5');
  });
  it('counts swaps as one edit', () => {
    expect(editDistance('jokick', 'jokic')).toBe(1);
    expect(editDistance('jokci', 'jokic')).toBe(1);
    expect(editDistance('wembanyma', 'wembanyama')).toBe(1);
  });
});

describe('parser', () => {
  it('reads player, stat and milestone: "luka 30+ pts"', () => {
    const p = parseQuery(GAMES, 'luka 30+ pts');
    expect(p.players.map((x) => x.name)).toEqual(['Luka Doncic']);
    expect(p.stat).toBe('points');
    expect(p.milestone).toBe(30);
  });
  it('reads side and line, and treats "over 250" as the 250+ rung', () => {
    const p = parseQuery(GAMES, 'mahomes over 250 pass yds');
    expect(p.players.map((x) => x.name)).toEqual(['Patrick Mahomes']);
    expect(p).toMatchObject({ stat: 'passing yards', side: 'over', line: 250, milestone: 250 });
  });
  it('fixes typos and says so', () => {
    const p = parseQuery(GAMES, 'jokick');
    expect(p.players.map((x) => x.name)).toEqual(['Nikola Jokic']);
    expect(p.corrected).toEqual(['Nikola Jokic']);
  });
  it('knows initials and nicknames', () => {
    expect(parseQuery(GAMES, 'sga').players.map((x) => x.name)).toEqual(['Shai Gilgeous-Alexander']);
    expect(parseQuery(GAMES, 'kat').players.map((x) => x.name)).toEqual(['Karl-Anthony Towns']);
    expect(parseQuery(GAMES, 'wemby boards')).toMatchObject({ players: [{ name: 'Victor Wembanyama' }], stat: 'rebounds' });
    expect(parseQuery(GAMES, 'joker dimes')).toMatchObject({ players: [{ name: 'Nikola Jokic' }], stat: 'assists' });
  });
  it('knows teams by name, city and nickname', () => {
    expect(parseQuery(GAMES, 'chiefs ml')).toMatchObject({ teams: [{ key: 'NFL:KC' }], stat: 'moneyline' });
    expect(parseQuery(GAMES, 'kansas city').teams.map((t) => t.key)).toEqual(['NFL:KC']);
    expect(parseQuery(GAMES, 'zags').teams.map((t) => t.key)).toEqual(['NCAAB:GONZ']);
    expect(parseQuery(GAMES, 'leafs').teams.map((t) => t.key)).toEqual(['NHL:TOR']);
  });
});

describe('ranking', () => {
  it('puts the asked-for rung first: "luka 30+ pts"', () => {
    expect(top('luka 30+ pts')).toEqual(['Luka Doncic 30+ points']);
    expect(search(GAMES, 'luka 30+ pts').every((h) => h.selection.player === 'Luka Doncic')).toBe(true);
  });
  it('puts main lines before alt rungs without a milestone', () => {
    expect(top('mahomes pass yds', 2)).toEqual(['Patrick Mahomes Over 264.5 passing yards', 'Patrick Mahomes Under 264.5 passing yards']);
  });
  it('"mahomes over 250 pass yds" → the 250+ rung, then the main Over', () => {
    expect(top('mahomes over 250 pass yds', 2)).toEqual(['Patrick Mahomes 250+ passing yards', 'Patrick Mahomes Over 264.5 passing yards']);
  });
  it('"jokick" finds Jokic', () => {
    expect(search(GAMES, 'jokick')[0].selection.player).toBe('Nikola Jokic');
  });
  it('"chiefs ml" → Chiefs moneyline, then Bills moneyline', () => {
    expect(top('chiefs ml', 2)).toEqual(['Chiefs moneyline', 'Bills moneyline']);
  });
  it('"over 47.5" → that total only', () => {
    const hits = search(GAMES, 'over 47.5');
    expect(hits[0].selection.label).toBe('Over 47.5 points');
    expect(hits.every((h) => h.selection.line === 47.5)).toBe(true);
  });
  it('"wemby boards" → Wembanyama rebounds, main line first', () => {
    expect(top('wemby boards')).toEqual(['Victor Wembanyama Over 11.5 rebounds']);
  });
  it('"anytime td" → every anytime touchdown market', () => {
    const hits = search(GAMES, 'anytime td');
    expect(hits.length).toBe(13);
    expect(hits.every((h) => h.market.name === 'Anytime touchdown')).toBe(true);
  });
  it('"chiefs -2.5" → that spread side', () => {
    expect(top('chiefs -2.5')).toEqual(['Chiefs -2.5']);
  });
  it('"over 224.5 points" → the game total, not a player', () => {
    expect(top('over 224.5 points')).toEqual(['Over 224.5 points']);
  });
  it('nonsense finds nothing', () => {
    expect(search(GAMES, 'cricket')).toEqual([]);
  });
});

describe('suggestions', () => {
  it('suggest players, teams and markets as you type', () => {
    const s = suggest(GAMES, 'jo');
    expect(s.players.map((x) => x.label)).toEqual(expect.arrayContaining(['Josh Allen', 'Nikola Jokic']));
    expect(suggest(GAMES, 'chi').teams.map((x) => x.label)).toContain('KC Chiefs');
    expect(suggest(GAMES, 'reb').markets.map((x) => x.label)).toContain('Rebounds');
  });
  it('after a player, suggest their markets', () => {
    const s = suggest(GAMES, 'luka p');
    expect(s.markets.map((x) => x.label)).toEqual(['Luka Doncic · Points', 'Luka Doncic · Alt points']);
  });
});

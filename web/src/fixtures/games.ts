/**
 * SAMPLE board for the prototype: one Sunday (Dec 6, 2026) across five sports, priced like
 * FanDuel. Matchups and every price are made up — they stand in for TheRundown v2 until the
 * API is hooked up. Stars carry FanDuel-style alt ladders (20+ / 25+ / 30+ …), also sample.
 * Most games carry a FanDuel game-page link (TheRundown's affiliate link);
 * two don't, the way some real games won't. One line is closed, to show the CLOSED state.
 */
import type { Game, Market, MarketType, Selection, Sport, Team } from '../domain/types';

const T = (name: string, abbr: string): Team => ({ name, abbr });

function moneyline(id: string, a: Team, h: Team, ap: number, hp: number, draw?: number): Market {
  const sels: Selection[] = [
    { id: `${id}-ml-a`, label: `${a.name} moneyline`, short: `${a.abbr} ML`, price: ap, side: 'away' },
    { id: `${id}-ml-h`, label: `${h.name} moneyline`, short: `${h.abbr} ML`, price: hp, side: 'home' },
  ];
  if (draw !== undefined) sels.splice(1, 0, { id: `${id}-ml-d`, label: `${a.name} v ${h.name} draw`, short: 'Draw', price: draw, side: 'draw' });
  return { id: `${id}-ml`, type: 'moneyline', name: draw !== undefined ? 'Match result' : 'Moneyline', selections: sels };
}

function spread(id: string, a: Team, h: Team, homeLine: number, ap = -110, hp = -110, name = 'Spread'): Market {
  const f = (x: number) => (x > 0 ? `+${x}` : `${x}`);
  return {
    id: `${id}-sp`, type: 'spread', name,
    selections: [
      { id: `${id}-sp-a`, label: `${a.name} ${f(-homeLine)}`, short: `${a.abbr} ${f(-homeLine)}`, price: ap, line: -homeLine, side: 'away' },
      { id: `${id}-sp-h`, label: `${h.name} ${f(homeLine)}`, short: `${h.abbr} ${f(homeLine)}`, price: hp, line: homeLine, side: 'home' },
    ],
  };
}

function total(id: string, line: number, op = -110, up = -110, name = 'Total points'): Market {
  return {
    id: `${id}-tot`, type: 'total', name,
    selections: [
      { id: `${id}-tot-o`, label: `Over ${line} ${name.toLowerCase().replace('total ', '')}`, short: `o${line}`, price: op, line, side: 'over' },
      { id: `${id}-tot-u`, label: `Under ${line} ${name.toLowerCase().replace('total ', '')}`, short: `u${line}`, price: up, line, side: 'under' },
    ],
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const lastName = (p: string) => p.split(' ').slice(1).join(' ');

/** An Over/Under player prop. */
function ou(id: string, player: string, stat: string, line: number, op: number, up: number): Market {
  const k = `${id}-${slug(player)}-${slug(stat)}`;
  return {
    id: k, type: 'player_prop', name: stat, player, stat,
    selections: [
      { id: `${k}-o`, label: `${player} Over ${line} ${stat.toLowerCase()}`, short: `${lastName(player)} o${line}`, price: op, player, line, side: 'over' },
      { id: `${k}-u`, label: `${player} Under ${line} ${stat.toLowerCase()}`, short: `${lastName(player)} u${line}`, price: up, player, line, side: 'under' },
    ],
  };
}

/**
 * An alt-line ladder, the way FanDuel lists "To Score 30+ Points": each rung N+ is the Over
 * (N − 0.5) line of the same stat. Sample prices.
 */
function ladder(id: string, player: string, stat: string, rungs: [number, number][]): Market {
  const k = `${id}-${slug(player)}-alt-${slug(stat)}`;
  return {
    id: k, type: 'player_prop', name: `Alt ${stat.toLowerCase()}`, player, stat, alt: true,
    selections: rungs.map(([n, price]) => ({ id: `${k}-${n}`, label: `${player} ${n}+ ${stat.toLowerCase()}`, short: `${lastName(player)} ${n}+`, price, player, line: n - 0.5, side: 'over' as const })),
  };
}

/** A yes-market: the player is the bet (anytime touchdown, anytime goal). */
function yes(id: string, name: string, players: [string, number][], type: MarketType = 'player_prop'): Market {
  const k = `${id}-${slug(name)}`;
  return {
    id: k, type, name, stat: name,
    selections: players.map(([p, price]) => ({ id: `${k}-${slug(p)}`, label: `${p} ${name.toLowerCase()}`, short: `${lastName(p)} ${name === 'Anytime touchdown' ? 'TD' : 'goal'}`, price, player: p, side: 'yes' as const })),
  };
}

/** Games with no FanDuel page link in the sample (TheRundown doesn't always have one). */
const NO_LINK = new Set(['ncaab-uconn-gonz', 'nhl-col-tb']);
/** Lines FanDuel has taken down in the sample. */
const CLOSED = new Set(['nfl-buf-kc-josh-allen-rushing-yards-o', 'nfl-buf-kc-josh-allen-rushing-yards-u']);

function game(id: string, sport: Sport, away: Team, home: Team, startsAt: string, label: string, markets: Market[]): Game {
  for (const m of markets) for (const s of m.selections) if (CLOSED.has(s.id)) s.closed = true;
  const fanduelUrl = NO_LINK.has(id) ? undefined : `https://sportsbook.fanduel.com/sample/${id}`;
  return { id, sport, away, home, startsAt, label, fanduelUrl, markets };
}

// ---- NFL ------------------------------------------------------------------------------
const BUF = T('Bills', 'BUF'), KC = T('Chiefs', 'KC'), BAL = T('Ravens', 'BAL'), CIN = T('Bengals', 'CIN');
const DAL = T('Cowboys', 'DAL'), PHI = T('Eagles', 'PHI'), DET = T('Lions', 'DET'), MIN = T('Vikings', 'MIN');

const nfl: Game[] = [
  game('nfl-bal-cin', 'NFL', BAL, CIN, '2026-12-06T18:00:00Z', 'Week 14', [
    moneyline('nfl-bal-cin', BAL, CIN, -155, 130), spread('nfl-bal-cin', BAL, CIN, 3), total('nfl-bal-cin', 51.5),
    ou('nfl-bal-cin', 'Lamar Jackson', 'Passing yards', 224.5, -114, -114),
    ou('nfl-bal-cin', 'Derrick Henry', 'Rushing yards', 84.5, -112, -116),
    ou('nfl-bal-cin', "Ja'Marr Chase", 'Receiving yards', 89.5, -110, -118),
    ladder('nfl-bal-cin', 'Derrick Henry', 'Rushing yards', [[60, -320], [80, -140], [100, 170], [125, 380]]),
    ladder('nfl-bal-cin', "Ja'Marr Chase", 'Receiving yards', [[60, -380], [80, -160], [100, 150], [125, 330]]),
    yes('nfl-bal-cin', 'Anytime touchdown', [['Derrick Henry', -175], ["Ja'Marr Chase", -105], ['Lamar Jackson', 150]]),
  ]),
  game('nfl-dal-phi', 'NFL', DAL, PHI, '2026-12-06T18:00:00Z', 'Week 14', [
    moneyline('nfl-dal-phi', DAL, PHI, 240, -295), spread('nfl-dal-phi', DAL, PHI, -6.5, -108, -112), total('nfl-dal-phi', 45.5),
    ou('nfl-dal-phi', 'Jalen Hurts', 'Passing yards', 209.5, -112, -116),
    ou('nfl-dal-phi', 'Saquon Barkley', 'Rushing yards', 92.5, -115, -113),
    ou('nfl-dal-phi', 'CeeDee Lamb', 'Receiving yards', 74.5, -114, -114),
    ladder('nfl-dal-phi', 'Saquon Barkley', 'Rushing yards', [[60, -400], [80, -170], [100, 130], [125, 300]]),
    yes('nfl-dal-phi', 'Anytime touchdown', [['Saquon Barkley', -190], ['Jalen Hurts', 105], ['CeeDee Lamb', 130]]),
  ]),
  game('nfl-buf-kc', 'NFL', BUF, KC, '2026-12-06T21:25:00Z', 'Week 14', [
    moneyline('nfl-buf-kc', BUF, KC, 110, -130), spread('nfl-buf-kc', BUF, KC, -2.5, -105, -115), total('nfl-buf-kc', 47.5, -108, -112),
    ou('nfl-buf-kc', 'Patrick Mahomes', 'Passing yards', 264.5, -113, -115),
    ou('nfl-buf-kc', 'Josh Allen', 'Passing yards', 249.5, -110, -118),
    ou('nfl-buf-kc', 'Josh Allen', 'Rushing yards', 36.5, -115, -113),
    ou('nfl-buf-kc', 'Travis Kelce', 'Receptions', 5.5, 110, -140),
    ladder('nfl-buf-kc', 'Patrick Mahomes', 'Passing yards', [[200, -650], [225, -330], [250, -170], [275, 130], [300, 260]]),
    ladder('nfl-buf-kc', 'Josh Allen', 'Passing yards', [[200, -500], [225, -230], [250, 100], [275, 200]]),
    yes('nfl-buf-kc', 'Anytime touchdown', [['Josh Allen', 115], ['Travis Kelce', 140], ['Patrick Mahomes', 380]]),
  ]),
  game('nfl-det-min', 'NFL', DET, MIN, '2026-12-07T01:20:00Z', 'Sunday Night Football', [
    moneyline('nfl-det-min', DET, MIN, -142, 120), spread('nfl-det-min', DET, MIN, 3, -118, -102), total('nfl-det-min', 49.5),
    ou('nfl-det-min', 'Jahmyr Gibbs', 'Rushing yards', 71.5, -114, -114),
    ou('nfl-det-min', 'Amon-Ra St. Brown', 'Receptions', 7.5, 105, -135),
    ou('nfl-det-min', 'Justin Jefferson', 'Receiving yards', 84.5, -112, -116),
    yes('nfl-det-min', 'Anytime touchdown', [['Jahmyr Gibbs', -150], ['Justin Jefferson', 120], ['Amon-Ra St. Brown', 110], ['Jared Goff', 650]]),
  ]),
];

// ---- NBA ------------------------------------------------------------------------------
const BOS = T('Celtics', 'BOS'), NYK = T('Knicks', 'NYK'), DEN = T('Nuggets', 'DEN'), OKC = T('Thunder', 'OKC');
const SAS = T('Spurs', 'SAS'), MINT = T('Timberwolves', 'MIN'), LAL = T('Lakers', 'LAL'), GSW = T('Warriors', 'GSW');

const nba: Game[] = [
  game('nba-bos-nyk', 'NBA', BOS, NYK, '2026-12-06T20:30:00Z', 'Regular season', [
    moneyline('nba-bos-nyk', BOS, NYK, 105, -125), spread('nba-bos-nyk', BOS, NYK, -1.5), total('nba-bos-nyk', 224.5),
    ou('nba-bos-nyk', 'Jalen Brunson', 'Points', 27.5, -118, -110),
    ou('nba-bos-nyk', 'Jaylen Brown', 'Points', 24.5, -112, -116),
    ou('nba-bos-nyk', 'Karl-Anthony Towns', 'Rebounds', 11.5, -120, -108),
    ladder('nba-bos-nyk', 'Jalen Brunson', 'Points', [[20, -650], [25, -210], [30, 150], [35, 350]]),
  ]),
  game('nba-den-okc', 'NBA', DEN, OKC, '2026-12-07T00:00:00Z', 'Regular season', [
    moneyline('nba-den-okc', DEN, OKC, 180, -218), spread('nba-den-okc', DEN, OKC, -5.5), total('nba-den-okc', 229.5),
    ou('nba-den-okc', 'Nikola Jokic', 'Points', 28.5, -110, -118),
    ou('nba-den-okc', 'Nikola Jokic', 'Assists', 9.5, -125, -105),
    ou('nba-den-okc', 'Shai Gilgeous-Alexander', 'Points', 31.5, -114, -114),
    ladder('nba-den-okc', 'Nikola Jokic', 'Points', [[20, -700], [25, -230], [30, 115], [35, 290]]),
    ladder('nba-den-okc', 'Nikola Jokic', 'Assists', [[6, -500], [8, -210], [10, 110], [12, 260]]),
    ladder('nba-den-okc', 'Shai Gilgeous-Alexander', 'Points', [[25, -400], [30, -145], [35, 190], [40, 480]]),
  ]),
  game('nba-sas-min', 'NBA', SAS, MINT, '2026-12-07T01:00:00Z', 'Regular season', [
    moneyline('nba-sas-min', SAS, MINT, 120, -142), spread('nba-sas-min', SAS, MINT, -3), total('nba-sas-min', 221.5),
    ou('nba-sas-min', 'Victor Wembanyama', 'Rebounds', 11.5, -130, 100),
    ou('nba-sas-min', 'Victor Wembanyama', 'Blocks', 3.5, 110, -140),
    ou('nba-sas-min', 'Anthony Edwards', 'Threes', 3.5, -105, -125),
    ladder('nba-sas-min', 'Victor Wembanyama', 'Rebounds', [[8, -600], [10, -220], [12, 105], [14, 240]]),
  ]),
  game('nba-lal-gsw', 'NBA', LAL, GSW, '2026-12-07T03:00:00Z', 'Regular season', [
    moneyline('nba-lal-gsw', LAL, GSW, -115, -105), spread('nba-lal-gsw', LAL, GSW, 1, -110, -110), total('nba-lal-gsw', 232.5),
    ou('nba-lal-gsw', 'Luka Doncic', 'Points', 32.5, -112, -116),
    ou('nba-lal-gsw', 'Stephen Curry', 'Threes', 4.5, -120, -108),
    ladder('nba-lal-gsw', 'Luka Doncic', 'Points', [[20, -900], [25, -330], [30, -150], [35, 175], [40, 420]]),
    ladder('nba-lal-gsw', 'Stephen Curry', 'Threes', [[3, -400], [4, -170], [5, 130], [6, 260]]),
  ]),
];

// ---- NHL ------------------------------------------------------------------------------
const EDM = T('Oilers', 'EDM'), TOR = T('Maple Leafs', 'TOR'), COL = T('Avalanche', 'COL'), TB = T('Lightning', 'TB');

const nhl: Game[] = [
  game('nhl-col-tb', 'NHL', COL, TB, '2026-12-06T22:00:00Z', 'Regular season', [
    moneyline('nhl-col-tb', COL, TB, -120, 100), spread('nhl-col-tb', COL, TB, 1.5, 185, -225, 'Puck line'), total('nhl-col-tb', 6.5, 105, -125, 'Total goals'),
    ou('nhl-col-tb', 'Nathan MacKinnon', 'Shots on goal', 4.5, 120, -150),
    ladder('nhl-col-tb', 'Nathan MacKinnon', 'Shots on goal', [[3, -400], [4, -170], [5, 120], [6, 240]]),
    yes('nhl-col-tb', 'Anytime goal', [['Nathan MacKinnon', 135], ['Nikita Kucherov', 175]]),
  ]),
  game('nhl-edm-tor', 'NHL', EDM, TOR, '2026-12-07T00:00:00Z', 'Hockey Night', [
    moneyline('nhl-edm-tor', EDM, TOR, -112, -108), spread('nhl-edm-tor', EDM, TOR, 1.5, 200, -245, 'Puck line'), total('nhl-edm-tor', 6.5, -115, -105, 'Total goals'),
    ou('nhl-edm-tor', 'Connor McDavid', 'Points', 1.5, 105, -135),
    ladder('nhl-edm-tor', 'Connor McDavid', 'Points', [[1, -400], [2, 105], [3, 350]]),
    yes('nhl-edm-tor', 'Anytime goal', [['Connor McDavid', 125], ['Auston Matthews', 115], ['Leon Draisaitl', 140]]),
  ]),
];

// ---- College basketball -------------------------------------------------------------------
const KU = T('Kansas', 'KU'), UK = T('Kentucky', 'UK'), UCONN = T('UConn', 'UCONN'), GONZ = T('Gonzaga', 'GONZ');

const ncaab: Game[] = [
  game('ncaab-ku-uk', 'NCAAB', KU, UK, '2026-12-06T19:00:00Z', 'Non-conference', [
    moneyline('ncaab-ku-uk', KU, UK, 135, -160), spread('ncaab-ku-uk', KU, UK, -3.5), total('ncaab-ku-uk', 148.5),
  ]),
  game('ncaab-uconn-gonz', 'NCAAB', UCONN, GONZ, '2026-12-06T21:00:00Z', 'Non-conference', [
    moneyline('ncaab-uconn-gonz', UCONN, GONZ, -105, -115), spread('ncaab-uconn-gonz', UCONN, GONZ, -1), total('ncaab-uconn-gonz', 152.5),
  ]),
];

// ---- Premier League ----------------------------------------------------------------------
const LIV = T('Liverpool', 'LIV'), MCI = T('Man City', 'MCI'), ARS = T('Arsenal', 'ARS'), CHE = T('Chelsea', 'CHE');

const epl: Game[] = [
  game('epl-liv-mci', 'EPL', MCI, LIV, '2026-12-06T14:00:00Z', 'Premier League', [
    moneyline('epl-liv-mci', MCI, LIV, 175, 135, 260), total('epl-liv-mci', 2.5, -150, 120, 'Total goals'),
    yes('epl-liv-mci', 'Anytime goal', [['Erling Haaland', 105], ['Mohamed Salah', 140]]),
  ]),
  game('epl-che-ars', 'EPL', CHE, ARS, '2026-12-06T16:30:00Z', 'Premier League', [
    moneyline('epl-che-ars', CHE, ARS, 210, 125, 240), total('epl-che-ars', 2.5, -110, -110, 'Total goals'),
    yes('epl-che-ars', 'Anytime goal', [['Bukayo Saka', 175], ['Cole Palmer', 190]]),
  ]),
];

export const GAMES: Game[] = [...epl, ...nfl, ...ncaab, ...nba, ...nhl].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

export const gameById = (id: string) => GAMES.find((g) => g.id === id);

/** Find a selection (and its game and market) by id. */
export function findSelection(id: string) {
  for (const game of GAMES) for (const market of game.markets) for (const selection of market.selections) if (selection.id === id) return { game, market, selection };
  return null;
}

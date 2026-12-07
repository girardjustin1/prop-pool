/**
 * SAMPLE people, pools and cards. Everyone here is made up. Cards are built from the
 * sample board (fixtures/games.ts), so every leg carries a real selection id.
 */
import type { Account, Card, Leg, LegResult, Person, Pool, Rules } from '../domain/types';
import { ALL_MARKETS, ALL_SPORTS, pickOf } from '../domain/rules';
import { findSelection } from './games';

/** The prototype's clock: Sunday 10:00 AM ET. */
export const NOW = '2026-12-06T15:00:00Z';
export const TODAY = '2026-12-06';

export const ME = 'alex';

export const PEOPLE: Person[] = [
  { id: 'alex', name: 'Alex Rivera', handle: 'alex', color: '#2F4BFF', bio: 'Unders guy in an overs world.', favoriteSports: ['NFL', 'NBA', 'NHL'], favoriteTeams: ['Oilers', 'Eagles'], joinedAt: '2026-10-28' },
  { id: 'marcus', name: 'Marcus Bell', handle: 'mbell', color: '#0E9F6E', bio: 'Home favorites, no apologies.', favoriteSports: ['NFL'], favoriteTeams: ['Chiefs'], joinedAt: '2026-10-28' },
  { id: 'dee', name: 'Dee Okafor', handle: 'deeo', color: '#E0364F', bio: 'Assists are a lifestyle.', favoriteSports: ['NBA', 'NCAAB'], favoriteTeams: ['Nuggets', 'Kansas'], joinedAt: '2026-10-29' },
  { id: 'tony', name: 'Tony Russo', handle: 'tonyr', color: '#B7791F', bio: 'Anytime TD or bust.', favoriteSports: ['NFL', 'NHL'], favoriteTeams: ['Eagles'], joinedAt: '2026-10-30' },
  { id: 'priya', name: 'Priya Shah', handle: 'priya', color: '#7C3AED', favoriteSports: ['NBA', 'EPL'], favoriteTeams: ['Arsenal', 'Knicks'], joinedAt: '2026-10-30' },
  { id: 'sam', name: 'Sam Cole', handle: 'samc', color: '#0891B2', bio: 'Here for the SNF over.', favoriteSports: ['NFL'], joinedAt: '2026-11-02' },
  { id: 'jordan', name: 'Jordan Kim', handle: 'jkim', color: '#DB2777', favoriteSports: ['NBA'], favoriteTeams: ['Warriors'], joinedAt: '2026-11-10' },
];

const on = { picks: true, lock: true, results: true, nudges: true };
/** SAMPLE private accounts (made-up 555 numbers). In the prototype, sign in with any of these. */
export const ACCOUNTS: Account[] = [
  { personId: 'alex', phone: '+16175550101', notify: on },
  { personId: 'marcus', phone: '+16175550102', notify: on },
  { personId: 'dee', phone: '+16175550103', notify: on },
  { personId: 'tony', phone: '+16175550104', notify: { ...on, nudges: false } },
  { personId: 'priya', phone: '+16175550105', notify: on },
  { personId: 'sam', phone: '+16175550106', notify: on },
  { personId: 'jordan', phone: '+16175550107', notify: on },
];

export const personById = (id: string): Person => PEOPLE.find((p) => p.id === id) ?? { id, name: 'Unknown', handle: id, color: '#69728A' };

export const DEFAULT_RULES: Rules = {
  legsPerMember: 1,
  maxLegs: 6,
  lock: { kind: 'manual' }, // the organizer locks the card (owner's choice, 12-05)
  sports: [...ALL_SPORTS],
  marketTypes: [...ALL_MARKETS],
  minPrice: -300,
  maxPrice: 400,
  oneLegPerGame: true,
};

export const POOLS: Pool[] = [
  {
    id: 'sunday-sweat',
    name: 'Sunday Sweat',
    code: 'SWEAT6',
    members: [
      { personId: 'alex', role: 'organizer' },
      { personId: 'marcus', role: 'organizer' },
      { personId: 'dee', role: 'member' },
      { personId: 'tony', role: 'member' },
      { personId: 'priya', role: 'member' },
      { personId: 'sam', role: 'member' },
    ],
    rules: DEFAULT_RULES,
  },
  {
    id: 'office',
    name: 'Office Hoops',
    code: 'HOOPS4',
    members: [
      { personId: 'jordan', role: 'organizer' },
      { personId: 'alex', role: 'member' },
      { personId: 'priya', role: 'member' },
      { personId: 'sam', role: 'member' },
    ],
    rules: { ...DEFAULT_RULES, legsPerMember: 2, maxLegs: 8, sports: ['NBA', 'NCAAB'], minPrice: null, maxPrice: null, oneLegPerGame: false },
  },
  {
    // A pool you're not in yet: join it with code DEGEN7 in the prototype.
    id: 'degens',
    name: 'Prime Time Degens',
    code: 'DEGEN7',
    members: [
      { personId: 'tony', role: 'organizer' },
      { personId: 'marcus', role: 'member' },
      { personId: 'jordan', role: 'member' },
    ],
    rules: { ...DEFAULT_RULES, legsPerMember: 1, maxLegs: 4, lock: { kind: 'firstGame' }, sports: ['NFL', 'NBA', 'NHL'], maxPrice: 1000 },
  },
];

let legN = 0;
export function leg(personId: string, selectionId: string, note?: string, result: LegResult = 'pending', addedAt = '2026-12-06T14:20:00Z'): Leg {
  const hit = findSelection(selectionId);
  if (!hit) throw new Error(`No sample selection ${selectionId}`);
  return { id: `leg-${++legN}`, personId, pick: pickOf(hit.game, hit.market, hit.selection), note, addedAt, result };
}

/**
 * A made-up grader note that agrees with the sample pick's side and result ("Final 20–27", "11 assists", "1 TD").
 * The real one comes from the `grade` Edge Function.
 */
export function sampleGradeNote(selectionId: string, result: LegResult): string | undefined {
  const hit = findSelection(selectionId);
  if (!hit || result === 'pending') return undefined;
  const { market, selection: s } = hit;
  const won = result === 'won', push = result === 'push';
  if (market.type === 'moneyline' || market.type === 'spread') {
    const mine = s.side === 'home' ? 1 : 0;
    const [a, h] = push ? [24, 24] : (won ? mine === 1 : mine === 0) ? [20, 27] : [27, 20];
    return `Final ${a}–${h}`;
  }
  if (market.type === 'total' && s.line !== undefined) {
    const t = push ? s.line : Math.round(s.line + (won === (s.side !== 'under') ? 3 : -3));
    return `Final ${Math.ceil(t / 2) + 1}–${Math.floor(t / 2) - 1} · ${t} total`;
  }
  const stat = (market.stat ?? market.name).toLowerCase();
  if (s.side === 'yes') return won ? `1 ${stat.includes('touchdown') ? 'TD' : 'goal'}` : `0 ${stat.includes('touchdown') ? 'TDs' : 'goals'}`;
  if (s.line === undefined) return undefined;
  const n = push ? s.line : Math.max(0, Math.round(s.line + (won === (s.side !== 'under') ? 2 : -2)));
  return `${n} ${stat}`;
}
const noted = (legs: Leg[]): Leg[] => legs.map((l) => ({ ...l, gradeNote: sampleGradeNote(l.pick.selectionId, l.result) }));

const card = (id: string, status: Card['status'], legs: Leg[], extra: Partial<Card> = {}): Card => ({ id, poolId: 'sunday-sweat', date: TODAY, status, legs, ...extra });

/** Today's Sunday Sweat card at each point in the day. */
export const CARDS = {
  empty: card('c-empty', 'open', []),
  filling: card('c-filling', 'open', [
    leg('marcus', 'nfl-buf-kc-sp-h', 'Mahomes at home in December. Easy.'),
    leg('dee', 'nba-den-okc-nikola-jokic-assists-o', 'Joker feeds when OKC doubles him.'),
    leg('tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley'),
  ]),
  mine: card('c-mine', 'open', [
    leg('marcus', 'nfl-buf-kc-sp-h', 'Mahomes at home in December. Easy.'),
    leg('dee', 'nba-den-okc-nikola-jokic-assists-o', 'Joker feeds when OKC doubles him.'),
    leg('tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley'),
    leg('alex', 'nhl-edm-tor-ml-a', 'McDavid line has been cooking.'),
  ]),
  full: card('c-full', 'open', [
    leg('marcus', 'nfl-buf-kc-sp-h', 'Mahomes at home in December. Easy.'),
    leg('dee', 'nba-den-okc-nikola-jokic-assists-o', 'Joker feeds when OKC doubles him.'),
    leg('tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley'),
    leg('alex', 'nhl-edm-tor-ml-a', 'McDavid line has been cooking.'),
    leg('priya', 'nba-bos-nyk-tot-o'),
    leg('sam', 'nfl-det-min-tot-o', 'SNF shootout.'),
  ]),
  locked: card('c-locked', 'locked', [
    leg('marcus', 'nfl-buf-kc-sp-h', 'Mahomes at home in December. Easy.'),
    leg('dee', 'nba-den-okc-nikola-jokic-assists-o', 'Joker feeds when OKC doubles him.'),
    leg('tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley'),
    leg('alex', 'nhl-edm-tor-ml-a', 'McDavid line has been cooking.'),
    leg('priya', 'nba-bos-nyk-tot-o'),
  ]),
  published: card('c-pub', 'published', [
    leg('marcus', 'nfl-buf-kc-sp-h', 'Mahomes at home in December. Easy.'),
    leg('dee', 'nba-den-okc-nikola-jokic-assists-o', 'Joker feeds when OKC doubles him.'),
    leg('tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley'),
    leg('alex', 'nhl-edm-tor-ml-a', 'McDavid line has been cooking.'),
    leg('priya', 'nba-bos-nyk-tot-o'),
    leg('sam', 'nfl-det-min-tot-o', 'SNF shootout.'),
  ], { publishedAt: '2026-12-06T17:56:00Z', publishedBy: 'alex' }),
  live: card('c-live', 'published', [
    leg('marcus', 'nfl-buf-kc-sp-h', 'Mahomes at home in December. Easy.', 'won'),
    leg('dee', 'nba-den-okc-nikola-jokic-assists-o', 'Joker feeds when OKC doubles him.', 'pending'),
    leg('tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley', undefined, 'won'),
    leg('alex', 'nhl-edm-tor-ml-a', 'McDavid line has been cooking.', 'pending'),
    leg('priya', 'nba-bos-nyk-tot-o', undefined, 'won'),
    leg('sam', 'nfl-det-min-tot-o', 'SNF shootout.', 'pending'),
  ], { publishedAt: '2026-12-06T17:56:00Z', publishedBy: 'alex' }),
  lost: card('c-lost', 'settled', noted([
    leg('marcus', 'nfl-buf-kc-sp-h', 'Mahomes at home in December. Easy.', 'won'),
    leg('dee', 'nba-den-okc-nikola-jokic-assists-o', 'Joker feeds when OKC doubles him.', 'won'),
    leg('tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley', undefined, 'won'),
    leg('alex', 'nhl-edm-tor-ml-a', 'McDavid line has been cooking.', 'lost'),
    leg('priya', 'nba-bos-nyk-tot-o', undefined, 'won'),
    leg('sam', 'nfl-det-min-tot-o', 'SNF shootout.', 'won'),
  ]), { publishedAt: '2026-12-06T17:56:00Z', publishedBy: 'alex' }),
  won: card('c-won', 'settled', noted([
    leg('marcus', 'nfl-buf-kc-sp-h', 'Mahomes at home in December. Easy.', 'won'),
    leg('dee', 'nba-den-okc-nikola-jokic-assists-o', 'Joker feeds when OKC doubles him.', 'won'),
    leg('tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley', undefined, 'won'),
    leg('alex', 'nhl-edm-tor-ml-a', 'McDavid line has been cooking.', 'won'),
    leg('priya', 'nba-bos-nyk-tot-o', undefined, 'push'),
    leg('sam', 'nfl-det-min-tot-o', 'SNF shootout.', 'won'),
  ]), { publishedAt: '2026-12-06T17:56:00Z', publishedBy: 'alex' }),
} satisfies Record<string, Card>;

/** A past card: legs from today's sample board, moved back to `date` so kickoffs line up. */
function pastCard(id: string, date: string, legs: [string, string, LegResult, string?][]): Card {
  const shift = Date.parse(`${TODAY}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`);
  const built = legs.map(([personId, sel, result, note]) => {
    const l = { ...leg(personId, sel, note, result, new Date(Date.parse('2026-12-06T14:20:00Z') - shift).toISOString()), gradeNote: sampleGradeNote(sel, result) };
    l.pick = { ...l.pick, startsAt: new Date(Date.parse(l.pick.startsAt) - shift).toISOString() };
    return l;
  });
  const at = new Date(Date.parse('2026-12-06T17:56:00Z') - shift).toISOString();
  return { id, poolId: 'sunday-sweat', date, status: 'settled', legs: built, publishedAt: at, publishedBy: 'alex' };
}

/**
 * Five past Sundays of Sunday Sweat (made up). Built so the record has a story: Dee rarely
 * misses, Tony sank two cards, Sam skipped two weeks, Priya and Tony each skipped once.
 */
export const HISTORY: Card[] = [
  pastCard('h-1129', '2026-11-29', [
    ['marcus', 'nfl-buf-kc-sp-h', 'won', 'Mahomes at home in December.'],
    ['dee', 'nba-den-okc-nikola-jokic-assists-o', 'won'],
    ['tony', 'nfl-dal-phi-anytime-touchdown-saquon-barkley', 'lost', 'Saquon always scores.'],
    ['alex', 'nhl-edm-tor-ml-a', 'won'],
    ['priya', 'nba-bos-nyk-tot-o', 'won'],
    ['sam', 'nfl-det-min-tot-o', 'won'],
  ]),
  pastCard('h-1122', '2026-11-22', [
    ['marcus', 'nfl-bal-cin-ml-a', 'won'],
    ['dee', 'nba-sas-min-victor-wembanyama-rebounds-o', 'won', 'Wemby on the glass.'],
    ['tony', 'nhl-col-tb-ml-a', 'won'],
    ['alex', 'nfl-dal-phi-sp-h', 'won'],
    ['priya', 'ncaab-ku-uk-ml-h', 'won'],
  ]),
  pastCard('h-1115', '2026-11-15', [
    ['marcus', 'nba-lal-gsw-tot-o', 'lost'],
    ['dee', 'nba-den-okc-shai-gilgeous-alexander-points-o', 'won'],
    ['alex', 'nhl-edm-tor-tot-o', 'lost'],
    ['priya', 'epl-che-ars-ml-h', 'push'],
    ['sam', 'nfl-buf-kc-tot-u', 'won'],
  ]),
  pastCard('h-1108', '2026-11-08', [
    ['marcus', 'ncaab-uconn-gonz-ml-a', 'won'],
    ['dee', 'nfl-det-min-ml-a', 'won'],
    ['tony', 'nba-bos-nyk-ml-h', 'lost'],
    ['alex', 'nfl-buf-kc-josh-allen-passing-yards-o', 'won'],
    ['priya', 'nhl-col-tb-tot-o', 'lost'],
  ]),
  pastCard('h-1101', '2026-11-01', [
    ['marcus', 'nfl-bal-cin-lamar-jackson-passing-yards-o', 'won'],
    ['dee', 'nba-bos-nyk-jalen-brunson-points-o', 'won'],
    ['tony', 'nhl-edm-tor-connor-mcdavid-points-o', 'won'],
    ['alex', 'nfl-det-min-anytime-touchdown-jahmyr-gibbs', 'won'],
    ['priya', 'nba-den-okc-nikola-jokic-points-o', 'won'],
    ['sam', 'nfl-dal-phi-ceedee-lamb-receiving-yards-o', 'won'],
  ]),
];

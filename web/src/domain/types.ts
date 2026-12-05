/**
 * Prop Pool's data model. Shaped so TheRundown v2 can fill the market side later:
 * a Game is a TheRundown event, a Market is one of its markets, a Selection is one
 * participant line with FanDuel's price (affiliate 23).
 */

export type Sport = 'NFL' | 'NBA' | 'NHL' | 'NCAAB' | 'NCAAF' | 'MLB' | 'EPL';

export type MarketType = 'moneyline' | 'spread' | 'total' | 'player_prop' | 'game_prop';

export interface Team {
  name: string;
  /** "KC" */
  abbr: string;
}

export interface Selection {
  id: string;
  /** "Chiefs -2.5", "Over 47.5", "Patrick Mahomes Over 265.5" */
  label: string;
  /** Short form on a chip: "KC -2.5", "o47.5". */
  short: string;
  /** American odds at FanDuel. */
  price: number;
  /** Player for props, so search finds "mahomes". */
  player?: string;
  /** FanDuel took this line down (or moved off it). Shown with a CLOSED tag over the last price; it can't be added. */
  closed?: boolean;
}

export interface Market {
  id: string;
  type: MarketType;
  /** "Moneyline", "Passing yards", "Anytime touchdown". */
  name: string;
  /** Player for a prop market. */
  player?: string;
  selections: Selection[];
}

export interface Game {
  id: string;
  sport: Sport;
  away: Team;
  home: Team;
  /** ISO time. */
  startsAt: string;
  /** "Week 14", "Premier League". */
  label?: string;
  /**
   * FanDuel's page for this game (TheRundown `affiliate_deep_links["23"]`). Not every game has one.
   * There is no prefilled-betslip link: TheRundown gives FanDuel market ids but no selection ids.
   */
  fanduelUrl?: string;
  markets: Market[];
}

/** A selection with everything needed to show it on its own (it is copied onto a leg when picked). */
export interface Pick {
  selectionId: string;
  gameId: string;
  sport: Sport;
  marketType: MarketType;
  marketName: string;
  label: string;
  short: string;
  /** "BUF @ KC" */
  game: string;
  startsAt: string;
  /** FanDuel's price when the leg was added. */
  price: number;
}

export type Role = 'organizer' | 'member';

export interface Person {
  id: string;
  name: string;
  handle: string;
  /** Avatar background. */
  color: string;
}

export interface Member {
  personId: string;
  role: Role;
}

/** When picks close. `manual`: the organizer locks the card by hand (the default). */
export type LockRule = { kind: 'manual' } | { kind: 'time'; at: string } | { kind: 'firstGame' };

export interface Rules {
  /** How many legs each member may add to a card. */
  legsPerMember: number;
  /** Most legs a card can hold. */
  maxLegs: number;
  /** When picks close. `time`: a clock time each day (ISO for the sample day). */
  lock: LockRule;
  sports: Sport[];
  marketTypes: MarketType[];
  /** Each leg's price must sit inside this range (American odds). null = no limit. */
  minPrice: number | null;
  maxPrice: number | null;
  /** No two legs from the same game (FanDuel's normal parlays won't take correlated legs from one game). */
  oneLegPerGame: boolean;
}

export interface Pool {
  id: string;
  name: string;
  /** Invite code friends type to join. */
  code: string;
  members: Member[];
  rules: Rules;
}

export type LegResult = 'pending' | 'won' | 'lost' | 'push';

export interface Leg {
  id: string;
  personId: string;
  pick: Pick;
  note?: string;
  addedAt: string;
  result: LegResult;
}

/**
 * open: picks coming in. published: the organizer locked it; legs are final and get graded
 * (shown as "Locked"). settled: every leg graded. `locked` (picks closed, not yet final) is
 * kept for time-based rules.
 */
export type CardStatus = 'open' | 'locked' | 'published' | 'settled';

export interface Card {
  id: string;
  poolId: string;
  /** "2026-12-06" */
  date: string;
  status: CardStatus;
  legs: Leg[];
  publishedAt?: string;
  publishedBy?: string;
}

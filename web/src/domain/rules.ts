/**
 * The organizer's rules, applied. One place decides whether a pick can go on a card,
 * and why not — the UI only shows the answer.
 */
import type { Card, Game, Market, MarketType, Pick, Pool, Role, Rules, Selection, Sport } from './types';
import { fmtPrice } from './odds';

export const SPORT_LABEL: Record<Sport, string> = {
  NFL: 'NFL', NBA: 'NBA', NHL: 'NHL', NCAAB: 'College basketball', NCAAF: 'College football', MLB: 'MLB', EPL: 'Premier League',
};
export const MARKET_LABEL: Record<MarketType, string> = {
  moneyline: 'Moneyline', spread: 'Spread', total: 'Totals', player_prop: 'Player props', game_prop: 'Game props',
};
/** The sports a group can pick. MLB is left out for now (owner, 12-05): it's off-season and not on the board. */
export const ALL_SPORTS: Sport[] = ['NFL', 'NBA', 'NHL', 'NCAAB', 'NCAAF', 'EPL'];
export const ALL_MARKETS: MarketType[] = ['moneyline', 'spread', 'total', 'player_prop', 'game_prop'];

export const gameLabel = (g: Game) => `${g.away.abbr} @ ${g.home.abbr}`;

export function pickOf(game: Game, market: Market, sel: Selection): Pick {
  return {
    selectionId: sel.id,
    gameId: game.id,
    sport: game.sport,
    marketType: market.type,
    marketName: market.name,
    label: sel.label,
    short: sel.short,
    game: gameLabel(game),
    startsAt: game.startsAt,
    price: sel.price,
  };
}

/** When picks close for this card, as an ISO time. `firstGame`: the earliest game already on it (or null when empty). `manual`: null, the organizer locks it. */
export function lockTime(card: Card, rules: Rules): string | null {
  if (rules.lock.kind === 'manual') return null;
  if (rules.lock.kind === 'time') return rules.lock.at;
  const starts = card.legs.map((l) => l.pick.startsAt).sort();
  return starts[0] ?? null;
}

/** A card's name: its own, or "Today’s card" for a group's only card. */
export const cardName = (card: Card) => card.name?.trim() || 'Today’s card';

/** The group as this card sees it: the group's rules with the card's own changes on top. */
export function withCardRules(pool: Pool, card: Card): Pool {
  return card.rules ? { ...pool, rules: { ...pool.rules, ...card.rules } } : pool;
}

/** The rules a card keeps as its own: only what differs from the group's (so later group changes still reach it). */
export function rulesChanges(group: Rules, card: Rules): Partial<Rules> {
  const out: Partial<Rules> = {};
  for (const k of Object.keys(card) as (keyof Rules)[]) {
    if (JSON.stringify(card[k]) !== JSON.stringify(group[k])) (out as Record<string, unknown>)[k] = card[k];
  }
  return out;
}

/** What a card changes from the group's rules, in a few words ("NBA only · 1 leg each"). Empty when nothing. */
export function cardRuleChanges(pool: Pool, card: Card): string[] {
  const c = card.rules;
  if (!c) return [];
  const out: string[] = [];
  if (c.sports && c.sports.join() !== pool.rules.sports.join()) out.push(c.sports.length === 1 ? `${SPORT_LABEL[c.sports[0]]} only` : c.sports.map((s) => SPORT_LABEL[s]).join(', '));
  if (c.legsPerMember !== undefined && c.legsPerMember !== pool.rules.legsPerMember) out.push(`${c.legsPerMember} leg${c.legsPerMember === 1 ? '' : 's'} each`);
  if (c.maxLegs !== undefined && c.maxLegs !== pool.rules.maxLegs) out.push(`up to ${c.maxLegs}`);
  if ((c.minPrice !== undefined && c.minPrice !== pool.rules.minPrice) || (c.maxPrice !== undefined && c.maxPrice !== pool.rules.maxPrice)) {
    // null means "no limit" on a card, so only a missing value falls back to the group's.
    const lo = c.minPrice !== undefined ? c.minPrice : pool.rules.minPrice, hi = c.maxPrice !== undefined ? c.maxPrice : pool.rules.maxPrice;
    out.push(lo !== null && hi === null ? `${fmtPrice(lo)} or longer` : `${lo !== null ? fmtPrice(lo) : 'any'} to ${hi !== null ? fmtPrice(hi) : 'any'}`);
  }
  return out;
}

export function roleOf(pool: Pool, personId: string): Role | null {
  return pool.members.find((m) => m.personId === personId)?.role ?? null;
}

/**
 * The same name however it was typed: case, extra spaces and curly vs straight quotes don't matter
 * ("Getard’s Bets" = "getard's  bets"). iPhones type ’ or ' depending on the keyboard's Smart Punctuation.
 */
export const sameName = (a: string, b: string) => {
  const n = (s: string) => s.replace(/[\u2018\u2019\u201B\u2032`´]/g, "'").replace(/[\u201C\u201D\u2033]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
  return n(a) === n(b);
};

/** Can `me` delete the whole group? Organizers only. */
export const canDeletePool = (pool: Pool, me: string) => roleOf(pool, me) === 'organizer';

/** Can `me` leave? Anyone, except the last organizer while others are still in (they hand it on first). */
export function canLeave(pool: Pool, me: string): { ok: true } | { ok: false; reason: string } {
  if (!roleOf(pool, me)) return { ok: false, reason: 'You are not in this group.' };
  const organizers = pool.members.filter((m) => m.role === 'organizer').length;
  if (roleOf(pool, me) === 'organizer' && organizers <= 1 && pool.members.length > 1) return { ok: false, reason: 'Make someone else an organizer first, or delete the group.' };
  return { ok: true };
}

export const legsBy = (card: Card, personId: string) => card.legs.filter((l) => l.personId === personId);

/** Is this person sitting the card out? */
export const isOut = (card: Card, personId: string) => (card.sittingOut ?? []).includes(personId);
/** The group's members who are on this card (everyone but those sitting it out). */
export const onCard = (card: Card, pool: Pool) => pool.members.filter((m) => !isOut(card, m.personId));

/** Legs this person may still add. */
export function slotsLeft(card: Card, pool: Pool, personId: string): number {
  const own = legsBy(card, personId).length;
  const room = pool.rules.maxLegs - card.legs.length;
  return Math.max(0, Math.min(pool.rules.legsPerMember - own, room));
}

/** Members who still have a leg to add (and the card still has room). */
export function waitingOn(card: Card, pool: Pool): string[] {
  if (card.legs.length >= pool.rules.maxLegs) return [];
  return onCard(card, pool).filter((m) => legsBy(card, m.personId).length < pool.rules.legsPerMember).map((m) => m.personId);
}

/** Can `me` take `personId` off this card (or put them back)? Anyone for themselves; organizers for anyone. Open cards only. */
export function canSetOut(card: Card, pool: Pool, me: string, personId: string): Check {
  if (!roleOf(pool, me)) return { ok: false, reason: 'You are not in this group.' };
  if (card.status !== 'open') return { ok: false, reason: 'The card is locked.' };
  if (personId !== me && roleOf(pool, me) !== 'organizer') return { ok: false, reason: 'Only an organizer can take someone else off a card.' };
  return { ok: true };
}

/** Can `me` delete this card? Only while it's open, and only an organizer or whoever started it. */
export function canDeleteCard(card: Card, pool: Pool, me: string): Check {
  if (!roleOf(pool, me)) return { ok: false, reason: 'You are not in this group.' };
  if (card.status !== 'open') return { ok: false, reason: 'A locked card stays on the record.' };
  if (roleOf(pool, me) !== 'organizer' && card.createdBy !== me) return { ok: false, reason: 'Only an organizer or whoever started the card can delete it.' };
  return { ok: true };
}

export type Check = { ok: true } | { ok: false; reason: string };

/** Can `personId` add `pick` to `card` at time `now`? The first rule that fails is the reason. */
export function canAdd(card: Card, pool: Pool, personId: string, pick: Pick, now: string, closed = false): Check {
  const r = pool.rules;
  if (!roleOf(pool, personId)) return { ok: false, reason: 'You are not in this pool.' };
  if (card.status !== 'open') return { ok: false, reason: 'This card is closed.' };
  const lock = lockTime(card, r);
  if (lock && now >= lock) return { ok: false, reason: 'Picks are closed for today.' };
  if (card.legs.length >= r.maxLegs) return { ok: false, reason: `The card is full (${r.maxLegs} legs).` };
  if (legsBy(card, personId).length >= r.legsPerMember) {
    return { ok: false, reason: r.legsPerMember === 1 ? 'You already added your leg.' : `You already added your ${r.legsPerMember} legs.` };
  }
  if (closed) return { ok: false, reason: 'FanDuel closed that line.' };
  if (now >= pick.startsAt) return { ok: false, reason: 'That game has started.' };
  if (r.lock.kind === 'time' && pick.startsAt < r.lock.at) return { ok: false, reason: 'That game starts before picks close.' };
  if (!r.sports.includes(pick.sport)) return { ok: false, reason: `${SPORT_LABEL[pick.sport]} isn't allowed on this card.` };
  if (!r.marketTypes.includes(pick.marketType)) return { ok: false, reason: `${MARKET_LABEL[pick.marketType]} aren't allowed on this card.` };
  if (r.minPrice !== null && pick.price < r.minPrice) return { ok: false, reason: `Too short: legs must be ${fmtPrice(r.minPrice)} or longer.` };
  if (r.maxPrice !== null && pick.price > r.maxPrice) return { ok: false, reason: `Too long: legs must be ${fmtPrice(r.maxPrice)} or shorter.` };
  if (card.legs.some((l) => l.pick.selectionId === pick.selectionId)) return { ok: false, reason: 'That bet is already on the card.' };
  if (r.oneLegPerGame && card.legs.some((l) => l.pick.gameId === pick.gameId)) return { ok: false, reason: 'That game already has a leg on the card.' };
  if (card.legs.some((l) => l.pick.gameId === pick.gameId && l.pick.marketName === pick.marketName && l.pick.marketType !== 'player_prop')) {
    return { ok: false, reason: 'The other side of that market is on the card.' };
  }
  return { ok: true };
}

/** Can this person lock the card (make its legs final)? Organizers only, with at least two legs. */
/** Can `personId` lock cards in this group? Organizers always; everyone in it when the group's rules say anyone can. */
export const canLockCards = (pool: Pool, personId: string) =>
  roleOf(pool, personId) === 'organizer' || (!!pool.rules.anyoneLocks && pool.members.some((m) => m.personId === personId));

/** Can `personId` start a new card in this group? Anyone in it, unless the group keeps that to organizers. */
export const canStartCards = (pool: Pool, personId: string) =>
  roleOf(pool, personId) === 'organizer' || (!pool.rules.organizersStartCards && pool.members.some((m) => m.personId === personId));

export function canPublish(card: Card, pool: Pool, personId: string): Check {
  if (!canLockCards(pool, personId)) return { ok: false, reason: 'Only an organizer can lock the card.' };
  if (card.status === 'published' || card.status === 'settled') return { ok: false, reason: 'Already locked.' };
  if (card.legs.length < 2) return { ok: false, reason: 'A parlay needs at least two legs.' };
  return { ok: true };
}

/** Plain-English summary of the rules, one line each (Card settings, the join screen). */
export function describeRules(r: Rules): string[] {
  const lines = [
    `${r.legsPerMember} leg${r.legsPerMember === 1 ? '' : 's'} per person, up to ${r.maxLegs} on a card`,
    r.lock.kind === 'manual'
      ? (r.anyoneLocks ? 'Anyone in the group locks the card' : 'An organizer locks the card')
      : r.lock.kind === 'time'
        ? `Picks close at ${new Date(r.lock.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })} ET`
        : 'Picks close when the first game on the card starts',
    ALL_SPORTS.every((s) => r.sports.includes(s)) ? 'Any sport' : r.sports.filter((s) => ALL_SPORTS.includes(s)).map((s) => SPORT_LABEL[s]).join(', '),
    r.marketTypes.length === ALL_MARKETS.length ? 'Any market' : r.marketTypes.map((m) => MARKET_LABEL[m]).join(', '),
  ];
  if (r.minPrice !== null || r.maxPrice !== null) {
    lines.push(`Each leg between ${r.minPrice !== null ? fmtPrice(r.minPrice) : 'any'} and ${r.maxPrice !== null ? fmtPrice(r.maxPrice) : 'any'}`);
  }
  if (r.oneLegPerGame) lines.push('One leg per game');
  if (r.anyoneLocks && r.lock.kind !== 'manual') lines.push('Anyone in the group can lock the card');
  if (r.organizersStartCards) lines.push('Only organizers start new cards');
  return lines;
}

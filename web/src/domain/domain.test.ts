import { describe, expect, it } from 'vitest';
import { parlayAmerican, payout, toAmerican, toDecimal } from './odds';
import { canAdd, canPublish, canStartCards, describeRules, lockTime, pickOf, slotsLeft, waitingOn } from './rules';
import { search } from './search';
import { GAMES, findSelection } from '../fixtures/games';
import { CARDS, ME, NOW, POOLS } from '../fixtures/pools';

const pool = POOLS[0];
/** The same group with a fixed 12:55 PM ET close, for the time-rule tests. */
const timed = { ...pool, rules: { ...pool.rules, lock: { kind: 'time' as const, at: '2026-12-06T17:55:00Z' } } };
const pick = (id: string) => {
  const h = findSelection(id);
  if (!h) throw new Error(id);
  return pickOf(h.game, h.market, h.selection);
};

describe('odds', () => {
  it('converts American to decimal and back', () => {
    expect(toDecimal(150)).toBe(2.5);
    expect(toDecimal(-200)).toBe(1.5);
    expect(toAmerican(2.5)).toBe(150);
    expect(toAmerican(1.5)).toBe(-200);
  });
  it('prices a parlay as the product of its legs', () => {
    // -110 × -110 = 1.909… × 1.909… = 3.645 → +264
    expect(parlayAmerican([-110, -110])).toBe(264);
    expect(parlayAmerican([150])).toBe(150);
    expect(parlayAmerican([])).toBeNull();
    expect(payout(10, [100, 100])).toBe(40);
  });
});

describe('rules', () => {
  it('lets a member with a free slot add a leg', () => {
    expect(canAdd(CARDS.filling, pool, ME, pick('nhl-edm-tor-ml-a'), NOW)).toEqual({ ok: true });
  });
  it('stops a second leg when the pool allows one each', () => {
    const r = canAdd(CARDS.mine, pool, ME, pick('nba-lal-gsw-ml-a'), NOW);
    expect(r).toEqual({ ok: false, reason: 'You already added your leg.' });
  });
  it('stops a leg from a game already on the card', () => {
    const r = canAdd(CARDS.filling, pool, ME, pick('nfl-buf-kc-tot-o'), NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/already has a leg/);
  });
  it('stops a game that starts before picks close (time rule)', () => {
    const r = canAdd(CARDS.filling, timed, ME, pick('epl-che-ars-ml-h'), NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/before picks close/);
  });
  it('stops a game that has started', () => {
    const r = canAdd(CARDS.filling, pool, ME, pick('epl-liv-mci-ml-h'), NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/has started/);
  });
  it('enforces the price range', () => {
    const r = canAdd(CARDS.filling, pool, ME, pick('nfl-det-min-anytime-touchdown-jared-goff'), NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/Too long/);
  });
  it('refuses a line FanDuel closed', () => {
    const r = canAdd(CARDS.empty, pool, ME, pick('nfl-buf-kc-josh-allen-rushing-yards-o'), NOW, true);
    expect(r).toEqual({ ok: false, reason: 'FanDuel closed that line.' });
  });
  it('closes picks at the lock time (time rule)', () => {
    const r = canAdd(CARDS.filling, timed, ME, pick('nhl-edm-tor-ml-a'), '2026-12-06T18:00:00Z');
    expect(r).toEqual({ ok: false, reason: 'Picks are closed for today.' });
    expect(lockTime(CARDS.filling, timed.rules)).toBe('2026-12-06T17:55:00Z');
  });
  it('keeps picks open until an organizer locks the card (manual rule, the default)', () => {
    expect(lockTime(CARDS.filling, pool.rules)).toBeNull();
    expect(canAdd(CARDS.filling, pool, ME, pick('nhl-edm-tor-ml-a'), '2026-12-06T18:00:00Z')).toEqual({ ok: true });
    expect(canAdd(CARDS.filling, pool, ME, pick('epl-che-ars-ml-h'), NOW)).toEqual({ ok: true });
    expect(canAdd(CARDS.locked, pool, ME, pick('nba-lal-gsw-ml-a'), NOW)).toEqual({ ok: false, reason: 'This card is closed.' });
  });
  it('counts slots and who is still to pick', () => {
    expect(slotsLeft(CARDS.filling, pool, ME)).toBe(1);
    expect(slotsLeft(CARDS.mine, pool, ME)).toBe(0);
    expect(waitingOn(CARDS.mine, pool)).toEqual(['priya', 'sam']);
    expect(waitingOn(CARDS.full, pool)).toEqual([]);
  });
  it('lets only organizers publish, with two legs or more', () => {
    expect(canPublish(CARDS.full, pool, ME)).toEqual({ ok: true });
    expect(canPublish(CARDS.full, pool, 'dee').ok).toBe(false);
    expect(canPublish(CARDS.empty, pool, ME).ok).toBe(false);
  });
  it('lets anyone in the group lock when the group says so, still with two legs or more', () => {
    const open = { ...pool, rules: { ...pool.rules, anyoneLocks: true } };
    expect(canPublish(CARDS.full, open, 'dee')).toEqual({ ok: true });
    expect(canPublish(CARDS.full, open, 'stranger').ok).toBe(false);
    expect(canPublish(CARDS.empty, open, 'dee').ok).toBe(false);
    expect(describeRules(open.rules)).toContain('Anyone in the group locks the card');
  });
  it('lets anyone start a card unless the group keeps it to organizers', () => {
    expect(canStartCards(pool, 'dee')).toBe(true);
    const kept = { ...pool, rules: { ...pool.rules, organizersStartCards: true } };
    expect(canStartCards(kept, 'dee')).toBe(false);
    expect(canStartCards(kept, ME)).toBe(true);
    expect(canStartCards(pool, 'stranger')).toBe(false);
    expect(describeRules(kept.rules)).toContain('Only organizers start new cards');
  });
});

describe('search', () => {
  it('finds a player prop by player and stat shorthand', () => {
    const hits = search(GAMES, 'mahomes pass yds');
    expect(hits[0].selection.label).toMatch(/Patrick Mahomes (Over|Under) 264.5 passing yards/);
  });
  it('finds every line for a team', () => {
    const hits = search(GAMES, 'chiefs');
    expect(hits.length).toBeGreaterThan(5);
    expect(hits.every((h) => h.game.id === 'nfl-buf-kc')).toBe(true);
  });
  it('filters by sport', () => {
    expect(search(GAMES, 'over', 'NHL').every((h) => h.game.sport === 'NHL')).toBe(true);
  });
});

import { cardOutcome, groupRecord, groupTotals } from './record';
import { HISTORY } from '../fixtures/pools';

describe('record', () => {
  it('scores cards: one lost leg loses it, wins and pushes cash it', () => {
    expect(HISTORY.map(cardOutcome)).toEqual(['lost', 'won', 'lost', 'lost', 'won']);
    expect(cardOutcome(CARDS.live)).toBe('pending');
  });
  it('totals the group', () => {
    expect(groupTotals(HISTORY)).toEqual({ cards: 5, cashed: 2, lost: 3, legsWon: 21, legsLost: 5 });
  });
  it('only counts cards from the day someone joined', () => {
    const [r] = groupRecord(HISTORY, ['newbie'], 5, { newbie: '2026-12-06' });
    expect(r).toMatchObject({ cardsTotal: 0, cardsIn: 0, missed: 0, hitRate: null });
    const [late] = groupRecord(HISTORY, ['sam'], 5, { sam: '2026-11-20' });
    expect(late).toMatchObject({ cardsTotal: 2, cardsIn: 1, missed: 1 });
  });
  it('ranks members by hit rate and counts who missed cards', () => {
    const rows = groupRecord(HISTORY, pool.members.map((m) => m.personId));
    const by = Object.fromEntries(rows.map((r) => [r.personId, r]));
    expect(rows[0].personId).toBe('dee'); // 5-0, in all 5
    expect(by.dee).toMatchObject({ won: 5, lost: 0, cardsIn: 5, missed: 0, hitRate: 1 });
    expect(by.tony).toMatchObject({ won: 2, lost: 2, cardsIn: 4, missed: 1, sunk: 2 });
    expect(by.sam).toMatchObject({ won: 3, lost: 0, cardsIn: 3, missed: 2 });
    expect(by.priya).toMatchObject({ won: 3, lost: 1, push: 1 });
    // Newest first: Tony lost 11-29, no leg 11-15? (he skipped), lost 11-08 …
    expect(by.tony.last).toEqual(['lost', 'won', null, 'lost', 'won']);
    expect(by.tony.streak).toEqual({ kind: 'lost', n: 1 });
    expect(by.alex.streak).toEqual({ kind: 'won', n: 2 });
  });
});

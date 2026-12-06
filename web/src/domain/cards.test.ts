import { describe, expect, it } from 'vitest';
import { canDeleteCard, canDeletePool, canLeave, sameName, canSetOut, cardName, cardRuleChanges, isOut, onCard, rulesChanges, slotsLeft, waitingOn, withCardRules } from './rules';
import { groupRecord } from './record';
import { nudgeMessage } from './invite';
import { CARDS, ME, POOLS, personById } from '../fixtures/pools';

const pool = POOLS[0];

describe('more than one card a day', () => {
  it('names a card, or calls a group’s only card “Today’s card”', () => {
    expect(cardName(CARDS.empty)).toBe('Today’s card');
    expect(cardName({ ...CARDS.empty, name: ' Late games ' })).toBe('Late games');
  });
  it('applies a card’s own rules on top of the group’s', () => {
    const late = { ...CARDS.empty, rules: { sports: ['NBA' as const], legsPerMember: 1 } };
    const seen = withCardRules(pool, late);
    expect(seen.rules.sports).toEqual(['NBA']);
    expect(seen.rules.legsPerMember).toBe(1);
    expect(seen.rules.maxLegs).toBe(pool.rules.maxLegs);
    expect(slotsLeft(late, seen, ME)).toBe(1);
    expect(withCardRules(pool, CARDS.empty)).toBe(pool);
  });
  it('says what a card changes, in a few words', () => {
    expect(cardRuleChanges(pool, CARDS.empty)).toEqual([]);
    expect(cardRuleChanges(pool, { ...CARDS.empty, rules: { sports: ['NBA'], legsPerMember: 2 } })).toEqual(['NBA only', '2 legs each']);
    expect(cardRuleChanges(pool, { ...CARDS.empty, rules: { minPrice: 200, maxPrice: null } })).toEqual(['+200 or longer']);
  });
  it('keeps only what a card changes from the group’s rules', () => {
    expect(rulesChanges(pool.rules, pool.rules)).toEqual({});
    expect(rulesChanges(pool.rules, { ...pool.rules, sports: ['NBA'], maxPrice: null })).toEqual({ sports: ['NBA'], maxPrice: null });
  });
});

describe('running a card’s crew', () => {
  const members = pool.members.map((m) => m.personId);
  const member = pool.members.find((m) => m.role === 'member')!.personId;
  it('doesn’t wait on someone sitting the card out', () => {
    const out = { ...CARDS.empty, sittingOut: [member] };
    expect(isOut(out, member)).toBe(true);
    expect(onCard(out, pool).map((m) => m.personId)).not.toContain(member);
    expect(waitingOn(out, pool)).not.toContain(member);
    expect(waitingOn(CARDS.empty, pool)).toContain(member);
  });
  it('lets anyone sit out themselves, and only organizers take someone else off', () => {
    expect(canSetOut(CARDS.empty, pool, member, member).ok).toBe(true);
    expect(canSetOut(CARDS.empty, pool, member, ME).ok).toBe(false);
    expect(canSetOut(CARDS.empty, pool, ME, member).ok).toBe(true);
    expect(canSetOut(CARDS.published, pool, ME, member)).toEqual({ ok: false, reason: 'The card is locked.' });
  });
  it('deletes only open cards, for an organizer or whoever started it', () => {
    expect(canDeleteCard(CARDS.empty, pool, ME).ok).toBe(true);
    expect(canDeleteCard(CARDS.empty, pool, member).ok).toBe(false);
    expect(canDeleteCard({ ...CARDS.empty, createdBy: member }, pool, member).ok).toBe(true);
    expect(canDeleteCard(CARDS.published, pool, ME)).toEqual({ ok: false, reason: 'A locked card stays on the record.' });
  });
  it('doesn’t count a card someone sat out as missed', () => {
    const settled = { ...CARDS.empty, id: 'c-sat', date: '2026-12-01', legs: [] };
    const without = groupRecord([settled], members).find((r) => r.personId === member)!;
    const satOut = groupRecord([{ ...settled, sittingOut: [member] }], members).find((r) => r.personId === member)!;
    expect(without.missed).toBe(1);
    expect(satOut.missed).toBe(0);
    expect(satOut.cardsTotal).toBe(0);
  });
  it('writes a nudge with the card’s link', () => {
    const text = nudgeMessage({ ...CARDS.empty, name: 'NBA moar' }, pool, personById(ME), personById(member), 1);
    expect(text).toContain('last pick on NBA moar');
    expect(text).toContain(`/c/${CARDS.empty.id}?from=`);
  });
});

describe('leaving and deleting a group', () => {
  const member = pool.members.find((m) => m.role === 'member')!.personId;
  it('lets only organizers delete the group', () => {
    expect(canDeletePool(pool, ME)).toBe(true);
    expect(canDeletePool(pool, member)).toBe(false);
  });
  it('lets anyone leave, except the last organizer while friends are in', () => {
    expect(canLeave(pool, member).ok).toBe(true);
    expect(canLeave(pool, ME).ok).toBe(true); // a second organizer is in
    const solo = { ...pool, members: pool.members.map((m) => (m.personId === ME ? m : { ...m, role: 'member' as const })) };
    expect(canLeave(solo, ME).ok).toBe(false);
    expect(canLeave({ ...pool, members: [{ personId: ME, role: 'organizer' as const }] }, ME).ok).toBe(true);
  });
});

describe('typing a group’s name to confirm', () => {
  it('matches straight or curly apostrophes, any case, extra spaces', () => {
    expect(sameName("Getard's Bets", 'Getard’s Bets')).toBe(true);
    expect(sameName('getard’s  bets ', 'Getard’s Bets')).toBe(true);
    expect(sameName('Getards Bets', 'Getard’s Bets')).toBe(false);
  });
});

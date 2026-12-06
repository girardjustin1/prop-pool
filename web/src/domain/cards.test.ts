import { describe, expect, it } from 'vitest';
import { cardName, cardRuleChanges, rulesChanges, slotsLeft, withCardRules } from './rules';
import { CARDS, ME, POOLS } from '../fixtures/pools';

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

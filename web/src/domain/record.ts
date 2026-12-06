/**
 * The group's track record: whose picks hit, who keeps adding a leg, who sank a card.
 * Counts come only from settled legs on cards; nothing here is a projection.
 */
import type { Card, LegResult } from './types';

export type Outcome = 'won' | 'lost' | 'pending';

/** A card won when every leg won or pushed and none is pending; lost as soon as one leg lost. */
export function cardOutcome(card: Card): Outcome {
  if (card.legs.some((l) => l.result === 'lost')) return 'lost';
  if (card.legs.length && card.legs.every((l) => l.result === 'won' || l.result === 'push')) return 'won';
  return 'pending';
}

export interface PersonRecord {
  personId: string;
  /** Legs added across these cards. */
  picks: number;
  won: number;
  lost: number;
  push: number;
  pending: number;
  /** won / (won + lost); null before any leg settles. */
  hitRate: number | null;
  /** Cards this person added at least one leg to, out of all cards. */
  cardsIn: number;
  cardsTotal: number;
  /** Cards with no leg from this person. */
  missed: number;
  /** Legs of theirs that lost (each one sank its card). */
  sunk: number;
  /** Their leg results, newest card first (one per card, `null` = no leg that card), up to `recent`. */
  last: (LegResult | null)[];
  /** Current run of the same settled result, newest first. */
  streak: { kind: 'won' | 'lost'; n: number } | null;
}

/**
 * Each member's record over `cards` (any order; newest-first is worked out from the date).
 * `since`: a member's join day per person; earlier cards don't count for them (not missed).
 */
export function groupRecord(cards: Card[], memberIds: string[], recent = 5, since: Record<string, string | undefined> = {}): PersonRecord[] {
  const all = [...cards].sort((a, b) => b.date.localeCompare(a.date));
  const rows = memberIds.map((personId): PersonRecord => {
    // Cards before they joined, and cards they sat out, don't count for or against them.
    const newest = all.filter((c) => (!since[personId] || c.date >= since[personId]!) && !(c.sittingOut ?? []).includes(personId));
    const legs = newest.flatMap((c) => c.legs.filter((l) => l.personId === personId));
    const count = (r: LegResult) => legs.filter((l) => l.result === r).length;
    const won = count('won');
    const lost = count('lost');
    const cardsIn = newest.filter((c) => c.legs.some((l) => l.personId === personId)).length;
    const last = newest.slice(0, recent).map((c) => {
      const mine = c.legs.filter((l) => l.personId === personId);
      if (!mine.length) return null;
      return mine.some((l) => l.result === 'lost') ? 'lost' : mine.some((l) => l.result === 'pending') ? 'pending' : mine.every((l) => l.result === 'push') ? 'push' : 'won';
    });
    const settled = legs.filter((l) => l.result === 'won' || l.result === 'lost');
    let streak: PersonRecord['streak'] = null;
    if (settled.length) {
      const kind = settled[0].result as 'won' | 'lost';
      let n = 0;
      while (n < settled.length && settled[n].result === kind) n++;
      streak = { kind, n };
    }
    return {
      personId, picks: legs.length, won, lost, push: count('push'), pending: count('pending'),
      hitRate: won + lost ? won / (won + lost) : null,
      cardsIn, cardsTotal: newest.length, missed: newest.length - cardsIn, sunk: lost, last, streak,
    };
  });
  // Best hit rate first; ties go to more hits; nobody-settled-yet last.
  return rows.sort((a, b) => (b.hitRate ?? -1) - (a.hitRate ?? -1) || b.won - a.won || b.cardsIn - a.cardsIn);
}

export interface GroupTotals {
  cards: number;
  cashed: number;
  lost: number;
  legsWon: number;
  legsLost: number;
}

export function groupTotals(cards: Card[]): GroupTotals {
  const legs = cards.flatMap((c) => c.legs);
  return {
    cards: cards.length,
    cashed: cards.filter((c) => cardOutcome(c) === 'won').length,
    lost: cards.filter((c) => cardOutcome(c) === 'lost').length,
    legsWon: legs.filter((l) => l.result === 'won').length,
    legsLost: legs.filter((l) => l.result === 'lost').length,
  };
}

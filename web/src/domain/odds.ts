/** American odds maths. Every number the app shows about a card's price comes from here. */

/** +150 → 2.5, -200 → 1.5. */
export function toDecimal(american: number): number {
  if (american === 0 || !Number.isFinite(american)) throw new Error(`Bad American price: ${american}`);
  return american > 0 ? 1 + american / 100 : 1 + 100 / -american;
}

/** 2.5 → +150, 1.5 → -200. Rounded to a whole number, as books show it. */
export function toAmerican(decimal: number): number {
  if (decimal <= 1) throw new Error(`Bad decimal price: ${decimal}`);
  return decimal >= 2 ? Math.round((decimal - 1) * 100) : Math.round(-100 / (decimal - 1));
}

/** The parlay's decimal price: the product of its legs. Pushed legs drop out (price 1). */
export function parlayDecimal(prices: number[]): number {
  return prices.reduce((acc, p) => acc * toDecimal(p), 1);
}

/** The parlay's American price, or null for an empty card. */
export function parlayAmerican(prices: number[]): number | null {
  if (prices.length === 0) return null;
  if (prices.length === 1) return prices[0];
  return toAmerican(parlayDecimal(prices));
}

/** What a stake returns if every leg wins (stake included). */
export function payout(stake: number, prices: number[]): number {
  return prices.length ? stake * parlayDecimal(prices) : 0;
}

/** The chance the book's price implies (vig included), 0–1. */
export function impliedProbability(american: number): number {
  return 1 / toDecimal(american);
}

export const fmtPrice = (american: number) => (american > 0 ? `+${american}` : `${american}`);

export const fmtMoney = (n: number) =>
  n >= 1000 ? `$${Math.round(n).toLocaleString('en-US')}` : `$${n.toFixed(2).replace(/\.00$/, '')}`;

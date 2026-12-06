/**
 * Share links. One link works for everyone: people with an account join in one tap; people
 * without one land on the invite page and sign up with their phone number, then they're in.
 *
 *   Group invite:  {SITE}/j/SWEAT6?from=alex
 *   A card:        {SITE}/c/c-filling?from=alex   (read-only preview + "Join to add your pick")
 *
 * Sent from the inviter's own phone (Messages, WhatsApp, copy) — the app never texts people
 * on its own, so there's no SMS cost and no third party holding friends' numbers.
 * SITE is the app's address (prop-pool.com); Vercel sends /j/… and /c/… to the app, which opens the invite.
 */
import type { Card, Person, Pool } from './types';
import { fmtPrice, parlayAmerican } from './odds';

export const SITE = 'https://prop-pool.com';

export const inviteUrl = (code: string, fromHandle?: string) => `${SITE}/j/${code}${fromHandle ? `?from=${encodeURIComponent(fromHandle)}` : ''}`;
export const cardUrl = (cardId: string, fromHandle?: string) => `${SITE}/c/${cardId}${fromHandle ? `?from=${encodeURIComponent(fromHandle)}` : ''}`;

/** What the text message says. */
export function inviteMessage(pool: Pool, inviter: Person): string {
  return `${inviter.name.split(' ')[0]} wants you in ${pool.name} on Prop Pool: everyone adds a pick to one card and we track who hits. Join: ${inviteUrl(pool.code, inviter.handle)}`;
}

export function cardMessage(card: Card, pool: Pool, sender: Person): string {
  const price = parlayAmerican(card.legs.map((l) => l.pick.price));
  const people = new Set(card.legs.map((l) => l.personId)).size;
  return `${pool.name}’s card: ${card.legs.length} legs from ${people} of us${price !== null ? `, ${fmtPrice(price)} if it all hits` : ''}. Add yours: ${cardUrl(card.id, sender.handle)}`;
}

/** A nudge from the sender's own phone: "Danny, you're the last one on NBA moar…". */
export function nudgeMessage(card: Card, pool: Pool, sender: Person, to: Person, waitingCount: number): string {
  const where = card.name ? `${card.name} in ${pool.name}` : `${pool.name}’s card`;
  const last = waitingCount === 1 ? 'You’re the last pick on' : 'Still need your pick on';
  return `${to.name.split(' ')[0]}! ${last} ${where} (${card.legs.length} leg${card.legs.length === 1 ? '' : 's'} so far). Add yours: ${cardUrl(card.id, sender.handle)}`;
}

export type LinkTarget = { kind: 'join'; code: string; from?: string } | { kind: 'card'; cardId: string; from?: string };

/** Read a shared link (full URL, a path, or the prototype's #/j/CODE form). */
export function parseLink(input: string): LinkTarget | null {
  const m = input.match(/(?:^|\/|#)(j|c)\/([A-Za-z0-9_-]+)(?:\?(.*))?$/);
  if (!m) return null;
  const from = m[3] ? new URLSearchParams(m[3]).get('from') ?? undefined : undefined;
  return m[1] === 'j' ? { kind: 'join', code: m[2].toUpperCase(), from } : { kind: 'card', cardId: m[2], from };
}

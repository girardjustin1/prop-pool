import type { Meta, StoryObj } from '@storybook/react-vite';
import { CardScreen } from './CardScreen';
import { CARDS, NOW } from '../fixtures/pools';
import { findSelection } from '../fixtures/games';
import type { Card } from '../domain/types';
import { AFTER_LOCK, NIGHT, base, card, phone } from './storyKit';

const meta: Meta = { title: 'Screens/Card', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

export const CardEmpty: S = { name: 'Open · empty', render: card(CARDS.empty) };
export const CardFilling: S = { name: 'Open · your slot', render: card(CARDS.filling) };
export const CardMine: S = { name: 'Open · your leg is in', render: card(CARDS.mine) };
export const CardMember: S = { name: 'Open · as a member', render: card(CARDS.mine, { me: 'dee' }) };
export const CardFull: S = { name: 'Full · organizer can publish', render: card(CARDS.full) };
export const CardFullAnyoneLocks: S = { name: 'Full · member can lock (group lets anyone)', render: card(CARDS.full, { me: 'dee', pool: { ...base.pool, rules: { ...base.pool.rules, anyoneLocks: true } } }) };
export const CardPublishSheet: S = { name: 'Publish sheet', render: card(CARDS.locked, { publishOpen: true, now: AFTER_LOCK }) };
export const CardLocked: S = { name: 'Picks closed · organizer', render: card(CARDS.locked, { now: AFTER_LOCK }) };
export const CardLockedMember: S = { name: 'Picks closed · member', render: card(CARDS.locked, { now: AFTER_LOCK, me: 'dee' }) };
export const CardClosedLine: S = {
  name: 'A leg’s line closed at FanDuel',
  render: () => {
    const hit = findSelection('nfl-buf-kc-josh-allen-rushing-yards-o')!;
    const c: Card = { ...CARDS.filling, legs: [...CARDS.filling.legs.filter((l) => l.pick.gameId !== 'nfl-buf-kc'), { id: 'x', personId: 'sam', note: 'Allen scrambles when it’s cold.', addedAt: NOW, result: 'pending', pick: { selectionId: hit.selection.id, gameId: hit.game.id, sport: 'NFL', marketType: 'player_prop', marketName: hit.market.name, label: hit.selection.label, short: hit.selection.short, game: 'BUF @ KC', startsAt: hit.game.startsAt, price: hit.selection.price } }] };
    return <CardScreen {...base} card={c} />;
  },
};
export const CardPublished: S = { name: 'Published', render: card(CARDS.published, { now: AFTER_LOCK }) };
export const CardLive: S = { name: 'Live · 3 won so far', render: card(CARDS.live, { now: NIGHT }) };
export const CardWon: S = { name: 'Settled · won', render: card(CARDS.won, { now: NIGHT }) };
export const CardLost: S = { name: 'Settled · lost', render: card(CARDS.lost, { now: NIGHT }) };

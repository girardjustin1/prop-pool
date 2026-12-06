import type { Meta, StoryObj } from '@storybook/react-vite';
import { PlaceScreen } from './PlaceScreen';
import { CARDS, NOW } from '../fixtures/pools';
import { findSelection } from '../fixtures/games';
import type { Card } from '../domain/types';
import { place, phone } from './storyKit';

const meta: Meta = { title: 'Screens/Bet it yourself', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

export const Place: S = { name: 'Open each game', render: () => <PlaceScreen {...place} card={CARDS.published} /> };
export const PlaceNoLink: S = {
  name: 'A game with no FanDuel link',
  render: () => {
    const hit = findSelection('nhl-col-tb-ml-a')!;
    const c: Card = { ...CARDS.published, legs: [...CARDS.published.legs.slice(0, 5), { id: 'nl', personId: 'sam', addedAt: NOW, result: 'pending', pick: { selectionId: hit.selection.id, gameId: hit.game.id, sport: 'NHL', marketType: 'moneyline', marketName: 'Moneyline', label: hit.selection.label, short: hit.selection.short, game: 'COL @ TB', startsAt: hit.game.startsAt, price: hit.selection.price } }] };
    return <PlaceScreen {...place} card={c} />;
  },
};


// ---- One tap to FanDuel's betslip (12-06) ---------------------------------------------------
const C = CARDS.published;
const result = (missing: Record<string, string> = {}, moved: string[] = []) => ({
  status: 'ready' as const,
  result: {
    url: 'https://sportsbook.fanduel.com/addToBetslip?marketId[0]=42.1&selectionId[0]=1',
    found: C.legs.length - Object.keys(missing).length,
    total: C.legs.length,
    legs: C.legs.map((l) => (missing[l.id] ? { legId: l.id, ok: false, reason: missing[l.id] } : { legId: l.id, ok: true, ...(moved.includes(l.id) ? { moved: true } : {}) })),
    madeAt: NOW,
  },
});
export const SlipAll: S = { name: 'FanDuel betslip · every leg', render: () => <PlaceScreen {...place} card={C} slip={result()} /> };
export const SlipSome: S = {
  name: 'FanDuel betslip · a leg FanDuel took down',
  render: () => <PlaceScreen {...place} card={C} slip={result({ [C.legs[2].id]: 'FanDuel isn’t offering this bet now' }, [C.legs[4].id])} />,
};
export const SlipLoading: S = { name: 'FanDuel betslip · looking', render: () => <PlaceScreen {...place} card={C} slip={{ status: 'loading' }} /> };
export const SlipError: S = { name: 'FanDuel betslip · no connection', render: () => <PlaceScreen {...place} card={C} slip={{ status: 'error', message: 'No connection. Try again.' }} /> };
export const SlipNone: S = {
  name: 'FanDuel betslip · games already started',
  render: () => <PlaceScreen {...place} card={C} slip={{ status: 'ready', result: { url: null, found: 0, total: C.legs.length, legs: C.legs.map((l) => ({ legId: l.id, ok: false, reason: 'Game started' })), madeAt: NOW } }} />,
};

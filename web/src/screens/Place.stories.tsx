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


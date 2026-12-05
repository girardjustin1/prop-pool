/** Shared bits for the screen stories: the phone decorator and the sample context. */
import type { Decorator } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { PhoneFrame } from '../components/chrome';
import { CardScreen } from './CardScreen';
import { CARDS, ME, NOW, POOLS, personById } from '../fixtures/pools';
import { GAMES, findSelection } from '../fixtures/games';
import type { Card } from '../domain/types';

export const phone: Decorator = (Story) => <PhoneFrame><Story /></PhoneFrame>;

export const pool = POOLS[0];
export const base = { pool, me: ME, now: NOW, games: GAMES, personOf: personById, onAdd: fn(), onRemove: fn(), onPublish: fn(), onPlace: fn(), onNav: fn(), onInbox: fn(), onSwitchPool: fn(), unread: 2 };
export const card = (c: Card, extra: Partial<Parameters<typeof CardScreen>[0]> = {}) => () => <CardScreen {...base} card={c} {...extra} />;
export const AFTER_LOCK = '2026-12-06T18:30:00Z';
export const NIGHT = '2026-12-07T02:00:00Z';
export const ctx = { pool, card: CARDS.filling, me: ME, now: NOW };
export const pickedOf = (id: string) => findSelection(id)!;
export const place = { pool, me: ME, games: GAMES, personOf: personById, onBack: fn(), onCopy: fn(), onOpenFanDuel: fn() };

/**
 * More than one card a day (built 12-06): a group runs several cards side by side. Anyone in the group starts a new card from the Group tab
 * (or the Card tab's switcher); each card has its own picks, its own lock and, if they want, its own rules.
 * Sample data only.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { PoolScreen, RulesScreen } from './PoolScreens';
import { CardScreen } from './CardScreen';
import { NewCardSheet } from '../components/cards';
import { CARDS, ME, personById } from '../fixtures/pools';
import type { Card } from '../domain/types';
import { AFTER_LOCK, base, phone, pool } from './storyKit';

const meta: Meta = { title: 'Screens/Multiple cards', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

// ---- Today's cards (sample) ----------------------------------------------------------------
const EARLY: Card = { ...CARDS.published, id: 'c-early', name: 'Early window' };
const MAIN: Card = { ...CARDS.filling, id: 'c-main', name: 'Main card' };
const LATE: Card = {
  ...CARDS.empty,
  id: 'c-late',
  name: 'Late NBA',
  rules: { sports: ['NBA'], legsPerMember: 2, maxLegs: 6 },
  legs: CARDS.full.legs.filter((l) => l.pick.sport === 'NBA'),
};
const LONGSHOTS: Card = { ...CARDS.empty, id: 'c-long', name: 'Longshots', rules: { minPrice: 200, maxPrice: null } };
const TODAY = [EARLY, MAIN, LATE];

const group = { pool, me: ME, personOf: personById, onNav: fn(), onRules: fn(), onInvite: fn(), onMember: fn(), onOpenCard: fn(), onNewCard: fn() };
const cardTab = (card: Card, extra: Partial<Parameters<typeof CardScreen>[0]> = {}) => () => (
  <CardScreen {...base} card={card} cards={TODAY} onPickCard={fn()} onNewCard={fn()} {...extra} />
);

// ---- Group tab -------------------------------------------------------------------------------
export const GroupCards: S = {
  name: 'Group · today’s cards (organizer)',
  render: () => <PoolScreen {...group} today={MAIN} cards={TODAY} moreCards={TODAY.length - 1} />,
};
export const GroupCardsMember: S = {
  name: 'Group · today’s cards (member)',
  render: () => <PoolScreen {...group} me="dee" today={MAIN} cards={TODAY} moreCards={TODAY.length - 1} />,
};
export const GroupCardsMemberKept: S = {
  name: 'Group · today’s cards (member, only organizers start cards)',
  render: () => <PoolScreen {...group} pool={{ ...group.pool, rules: { ...group.pool.rules, organizersStartCards: true } }} me="dee" today={MAIN} cards={TODAY} moreCards={TODAY.length - 1} />,
};
export const GroupNoCardKept: S = {
  name: 'Group · no card yet (member, only organizers start cards)',
  render: () => <PoolScreen {...group} pool={{ ...group.pool, rules: { ...group.pool.rules, organizersStartCards: true } }} me="dee" today={CARDS.empty} cards={[]} noCardToday />,
};
export const GroupNoCard: S = {
  name: 'Group · no card yet today',
  render: () => <PoolScreen {...group} today={CARDS.empty} cards={[]} noCardToday />,
};
export const GroupOneCard: S = {
  name: 'Group · one card (how most days look)',
  render: () => <PoolScreen {...group} today={{ ...CARDS.filling, name: undefined }} cards={[{ ...CARDS.filling, name: undefined }]} />,
};

// ---- Starting a card ---------------------------------------------------------------------------
export const NewCard: S = {
  name: 'New card · same rules as the group',
  render: () => <><PoolScreen {...group} today={MAIN} cards={TODAY} moreCards={2} /><NewCardSheet open pool={pool} existing={TODAY} onClose={fn()} onCreate={fn()} /></>,
};
export const NewCardOwnRules: S = {
  name: 'New card · its own rules',
  render: () => <><PoolScreen {...group} today={MAIN} cards={TODAY} moreCards={2} /><NewCardSheet open pool={pool} existing={TODAY} initialName="Longshots" initialCustom onClose={fn()} onCreate={fn()} /></>,
};
export const NewCardRules: S = {
  name: 'New card · setting its own rules',
  render: () => <RulesScreen forCard="Longshots" poolName={pool.name} rules={{ ...pool.rules, minPrice: 200, maxPrice: null }} onBack={fn()} onSave={fn()} />,
};
export const NewCardTaken: S = {
  name: 'New card · name already used today',
  render: () => <><PoolScreen {...group} today={MAIN} cards={TODAY} moreCards={2} /><NewCardSheet open pool={pool} existing={TODAY} initialName="Late NBA" onClose={fn()} onCreate={fn()} /></>,
};

// ---- Card tab with a switcher ------------------------------------------------------------------
export const CardMain: S = { name: 'Card tab · main card', render: cardTab(MAIN) };
export const CardLate: S = { name: 'Card tab · a card with its own rules', render: cardTab(LATE) };
export const CardEarly: S = { name: 'Card tab · a locked card', render: cardTab(EARLY, { now: AFTER_LOCK }) };
export const CardMember: S = { name: 'Card tab · as a member', render: cardTab(MAIN, { me: 'dee' }) };
export const CardFourth: S = { name: 'Card tab · four cards (switcher scrolls)', render: () => <CardScreen {...base} card={LONGSHOTS} cards={[...TODAY, LONGSHOTS]} onPickCard={fn()} onNewCard={fn()} /> };

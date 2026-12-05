import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { BetsScreen, MemberScreen, RecordScreen } from './BetsRecord';
import { CARDS, HISTORY, ME, personById } from '../fixtures/pools';
import { phone, pool } from './storyKit';

/** Bets (FanDuel's My Bets) and Record (the group's track record). */
const meta: Meta = { title: 'Screens/Bets & record', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

const tab = { onNav: fn(), onInbox: fn(), onSwitchPool: fn(), unread: 2, personOf: personById, me: ME, pool };

export const OpenBuilding: S = { name: 'Bets · open, card still building', render: () => <BetsScreen {...tab} today={CARDS.filling} history={HISTORY} /> };
export const OpenLive: S = { name: 'Bets · open, live card', render: () => <BetsScreen {...tab} today={CARDS.live} history={HISTORY} /> };
export const OpenEmpty: S = { name: 'Bets · open, nothing yet', render: () => <BetsScreen {...tab} today={CARDS.empty} history={HISTORY} /> };
export const Settled: S = { name: 'Bets · settled', render: () => <BetsScreen {...tab} today={CARDS.filling} history={HISTORY} tab="settled" /> };
export const RecordHits: S = { name: 'Record · who hits', render: () => <RecordScreen {...tab} today={CARDS.filling} cards={HISTORY} onPerson={fn()} /> };
export const RecordShowing: S = { name: 'Record · who shows up', render: () => <RecordScreen {...tab} today={CARDS.filling} cards={HISTORY} tab="showing" onPerson={fn()} /> };
export const MemberTony: S = { name: 'Record · Tony (sank two)', render: () => <MemberScreen pool={pool} cards={HISTORY} personId="tony" me={ME} personOf={personById} onBack={fn()} /> };
export const MemberSam: S = { name: 'Record · Sam (missed two)', render: () => <MemberScreen pool={pool} cards={HISTORY} personId="sam" me={ME} personOf={personById} onBack={fn()} /> };

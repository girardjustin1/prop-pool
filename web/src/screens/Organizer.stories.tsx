import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { MemberSheet, PoolScreen, RulesScreen } from './PoolScreens';
import { CARDS, DEFAULT_RULES, ME, personById } from '../fixtures/pools';
import { pool, phone } from './storyKit';

const meta: Meta = { title: 'Screens/Organizer', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

export const Rules: S = { name: 'Card rules', render: () => <RulesScreen rules={pool.rules} poolName={pool.name} onBack={fn()} onSave={fn()} /> };
export const RulesAnyoneLocks: S = { name: 'Card rules · anyone can lock', render: () => <RulesScreen rules={{ ...pool.rules, anyoneLocks: true }} poolName={pool.name} onBack={fn()} onSave={fn()} /> };
export const CreatePool: S = { name: 'New pool', render: () => <RulesScreen creating rules={DEFAULT_RULES} onBack={fn()} onSave={fn()} /> };
export const Member: S = { name: 'Member actions', render: () => <><PoolScreen pool={pool} today={CARDS.filling} me={ME} personOf={personById} /><MemberSheet person={personById('dee')} role="member" onClose={fn()} onRole={fn()} onRemove={fn()} /></> };
export const RemoveConfirm: S = { name: 'Member actions · remove asks first', render: () => <><PoolScreen pool={pool} today={CARDS.filling} me={ME} personOf={personById} /><MemberSheet person={personById('dee')} role="member" confirming onClose={fn()} onRole={fn()} onRemove={fn()} /></> };

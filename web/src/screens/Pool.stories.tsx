import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { PoolScreen, PoolSwitcherSheet } from './PoolScreens';
import { ShareSheet } from './ProfileScreens';
import { personById as who } from '../fixtures/pools';
import { CARDS, ME, POOLS, personById } from '../fixtures/pools';
import { pool, phone } from './storyKit';

const meta: Meta = { title: 'Screens/Pool', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

export const PoolOrganizer: S = { name: 'As an organizer', render: () => <PoolScreen pool={pool} today={CARDS.filling} me={ME} personOf={personById} onNav={fn()} onRules={fn()} onInvite={fn()} onMember={fn()} /> };
export const PoolMember: S = { name: 'As a member', render: () => <PoolScreen pool={POOLS[1]} today={CARDS.empty} me={ME} personOf={personById} onNav={fn()} onInvite={fn()} /> };
export const Invite: S = { name: 'Invite', render: () => <><PoolScreen pool={pool} today={CARDS.filling} me={ME} personOf={personById} /><ShareSheet pool={pool} me={who('alex')} open onClose={fn()} onCopy={fn()} onText={fn()} onShare={fn()} /></> };
export const Switcher: S = { name: 'Switch pools', render: () => <><PoolScreen pool={pool} today={CARDS.filling} me={ME} personOf={personById} /><PoolSwitcherSheet open pools={POOLS.slice(0, 2)} current={pool.id} me={ME} onPick={fn()} onCreate={fn()} onJoin={fn()} onClose={fn()} /></> };

// ---- Leaving and deleting (owner, 12-06) -----------------------------------------------------------
const danger = { onRename: fn(), onNav: fn(), onRules: fn(), onInvite: fn(), onMember: fn(), onDeleteGroup: fn(), onLeaveGroup: fn(), pastCards: 4 };
export const GroupBottom: S = { name: 'Bottom of the Group tab · leave and delete (organizer)', render: () => <PoolScreen pool={{ ...pool, members: pool.members.map((m) => (m.personId === 'marcus' ? { ...m, role: 'member' as const } : m)) }} today={CARDS.filling} me={ME} personOf={personById} {...danger} />, parameters: { docs: { description: { story: 'Scroll to the bottom. The only organizer can’t leave while friends are in.' } } } };
export const DeleteConfirm: S = { name: 'Delete group · type its name', render: () => <PoolScreen pool={pool} today={CARDS.filling} me={ME} personOf={personById} {...danger} confirm="delete" /> };
export const DeleteTyped: S = { name: 'Delete group · name typed, button on', render: () => <PoolScreen pool={pool} today={CARDS.filling} me={ME} personOf={personById} {...danger} confirm="delete" typed="sunday sweat" /> };
export const LeaveConfirm: S = { name: 'Leave group · as a member', render: () => <PoolScreen pool={pool} today={CARDS.filling} me="dee" personOf={personById} {...danger} confirm="leave" /> };
export const Rename: S = { name: 'Rename the group', render: () => <PoolScreen pool={pool} today={CARDS.filling} me={ME} personOf={personById} {...danger} confirm="rename" /> };

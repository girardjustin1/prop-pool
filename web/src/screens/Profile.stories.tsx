import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { EditProfileScreen, ProfileScreen, ShareSheet } from './ProfileScreens';
import { CardScreen } from './CardScreen';
import { emptyDraft } from './AuthScreens';
import { ACCOUNTS, CARDS, HISTORY, POOLS, personById } from '../fixtures/pools';
import { base, phone } from './storyKit';

/** Profiles (yours and a friend's), Edit profile, and sharing a group or a card. */
const meta: Meta = { title: 'Screens/Profile & share', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

const cards = { [POOLS[0].id]: HISTORY, [POOLS[1].id]: [] };
const alex = personById('alex');

export const Mine: S = { name: 'Your profile', render: () => <ProfileScreen person={alex} isMe account={ACCOUNTS[0]} pools={[POOLS[0], POOLS[1]]} cards={cards} unread={2} onBack={fn()} onInbox={fn()} onEdit={fn()} onShare={fn()} onNotify={fn()} onSignOut={fn()} onDelete={fn()} /> };
export const Friend: S = { name: 'A friend’s profile (Dee)', render: () => <ProfileScreen person={personById('dee')} isMe={false} pools={[POOLS[0]]} cards={cards} onBack={fn()} /> };
export const Edit: S = { name: 'Edit profile', render: () => <EditProfileScreen draft={{ ...emptyDraft(), name: alex.name, handle: alex.handle, color: alex.color, bio: alex.bio ?? '' }} takenHandles={['mbell', 'deeo']} onBack={fn()} onSave={fn()} /> };
export const ShareGroup: S = { name: 'Share · group invite', render: () => <><CardScreen {...base} card={CARDS.filling} /><ShareSheet open pool={POOLS[0]} me={alex} onClose={fn()} onText={fn()} onShare={fn()} onCopy={fn()} /></> };
export const ShareCard: S = { name: 'Share · today’s card', render: () => <><CardScreen {...base} card={CARDS.filling} /><ShareSheet open pool={POOLS[0]} me={alex} card={CARDS.filling} onClose={fn()} onText={fn()} onShare={fn()} onCopy={fn()} /></> };

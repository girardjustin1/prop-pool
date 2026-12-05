import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { InboxScreen } from './PoolScreens';
import { personById } from '../fixtures/pools';
import { phone } from './storyKit';

const meta: Meta = { title: 'Screens/Inbox', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

export const Inbox: S = {
  name: 'Notifications',
  render: () => (
    <InboxScreen
      personOf={personById}
      onBack={fn()}
      items={[
        { id: '1', personId: 'tony', text: 'Tony added Saquon Barkley anytime TD to Sunday Sweat', at: '2026-12-06T14:40:00Z', unread: true },
        { id: '2', personId: 'dee', text: 'Dee added Nikola Jokic Over 9.5 assists', at: '2026-12-06T14:25:00Z', unread: true },
        { id: '3', text: 'Picks close in 30 minutes. Priya and Sam haven’t added a leg.', at: '2026-12-06T17:25:00Z' },
        { id: '4', text: 'Sunday Sweat’s card is published: 6 legs.', at: '2026-12-06T17:56:00Z' },
      ]}
    />
  ),
};

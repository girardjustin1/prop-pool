import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { JoinScreen, WelcomeScreen } from './PoolScreens';
import { POOLS, personById } from '../fixtures/pools';
import { phone } from './storyKit';

const meta: Meta = { title: 'Screens/Welcome & join', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

export const Welcome: S = { name: 'Welcome', render: () => <WelcomeScreen onContinue={fn()} onJoin={fn()} /> };
export const JoinEmpty: S = { name: 'Join · type a code', render: () => <JoinScreen personOf={personById} onBack={fn()} /> };
export const JoinFound: S = { name: 'Join · code found', render: () => <JoinScreen code="DEGEN7" onCode={fn()} pool={POOLS[2]} personOf={personById} onBack={fn()} onJoin={fn()} /> };
export const JoinWrong: S = { name: 'Join · wrong code', render: () => <JoinScreen code="NOPE99" onCode={fn()} pool={null} personOf={personById} onBack={fn()} /> };

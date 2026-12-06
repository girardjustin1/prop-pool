import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { JoinScreen } from './PoolScreens';
import { CardLandingScreen, CodeScreen, InviteLandingScreen, LoadingScreen, NoGroupScreen, PhoneScreen, SetupScreen, WelcomeScreen, emptyDraft, type ProfileDraft } from './AuthScreens';
import { CARDS, POOLS, personById } from '../fixtures/pools';
import { phone } from './storyKit';

/** Sign up and log in with just a phone number, and the invite pages a shared link opens. */
const meta: Meta = { title: 'Screens/Sign up & invites', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

function Setup({ step, draft }: { step: number; draft?: Partial<ProfileDraft> }) {
  const [d, setD] = useState<ProfileDraft>({ ...emptyDraft(), ...draft });
  const [n, setN] = useState(step);
  return <SetupScreen draft={d} onChange={setD} step={n} onStep={setN} takenHandles={['alex', 'mbell', 'deeo']} onDone={fn()} onBack={fn()} />;
}
const filled: Partial<ProfileDraft> = { name: 'Mike Torres', handle: 'miketorres', color: '#128000', bio: 'Overs only.', favoriteSports: ['NFL', 'NBA'], favoriteTeams: ['Eagles'] };

export const Welcome: S = { name: '1 · Welcome', render: () => <WelcomeScreen onContinue={fn()} onJoin={fn()} /> };
export const Phone: S = { name: '2 · Your number', render: () => <PhoneScreen onBack={fn()} onSubmit={fn()} /> };
export const PhoneFilled: S = { name: '2 · Your number (filled)', render: () => <PhoneScreen value="(617) 555-0134" onChange={fn()} onBack={fn()} onSubmit={fn()} /> };
export const PhoneSending: S = { name: '2 · Your number (sending)', render: () => <PhoneScreen value="(617) 555-0134" onChange={fn()} busy onBack={fn()} onSubmit={fn()} /> };
export const PhoneError: S = { name: '2 · Your number (refused)', render: () => <PhoneScreen value="(617) 555-0134" onChange={fn()} error="Too many requests. Please try again in a bit." onBack={fn()} onSubmit={fn()} /> };
export const Code: S = { name: '3 · The texted code', render: () => <CodeScreen phone="+16175550134" value="4821" onChange={fn()} resendIn={24} onBack={fn()} /> };
export const CodeWrong: S = { name: '3 · Wrong code', render: () => <CodeScreen phone="+16175550134" value="482193" onChange={fn()} error="That code didn’t work. Check the text and try again." onBack={fn()} /> };
export const CodeChecking: S = { name: '3 · Checking the code (real app)', render: () => <CodeScreen phone="+16175550134" value="482193" onChange={fn()} busy note="" onBack={fn()} /> };
export const SetupProfile: S = { name: '4 · Setup: profile', render: () => <Setup step={0} draft={{ name: 'Mike Torres', handle: 'miketorres', color: '#128000' }} /> };
export const SetupHandleTaken: S = { name: '4 · Setup: handle taken', render: () => <Setup step={0} draft={{ name: 'Alex R', handle: 'alex' }} /> };
export const SetupNotify: S = { name: '5 · Setup: notifications', render: () => <Setup step={1} draft={filled} /> };
export const InviteNewUser: S = { name: 'Invite link · not signed up', render: () => <InviteLandingScreen pool={POOLS[0]} inviter={personById('alex')} card={CARDS.filling} personOf={personById} onJoin={fn()} onLogIn={fn()} /> };
export const InviteMember: S = { name: 'Invite link · signed in', render: () => <InviteLandingScreen pool={POOLS[2]} inviter={personById('tony')} card={{ ...CARDS.empty, poolId: 'degens' }} personOf={personById} signedIn onJoin={fn()} /> };
export const InviteDead: S = { name: 'Invite link · expired', render: () => <InviteLandingScreen pool={null} personOf={personById} onBack={fn()} /> };
export const SharedCard: S = { name: 'Shared card · not signed up', render: () => <CardLandingScreen card={CARDS.filling} pool={POOLS[0]} personOf={personById} inviter={personById('marcus')} onJoin={fn()} /> };
export const JoinEmpty: S = { name: 'Join with a code', render: () => <JoinScreen personOf={personById} onBack={fn()} /> };
export const JoinFound: S = { name: 'Join · code found', render: () => <JoinScreen code="DEGEN7" onCode={fn()} pool={POOLS[2]} personOf={personById} onBack={fn()} onJoin={fn()} /> };
export const NoGroup: S = { name: '6 · Signed up, no group yet', render: () => <NoGroupScreen name="Mike Torres" onCreate={fn()} onJoin={fn()} onProfile={fn()} /> };
export const Loading: S = { name: 'Loading (real app)', render: () => <LoadingScreen /> };
export const LoadingSlow: S = { name: 'Loading · taking too long', render: () => <LoadingScreen slow /> };

/**
 * Running a card's crew (owner, 12-06): tap someone in the crew row to nudge them (a text from your own phone) or
 * take them off the card. Taking someone off means they sit it out: nobody waits on them, it isn't a missed card
 * on their record, and their pick comes off. Anyone can sit out themselves; adding a pick puts you back on.
 * An open card can be deleted by an organizer or whoever started it; a locked card stays on the record.
 * Sample data only.
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { CardScreen } from './CardScreen';
import { ShareSheet } from './ProfileScreens';
import { CARDS, ME, personById } from '../fixtures/pools';
import type { Card } from '../domain/types';
import { base, phone, pool } from './storyKit';

const meta: Meta = { title: 'Screens/Card crew', decorators: [phone], parameters: { layout: 'fullscreen' } };
export default meta;
type S = StoryObj;

const LATE: Card = { ...CARDS.filling, id: 'c-late', name: 'NBA moar', createdBy: 'dee' };
const TODAY = [{ ...CARDS.published, id: 'c-early', name: 'Early window' }, LATE];
const OUT: Card = { ...LATE, sittingOut: ['sam', 'priya'], legs: LATE.legs.filter((l) => l.personId !== 'sam' && l.personId !== 'priya') };
const actions = { onSetRole: fn(), onSetOut: fn(), onDeleteCard: fn(), onNudge: fn(), onPerson: fn(), onShare: fn(), cards: TODAY, onPickCard: fn(), onNewCard: fn() };
const screen = (c: Card, extra: Partial<Parameters<typeof CardScreen>[0]> = {}) => () => <CardScreen {...base} {...actions} card={c} {...extra} />;

// ---- The crew row --------------------------------------------------------------------------------
export const TapSomeone: S = { name: 'Organizer taps someone who hasn’t picked', render: screen(LATE, { crewOpen: 'sam' }) };
export const TapPicked: S = { name: 'Organizer taps someone who has picked', render: screen(LATE, { crewOpen: 'dee' }) };
export const TakeOffConfirm: S = { name: 'Take them off · confirm (their pick comes off)', render: screen(LATE, { crewOpen: 'dee', crewConfirm: true }) };
export const SittingOut: S = { name: 'Two sitting out (faded, not waited on)', render: screen(OUT) };
export const PutBack: S = { name: 'Tap someone sitting out · put them back', render: screen(OUT, { crewOpen: 'sam' }) };

// ---- As a member -----------------------------------------------------------------------------------
export const MemberTapsSelf: S = { name: 'Member taps themselves · sit this card out', render: screen(LATE, { me: 'sam', crewOpen: 'sam' }) };
export const MemberTapsFriend: S = { name: 'Member taps a friend · nudge only', render: screen(LATE, { me: 'sam', crewOpen: 'priya' }) };
export const MemberSatOut: S = { name: 'Member sitting out (adding a pick puts them back)', render: screen(OUT, { me: 'sam' }) };

// ---- Nudge -----------------------------------------------------------------------------------------
export const Nudge: S = {
  name: 'Nudge · a text from your phone',
  render: () => <><CardScreen {...base} {...actions} card={LATE} /><ShareSheet open pool={pool} me={personById(ME)} card={LATE} nudge={{ to: personById('sam'), waiting: 2 }} onClose={fn()} onText={fn()} onShare={fn()} onCopy={fn()} /></>,
};

// ---- Delete a card ---------------------------------------------------------------------------------
export const DeleteButton: S = { name: 'Delete · at the bottom of an open card', render: screen(LATE), parameters: { docs: { description: { story: 'Scroll to the bottom: organizers, and whoever started the card, see “Delete NBA moar”.' } } } };
export const DeleteConfirm: S = { name: 'Delete · confirm', render: screen(LATE, { deleteOpen: true }) };
export const DeleteEmpty: S = { name: 'Delete · a card nobody picked on yet', render: screen({ ...CARDS.empty, id: 'c-new', name: 'Longshots', createdBy: ME }, { deleteOpen: true, cards: [...TODAY, { ...CARDS.empty, id: 'c-new', name: 'Longshots' }] }) };
export const NoDeleteForMember: S = { name: 'Member who didn’t start it · no delete, no take-off', render: screen(LATE, { me: 'sam' }) };

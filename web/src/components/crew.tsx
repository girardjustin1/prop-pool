/**
 * The group-order pieces, after Resy's "Your Party", Instacart's family circles and Uber Eats'
 * group order: the crew row (who's picked, who's still to), a person's block with their legs,
 * the deadline row, and the rules line.
 */
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddRounded from '@mui/icons-material/AddRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import Button from '@mui/material/Button';
import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import PersonRemoveOutlined from '@mui/icons-material/PersonRemoveOutlined';
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';
import StarRounded from '@mui/icons-material/StarRounded';
import StarOutlineRounded from '@mui/icons-material/StarOutlineRounded';
import { useState } from 'react';
import type { Leg, Person } from '../domain/types';
import { fmtPrice } from '../domain/odds';
import { fmtTime } from '../domain/format';
import { Caps, Sheet, SmallPill } from './chrome';
import { ClosedPrice, PersonAvatar } from './bets';
import { TOKENS } from '../theme/theme';

export interface CrewMember {
  person: Person;
  isMe: boolean;
  organizer: boolean;
  /** Legs added / legs allowed. */
  picked: number;
  allowed: number;
  /** Sitting this card out: shown faded at the end of the row. */
  out?: boolean;
}

/** One circle: green ✓ when their legs are in, a dashed ring while waiting. */
function CrewCircle({ m, onClick }: { m: CrewMember; onClick?: () => void }) {
  const done = !m.out && m.picked >= m.allowed;
  const started = m.picked > 0;
  return (
    <ButtonBase onClick={onClick} sx={{ flexDirection: 'column', width: 72, flexShrink: 0, borderRadius: 2, py: 0.5, opacity: m.out ? 0.5 : 1 }} aria-label={`${m.isMe ? 'You' : m.person.name}: ${m.out ? 'sitting out' : done ? 'picked' : 'waiting'}`}>
      <Box sx={{ position: 'relative', p: '3px', borderRadius: '50%', border: 2, borderStyle: done || m.out ? 'solid' : 'dashed', borderColor: done ? 'win.main' : m.out ? 'transparent' : started ? 'primary.main' : TOKENS.border, filter: m.out ? 'grayscale(1)' : undefined }}>
        <PersonAvatar person={m.person} size={52} />
        {done && (
          <Box aria-hidden sx={{ position: 'absolute', right: -4, bottom: -2, width: 22, height: 22, borderRadius: '50%', bgcolor: 'win.main', color: '#fff', display: 'grid', placeItems: 'center', border: 2, borderColor: 'background.default' }}>
            <CheckRounded sx={{ fontSize: 14 }} />
          </Box>
        )}
      </Box>
      <Typography noWrap sx={{ mt: 0.75, fontSize: 14, fontWeight: 600, maxWidth: 70 }}>{m.isMe ? 'You' : m.person.name.split(' ')[0]}</Typography>
      <Typography sx={{ fontSize: 12, color: done ? 'win.main' : 'text.secondary' }}>
        {m.out ? 'Sitting out' : done ? 'Picked' : m.allowed > 1 && started ? `${m.picked} of ${m.allowed}` : 'Waiting'}
      </Typography>
    </ButtonBase>
  );
}

/** Resy's "Your Party" row: everyone in the group, then a "+ Invite" circle. */
export function CrewRow({ members, onInvite, onPerson }: { members: CrewMember[]; onInvite?: () => void; onPerson?: (id: string) => void }) {
  return (
    <Stack direction="row" spacing={0.5} sx={{ px: 1.5, pb: 1, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
      {members.map((m) => <CrewCircle key={m.person.id} m={m} onClick={onPerson ? () => onPerson(m.person.id) : undefined} />)}
      {onInvite && (
        <ButtonBase onClick={onInvite} sx={{ flexDirection: 'column', width: 72, flexShrink: 0, borderRadius: 2, py: 0.5 }}>
          <Box sx={{ width: 62, height: 62, borderRadius: '50%', bgcolor: 'background.panel', color: 'navy.main', display: 'grid', placeItems: 'center' }}><AddRounded sx={{ fontSize: 30 }} /></Box>
          <Typography sx={{ mt: 0.75, fontSize: 14, fontWeight: 600 }}>Invite</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Friends</Typography>
        </ButtonBase>
      )}
    </Stack>
  );
}

/** A leg inside a person's block: the bet in bold, the market in caps, the game, the price. */
export function PickLine({ leg, closed = false, onRemove }: { leg: Leg; closed?: boolean; onRemove?: () => void }) {
  const p = leg.pick;
  return (
    <Stack direction="row" spacing={1.5} sx={{ py: 1, alignItems: 'flex-start' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>{p.label}</Typography>
        <Caps sx={{ display: 'block', mt: 0.25 }}>{p.marketName} · {p.game} · {fmtTime(p.startsAt)}</Caps>
        {leg.note && <Typography sx={{ fontSize: 13, color: 'text.tertiary', mt: 0.25 }}>“{leg.note}”</Typography>}
        {onRemove && <ButtonBase onClick={onRemove} sx={{ mt: 0.25, minHeight: 32, ml: -0.5, px: 0.5, borderRadius: 1, fontSize: 14, fontWeight: 600, color: 'loss.main' }}>Remove</ButtonBase>}
      </Box>
      {closed ? <ClosedPrice value={p.price} /> : <Typography sx={{ fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtPrice(p.price)}</Typography>}
    </Stack>
  );
}

/** Uber Eats' per-person block: avatar, name, "1 pick", then their legs (or a nudge). */
export function PersonBlock({ person, isMe, legs, allowed, closedIds, onRemove, onNudge, nudged = false, children }: {
  person: Person; isMe: boolean; legs: Leg[]; allowed: number; closedIds?: Set<string>; onRemove?: (legId: string) => void; onNudge?: () => void; nudged?: boolean; children?: ReactNode;
}) {
  return (
    <Box sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <PersonAvatar person={person} size={40} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{person.name}{isMe ? ' (You)' : ''}</Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{legs.length ? `${legs.length} pick${legs.length === 1 ? '' : 's'}${allowed > legs.length ? ` of ${allowed}` : ''}` : 'No pick yet'}</Typography>
        </Box>
        {!legs.length && onNudge && <SmallPill onClick={onNudge}>{nudged ? 'Nudged' : 'Nudge'}</SmallPill>}
      </Stack>
      {legs.length > 0 && (
        <Box sx={{ pl: 6.5 }}>
          {legs.map((l) => <PickLine key={l.id} leg={l} closed={closedIds?.has(l.pick.selectionId)} onRemove={onRemove ? () => onRemove(l.id) : undefined} />)}
        </Box>
      )}
      {children}
    </Box>
  );
}

/** Uber Eats' deadline row: a grey box with a clock; organizers get the pencil. */
export function DeadlineRow({ text, onEdit }: { text: string; onEdit?: () => void }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ mx: 2, mt: 1.5, px: 1.75, minHeight: 52, borderRadius: 2, bgcolor: 'background.panel', alignItems: 'center' }}>
      <AccessTimeRounded sx={{ color: 'navy.main' }} />
      <Typography sx={{ flex: 1, fontSize: 15, fontWeight: 500 }}>{text}</Typography>
      {onEdit && <ButtonBase aria-label="Change the rules" onClick={onEdit} sx={{ width: 44, height: 44, borderRadius: 2, mr: -1 }}><EditOutlined sx={{ fontSize: 20 }} /></ButtonBase>}
    </Stack>
  );
}

/** One row of a person sheet: icon, label, an optional line under it. */
function SheetRow({ icon, label, detail, danger = false, onClick }: { icon: ReactNode; label: string; detail?: string; danger?: boolean; onClick?: () => void }) {
  return (
    <ButtonBase onClick={onClick} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, minHeight: 56, px: 0.5, borderRadius: 2, textAlign: 'left', color: danger ? 'loss.main' : 'text.primary' }}>
      <Box sx={{ width: 40, height: 40, borderRadius: '50%', bgcolor: 'background.panel', display: 'grid', placeItems: 'center', color: danger ? 'loss.main' : 'navy.main', flexShrink: 0 }}>{icon}</Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 15, fontWeight: 600, color: 'inherit' }}>{label}</Typography>
        {detail && <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{detail}</Typography>}
      </Box>
    </ButtonBase>
  );
}

/**
 * Tap someone in the crew row: their status on this card, and what you can do about it. Organizers can take anyone
 * off the card (they sit it out: not waited on, not a missed card, their pick comes off); anyone can sit out
 * themselves; a nudge goes out as a text from your own phone.
 */
export function CrewPersonSheet({ member, open, cardName, canSetOut, onClose, onProfile, onNudge, onSetOut, onSetRole, confirming: confirmingAtFirst = false }: {
  member: CrewMember | null;
  open: boolean;
  /** "NBA moar", or "today’s card". */
  cardName: string;
  /** May the viewer take this person off the card (or put them back)? */
  canSetOut: boolean;
  onClose: () => void;
  onProfile?: () => void;
  /** Text them a nudge (only offered while they haven't picked). */
  onNudge?: () => void;
  onSetOut?: (out: boolean) => void;
  /** Make them an organizer (the group's admins) or a member again. Offered to organizers, for someone else. */
  onSetRole?: (role: 'organizer' | 'member') => void;
  /** Open on the "take off" confirmation (stories). */
  confirming?: boolean;
}) {
  const [confirming, setConfirming] = useState(confirmingAtFirst);
  if (!member) return null;
  const first = member.isMe ? 'You' : member.person.name.split(' ')[0];
  const done = member.picked >= member.allowed;
  const status = member.out
    ? `${member.isMe ? 'You’re' : `${first} is`} sitting ${cardName} out.`
    : done ? `${member.isMe ? 'Your' : `${first}’s`} pick is in.`
      : member.picked > 0 ? `${member.picked} of ${member.allowed} picks in.` : `${member.isMe ? 'You haven’t' : `${first} hasn’t`} picked yet.`;
  const close = () => { setConfirming(false); onClose(); };
  const picks = member.picked === 1 ? (member.isMe ? 'Your pick' : `${first}’s pick`) : `${member.isMe ? 'Your' : `${first}’s`} ${member.picked} picks`;

  if (confirming) {
    return (
      <Sheet open={open} onClose={close} title={member.isMe ? `Sit out ${cardName}?` : `Take ${first} off ${cardName}?`}
        footer={
          <Stack spacing={1}>
            <Button fullWidth variant="contained" color="loss" onClick={() => { setConfirming(false); onSetOut?.(true); onClose(); }} sx={{ minHeight: 52, fontSize: 16 }}>{member.isMe ? 'Sit this card out' : `Take ${first} off`}</Button>
            <Button fullWidth onClick={() => setConfirming(false)} sx={{ minHeight: 44 }}>Keep {member.isMe ? 'me' : 'them'} on</Button>
          </Stack>
        }>
        <Typography sx={{ fontSize: 15, mb: 1 }}>
          {member.isMe ? 'Nobody waits on you' : `Nobody waits on ${first}`}, and this card won’t count as a missed card on {member.isMe ? 'your' : 'their'} record.
          {member.picked > 0 && <Box component="span" sx={{ fontWeight: 600, color: 'pending.main' }}> {picks} come{member.picked === 1 ? 's' : ''} off the card.</Box>}
        </Typography>
        <Typography sx={{ fontSize: 14, color: 'text.secondary', mb: 1 }}>{member.isMe ? 'You can' : `${first} can`} still jump back in before the card is locked: adding a pick puts {member.isMe ? 'you' : 'them'} back on.</Typography>
      </Sheet>
    );
  }
  return (
    <Sheet open={open} onClose={close} title={member.isMe ? 'You' : member.person.name}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
        <PersonAvatar person={member.person} size={52} />
        <Box>
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{member.person.name}{member.organizer ? ' · Organizer' : ''}</Typography>
          <Typography sx={{ fontSize: 14, color: member.out ? 'text.secondary' : done ? 'win.main' : 'pending.main' }}>{status}</Typography>
        </Box>
      </Stack>
      <Stack spacing={0.5}>
        {onNudge && !member.isMe && !member.out && !done && <SheetRow icon={<ChatBubbleOutlineRounded />} label={`Nudge ${first}`} detail="Texts them the card from your phone" onClick={() => { onNudge(); close(); }} />}
        {canSetOut && !member.out && <SheetRow danger icon={<PersonRemoveOutlined />} label={member.isMe ? 'Sit this card out' : `Take ${first} off this card`} detail={member.isMe ? 'You won’t be waited on' : 'They won’t be waited on or marked missed'} onClick={() => setConfirming(true)} />}
        {canSetOut && member.out && <SheetRow icon={<PersonAddAlt1Outlined />} label={member.isMe ? 'I’m in after all' : `Put ${first} back on`} detail={member.isMe ? 'Back on the card, waiting on your pick' : 'Back on the card, waiting on their pick'} onClick={() => { onSetOut?.(false); close(); }} />}
        {onSetRole && !member.isMe && (member.organizer
          ? <SheetRow icon={<StarOutlineRounded />} label={`Make ${first} a member`} detail="They stop being an organizer" onClick={() => { onSetRole('member'); close(); }} />
          : <SheetRow icon={<StarRounded sx={{ color: 'pending.main' }} />} label={`Make ${first} an organizer`} detail="Organizers lock cards, set the rules and run the crew" onClick={() => { onSetRole('organizer'); close(); }} />)}
        {onProfile && <SheetRow icon={<PersonOutlineRounded />} label={member.isMe ? 'Your profile' : `${first}’s profile`} onClick={() => { onProfile(); close(); }} />}
      </Stack>
    </Sheet>
  );
}

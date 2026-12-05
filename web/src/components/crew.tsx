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
import type { Leg, Person } from '../domain/types';
import { fmtPrice } from '../domain/odds';
import { fmtTime } from '../domain/format';
import { Caps, SmallPill } from './chrome';
import { ClosedPrice, PersonAvatar } from './bets';
import { TOKENS } from '../theme/theme';

export interface CrewMember {
  person: Person;
  isMe: boolean;
  organizer: boolean;
  /** Legs added / legs allowed. */
  picked: number;
  allowed: number;
}

/** One circle: green ✓ when their legs are in, a dashed ring while waiting. */
function CrewCircle({ m, onClick }: { m: CrewMember; onClick?: () => void }) {
  const done = m.picked >= m.allowed;
  const started = m.picked > 0;
  return (
    <ButtonBase onClick={onClick} sx={{ flexDirection: 'column', width: 72, flexShrink: 0, borderRadius: 2, py: 0.5 }} aria-label={`${m.isMe ? 'You' : m.person.name}: ${done ? 'picked' : 'waiting'}`}>
      <Box sx={{ position: 'relative', p: '3px', borderRadius: '50%', border: 2, borderStyle: done ? 'solid' : 'dashed', borderColor: done ? 'win.main' : started ? 'primary.main' : TOKENS.border }}>
        <PersonAvatar person={m.person} size={52} />
        {done && (
          <Box aria-hidden sx={{ position: 'absolute', right: -4, bottom: -2, width: 22, height: 22, borderRadius: '50%', bgcolor: 'win.main', color: '#fff', display: 'grid', placeItems: 'center', border: 2, borderColor: 'background.default' }}>
            <CheckRounded sx={{ fontSize: 14 }} />
          </Box>
        )}
      </Box>
      <Typography noWrap sx={{ mt: 0.75, fontSize: 14, fontWeight: 600, maxWidth: 70 }}>{m.isMe ? 'You' : m.person.name.split(' ')[0]}</Typography>
      <Typography sx={{ fontSize: 12, color: done ? 'win.main' : 'text.secondary' }}>
        {done ? 'Picked' : m.allowed > 1 && started ? `${m.picked} of ${m.allowed}` : 'Waiting'}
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
        <Typography sx={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>{p.label}</Typography>
        <Caps sx={{ display: 'block', mt: 0.25 }}>{p.marketName} · {p.game} · {fmtTime(p.startsAt)}</Caps>
        {leg.note && <Typography sx={{ fontSize: 13.5, color: 'text.tertiary', mt: 0.25 }}>“{leg.note}”</Typography>}
        {onRemove && <ButtonBase onClick={onRemove} sx={{ mt: 0.25, minHeight: 32, ml: -0.5, px: 0.5, borderRadius: 1, fontSize: 14, fontWeight: 600, color: 'loss.main' }}>Remove</ButtonBase>}
      </Box>
      {closed ? <ClosedPrice value={p.price} /> : <Typography sx={{ fontSize: 17, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtPrice(p.price)}</Typography>}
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
          <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{person.name}{isMe ? ' (You)' : ''}</Typography>
          <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>{legs.length ? `${legs.length} pick${legs.length === 1 ? '' : 's'}${allowed > legs.length ? ` of ${allowed}` : ''}` : 'No pick yet'}</Typography>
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
      <Typography sx={{ flex: 1, fontSize: 16, fontWeight: 500 }}>{text}</Typography>
      {onEdit && <ButtonBase aria-label="Change the rules" onClick={onEdit} sx={{ width: 44, height: 44, borderRadius: 2, mr: -1 }}><EditOutlined sx={{ fontSize: 20 }} /></ButtonBase>}
    </Stack>
  );
}

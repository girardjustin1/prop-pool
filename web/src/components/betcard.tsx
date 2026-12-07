/**
 * FanDuel's "My Bets" card, for a group card: the parlay badge and title, the price, the
 * group pill (FanDuel's REWARDS pill), the legs on a rail with ✓ / ✗ / ! marks and who picked
 * each one, then Total wager / Returned and the card's id. Keeps everyone on track.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import KeyboardArrowUpRounded from '@mui/icons-material/KeyboardArrowUpRounded';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import type { Card, Leg, Person, Pool } from '../domain/types';
import { fmtPrice } from '../domain/odds';
import { cardOutcome } from '../domain/record';
import { fmtDay, fmtTime } from '../domain/format';
import { Caps } from './chrome';
import { ClosedPrice, PersonAvatar, ResultMark, cardNumbers } from './bets';
import { TOKENS } from '../theme/theme';

const NUM = { fontVariantNumeric: 'tabular-nums' } as const;

/** FanDuel's slanted SGP badge, here "6-LEG": navy frame, yellow text. */
export function ParlayBadge({ legs }: { legs: number }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', height: 26, px: 1, borderRadius: 1, border: 2, borderColor: 'navy.main', bgcolor: 'navy.main', color: 'accent.main', fontSize: 12, fontWeight: 800, fontStyle: 'italic', letterSpacing: '0.02em', transform: 'skewX(-8deg)', flexShrink: 0 }}>
      {legs}-LEG
    </Box>
  );
}

/** FanDuel's REWARDS pill, for the group: blue frame, name, then a white segment. */
export function GroupPill({ name, count }: { name: string; count: number }) {
  return (
    <Stack direction="row" sx={{ display: 'inline-flex', alignItems: 'stretch', height: 30, borderRadius: 1, border: 1.5, borderColor: 'primary.dark', overflow: 'hidden' }}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', px: 1, bgcolor: 'primary.dark', color: '#fff' }}>
        <GroupsRounded sx={{ fontSize: 17 }} />
        <Caps sx={{ color: '#fff', fontSize: 12 }}>{name}</Caps>
      </Stack>
      <Stack sx={{ justifyContent: 'center', px: 1 }}><Caps sx={{ color: 'text.primary', fontSize: 12 }}>{count} {count === 1 ? 'friend' : 'friends'}</Caps></Stack>
    </Stack>
  );
}

/**
 * One leg on the rail: the mark, the picker's avatar with a sport badge, the bet in bold, the
 * picker and market in caps, the game and kickoff, the price (or CLOSED).
 */
export function RailLeg({ leg, person, isMe, last, closed = false }: { leg: Leg; person: Person; isMe: boolean; last: boolean; closed?: boolean }) {
  const p = leg.pick;
  return (
    <Stack direction="row" sx={{ alignItems: 'stretch' }}>
      <Box sx={{ width: 44, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
        {/* The rail: one grey line through every mark. */}
        <Box aria-hidden sx={{ position: 'absolute', top: 0, bottom: last ? '50%' : 0, width: 1.5, bgcolor: TOKENS.border }} />
        <Box sx={{ position: 'relative', mt: 2 }}><ResultMark result={leg.result} /></Box>
      </Box>
      <Stack direction="row" spacing={1.5} sx={{ flex: 1, minWidth: 0, py: 1.25, pr: 2, alignItems: 'flex-start' }}>
        <PersonAvatar person={person} sport={p.sport} size={36} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3, color: 'text.primary' }}>{p.label}</Typography>
          <Caps sx={{ display: 'block', mt: 0.25 }}>{isMe ? 'You' : person.name.split(' ')[0]} · {p.marketName}</Caps>
          <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>{p.game} · {leg.result !== 'pending' && leg.gradeNote ? leg.gradeNote : `${fmtTime(p.startsAt)} ET`}</Typography>
          {leg.note && <Typography sx={{ fontSize: 13, color: 'text.tertiary', mt: 0.25 }}>“{leg.note}”</Typography>}
        </Box>
        <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
          {leg.result === 'push' ? (
            <Typography sx={{ fontSize: 15, fontWeight: 700, color: 'pending.main' }}>Push</Typography>
          ) : closed ? (
            <ClosedPrice value={p.price} />
          ) : (
            <Typography sx={{ ...NUM, fontSize: 15, fontWeight: 700, color: leg.result === 'lost' ? 'text.disabled' : 'text.primary' }}>{fmtPrice(p.price)}</Typography>
          )}
        </Box>
      </Stack>
    </Stack>
  );
}

const STATUS_WORD = { open: 'Building', locked: 'Picks closed', published: 'Locked', settled: 'Finished' } as const;

/**
 * A group card as a FanDuel bet card. Open by default (FanDuel shows legs under the chevron).
 * The footer (FanDuel's Total wager / Returned) shows legs hit and whether the card is alive,
 * hit or missed: Prop Pool tracks picks, not money.
 */
export function BetCard({ card, pool, me, personOf, closedIds, defaultOpen = true }: {
  card: Card; pool: Pool; me: string; personOf: (id: string) => Person; closedIds?: Set<string>; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const { price } = cardNumbers(card, pool);
  const outcome = cardOutcome(card);
  const won = card.legs.filter((l) => l.result === 'won').length;
  const lost = card.legs.filter((l) => l.result === 'lost').length;
  const settled = card.legs.filter((l) => l.result !== 'pending').length;
  const pickers = new Set(card.legs.map((l) => l.personId)).size;
  const live = card.status === 'published' && card.legs.some((l) => l.result !== 'pending') && outcome === 'pending';
  const status = outcome === 'won' && card.status === 'settled' ? 'Hit' : outcome === 'lost' ? 'Missed' : live ? 'Live' : STATUS_WORD[card.status];
  const statusColor = status === 'Hit' ? 'win.main' : status === 'Missed' ? 'loss.main' : status === 'Live' ? 'loss.main' : 'text.secondary';
  const description = card.legs.map((l) => l.pick.label).join(', ');
  return (
    <Box sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider', mt: 1.5 }}>
      <Box sx={{ px: 2, pt: 2 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <ParlayBadge legs={card.legs.length} />
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 700, color: 'primary.dark' }} noWrap>{fmtDay(card.date)}</Typography>
          <Typography sx={{ ...NUM, fontSize: 16, fontWeight: 700 }}>{price !== null ? fmtPrice(price) : '—'}</Typography>
        </Stack>
        <Box sx={{ mt: 1 }}><GroupPill name={pool.name} count={pool.members.length} /></Box>
        <ButtonBase onClick={() => setOpen((x) => !x)} aria-expanded={open} sx={{ display: 'flex', width: '100%', mt: 1.5, gap: 1, alignItems: 'flex-start', textAlign: 'left' }}>
          <Typography sx={{ flex: 1, fontSize: 13, color: 'text.primary', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{description || 'No legs yet'}</Typography>
          {open ? <KeyboardArrowUpRounded sx={{ color: 'primary.main' }} /> : <KeyboardArrowDownRounded sx={{ color: 'primary.main' }} />}
        </ButtonBase>
        <Stack direction="row" sx={{ alignItems: 'baseline', mt: 1, pb: 1.5 }}>
          <Typography sx={{ flex: 1, fontSize: 13 }}>{card.status === 'open' ? `Picks still coming in · ${pickers} of ${pool.members.length}` : `${pickers} of ${pool.members.length} picked${card.publishedBy ? ` · locked by ${card.publishedBy === me ? 'you' : personOf(card.publishedBy).name.split(' ')[0]}` : ''}`}</Typography>
          <Caps sx={{ color: statusColor, fontWeight: status === 'Live' ? 700 : 400 }}>{status}</Caps>
        </Stack>
      </Box>
      {open && (
        <Box sx={{ pb: 1 }}>
          {card.legs.map((l, i) => (
            <RailLeg key={l.id} leg={l} person={personOf(l.personId)} isMe={l.personId === me} last={i === card.legs.length - 1} closed={closedIds?.has(l.pick.selectionId)} />
          ))}
        </Box>
      )}
      <Stack direction="row" sx={{ px: 2, py: 1.5, bgcolor: 'background.subtle', borderTop: 1, borderColor: 'divider', position: 'relative', overflow: 'hidden' }}>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ ...NUM, fontSize: 17 }}>{won} of {card.legs.length}{lost ? ` · ${lost} missed` : ''}</Typography>
          <Caps>Legs hit{settled < card.legs.length ? ` · ${card.legs.length - settled} to go` : ''}</Caps>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography sx={{ fontSize: 17, color: outcome === 'won' ? 'win.main' : outcome === 'lost' ? 'loss.main' : 'text.primary' }}>{outcome === 'won' ? 'Hit' : outcome === 'lost' ? 'Missed' : 'Alive'}</Typography>
          <Caps>Card</Caps>
        </Box>
      </Stack>
      <Stack direction="row" sx={{ px: 2, py: 1, bgcolor: 'background.panel', justifyContent: 'space-between', gap: 1 }}>
        <Caps sx={{ fontSize: 11 }}>Card: {card.id.slice(0, 8).toUpperCase()}</Caps>
        {card.publishedAt && <Caps sx={{ fontSize: 11 }}>Locked: {new Date(card.publishedAt).toLocaleString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).replace(',', '')} ET</Caps>}
      </Stack>
    </Box>
  );
}

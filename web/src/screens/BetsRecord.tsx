/**
 * Bets (tab 3): FanDuel's My Bets for the group's cards — Open and Settled — each a bet card
 * whose marks keep everyone on track. Record (tab 4): the group's track record — whose picks
 * hit, who keeps adding a leg, who sank a card — and a page per person.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import StyleOutlined from '@mui/icons-material/StyleOutlined';
import type { Card, Person, Pool } from '../domain/types';
import { cardOutcome, groupRecord, groupTotals, type PersonRecord } from '../domain/record';
import { fmtDay } from '../domain/format';
import { AppHeader, Caps, Note, Pills, Screen, SectionTitle, UnderlineTabs } from '../components/chrome';
import { PersonAvatar, ResultMark } from '../components/bets';
import { BetCard, RailLeg } from '../components/betcard';
import { HeaderRight, TabBottom, type TabChrome } from './shell';
import { TOKENS } from '../theme/theme';

const NUM = { fontVariantNumeric: 'tabular-nums' } as const;
const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);

// ---- Bets ----------------------------------------------------------------------------------

export interface BetsScreenProps extends TabChrome {
  pool: Pool;
  today: Card;
  history: Card[];
  me: string;
  personOf: (id: string) => Person;
  tab?: 'open' | 'settled';
}

export function BetsScreen(p: BetsScreenProps) {
  const [tab, setTab] = useState<'open' | 'settled'>(p.tab ?? 'open');
  const [filter, setFilter] = useState<'all' | 'won' | 'lost'>('all');
  const settledToday = p.today.status === 'settled';
  const open = settledToday ? [] : [p.today];
  const settled = [...(settledToday ? [p.today] : []), ...p.history].sort((a, b) => b.date.localeCompare(a.date));
  const shown = settled.filter((c) => filter === 'all' || cardOutcome(c) === filter);
  return (
    <Screen
      tint
      top={<AppHeader title="Bets" right={<HeaderRight pool={p.pool} me={p.personOf(p.me)} chrome={p} />} below={<UnderlineTabs label="Cards" equal value={tab} onChange={setTab} options={[{ key: 'open', label: 'Open' }, { key: 'settled', label: 'Settled' }]} />} />}
      bottom={<TabBottom tab="bets" pool={p.pool} card={p.today} chrome={p} personOf={p.personOf} />}
    >
      {tab === 'open' ? (
        open.length && open[0].legs.length ? (
          open.map((c) => <BetCard key={c.id} card={c} pool={p.pool} me={p.me} personOf={p.personOf} />)
        ) : (
          <Stack sx={{ alignItems: 'center', textAlign: 'center', px: 4, py: 10 }}>
            <StyleOutlined sx={{ fontSize: 96, color: TOKENS.border }} />
            <Typography sx={{ mt: 2, fontSize: 22, fontWeight: 700, color: 'navy.main' }}>No open cards</Typography>
            <Typography sx={{ mt: 0.5, fontSize: 16 }}>Add a pick to today’s card and it will show here</Typography>
          </Stack>
        )
      ) : (
        <>
          <Box sx={{ bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider' }}>
            <Pills label="Result" value={filter} onChange={setFilter} options={[{ key: 'all', label: 'All' }, { key: 'won', label: 'Cashed' }, { key: 'lost', label: 'Lost' }]} />
          </Box>
          {shown.map((c) => <BetCard key={c.id} card={c} pool={p.pool} me={p.me} personOf={p.personOf} defaultOpen={c === shown[0]} />)}
          {!shown.length && <Note>No cards here yet.</Note>}
        </>
      )}
    </Screen>
  );
}

// ---- Record --------------------------------------------------------------------------------

/** Last five cards: ✓ / ✗ / ! per card, a grey dash where they added nothing. */
function LastFive({ last }: { last: PersonRecord['last'] }) {
  return (
    <Stack direction="row" spacing={0.5} aria-label="Last five cards, newest first">
      {last.map((r, i) => (r === null
        ? <Box key={i} role="img" aria-label="No pick" sx={{ width: 18, height: 18, display: 'grid', placeItems: 'center' }}><Box sx={{ width: 10, height: 2, borderRadius: 1, bgcolor: 'text.disabled' }} /></Box>
        : <ResultMark key={i} result={r} size={18} />))}
    </Stack>
  );
}

function Tile({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <Box sx={{ flex: 1, textAlign: 'center', py: 1.75 }}>
      <Typography sx={{ ...NUM, fontSize: 26, fontWeight: 700, color: color ?? 'text.primary', lineHeight: 1.1 }}>{value}</Typography>
      <Caps sx={{ fontSize: 11.5 }}>{label}</Caps>
    </Box>
  );
}

export interface RecordScreenProps extends TabChrome {
  pool: Pool;
  /** Settled cards (history plus today's once it settles). */
  cards: Card[];
  today: Card;
  me: string;
  personOf: (id: string) => Person;
  tab?: 'picks' | 'showing';
  onPerson?: (id: string) => void;
}

export function RecordScreen(p: RecordScreenProps) {
  const [tab, setTab] = useState<'picks' | 'showing'>(p.tab ?? 'picks');
  const members = p.pool.members.map((m) => m.personId);
  const since = Object.fromEntries(p.pool.members.map((m) => [m.personId, m.joinedAt]));
  const rows = groupRecord(p.cards, members, 5, since);
  const totals = groupTotals(p.cards);
  const showing = [...rows].sort((a, b) => b.cardsIn - a.cardsIn || a.missed - b.missed);
  const legHit = totals.legsWon + totals.legsLost ? totals.legsWon / (totals.legsWon + totals.legsLost) : null;
  const name = (id: string) => (id === p.me ? 'You' : p.personOf(id).name);
  return (
    <Screen
      tint
      top={<AppHeader title="Record" right={<HeaderRight pool={p.pool} me={p.personOf(p.me)} chrome={p} />} below={<UnderlineTabs label="Record" equal value={tab} onChange={setTab} options={[{ key: 'picks', label: 'Who hits' }, { key: 'showing', label: 'Who shows up' }]} />} />}
      bottom={<TabBottom tab="record" pool={p.pool} card={p.today} chrome={p} personOf={p.personOf} />}
    >
      <Stack direction="row" sx={{ bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider' }}>
        <Tile value={String(totals.cards)} label="Cards" />
        <Tile value={String(totals.cashed)} label="Cashed" color="win.main" />
        <Tile value={`${totals.legsWon}-${totals.legsLost}`} label={`Legs · ${pct(legHit)}`} />
      </Stack>

      {tab === 'picks' ? (
        <>
          <SectionTitle aside="Settled legs only. Pushes don’t count either way.">Who hits</SectionTitle>
          <Box sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
            {rows.map((r, i) => (
              <ButtonBase key={r.personId} onClick={() => p.onPerson?.(r.personId)} sx={{ display: 'flex', width: '100%', gap: 1.5, px: 2, py: 1.25, minHeight: 68, textAlign: 'left', borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                <Typography sx={{ ...NUM, width: 18, fontSize: 15, color: 'text.secondary' }}>{i + 1}</Typography>
                <PersonAvatar person={p.personOf(r.personId)} size={42} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 17, fontWeight: 700, color: 'primary.dark' }}>{name(r.personId)}</Typography>
                  <Caps>{r.won}-{r.lost}{r.push ? `-${r.push}` : ''}{r.streak ? ` · ${r.streak.kind === 'won' ? 'W' : 'L'}${r.streak.n}` : ''}{r.sunk ? ` · sank ${r.sunk}` : ''}</Caps>
                </Box>
                <Stack sx={{ alignItems: 'flex-end', gap: 0.5 }}>
                  <Typography sx={{ ...NUM, fontSize: 20, fontWeight: 700, color: r.hitRate === null ? 'text.disabled' : r.hitRate >= 0.75 ? 'win.main' : r.hitRate < 0.5 ? 'loss.main' : 'text.primary' }}>{pct(r.hitRate)}</Typography>
                  <LastFive last={r.last} />
                </Stack>
              </ButtonBase>
            ))}
          </Box>
          <Note>Marks are the last five cards, newest first. A dash means no pick that card.</Note>
        </>
      ) : (
        <>
          <SectionTitle aside={`Cards with a pick from each friend, out of ${totals.cards}.`}>Who shows up</SectionTitle>
          <Box sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
            {showing.map((r) => (
              <ButtonBase key={r.personId} onClick={() => p.onPerson?.(r.personId)} sx={{ display: 'flex', width: '100%', gap: 1.5, px: 2, py: 1.25, minHeight: 68, textAlign: 'left', borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                <PersonAvatar person={p.personOf(r.personId)} size={42} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" sx={{ alignItems: 'baseline' }}>
                    <Typography noWrap sx={{ flex: 1, fontSize: 17, fontWeight: 700, color: 'primary.dark' }}>{name(r.personId)}</Typography>
                    <Typography sx={{ ...NUM, fontSize: 15, fontWeight: 700 }}>{r.cardsIn} of {r.cardsTotal}</Typography>
                  </Stack>
                  <Box sx={{ mt: 0.75, height: 6, borderRadius: 3, bgcolor: 'background.panel', overflow: 'hidden' }}>
                    <Box sx={{ width: `${r.cardsTotal ? (r.cardsIn / r.cardsTotal) * 100 : 0}%`, height: 1, bgcolor: r.missed === 0 ? 'win.main' : r.missed >= 2 ? 'pending.main' : 'primary.main' }} />
                  </Box>
                  <Caps sx={{ display: 'block', mt: 0.5, color: r.missed >= 2 ? 'pending.main' : 'text.secondary' }}>{r.missed === 0 ? 'Never missed' : `Missed ${r.missed}`} · {r.picks} pick{r.picks === 1 ? '' : 's'}</Caps>
                </Box>
                <ChevronRightRounded sx={{ color: 'text.secondary' }} />
              </ButtonBase>
            ))}
          </Box>
          <Note>A missed card is one that was published without a pick from that friend.</Note>
        </>
      )}
    </Screen>
  );
}

// ---- One person's record -------------------------------------------------------------------

export interface MemberScreenProps {
  pool: Pool;
  cards: Card[];
  personId: string;
  me: string;
  personOf: (id: string) => Person;
  onBack?: () => void;
}

/** A friend's page: their numbers, then every pick they added, newest first, with marks. */
export function MemberScreen(p: MemberScreenProps) {
  const r = groupRecord(p.cards, [p.personId], 5, { [p.personId]: p.pool.members.find((m) => m.personId === p.personId)?.joinedAt })[0];
  const person = p.personOf(p.personId);
  const cards = [...p.cards].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Screen tint top={<AppHeader title={p.personId === p.me ? 'Your record' : person.name} subtitle={`${p.pool.name} · ${r.cardsTotal} cards`} onBack={p.onBack} />}>
      <Stack direction="row" sx={{ bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider' }}>
        <Tile value={pct(r.hitRate)} label="Hit rate" color={r.hitRate !== null && r.hitRate >= 0.75 ? 'win.main' : undefined} />
        <Tile value={`${r.won}-${r.lost}${r.push ? `-${r.push}` : ''}`} label="Record" />
        <Tile value={`${r.cardsIn}/${r.cardsTotal}`} label="Cards in" />
        <Tile value={String(r.sunk)} label="Sank" color={r.sunk ? 'loss.main' : undefined} />
      </Stack>
      {cards.map((c) => {
        const legs = c.legs.filter((l) => l.personId === p.personId);
        const outcome = cardOutcome(c);
        return (
          <Box key={c.id} sx={{ bgcolor: 'background.default', borderTop: 1, borderBottom: 1, borderColor: 'divider', mt: 1.5 }}>
            <Stack direction="row" sx={{ px: 2, pt: 1.5, pb: legs.length ? 0 : 1.5, alignItems: 'baseline' }}>
              <Typography sx={{ flex: 1, fontSize: 17, fontWeight: 700, color: 'primary.dark' }}>{fmtDay(c.date)}</Typography>
              <Caps sx={{ color: outcome === 'won' ? 'win.main' : outcome === 'lost' ? 'loss.main' : 'text.secondary' }}>{outcome === 'won' ? 'Card cashed' : outcome === 'lost' ? 'Card lost' : 'In play'}</Caps>
            </Stack>
            {legs.length
              ? legs.map((l, i) => <RailLeg key={l.id} leg={l} person={person} isMe={p.personId === p.me} last={i === legs.length - 1} />)
              : <Caps sx={{ display: 'block', px: 2, pb: 1.5, color: 'pending.main' }}>No pick this card</Caps>}
          </Box>
        );
      })}
    </Screen>
  );
}

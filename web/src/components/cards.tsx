/**
 * More than one card a day (concept, 12-06). A group can run several cards side by side, say the main card
 * plus "Late NBA", each with its own picks and lock, and optionally its own rules. Anyone in the group can start
 * one (owner, 12-06); organizers still lock cards.
 * These pieces show the cards: the list on the Group tab, the switcher on the Card tab, and the sheet that
 * starts a new card.
 */
import { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import InputBase from '@mui/material/InputBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddRounded from '@mui/icons-material/AddRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import type { Card, Person, Pool } from '../domain/types';
import { cardName, cardRuleChanges, describeRules, legsBy, withCardRules } from '../domain/rules';
import { fmtTime } from '../domain/format';
import { Panel, Sheet } from './chrome';
import { AvatarStack, StatusPill } from './bets';

/** One line on a card's state: "4 of 10 legs · 3 of 5 picked", "Locked by Alex at 12:56 PM", "Settled · 4 of 6 won". */
export function cardSummary(card: Card, pool: Pool, personOf: (id: string) => Person, me: string): string {
  const seen = withCardRules(pool, card);
  const pickers = new Set(card.legs.map((l) => l.personId)).size;
  if (card.status === 'open') return `${card.legs.length} of ${seen.rules.maxLegs} legs · ${pickers} of ${pool.members.length} picked`;
  if (card.status === 'locked') return `Picks closed · ${card.legs.length} legs`;
  if (card.status === 'published') {
    const by = card.publishedBy === me ? 'you' : card.publishedBy ? personOf(card.publishedBy).name.split(' ')[0] : 'an organizer';
    return `Locked by ${by}${card.publishedAt ? ` at ${fmtTime(card.publishedAt)} ET` : ''} · ${card.legs.length} legs`;
  }
  const won = card.legs.filter((l) => l.result === 'won').length;
  return `${won} of ${card.legs.length} legs won`;
}

/** What you still owe a card: "Your pick: 1 of 3 in" while it's open. */
function yourPart(card: Card, pool: Pool, me: string): string | null {
  if (card.status !== 'open') return null;
  const allowed = withCardRules(pool, card).rules.legsPerMember;
  const mine = legsBy(card, me).length;
  return mine >= allowed ? 'You’re in' : `Your picks: ${mine} of ${allowed}`;
}

/** The Group tab's "Today's cards": a row per card, newest last, with its state and what it changes. */
export function CardList({ cards, pool, me, personOf, onOpen }: { cards: Card[]; pool: Pool; me: string; personOf: (id: string) => Person; onOpen?: (cardId: string) => void }) {
  return (
    <Panel>
      {cards.map((c) => {
        const changes = cardRuleChanges(pool, c);
        const pickers = [...new Set(c.legs.map((l) => l.personId))].map(personOf);
        const part = yourPart(c, pool, me);
        return (
          <ButtonBase
            key={c.id}
            onClick={() => onOpen?.(c.id)}
            sx={{ display: 'flex', width: '100%', alignItems: 'center', gap: 1.5, px: 2, py: 1.5, textAlign: 'left', borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}
          >
            <Box sx={{ width: 36, height: 36, borderRadius: '50%', bgcolor: c.status === 'open' ? 'primary.main' : 'background.panel', color: c.status === 'open' ? '#fff' : 'navy.main', display: 'grid', placeItems: 'center', fontSize: 15, fontWeight: 700, flexShrink: 0 }}>{c.legs.length}</Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 17, fontWeight: 700, color: 'primary.dark', minWidth: 0 }}>{cardName(c)}</Typography>
                <StatusPill status={c.status} />
              </Stack>
              <Typography noWrap sx={{ fontSize: 13.5, color: 'text.secondary' }}>{cardSummary(c, pool, personOf, me)}</Typography>
              {(changes.length > 0 || part) && (
                <Typography noWrap sx={{ fontSize: 13.5, color: 'text.secondary' }}>
                  {part && <Box component="span" sx={part !== 'You’re in' ? { color: 'pending.main', fontWeight: 600 } : undefined}>{part} · </Box>}
                  {changes.length ? changes.join(' · ') : 'Group rules'}
                </Typography>
              )}
              {pickers.length > 0 && <Box sx={{ mt: 0.5 }}><AvatarStack people={pickers} size={20} max={6} /></Box>}
            </Box>
            <ChevronRightRounded sx={{ color: 'text.secondary' }} />
          </ButtonBase>
        );
      })}
    </Panel>
  );
}

/** The Card tab's switcher: a chip per card (name and legs), solid blue on the one you're looking at, then "+ New card". */
export function CardSwitcher({ cards, current, onPick, onNew }: { cards: Card[]; current: string; onPick?: (cardId: string) => void; onNew?: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  // Bring the card you're on into view (scrolls only this row: scrollIntoView would also move the page).
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row.current && el) row.current.scrollLeft = Math.max(0, el.offsetLeft - row.current.offsetLeft - 16);
  }, [current]);
  return (
    <Stack ref={row} role="tablist" aria-label="Today’s cards" direction="row" spacing={1} sx={{ px: 2, py: 1.25, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' }, borderBottom: 1, borderColor: 'divider' }}>
      {cards.map((c) => {
        const on = c.id === current;
        return (
          <ButtonBase key={c.id} role="tab" aria-selected={on} onClick={() => onPick?.(c.id)} sx={{ flexShrink: 0, minHeight: 34, pl: 1.75, pr: 0.75, gap: 0.75, borderRadius: 99, fontSize: 14, fontWeight: 700, bgcolor: on ? 'primary.main' : 'background.panel', color: on ? '#fff' : 'navy.main' }}>
            {cardName(c)}
            <Box component="span" sx={{ minWidth: 22, px: 0.75, borderRadius: 99, bgcolor: on ? 'rgba(255,255,255,0.22)' : 'background.default', fontSize: 12.5, lineHeight: '22px', textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{c.legs.length}</Box>
          </ButtonBase>
        );
      })}
      {onNew && (
        <ButtonBase onClick={onNew} sx={{ flexShrink: 0, minHeight: 34, px: 1.5, gap: 0.25, borderRadius: 99, fontSize: 14, fontWeight: 700, border: 1, borderColor: 'divider', color: 'primary.main' }}>
          <AddRounded sx={{ fontSize: 18 }} />New card
        </ButtonBase>
      )}
    </Stack>
  );
}

const NAME_IDEAS = ['Late games', 'NBA only', 'Longshots', 'Sunday NFL', 'Player props'];

function Choice({ on, title, hint, onClick }: { on: boolean; title: string; hint: string; onClick: () => void }) {
  return (
    <ButtonBase role="radio" aria-checked={on} onClick={onClick} sx={{ display: 'flex', width: '100%', alignItems: 'flex-start', gap: 1.5, p: 1.5, borderRadius: 3, border: on ? 2 : 1, borderColor: on ? 'primary.main' : 'divider', textAlign: 'left', bgcolor: on ? 'rgba(0,112,235,0.04)' : 'background.default' }}>
      <Box sx={{ width: 22, height: 22, mt: 0.25, borderRadius: '50%', border: 2, borderColor: on ? 'primary.main' : 'divider', bgcolor: on ? 'primary.main' : 'transparent', color: '#fff', display: 'grid', placeItems: 'center', flexShrink: 0 }}>{on && <CheckRounded sx={{ fontSize: 15 }} />}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 16, fontWeight: 700 }}>{title}</Typography>
        <Typography sx={{ fontSize: 13.5, color: 'text.secondary', lineHeight: 1.35 }}>{hint}</Typography>
      </Box>
    </ButtonBase>
  );
}

/**
 * Start another card for today: a name (with quick ideas) and whether it keeps the group's rules or gets its own.
 * "Its own rules" continues to the rules screen for this card.
 */
export function NewCardSheet({ open, pool, existing, onClose, onCreate, initialName = '', initialCustom = false }: {
  open: boolean;
  pool: Pool;
  /** Today's cards so far (their names can't repeat). */
  existing: Card[];
  onClose?: () => void;
  onCreate?: (card: { name: string; customRules: boolean }) => void;
  initialName?: string;
  initialCustom?: boolean;
}) {
  const [name, setName] = useState(initialName);
  const [custom, setCustom] = useState(initialCustom);
  const taken = new Set(existing.map((c) => cardName(c).toLowerCase()));
  const clean = name.trim();
  const clash = taken.has(clean.toLowerCase());
  const groupRules = describeRules(pool.rules).slice(0, 3).join(' · ');
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="New card for today"
      footer={
        <Button fullWidth variant="contained" disabled={!clean || clash} onClick={() => onCreate?.({ name: clean, customRules: custom })} sx={{ minHeight: 52, fontSize: 17 }}>
          {custom ? 'Next: set its rules' : 'Start card'}
        </Button>
      }
    >
      <Typography sx={{ fontSize: 15, fontWeight: 700, mb: 0.75 }}>Name</Typography>
      <InputBase value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Late games" inputProps={{ 'aria-label': 'Card name', maxLength: 24 }} sx={{ width: '100%', px: 1.5, minHeight: 48, borderRadius: 2, border: 1, borderColor: clash ? 'loss.main' : 'divider', fontSize: 17, fontWeight: 600 }} />
      {clash && <Typography sx={{ fontSize: 13, color: 'loss.main', mt: 0.5 }}>There’s already a card called that today.</Typography>}
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 1.25 }}>
        {NAME_IDEAS.filter((n) => !taken.has(n.toLowerCase())).map((n) => (
          <ButtonBase key={n} onClick={() => setName(n)} sx={{ minHeight: 34, px: 1.5, borderRadius: 99, fontSize: 14, fontWeight: 600, bgcolor: clean === n ? 'primary.main' : 'background.panel', color: clean === n ? '#fff' : 'navy.main' }}>{n}</ButtonBase>
        ))}
      </Stack>

      <Typography sx={{ fontSize: 15, fontWeight: 700, mt: 2.5, mb: 0.75 }}>Rules</Typography>
      <Stack role="radiogroup" aria-label="Rules for this card" spacing={1}>
        <Choice on={!custom} onClick={() => setCustom(false)} title="Same as the group" hint={groupRules} />
        <Choice on={custom} onClick={() => setCustom(true)} title="Its own rules" hint="Pick the sports, legs each and prices for this card only. The group’s rules don’t change." />
      </Stack>
      <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1.5, lineHeight: 1.45 }}>
        Everyone in {pool.name} gets a notification. Each card has its own picks and its own lock, and each counts on everyone’s record.
      </Typography>
    </Sheet>
  );
}

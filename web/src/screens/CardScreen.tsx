/**
 * Card (tab 2): today's card, built together like a group order. While picks are open it reads
 * like Uber Eats' group order with Resy's party row: the rules line, the lock row, the crew
 * (who's picked, who hasn't), your pick, everyone else's, the tally, one big button. Once an
 * organizer locks it, it becomes the FanDuel bet card everyone follows until it settles.
 * Prop Pool logs picks for accountability; nobody's money goes through it.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddRounded from '@mui/icons-material/AddRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import IosShareRounded from '@mui/icons-material/IosShareRounded';
import type { Card, Game, Person, Pool } from '../domain/types';
import { canDeleteCard, canLockCards, canPublish, canStartCards, canSetOut, cardName, cardRuleChanges, isOut, legsBy, lockTime, onCard, roleOf, slotsLeft, waitingOn, withCardRules } from '../domain/rules';
import { CardSwitcher } from '../components/cards';
import { fmtPrice } from '../domain/odds';
import { fmtDay, fmtTime, fmtUntil } from '../domain/format';
import { ActionBar, AppHeader, LiveBadge, Note, Screen, SectionTitle, Sheet, SmallPill } from '../components/chrome';
import { SameGameNote, cardNumbers, hasSameGame } from '../components/bets';
import { CrewPersonSheet, CrewRow, DeadlineRow, PersonBlock, type CrewMember } from '../components/crew';
import { BetCard } from '../components/betcard';
import { HeaderRight, TabBottom, type TabChrome } from './shell';

export interface CardScreenProps extends TabChrome {
  pool: Pool;
  card: Card;
  me: string;
  now: string;
  games: Game[];
  personOf: (id: string) => Person;
  onAdd?: () => void;
  onRemove?: (legId: string) => void;
  onPublish?: () => void;
  onPlace?: () => void;
  onInvite?: () => void;
  onRules?: () => void;
  onNudge?: (personId: string) => void;
  /** Share today's card (works for friends without the app). */
  onShare?: () => void;
  /** Open a friend's profile from the crew row. */
  onPerson?: (personId: string) => void;
  /** Show the publish sheet open (stories). */
  publishOpen?: boolean;
  /** Live sync status: picks and the lock show up on every phone at once. */
  live?: 'connecting' | 'live' | 'offline' | 'local';
  /** Today's cards, when a group runs more than one (concept, 12-06): a switcher under the header. */
  cards?: Card[];
  onPickCard?: (cardId: string) => void;
  onNewCard?: () => void;
  /** Take someone off this card (they sit it out) or put them back. */
  onSetOut?: (personId: string, out: boolean) => void;
  /** Make someone an organizer or a member (organizers only). */
  onSetRole?: (personId: string, role: 'organizer' | 'member') => void;
  /** Delete this card (open cards; organizers or whoever started it). */
  onDeleteCard?: () => void;
  /** Open with a crew member's sheet showing (stories). */
  crewOpen?: string;
  /** …on its "take off this card" step (stories). */
  crewConfirm?: boolean;
  /** Open on the delete confirmation (stories). */
  deleteOpen?: boolean;
}

const Band = () => <Box sx={{ height: 10, bgcolor: 'background.panel', mt: 1 }} />;

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <Stack direction="row" sx={{ px: 2, py: 0.5 }}>
      <Typography sx={{ flex: 1, fontSize: strong ? 18 : 16, fontWeight: strong ? 700 : 400 }}>{label}</Typography>
      <Typography sx={{ fontSize: strong ? 18 : 16, fontWeight: strong ? 700 : 500, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
    </Stack>
  );
}

export function CardScreen(p: CardScreenProps) {
  const { card, me, now, games, personOf } = p;
  // A card may change the group's rules ("NBA only"): everything below reads the card's rules.
  const pool = withCardRules(p.pool, card);
  const many = p.cards !== undefined;
  const [publishOpen, setPublishOpen] = useState(p.publishOpen ?? false);
  const [nudged, setNudged] = useState<Set<string>>(new Set());
  const [crewId, setCrewId] = useState<string | null>(p.crewOpen ?? null);
  const [deleteOpen, setDeleteOpen] = useState(p.deleteOpen ?? false);
  const r = pool.rules;
  const organizer = roleOf(pool, me) === 'organizer';
  const locker = canLockCards(pool, me);
  const open = card.status === 'open';
  const building = card.status === 'open' || card.status === 'locked';
  const left = slotsLeft(card, pool, me);
  const waiting = waitingOn(card, pool).filter((id) => id !== me);
  const closedIds = new Set(games.flatMap((g) => g.markets.flatMap((m) => m.selections.filter((s) => s.closed).map((s) => s.id))));
  const publishCheck = canPublish(card, pool, me);
  const { price } = cardNumbers(card, pool);
  const lock = lockTime(card, r);
  const switcher = many ? <CardSwitcher cards={p.cards!} current={card.id} onPick={p.onPickCard} onNew={canStartCards(pool, me) ? p.onNewCard : undefined} /> : undefined;
  const header = <AppHeader title={many ? cardName(card) : 'Today’s card'} below={switcher} subtitle={fmtDay(card.date)} badge={p.live ? <LiveBadge status={p.live} /> : undefined} right={<HeaderRight pool={pool} me={personOf(me)} chrome={p} />} />;
  const nudge = (id: string) => { setNudged((x) => new Set(x).add(id)); p.onNudge?.(id); };

  // ---- Published or settled: the FanDuel bet card ------------------------------------------
  if (!building) {
    return (
      <Screen
        tint
        top={header}
        bottom={<TabBottom tab="card" pool={pool} card={card} chrome={p} personOf={personOf} above={card.status === 'published' ? (
          <ActionBar><Button fullWidth variant="outlined" onClick={p.onPlace} endIcon={<OpenInNewRounded />} sx={{ minHeight: 48 }}>Bet it yourself on FanDuel</Button></ActionBar>
        ) : undefined} />}
      >
        <BetCard card={card} pool={pool} me={me} personOf={personOf} />
        {p.onShare && <Box sx={{ px: 2, pt: 1.5 }}><SmallPill onClick={p.onShare} icon={<IosShareRounded sx={{ fontSize: 18 }} />}>Share card</SmallPill></Box>}
        <Note>
          {card.status === 'settled' ? 'This card is settled. It counts toward everyone’s record.' : `Locked by ${card.publishedBy === me ? 'you' : personOf(card.publishedBy ?? '').name.split(' ')[0]}${card.publishedAt ? ` at ${fmtTime(card.publishedAt)} ET` : ''}. The picks are logged; marks turn green or red as each game ends. Betting it is up to each of you.`}
        </Note>
      </Screen>
    );
  }

  // ---- Building: the group order -----------------------------------------------------------
  // Everyone on the card first (you lead), then whoever is sitting it out, faded.
  const crew: CrewMember[] = pool.members.map((m) => ({ person: personOf(m.personId), isMe: m.personId === me, organizer: m.role === 'organizer', picked: legsBy(card, m.personId).length, allowed: r.legsPerMember, out: isOut(card, m.personId) }));
  crew.sort((a, b) => Number(!!a.out) - Number(!!b.out) || Number(b.isMe) - Number(a.isMe));
  const playing = crew.filter((c) => !c.out);
  const sittingOut = crew.filter((c) => c.out);
  const meOut = isOut(card, me);
  const others = onCard(card, pool).filter((m) => m.personId !== me);
  const crewMember = crew.find((c) => c.person.id === crewId) ?? null;
  const deletable = !!p.onDeleteCard && canDeleteCard(card, pool, me).ok;
  const label = many ? cardName(card) : 'today’s card';
  const othersIn = others.filter((m) => legsBy(card, m.personId).length > 0).length;
  const waitingNames = waiting.map((id) => personOf(id).name.split(' ')[0]);

  let action;
  if (locker) {
    action = (
      <>
        {open && left > 0
          ? <Stack direction="row" spacing={1}><Button variant="outlined" onClick={p.onAdd} sx={{ flex: 1, minHeight: 52 }}>Add your pick</Button><Button variant="contained" disabled={!publishCheck.ok} onClick={() => setPublishOpen(true)} sx={{ flex: 1, minHeight: 52, fontSize: 16 }}>Lock card</Button></Stack>
          : <Button fullWidth variant="contained" disabled={!publishCheck.ok} onClick={() => setPublishOpen(true)} sx={{ minHeight: 52, fontSize: 16 }}>Lock card</Button>}
        {!publishCheck.ok && <Typography sx={{ fontSize: 13, color: 'text.secondary', textAlign: 'center', pt: 0.75 }}>{publishCheck.reason}</Typography>}
      </>
    );
  } else if (open && left > 0) {
    action = <Button fullWidth variant="contained" onClick={p.onAdd} sx={{ minHeight: 52, fontSize: 16 }}>Add your pick</Button>;
  } else {
    action = <Button fullWidth variant="outlined" disabled sx={{ minHeight: 52 }}>{open ? (waitingNames.length ? `Waiting on ${waitingNames.slice(0, 2).join(' and ')}${waitingNames.length > 2 ? ` +${waitingNames.length - 2}` : ''}` : 'Waiting for an organizer to lock it') : 'Waiting for an organizer to lock it'}</Button>;
  }

  return (
    <Screen top={header} bottom={<TabBottom tab="card" pool={pool} card={card} chrome={p} personOf={personOf} above={<ActionBar>{action}</ActionBar>} />}>
      <Box sx={{ px: 2, pt: 2 }}>
        <Typography sx={{ fontSize: 15 }}>
          From <Box component="span" sx={{ color: 'primary.dark', fontWeight: 600 }}>FanDuel</Box> · {r.legsPerMember} pick{r.legsPerMember === 1 ? '' : 's'} each · up to {r.maxLegs} legs
        </Typography>
        <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
          {card.rules && cardRuleChanges(p.pool, card).length > 0 && <Box component="span" sx={{ color: 'pending.main', fontWeight: 600 }}>This card: {cardRuleChanges(p.pool, card).join(' · ')} · </Box>}
          {r.minPrice !== null || r.maxPrice !== null ? `Each leg ${r.minPrice !== null ? fmtPrice(r.minPrice) : 'any'} to ${r.maxPrice !== null ? fmtPrice(r.maxPrice) : 'any'}` : 'Any price'}{r.oneLegPerGame ? ' · one per game' : ''} · picks are logged to everyone’s record
        </Typography>
      </Box>
      <DeadlineRow
        text={open
          ? r.lock.kind === 'manual'
            ? (locker ? (pool.rules.anyoneLocks ? 'Anyone can lock the card when everyone’s in' : 'You lock the card when everyone’s in') : 'An organizer locks the card when everyone’s in')
            : lock ? `Picks close ${fmtTime(lock)} ET · in ${fmtUntil(lock, now)}` : 'Picks close when the first game starts'
          : `Picks closed${lock ? ` at ${fmtTime(lock)} ET` : ''}`}
        onEdit={organizer ? p.onRules : undefined}
      />

      <SectionTitle aside={`${playing.filter((c) => c.picked >= c.allowed).length} of ${playing.length} have picked${sittingOut.length ? ` · ${sittingOut.length} sitting out` : ''}`} action={p.onShare ? <SmallPill onClick={p.onShare} icon={<IosShareRounded sx={{ fontSize: 18 }} />}>Share card</SmallPill> : undefined}>The crew</SectionTitle>
      <CrewRow members={crew} onInvite={p.onInvite} onPerson={(id) => setCrewId(id)} />
      {open && organizer && <Typography sx={{ px: 2, pb: 0.5, fontSize: 13, color: 'text.secondary' }}>Tap someone to nudge them or take them off this card.</Typography>}
      <Band />

      <SectionTitle action={open && left > 0 ? <SmallPill onClick={p.onAdd} icon={<AddRounded sx={{ fontSize: 20 }} />}>Add pick</SmallPill> : undefined}>Your pick{r.legsPerMember > 1 ? 's' : ''}</SectionTitle>
      {meOut ? (
        <PersonBlock person={personOf(me)} isMe legs={[]} allowed={r.legsPerMember}>
          <Stack direction="row" spacing={1} sx={{ pl: 6.5, pt: 0.75, alignItems: 'center' }}>
            <Typography sx={{ flex: 1, fontSize: 14, color: 'text.secondary' }}>You’re sitting this card out. Adding a pick puts you back on.</Typography>
            {open && p.onSetOut && <SmallPill onClick={() => p.onSetOut?.(me, false)}>I’m in</SmallPill>}
          </Stack>
        </PersonBlock>
      ) : (
        <PersonBlock person={personOf(me)} isMe legs={legsBy(card, me)} allowed={r.legsPerMember} closedIds={closedIds} onRemove={open ? p.onRemove : undefined} />
      )}
      <Band />

      <SectionTitle aside={`${othersIn} of ${others.length} have added a pick`}>Others in the group</SectionTitle>
      {others.map((m) => (
        <PersonBlock
          key={m.personId}
          person={personOf(m.personId)}
          isMe={false}
          legs={legsBy(card, m.personId)}
          allowed={r.legsPerMember}
          closedIds={closedIds}
          onRemove={open && organizer ? p.onRemove : undefined}
          onNudge={open ? () => nudge(m.personId) : undefined}
          nudged={nudged.has(m.personId)}
        />
      ))}
      {sittingOut.length > 0 && (
        <Typography sx={{ px: 2, py: 1.25, fontSize: 14, color: 'text.secondary' }}>
          Sitting this one out: {sittingOut.map((c) => (c.isMe ? 'you' : c.person.name.split(' ')[0])).join(', ')}
        </Typography>
      )}
      <Band />

      <Box sx={{ pt: 1.5 }}>
        <Row label="Legs" value={`${card.legs.length} of ${r.maxLegs}`} />
        <Row label="Friends in" value={`${new Set(card.legs.map((l) => l.personId)).size} of ${playing.length}`} />
        <Row label="If every leg hits" value={price !== null ? fmtPrice(price) : '—'} strong />
      </Box>
      {hasSameGame(card) && <SameGameNote />}
      <Note>The price is the legs’ FanDuel prices multiplied, for fun; FanDuel’s own parlay price can differ. Nobody’s money goes through Prop Pool.</Note>
      {deletable && (
        <Box sx={{ px: 2, pb: 2 }}>
          <Button fullWidth color="loss" onClick={() => setDeleteOpen(true)} sx={{ minHeight: 48, fontSize: 16 }}>Delete {many ? cardName(card) : 'this card'}</Button>
        </Box>
      )}

      <CrewPersonSheet
        key={crewId ?? 'none'}
        open={!!crewMember}
        member={crewMember}
        cardName={label}
        canSetOut={!!p.onSetOut && !!crewMember && canSetOut(card, pool, me, crewMember.person.id).ok}
        confirming={p.crewConfirm}
        onClose={() => setCrewId(null)}
        onProfile={p.onPerson && crewMember ? () => p.onPerson?.(crewMember.person.id) : undefined}
        onNudge={open && crewMember ? () => nudge(crewMember.person.id) : undefined}
        onSetOut={crewMember ? (out) => p.onSetOut?.(crewMember.person.id, out) : undefined}
        onSetRole={organizer && p.onSetRole && crewMember ? (role) => p.onSetRole?.(crewMember.person.id, role) : undefined}
      />
      <Sheet
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={`Delete ${many ? cardName(card) : 'today’s card'}?`}
        footer={
          <Stack spacing={1}>
            <Button fullWidth variant="contained" color="loss" onClick={() => { setDeleteOpen(false); p.onDeleteCard?.(); }} sx={{ minHeight: 52, fontSize: 16 }}>Delete card</Button>
            <Button fullWidth onClick={() => setDeleteOpen(false)} sx={{ minHeight: 44 }}>Keep it</Button>
          </Stack>
        }
      >
        <Typography sx={{ fontSize: 15, mb: 1.5 }}>
          {card.legs.length
            ? `Its ${card.legs.length} pick${card.legs.length === 1 ? '' : 's'} from ${new Set(card.legs.map((l) => l.personId)).size} of you go with it, and it won’t count on anyone’s record.`
            : 'Nobody has picked on it yet. It won’t count on anyone’s record.'}
          {' '}This can’t be undone.
        </Typography>
      </Sheet>

      <Sheet
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title="Lock this card?"
        footer={<Button fullWidth variant="contained" onClick={() => { setPublishOpen(false); p.onPublish?.(); }} sx={{ minHeight: 52, fontSize: 16 }}>Lock {many ? cardName(card) : `${pool.name}’s card`}</Button>}
      >
        <Typography sx={{ fontSize: 15, mb: 1.5 }}>
          {card.legs.length} legs at {price !== null ? fmtPrice(price) : '—'} (prices multiplied). The picks are logged to everyone’s record and can’t change after this. Everyone in {pool.name} gets a notification.
        </Typography>
        {waitingNames.length > 0 && (
          <Typography sx={{ fontSize: 15, mb: 1.5, fontWeight: 600, color: 'pending.main' }}>
            {waitingNames.join(', ')} {waitingNames.length === 1 ? 'hasn’t' : 'haven’t'} added a pick. It counts as a missed card for them.
          </Typography>
        )}
      </Sheet>
    </Screen>
  );
}

/**
 * Pool (tab 4) and the organizer's tools: members and roles, the card rules, inviting friends,
 * joining with a code, creating a pool, switching pools, and the Inbox.
 */
import { useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import AddRounded from '@mui/icons-material/AddRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import type { MarketType, Person, Pool, Role, Rules, Sport } from '../domain/types';
import { ALL_MARKETS, ALL_SPORTS, MARKET_LABEL, SPORT_LABEL, canDeletePool, canLeave, canStartCards, describeRules, roleOf, sameName } from '../domain/rules';
import { fmtPrice } from '../domain/odds';
import { fmtDay, fmtTime } from '../domain/format';
import { ActionBar, AppHeader, Note, Panel, Screen, SectionTitle, Sheet, SmallPill } from '../components/chrome';
import { CardList } from '../components/cards';
import { HeaderRight, TabBottom, type TabChrome } from './shell';
import type { Card } from '../domain/types';
import { AvatarStack, PersonAvatar } from '../components/bets';
import { Logo } from '../components/Logo';

// ---- Pool tab ------------------------------------------------------------------------------

export interface PoolScreenProps extends TabChrome {
  pool: Pool;
  /** Today's card, for the card bar. */
  today: Card;
  me: string;
  personOf: (id: string) => Person;
  onRules?: () => void;
  onInvite?: () => void;
  onMember?: (personId: string) => void;
  /** Today's cards, when a group runs more than one (concept, 12-06). Shows the "Today's cards" list. */
  cards?: Card[];
  onOpenCard?: (cardId: string) => void;
  onNewCard?: () => void;
  /** Delete the whole group (organizers). */
  onDeleteGroup?: () => void;
  /** Leave the group. */
  onLeaveGroup?: () => void;
  /** Rename the group (organizers). */
  onRename?: (name: string) => void;
  /** Cards the group has played before today, for the delete warning. */
  pastCards?: number;
  /** Open on a confirmation (stories). */
  confirm?: 'delete' | 'leave' | 'rename';
  /** What's typed in the delete confirmation (stories). */
  typed?: string;
}

function Row({ children, onClick, end }: { children: ReactNode; onClick?: () => void; end?: ReactNode }) {
  const inner = (
    <>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
      {end ?? (onClick && <ChevronRightRounded sx={{ color: 'text.secondary' }} />)}
    </>
  );
  const sx = { display: 'flex', width: '100%', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, minHeight: 56, textAlign: 'left', borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } } as const;
  return onClick ? <ButtonBase onClick={onClick} sx={sx}>{inner}</ButtonBase> : <Box sx={sx}>{inner}</Box>;
}

export function PoolScreen(p: PoolScreenProps) {
  const organizer = roleOf(p.pool, p.me) === 'organizer';
  const starter = canStartCards(p.pool, p.me);
  const [confirm, setConfirm] = useState<'delete' | 'leave' | 'rename' | null>(p.confirm ?? null);
  const leave = canLeave(p.pool, p.me);
  const cardsTotal = (p.pastCards ?? 0) + (p.cards?.length ?? 1);
  const members = [...p.pool.members].sort((a, b) => (a.role === b.role ? 0 : a.role === 'organizer' ? -1 : 1));
  return (
    <Screen top={<AppHeader title="Group" right={<HeaderRight pool={p.pool} me={p.personOf(p.me)} chrome={p} />} />} bottom={<TabBottom tab="group" pool={p.pool} card={p.today} chrome={p} personOf={p.personOf} />}>
      <SectionTitle
        aside={`${p.pool.members.length} ${p.pool.members.length === 1 ? 'friend' : 'friends'} · code ${p.pool.code}`}
        action={organizer && p.onRename ? <SmallPill onClick={() => setConfirm('rename')} icon={<EditOutlined sx={{ fontSize: 18 }} />}>Rename</SmallPill> : undefined}
      >{p.pool.name}</SectionTitle>
      {/* Instacart's family row: everyone, their role, then "+ Add member". */}
      <Stack direction="row" spacing={1} sx={{ px: 1.5, pb: 1, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        {members.map((m) => (
          <ButtonBase
            key={m.personId}
            disabled={!(organizer && m.personId !== p.me && p.onMember)}
            onClick={() => p.onMember?.(m.personId)}
            aria-label={`${p.personOf(m.personId).name}, ${m.role}`}
            sx={{ flexDirection: 'column', width: 76, alignItems: 'center', flexShrink: 0, borderRadius: 2, py: 0.5 }}
          >
            <PersonAvatar person={p.personOf(m.personId)} size={56} />
            <Typography noWrap sx={{ mt: 0.75, fontSize: 14, fontWeight: 600, maxWidth: 74 }}>{m.personId === p.me ? 'You' : p.personOf(m.personId).name.split(' ')[0]}</Typography>
            <Typography sx={{ fontSize: 12, color: m.role === 'organizer' ? 'pending.main' : 'text.secondary' }}>{m.role === 'organizer' ? 'Organizer' : 'Member'}</Typography>
          </ButtonBase>
        ))}
        <ButtonBase onClick={p.onInvite} sx={{ flexDirection: 'column', width: 76, flexShrink: 0, borderRadius: 2 }}>
          <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'background.panel', color: 'navy.main', display: 'grid', placeItems: 'center' }}><AddRounded sx={{ fontSize: 28 }} /></Box>
          <Typography sx={{ mt: 0.75, fontSize: 14, fontWeight: 600 }}>Invite</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Add a friend</Typography>
        </ButtonBase>
      </Stack>

      {p.cards && (
        <>
          <SectionTitle
            aside={p.cards.length ? `${p.cards.length} ${p.cards.length === 1 ? 'card' : 'cards'} · ${fmtDay(p.today.date)}` : fmtDay(p.today.date)}
            action={p.cards.length > 0 && starter ? <SmallPill onClick={p.onNewCard} icon={<AddRounded sx={{ fontSize: 20 }} />}>New card</SmallPill> : undefined}
          >Today’s cards</SectionTitle>
          {p.cards.length > 0
            ? <CardList cards={p.cards} pool={p.pool} me={p.me} personOf={p.personOf} onOpen={p.onOpenCard} />
            : (
              <Panel tinted sx={{ p: 2, textAlign: 'center' }}>
                <Typography sx={{ fontSize: 16, fontWeight: 700 }}>No card yet today</Typography>
                <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.25 }}>{starter ? (p.pool.rules.organizersStartCards ? 'Organizers start cards here' : 'Anyone can start one') + '; everyone gets a notification.' : 'An organizer starts cards in this group.'}</Typography>
                {starter && <Button variant="contained" onClick={p.onNewCard} startIcon={<AddRounded />} sx={{ mt: 1.5, minHeight: 44 }}>Start today’s card</Button>}
              </Panel>
            )}
        </>
      )}

      <SectionTitle aside={p.cards ? (organizer ? 'New cards start with these' : 'Organizers set these') : organizer ? undefined : 'Organizers set these'}>{p.cards ? 'Group rules' : 'Card rules'}</SectionTitle>
      <Box sx={{ mx: 1, p: 2, borderRadius: 4, border: 1, borderColor: 'divider', bgcolor: 'background.subtle' }}>
        {describeRules(p.pool.rules).map((line) => (
          <Stack key={line} direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.4 }}>
            <CheckRounded sx={{ fontSize: 16, color: 'win.main' }} />
            <Typography variant="body2">{line}</Typography>
          </Stack>
        ))}
        {organizer && <Button fullWidth variant="outlined" onClick={p.onRules} sx={{ mt: 1.5 }}>Edit rules</Button>}
      </Box>

      <SectionTitle aside={organizer ? 'Tap a friend to make them an organizer or remove them' : undefined}>Members</SectionTitle>
      <Panel>
      {members.map((m) => {
        const person = p.personOf(m.personId);
        return (
          <Row key={m.personId} onClick={organizer && m.personId !== p.me ? () => p.onMember?.(m.personId) : undefined}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <PersonAvatar person={person} size={36} />
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 16, fontWeight: 700, color: 'primary.dark' }}>{person.name}{m.personId === p.me ? ' (you)' : ''}</Typography>
                <Typography variant="caption" color="text.secondary">@{person.handle}</Typography>
              </Box>
              {m.role === 'organizer' && (
                <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', ml: 'auto !important', color: 'pending.main' }}>
                  <StarRounded sx={{ fontSize: 16 }} />
                  <Typography variant="caption" sx={{ fontWeight: 700 }}>Organizer</Typography>
                </Stack>
              )}
            </Stack>
          </Row>
        );
      })}
      </Panel>

      {(p.onLeaveGroup || (organizer && p.onDeleteGroup)) && (
        <Stack spacing={1} sx={{ px: 2, pt: 3, pb: 2 }}>
          {p.onLeaveGroup && (
            <>
              <Button fullWidth variant="outlined" disabled={!leave.ok} onClick={() => setConfirm('leave')} sx={{ minHeight: 48 }}>Leave {p.pool.name}</Button>
              {!leave.ok && <Typography sx={{ fontSize: 13, color: 'text.secondary', textAlign: 'center' }}>{leave.reason}</Typography>}
            </>
          )}
          {organizer && p.onDeleteGroup && canDeletePool(p.pool, p.me) && (
            <Button fullWidth color="loss" onClick={() => setConfirm('delete')} sx={{ minHeight: 48 }}>Delete group</Button>
          )}
        </Stack>
      )}

      <RenameGroupSheet key={`rename-${confirm === 'rename'}`} open={confirm === 'rename'} name={p.pool.name} onClose={() => setConfirm(null)} onSave={(n) => { setConfirm(null); p.onRename?.(n); }} />
      <DeleteGroupSheet key={`delete-${confirm === 'delete'}`} open={confirm === 'delete'} pool={p.pool} cards={cardsTotal} typed={p.typed} onClose={() => setConfirm(null)} onDelete={() => { setConfirm(null); p.onDeleteGroup?.(); }} />
      <Sheet
        open={confirm === 'leave'}
        onClose={() => setConfirm(null)}
        title={`Leave ${p.pool.name}?`}
        footer={
          <Stack spacing={1}>
            <Button fullWidth variant="contained" color="loss" onClick={() => { setConfirm(null); p.onLeaveGroup?.(); }} sx={{ minHeight: 52, fontSize: 16 }}>Leave group</Button>
            <Button fullWidth onClick={() => setConfirm(null)} sx={{ minHeight: 44 }}>Stay</Button>
          </Stack>
        }
      >
        <Typography sx={{ fontSize: 15, mb: 1 }}>You won’t see its cards or add picks anymore. Your past picks stay on its old cards, so the group’s record doesn’t change.</Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary', mb: 1 }}>To come back, ask a friend for the invite link or the code {p.pool.code}.</Typography>
      </Sheet>
    </Screen>
  );
}

/** Rename the group (organizers): 2 to 32 letters. Everyone sees the new name; the invite code stays. */
export function RenameGroupSheet({ open, name, onClose, onSave }: { open: boolean; name: string; onClose: () => void; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name);
  const clean = value.replace(/\s+/g, ' ').trim();
  const ok = clean.length >= 2 && clean.length <= 32 && clean !== name;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Rename the group"
      footer={<Button fullWidth variant="contained" disabled={!ok} onClick={() => onSave(clean)} sx={{ minHeight: 52, fontSize: 16 }}>Save name</Button>}
    >
      <InputBase
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && ok) onSave(clean); }}
        placeholder="Group name"
        inputProps={{ 'aria-label': 'Group name', maxLength: 32, autoComplete: 'off' }}
        sx={{ width: '100%', px: 1.5, minHeight: 48, borderRadius: 2, border: 1.5, borderColor: 'divider', fontSize: 17, fontWeight: 600 }}
      />
      <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1, mb: 1 }}>Everyone in the group sees the new name. The invite link and code stay the same.</Typography>
    </Sheet>
  );
}

/**
 * Delete a group, for everyone: its members, every card and every pick, and the group's record. Nothing comes
 * back, so the group's name has to be typed out first (GitHub's "type the name to delete").
 */
export function DeleteGroupSheet({ open, pool, cards, typed: typedAtFirst = '', onClose, onDelete }: { open: boolean; pool: Pool; cards: number; typed?: string; onClose: () => void; onDelete: () => void }) {
  const [typed, setTyped] = useState(typedAtFirst);
  const matches = sameName(typed, pool.name);
  const others = pool.members.length - 1;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Delete ${pool.name}?`}
      footer={
        <Stack spacing={1}>
          <Button fullWidth variant="contained" color="loss" disabled={!matches} onClick={onDelete} sx={{ minHeight: 52, fontSize: 16 }}>Delete group for everyone</Button>
          <Button fullWidth onClick={onClose} sx={{ minHeight: 44 }}>Keep it</Button>
        </Stack>
      }
    >
      <Typography sx={{ fontSize: 15, mb: 1 }}>
        This deletes the group for everyone{others > 0 ? ` (you and ${others} ${others === 1 ? 'friend' : 'friends'})` : ''}: its {cards} card{cards === 1 ? '' : 's'}, every pick on them, and the group’s record.
        <Box component="span" sx={{ fontWeight: 600, color: 'loss.main' }}> It can’t be undone.</Box>
      </Typography>
      <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1.5, mb: 0.75 }}>Type <b>{pool.name}</b> to confirm.</Typography>
      <InputBase
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        placeholder={pool.name}
        inputProps={{ 'aria-label': 'Type the group’s name to confirm', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false }}
        sx={{ width: '100%', px: 1.5, minHeight: 48, borderRadius: 2, border: 1.5, borderColor: matches ? 'loss.main' : 'divider', fontSize: 16 /* 16+ stops iOS zooming in */ }}
      />
    </Sheet>
  );
}

/** An organizer's actions on a member: make organizer / member, remove from the group (asks first). */
export function MemberSheet({ person, role, onClose, onRole, onRemove, confirming: confirmingAtFirst = false }: { person: Person | null; role: Role; onClose?: () => void; onRole?: (r: Role) => void; onRemove?: () => void; confirming?: boolean }) {
  const [confirming, setConfirming] = useState(confirmingAtFirst);
  if (!person) return null;
  const first = person.name.split(' ')[0];
  const close = () => { setConfirming(false); onClose?.(); };
  if (confirming) {
    return (
      <Sheet open onClose={close} title={`Remove ${first} from the group?`}
        footer={
          <Stack spacing={1}>
            <Button fullWidth variant="contained" color="loss" onClick={() => { setConfirming(false); onRemove?.(); }} sx={{ minHeight: 52, fontSize: 16 }}>Remove {first}</Button>
            <Button fullWidth onClick={() => setConfirming(false)} sx={{ minHeight: 44 }}>Keep {first}</Button>
          </Stack>
        }>
        <Typography sx={{ fontSize: 15, mb: 1 }}>{first} won’t see the group’s cards or add picks. Their past picks stay on old cards, so the record doesn’t change. They can rejoin with the invite link.</Typography>
      </Sheet>
    );
  }
  return (
    <Sheet open onClose={close} title={person.name}>
      <Stack spacing={1}>
        <Button variant="outlined" onClick={() => onRole?.(role === 'organizer' ? 'member' : 'organizer')} startIcon={role === 'organizer' ? undefined : <StarRounded sx={{ color: 'pending.main' }} />}>
          {role === 'organizer' ? `Make ${first} a member` : `Make ${first} an organizer`}
        </Button>
        <Typography variant="caption" color="text.secondary">Organizers lock cards, set the rules and run the crew. A group can have more than one.</Typography>
        <Button color="loss" onClick={() => setConfirming(true)}>Remove from group</Button>
      </Stack>
    </Sheet>
  );
}

// ---- Card rules (organizer) ------------------------------------------------------------------

function Stepper({ label, hint, value, min, max, onChange }: { label: string; hint?: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <Row end={
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <IconButton aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)} sx={{ width: 44, height: 44 }}><RemoveRounded /></IconButton>
        <Typography sx={{ minWidth: 24, textAlign: 'center', fontWeight: 800, fontSize: 17 }} aria-live="polite">{value}</Typography>
        <IconButton aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)} sx={{ width: 44, height: 44 }}><AddRounded /></IconButton>
      </Stack>
    }>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>{label}</Typography>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </Row>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row end={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} slotProps={{ input: { 'aria-label': label } }} />}>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>{label}</Typography>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </Row>
  );
}

function ChipToggle({ on, children, onClick }: { on: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <ButtonBase onClick={onClick} aria-pressed={on} sx={{ minHeight: 40, px: 1.5, borderRadius: 2, border: on ? 1.5 : 1, fontSize: 14, fontWeight: 600, borderColor: on ? 'primary.main' : 'divider', color: on ? 'primary.main' : 'text.secondary', bgcolor: on ? 'primary.light' : 'background.default', gap: 0.5 }}>
      {on && <CheckRounded sx={{ fontSize: 16 }} />}{children}
    </ButtonBase>
  );
}

const LOCK_TIMES = ['2026-12-06T16:55:00Z', '2026-12-06T17:55:00Z', '2026-12-06T20:55:00Z', '2026-12-06T23:55:00Z'];
const PRICE_FLOORS: (number | null)[] = [null, -500, -300, -200];
const PRICE_CEILINGS: (number | null)[] = [null, 300, 400, 600, 1000];

export interface RulesScreenProps {
  rules: Rules;
  poolName?: string;
  /** Creating a new pool: the name field shows and the button says Create. */
  creating?: boolean;
  /** Setting one card's own rules (concept, 12-06): its name. The group's rules don't change. */
  forCard?: string;
  onBack?: () => void;
  onSave?: (rules: Rules, name: string) => void;
}

export function RulesScreen(p: RulesScreenProps) {
  const [r, setR] = useState<Rules>(p.rules);
  const [name, setName] = useState(p.poolName ?? '');
  const set = <K extends keyof Rules>(k: K, v: Rules[K]) => setR((x) => ({ ...x, [k]: v }));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const lockAt = r.lock.kind === 'time' ? r.lock.at : null;
  const valid = r.sports.length > 0 && r.marketTypes.length > 0 && r.maxLegs >= 2 && (!p.creating || name.trim().length > 1);
  return (
    <Screen
      top={<AppHeader title={p.creating ? 'New pool' : p.forCard ? `${p.forCard} rules` : 'Card rules'} subtitle={p.creating ? 'You’ll be its organizer' : p.forCard ? 'This card only; group rules stay' : p.poolName} onBack={p.onBack} />}
      bottom={<ActionBar><Button fullWidth variant="contained" disabled={!valid} onClick={() => p.onSave?.(r, name.trim())}>{p.creating ? 'Create pool' : p.forCard ? `Start ${p.forCard}` : 'Save rules'}</Button></ActionBar>}
    >
      {p.creating && (
        <Box sx={{ px: 2, pt: 2 }}>
          <InputBase value={name} onChange={(e) => setName(e.target.value)} placeholder="Pool name, e.g. Sunday Sweat" inputProps={{ 'aria-label': 'Pool name', maxLength: 32 }} sx={{ width: '100%', px: 1.5, minHeight: 48, borderRadius: 2, border: 1, borderColor: 'divider', fontSize: 17, fontWeight: 600 }} />
        </Box>
      )}
      <SectionTitle>Legs</SectionTitle>
      <Stepper label="Legs per person" hint="How many bets each friend adds a day" value={r.legsPerMember} min={1} max={5} onChange={(v) => set('legsPerMember', v)} />
      <Stepper label="Most legs on a card" hint="The card is full at this many" value={r.maxLegs} min={2} max={20} onChange={(v) => set('maxLegs', v)} />
      <Toggle label="One leg per game" hint="FanDuel prices same-game legs together; this keeps the card a normal parlay" checked={r.oneLegPerGame} onChange={(v) => set('oneLegPerGame', v)} />

      <SectionTitle>Picks close</SectionTitle>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, px: 2 }}>
        <ChipToggle on={r.lock.kind === 'manual'} onClick={() => set('lock', { kind: 'manual' })}>Locked by hand</ChipToggle>
        {LOCK_TIMES.map((t) => <ChipToggle key={t} on={lockAt === t} onClick={() => set('lock', { kind: 'time', at: t })}>{fmtTime(t)} ET</ChipToggle>)}
        <ChipToggle on={r.lock.kind === 'firstGame'} onClick={() => set('lock', { kind: 'firstGame' })}>First game on the card</ChipToggle>
      </Stack>
      <Note>Pick one. By hand: the card stays open until someone locks it. With a time, games that start before it can’t go on the card. Games already started never can.</Note>
      {!p.forCard && (
        <>
          <SectionTitle>Who can</SectionTitle>
          <Toggle label="Anyone can lock the card" hint="Not just organizers. Once locked, nobody can change it" checked={!!r.anyoneLocks} onChange={(v) => set('anyoneLocks', v)} />
          <Toggle label="Anyone can start a card" hint="Off: only organizers start new cards. Everyone still picks on them" checked={!r.organizersStartCards} onChange={(v) => set('organizersStartCards', !v)} />
        </>
      )}

      <SectionTitle>Sports</SectionTitle>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, px: 2 }}>
        {ALL_SPORTS.map((s: Sport) => <ChipToggle key={s} on={r.sports.includes(s)} onClick={() => set('sports', toggle(r.sports, s))}>{SPORT_LABEL[s]}</ChipToggle>)}
      </Stack>

      <SectionTitle>Markets</SectionTitle>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, px: 2 }}>
        {ALL_MARKETS.map((m: MarketType) => <ChipToggle key={m} on={r.marketTypes.includes(m)} onClick={() => set('marketTypes', toggle(r.marketTypes, m))}>{MARKET_LABEL[m]}</ChipToggle>)}
      </Stack>

      <SectionTitle>Price per leg</SectionTitle>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ px: 2, pb: 0.75 }}>Shortest allowed</Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, px: 2 }}>
        {PRICE_FLOORS.map((v) => <ChipToggle key={String(v)} on={r.minPrice === v} onClick={() => set('minPrice', v)}>{v === null ? 'No limit' : fmtPrice(v)}</ChipToggle>)}
      </Stack>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ px: 2, pt: 1.25, pb: 0.75 }}>Longest allowed</Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, px: 2 }}>
        {PRICE_CEILINGS.map((v) => <ChipToggle key={String(v)} on={r.maxPrice === v} onClick={() => set('maxPrice', v)}>{v === null ? 'No limit' : fmtPrice(v)}</ChipToggle>)}
      </Stack>

      <Note>FanDuel’s own parlay limits (most legs, same-game rules) aren’t checked yet; they’ll be confirmed when the live data is hooked up.</Note>
    </Screen>
  );
}

// ---- Switch pools, join, inbox, welcome --------------------------------------------------------

export function PoolSwitcherSheet({ open, pools, current, me, onPick, onCreate, onJoin, onClose }: {
  open: boolean; pools: Pool[]; current: string; me: string; onPick?: (id: string) => void; onCreate?: () => void; onJoin?: () => void; onClose?: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Your pools">
      {pools.map((pl) => (
        <ButtonBase key={pl.id} onClick={() => onPick?.(pl.id)} sx={{ display: 'flex', width: '100%', gap: 1.5, py: 1.25, minHeight: 56, justifyContent: 'flex-start', textAlign: 'left', borderBottom: 1, borderColor: 'divider' }}>
          <Logo size={36} />
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>{pl.name}</Typography>
            <Typography variant="caption" color="text.secondary">{pl.members.length} {pl.members.length === 1 ? 'friend' : 'friends'} · {roleOf(pl, me) === 'organizer' ? 'Organizer' : 'Member'}</Typography>
          </Box>
          {pl.id === current && <CheckRounded color="primary" />}
        </ButtonBase>
      ))}
      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        <Button fullWidth variant="outlined" onClick={onJoin}>Join with a code</Button>
        <Button fullWidth variant="contained" onClick={onCreate}>New pool</Button>
      </Stack>
    </Sheet>
  );
}

export interface JoinScreenProps {
  code?: string;
  /** The pool the code points to (null: not found yet / wrong code). */
  pool?: Pool | null;
  personOf: (id: string) => Person;
  onCode?: (code: string) => void;
  onJoin?: () => void;
  onBack?: () => void;
}

export function JoinScreen(p: JoinScreenProps) {
  const [code, setCode] = useState(p.code ?? '');
  const c = p.onCode ? p.code ?? '' : code;
  const setC = (v: string) => (p.onCode ? p.onCode(v.toUpperCase()) : setCode(v.toUpperCase()));
  return (
    <Screen
      top={<AppHeader title="Join a pool" subtitle="Type the code a friend sent you" onBack={p.onBack} />}
      bottom={<ActionBar><Button fullWidth variant="contained" disabled={!p.pool} onClick={p.onJoin}>{p.pool ? `Join ${p.pool.name}` : 'Join'}</Button></ActionBar>}
    >
      <Box sx={{ px: 2, pt: 2 }}>
        <InputBase value={c} onChange={(e) => setC(e.target.value)} placeholder="POOL CODE" inputProps={{ 'aria-label': 'Pool code', maxLength: 8, autoCapitalize: 'characters' }} sx={{ width: '100%', px: 2, minHeight: 64, borderRadius: 2, border: 1, borderColor: 'divider', fontSize: 28, fontWeight: 700, letterSpacing: '0.12em', '& input': { textAlign: 'center' } }} />
        {c.length >= 6 && p.pool === null && <Typography variant="body2" color="loss.main" sx={{ mt: 1, textAlign: 'center' }}>No pool has that code.</Typography>}
      </Box>
      {p.pool && (
        <Box sx={{ mx: 1, mt: 2, p: 2, borderRadius: 4, border: 1, borderColor: 'divider', bgcolor: 'background.subtle' }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1.5 }}>
            <Logo size={40} />
            <Box sx={{ flex: 1 }}>
              <Typography variant="subtitle1">{p.pool.name}</Typography>
              <Typography variant="caption" color="text.secondary">{p.pool.members.length} {p.pool.members.length === 1 ? 'friend' : 'friends'}</Typography>
            </Box>
            <AvatarStack people={p.pool.members.map((m) => p.personOf(m.personId))} max={3} />
          </Stack>
          {describeRules(p.pool.rules).map((l) => <Typography key={l} variant="body2" color="text.secondary">· {l}</Typography>)}
        </Box>
      )}
    </Screen>
  );
}

export interface InboxItem {
  id: string;
  personId?: string;
  text: string;
  at: string;
  unread?: boolean;
}

export function InboxScreen({ items, personOf, onBack }: { items: InboxItem[]; personOf: (id: string) => Person; onBack?: () => void }) {
  return (
    <Screen top={<AppHeader title="Inbox" subtitle="Your pools" onBack={onBack} />}>
      {items.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>Nothing yet.</Typography>}
      {items.map((it) => (
        <Stack key={it.id} direction="row" spacing={1.5} sx={{ px: 2, py: 1.5, alignItems: 'center', borderBottom: 1, borderColor: 'divider', bgcolor: it.unread ? 'primary.light' : 'transparent' }}>
          {it.personId ? <PersonAvatar person={personOf(it.personId)} size={36} /> : <Logo size={36} />}
          <Box sx={{ flex: 1 }}>
            <Typography variant="body2">{it.text}</Typography>
            <Typography variant="caption" color="text.secondary">{fmtTime(it.at)}</Typography>
          </Box>
          {it.unread && <Box sx={{ width: 8, height: 8, borderRadius: 4, bgcolor: 'primary.main' }} />}
        </Stack>
      ))}
    </Screen>
  );
}

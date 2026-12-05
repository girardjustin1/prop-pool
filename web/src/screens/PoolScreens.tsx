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
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import type { MarketType, Person, Pool, Role, Rules, Sport } from '../domain/types';
import { ALL_MARKETS, ALL_SPORTS, MARKET_LABEL, SPORT_LABEL, describeRules, roleOf } from '../domain/rules';
import { fmtPrice } from '../domain/odds';
import { fmtTime } from '../domain/format';
import { ActionBar, AppHeader, Note, Panel, Screen, SectionTitle, Sheet } from '../components/chrome';
import { HeaderRight, TabBottom, type TabChrome } from './shell';
import type { Card } from '../domain/types';
import { AvatarStack, PersonAvatar } from '../components/bets';
import { Logo, Wordmark } from '../components/Logo';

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
  const members = [...p.pool.members].sort((a, b) => (a.role === b.role ? 0 : a.role === 'organizer' ? -1 : 1));
  return (
    <Screen top={<AppHeader title="Group" right={<HeaderRight pool={p.pool} me={p.personOf(p.me)} chrome={p} />} />} bottom={<TabBottom tab="group" pool={p.pool} card={p.today} chrome={p} personOf={p.personOf} />}>
      <SectionTitle aside={`${p.pool.members.length} friends · code ${p.pool.code}`}>{p.pool.name}</SectionTitle>
      {/* Instacart's family row: everyone, their role, then "+ Add member". */}
      <Stack direction="row" spacing={1} sx={{ px: 1.5, pb: 1, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        {members.map((m) => (
          <Stack key={m.personId} sx={{ width: 76, alignItems: 'center', flexShrink: 0 }}>
            <PersonAvatar person={p.personOf(m.personId)} size={56} />
            <Typography noWrap sx={{ mt: 0.75, fontSize: 14, fontWeight: 600, maxWidth: 74 }}>{m.personId === p.me ? 'You' : p.personOf(m.personId).name.split(' ')[0]}</Typography>
            <Typography sx={{ fontSize: 12, color: m.role === 'organizer' ? 'pending.main' : 'text.secondary' }}>{m.role === 'organizer' ? 'Organizer' : 'Member'}</Typography>
          </Stack>
        ))}
        <ButtonBase onClick={p.onInvite} sx={{ flexDirection: 'column', width: 76, flexShrink: 0, borderRadius: 2 }}>
          <Box sx={{ width: 56, height: 56, borderRadius: '50%', bgcolor: 'background.panel', color: 'navy.main', display: 'grid', placeItems: 'center' }}><AddRounded sx={{ fontSize: 28 }} /></Box>
          <Typography sx={{ mt: 0.75, fontSize: 14, fontWeight: 600 }}>Invite</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Add a friend</Typography>
        </ButtonBase>
      </Stack>

      <SectionTitle aside={organizer ? undefined : 'Organizers set these'}>Card rules</SectionTitle>
      <Box sx={{ mx: 1, p: 2, borderRadius: 4, border: 1, borderColor: 'divider', bgcolor: 'background.subtle' }}>
        {describeRules(p.pool.rules).map((line) => (
          <Stack key={line} direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.4 }}>
            <CheckRounded sx={{ fontSize: 16, color: 'win.main' }} />
            <Typography variant="body2">{line}</Typography>
          </Stack>
        ))}
        {organizer && <Button fullWidth variant="outlined" onClick={p.onRules} sx={{ mt: 1.5 }}>Edit rules</Button>}
      </Box>

      <SectionTitle aside={organizer ? 'Tap a friend to change their role' : undefined}>Members</SectionTitle>
      <Panel>
      {members.map((m) => {
        const person = p.personOf(m.personId);
        return (
          <Row key={m.personId} onClick={organizer && m.personId !== p.me ? () => p.onMember?.(m.personId) : undefined}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <PersonAvatar person={person} size={36} />
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 17, fontWeight: 700, color: 'primary.dark' }}>{person.name}{m.personId === p.me ? ' (you)' : ''}</Typography>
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
    </Screen>
  );
}

/** An organizer's actions on a member: make organizer / member, remove. */
export function MemberSheet({ person, role, onClose, onRole, onRemove }: { person: Person | null; role: Role; onClose?: () => void; onRole?: (r: Role) => void; onRemove?: () => void }) {
  if (!person) return null;
  return (
    <Sheet open onClose={onClose} title={person.name}>
      <Stack spacing={1}>
        <Button variant="outlined" onClick={() => onRole?.(role === 'organizer' ? 'member' : 'organizer')}>
          {role === 'organizer' ? 'Make a member' : 'Make an organizer'}
        </Button>
        <Typography variant="caption" color="text.secondary">Organizers set the card rules, close picks and publish the card.</Typography>
        <Button color="loss" onClick={onRemove}>Remove from pool</Button>
      </Stack>
    </Sheet>
  );
}

/** Invite: the code and a link to share. */
export function InviteSheet({ pool, open, onClose, onCopy }: { pool: Pool; open: boolean; onClose?: () => void; onCopy?: (text: string) => void }) {
  const link = `https://proppool.app/join/${pool.code}`;
  return (
    <Sheet open={open} onClose={onClose} title={`Invite to ${pool.name}`}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Friends open the link or type the code after they sign up.</Typography>
      <Box sx={{ textAlign: 'center', py: 2, borderRadius: 4, border: 1, borderColor: 'divider', bgcolor: 'background.subtle', mb: 1.5 }}>
        <Typography variant="caption" color="text.secondary">Pool code</Typography>
        <Typography sx={{ fontFamily: 'inherit', fontSize: 34, fontWeight: 800, letterSpacing: '0.12em' }}>{pool.code}</Typography>
      </Box>
      <Button fullWidth variant="contained" startIcon={<ContentCopyRounded />} onClick={() => onCopy?.(link)}>Copy invite link</Button>
    </Sheet>
  );
}

// ---- Card rules (organizer) ------------------------------------------------------------------

function Stepper({ label, hint, value, min, max, onChange }: { label: string; hint?: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <Row end={
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <IconButton aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)} sx={{ width: 44, height: 44 }}><RemoveRounded /></IconButton>
        <Typography sx={{ minWidth: 24, textAlign: 'center', fontWeight: 800, fontSize: 18 }} aria-live="polite">{value}</Typography>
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
      top={<AppHeader title={p.creating ? 'New pool' : 'Card rules'} subtitle={p.creating ? 'You’ll be its organizer' : p.poolName} onBack={p.onBack} />}
      bottom={<ActionBar><Button fullWidth variant="contained" disabled={!valid} onClick={() => p.onSave?.(r, name.trim())}>{p.creating ? 'Create pool' : 'Save rules'}</Button></ActionBar>}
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
        <ChipToggle on={r.lock.kind === 'manual'} onClick={() => set('lock', { kind: 'manual' })}>Organizer locks it</ChipToggle>
        {LOCK_TIMES.map((t) => <ChipToggle key={t} on={lockAt === t} onClick={() => set('lock', { kind: 'time', at: t })}>{fmtTime(t)} ET</ChipToggle>)}
        <ChipToggle on={r.lock.kind === 'firstGame'} onClick={() => set('lock', { kind: 'firstGame' })}>First game on the card</ChipToggle>
      </Stack>
      <Note>By default an organizer locks the card by hand. With a time, games that start before it can’t go on the card. Games already started never can.</Note>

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
            <Typography variant="caption" color="text.secondary">{pl.members.length} friends · {roleOf(pl, me) === 'organizer' ? 'Organizer' : 'Member'}</Typography>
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
              <Typography variant="caption" color="text.secondary">{p.pool.members.length} friends</Typography>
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

/** First screen, on navy like Courtview's header. Sign-in is a stand-in until Clerk is hooked up. */
export function WelcomeScreen({ onContinue, onJoin }: { onContinue?: () => void; onJoin?: () => void }) {
  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', bgcolor: 'navy.main', color: '#fff', px: 3, pt: 8, pb: 4 }}>
      <Box sx={{ flex: 1 }}>
        <Wordmark size={44} light />
        <Typography sx={{ mt: 5, fontSize: 34, fontWeight: 700, lineHeight: 1.1, color: '#fff' }}>One card.<br />Everyone’s leg.</Typography>
        <Typography sx={{ mt: 1.5, fontSize: 17, color: 'rgba(255,255,255,0.8)' }}>Each friend adds a pick from FanDuel’s board. The organizer locks the card, and everyone’s picks are logged and graded.</Typography>
      </Box>
      <Stack spacing={1}>
        <Button fullWidth variant="contained" onClick={onContinue} sx={{ minHeight: 50 }}>Continue with phone or email</Button>
        <Button fullWidth variant="outlined" onClick={onJoin} sx={{ minHeight: 50 }}>I have a pool code</Button>
        <Typography sx={{ textAlign: 'center', pt: 1, fontSize: 12.5, color: 'rgba(255,255,255,0.7)' }}>Prototype: sign-in is not connected yet. 21+ only. Prop Pool doesn’t take bets or hold money; it logs picks.</Typography>
      </Stack>
    </Box>
  );
}

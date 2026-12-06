/**
 * The bet pieces, in Courtview's style: the FanDuel price button (blue outline), the CLOSED tag,
 * people with a sport badge (Courtview's player avatar with its team badge), a leg row, your
 * open slot, and the card's summary panel.
 */
import type { ReactNode } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckRounded from '@mui/icons-material/CheckRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import SportsFootballRounded from '@mui/icons-material/SportsFootballRounded';
import SportsBasketballRounded from '@mui/icons-material/SportsBasketballRounded';
import SportsHockeyRounded from '@mui/icons-material/SportsHockeyRounded';
import SportsSoccerRounded from '@mui/icons-material/SportsSoccerRounded';
import SportsBaseballRounded from '@mui/icons-material/SportsBaseballRounded';
import type { Card, CardStatus, Leg, LegResult, Person, Pool, Sport } from '../domain/types';
import { fmtPrice, parlayAmerican } from '../domain/odds';
import { fmtTime } from '../domain/format';
import { TOKENS } from '../theme/theme';

const NUM = { fontVariantNumeric: 'tabular-nums' } as const;
/** A price as FanDuel sets it: proportional figures, tight tracking (tabular figures pad the 1s apart). */
const PRICE = { fontVariantNumeric: 'proportional-nums', letterSpacing: '-0.01em' } as const;

// ---- Small pieces --------------------------------------------------------------------------

const SPORT_ICON: Record<Sport, typeof SportsFootballRounded> = {
  NFL: SportsFootballRounded, NCAAF: SportsFootballRounded, NBA: SportsBasketballRounded, NCAAB: SportsBasketballRounded,
  NHL: SportsHockeyRounded, EPL: SportsSoccerRounded, MLB: SportsBaseballRounded,
};
export const sportShort = (s: Sport) => (s === 'NCAAB' ? 'CBB' : s === 'NCAAF' ? 'CFB' : s);

/** Courtview's small uppercase tag (its CLOSED / FADE tags), here for a sport. */
export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'win' | 'loss' | 'pending' | 'brand' }) {
  const c = {
    neutral: [TOKENS.panel, TOKENS.textTertiary], win: [TOKENS.winTint, TOKENS.win], loss: [TOKENS.lossTint, TOKENS.loss],
    pending: [TOKENS.pendingTint, TOKENS.pending], brand: [TOKENS.primaryTint, TOKENS.primary],
  }[tone];
  return (
    <Box component="span" sx={{ display: 'inline-block', px: 0.5, borderRadius: 0.5, bgcolor: c[0], color: c[1], fontSize: 10, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: '16px', verticalAlign: 'middle' }}>
      {children}
    </Box>
  );
}

export function SportTag({ sport }: { sport: Sport }) {
  return <Tag>{sportShort(sport)}</Tag>;
}

/** A price as text: semibold, tabular. */
export function Price({ value, size = 16, color = 'text.primary', struck = false }: { value: number; size?: number; color?: string; struck?: boolean }) {
  return (
    <Typography component="span" sx={{ ...NUM, fontWeight: 600, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap', textDecoration: struck ? 'line-through' : 'none' }}>
      {fmtPrice(value)}
    </Typography>
  );
}

/** Courtview's closed line: a grey CLOSED tag over the last price, struck through. No button. */
export function ClosedPrice({ value }: { value: number }) {
  return (
    <Stack sx={{ alignItems: 'center', minWidth: 56, gap: 0.25 }} aria-label={`Closed, last price ${fmtPrice(value)}`}>
      <Tag>Closed</Tag>
      <Typography sx={{ ...PRICE, fontSize: 12, color: 'text.disabled', textDecoration: 'line-through' }}>{fmtPrice(value)}</Typography>
    </Stack>
  );
}

/**
 * FanDuel's price box: white, blue outline, the line (if any) over a bold blue price.
 * `selected`: pale blue fill. `blocked`: the pool's rules say no (faded, still tappable so
 * the sheet can say why). `closed`: see ClosedPrice. `moved`: FanDuel's red border + ▼ when a
 * price just got worse.
 */
export function PriceButton({ label, price, onClick, selected = false, blocked = false, closed = false, fullWidth = false, moved = false, minWidth = 58 }: {
  label?: string; price: number; onClick?: () => void; selected?: boolean; blocked?: boolean; closed?: boolean; fullWidth?: boolean; moved?: boolean; minWidth?: number;
}) {
  if (closed) {
    return (
      <Stack sx={{ minHeight: 44, minWidth, flex: fullWidth ? 1 : undefined, alignItems: 'center', justifyContent: 'center', px: 0.75, borderRadius: '5px', bgcolor: 'background.subtle' }}>
        {label && <Typography sx={{ fontSize: 12, color: 'text.disabled' }} noWrap>{label}</Typography>}
        <ClosedPrice value={price} />
      </Stack>
    );
  }
  return (
    <ButtonBase
      onClick={onClick}
      aria-pressed={selected}
      aria-label={`${label ?? ''} ${fmtPrice(price)}${blocked ? ', not allowed on this card' : ''}`.trim()}
      sx={{
        position: 'relative', minHeight: 44, minWidth, flex: fullWidth ? 1 : undefined, px: 0.75, py: 0.25, borderRadius: '5px', flexDirection: 'column', gap: 0,
        border: selected ? 2 : 1, borderColor: moved ? 'loss.main' : blocked ? 'divider' : 'primary.dark', bgcolor: selected ? 'primary.light' : 'background.default',
        opacity: blocked ? 0.45 : 1,
      }}
    >
      {moved && <Box aria-hidden sx={{ position: 'absolute', top: 3, left: 5, width: 0, height: 0, borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderTop: (t) => `7px solid ${t.palette.loss.main}` }} />}
      {label && <Typography sx={{ fontSize: 12.5, color: 'text.primary', maxWidth: '100%', lineHeight: 1.1, ...PRICE }} noWrap>{label}</Typography>}
      <Typography sx={{ ...PRICE, fontSize: 14, fontWeight: 700, lineHeight: 1.15, color: blocked ? 'text.secondary' : 'primary.dark' }}>{fmtPrice(price)}</Typography>
    </ButtonBase>
  );
}

/** A person's initials, with an optional sport badge bottom-right (Courtview's team badge). */
export function PersonAvatar({ person, size = 36, sport }: { person: Person; size?: number; sport?: Sport }) {
  const initials = person.name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  const Icon = sport ? SPORT_ICON[sport] : null;
  return (
    <Box sx={{ position: 'relative', flexShrink: 0, width: size, height: size }}>
      <Avatar alt={person.name} src={person.photoUrl || undefined} sx={{ width: size, height: size, fontSize: size * 0.36, fontWeight: 600, bgcolor: TOKENS.panel, color: TOKENS.navySoft }}>{initials}</Avatar>
      {Icon && (
        <Box aria-hidden sx={{ position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, borderRadius: '50%', bgcolor: 'navy.main', color: '#fff', display: 'grid', placeItems: 'center', border: 2, borderColor: 'background.default' }}>
          <Icon sx={{ fontSize: 11 }} />
        </Box>
      )}
    </Box>
  );
}

export function AvatarStack({ people, size = 28, max = 5 }: { people: Person[]; size?: number; max?: number }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center' }} aria-label={people.map((p) => p.name).join(', ')}>
      {people.slice(0, max).map((p, i) => (
        <Box key={p.id} sx={{ ml: i ? -0.75 : 0, borderRadius: '50%', boxShadow: (t) => `0 0 0 2px ${t.palette.background.default}` }}><PersonAvatar person={p} size={size} /></Box>
      ))}
      {people.length > max && <Typography sx={{ ml: 0.75, fontSize: 12.5, fontWeight: 600, color: 'text.secondary' }}>+{people.length - max}</Typography>}
    </Stack>
  );
}

const STATUS: Record<CardStatus, { label: string; tone: 'win' | 'pending' | 'brand' | 'neutral' }> = {
  open: { label: 'Open', tone: 'win' },
  locked: { label: 'Picks closed', tone: 'pending' },
  published: { label: 'Locked', tone: 'brand' },
  settled: { label: 'Settled', tone: 'neutral' },
};

/** Courtview's tinted pill (its PILL tones): green, amber, blue, grey. */
export function StatusPill({ status, tone, children }: { status: CardStatus; tone?: 'win' | 'loss' | 'pending' | 'brand' | 'neutral'; children?: ReactNode }) {
  const k = tone ?? STATUS[status].tone;
  const c = { win: [TOKENS.winTint, TOKENS.win], loss: [TOKENS.lossTint, TOKENS.loss], pending: [TOKENS.pendingTint, TOKENS.pending], brand: [TOKENS.primaryTint, TOKENS.primary], neutral: [TOKENS.panel, TOKENS.textSecondary] }[k];
  return (
    <Box component="span" sx={{ display: 'inline-block', px: 1, py: 0.25, borderRadius: 1.5, bgcolor: c[0], color: c[1], fontSize: 13, fontWeight: 600 }}>
      {children ?? STATUS[status].label}
    </Box>
  );
}

/**
 * FanDuel's result mark: an outlined circle — green ✓ won, red ✗ lost, orange ! push/void —
 * or a small hollow grey dot while the leg is still to settle.
 */
export function ResultMark({ result, size = 26 }: { result: LegResult; size?: number }) {
  if (result === 'pending') {
    return <Box role="img" aria-label="Not settled" sx={{ width: size, height: size, display: 'grid', placeItems: 'center' }}><Box sx={{ width: 12, height: 12, borderRadius: '50%', border: 1.5, borderColor: 'text.disabled', bgcolor: 'background.default' }} /></Box>;
  }
  const [c, Icon, label] = result === 'won' ? [TOKENS.win, CheckRounded, 'Won'] : result === 'lost' ? [TOKENS.loss, CloseRounded, 'Lost'] : [TOKENS.pending, null, 'Push'];
  return (
    <Box role="img" aria-label={label} sx={{ width: size, height: size, borderRadius: '50%', border: 1.5, borderColor: c, color: c, bgcolor: 'background.default', display: 'grid', placeItems: 'center', fontSize: 15, fontWeight: 700, flexShrink: 0 }}>
      {Icon ? <Icon sx={{ fontSize: size * 0.62 }} /> : '!'}
    </Box>
  );
}

// ---- A leg on the card ----------------------------------------------------------------------

/**
 * One leg, as a Courtview pick row: avatar with sport badge · the bet in blue · who, market,
 * game and kickoff in grey · the note · FanDuel's price on the right (CLOSED if FanDuel took
 * the line down) · the result mark. `onRemove`: your own leg while the card is open.
 */
export function LegRow({ leg, person, closed = false, onRemove, isMe = false }: { leg: Leg; person: Person; closed?: boolean; onRemove?: () => void; isMe?: boolean }) {
  const p = leg.pick;
  const lost = leg.result === 'lost';
  return (
    <Stack direction="row" spacing={1.5} sx={{ px: 2, py: 1.25, alignItems: 'center', borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 }, opacity: leg.result === 'push' ? 0.6 : 1 }}>
      <PersonAvatar person={person} sport={p.sport} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 17, fontWeight: 600, lineHeight: 1.25, color: lost ? 'loss.main' : 'primary.main', textDecoration: lost ? 'line-through' : 'none' }}>{p.label}</Typography>
        <Typography sx={{ fontSize: 13.5, color: 'text.secondary', lineHeight: 1.35 }}>
          {isMe ? 'You' : person.name.split(' ')[0]} · {p.marketName} · {p.game} · {fmtTime(p.startsAt)}
        </Typography>
        {leg.note && <Typography sx={{ mt: 0.25, fontSize: 13, color: 'text.tertiary' }}>“{leg.note}”</Typography>}
        {onRemove && (
          <ButtonBase onClick={onRemove} sx={{ mt: 0.25, minHeight: 32, px: 0.5, ml: -0.5, borderRadius: 1, fontSize: 13, fontWeight: 600, color: 'loss.main' }}>Remove</ButtonBase>
        )}
      </Box>
      <Stack sx={{ alignItems: 'flex-end', gap: 0.5 }}>
        {closed ? <ClosedPrice value={p.price} /> : <Price value={p.price} color={lost ? 'text.disabled' : 'text.primary'} />}
        <ResultMark result={leg.result} />
      </Stack>
    </Stack>
  );
}

/** Your open slot, as Courtview's tinted "Build it for me" panel: a line of text and a blue button. */
export function OpenSlot({ onAdd, left = 1, sx }: { onAdd?: () => void; left?: number; sx?: object }) {
  return (
    <Box sx={{ mx: 1, p: 2, borderRadius: 4, border: 1, borderColor: 'divider', bgcolor: 'background.subtle', ...sx }}>
      <Typography sx={{ fontSize: 18, fontWeight: 600 }}>Your leg{left > 1 ? `s · ${left} left` : ''}</Typography>
      <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.25, mb: 1.5 }}>Pick any bet on FanDuel’s board today. It goes on the card for everyone.</Typography>
      <Button fullWidth variant="contained" onClick={onAdd} sx={{ minHeight: 48 }}>Find a bet</Button>
    </Box>
  );
}

/** "Waiting on Priya and Sam" with their avatars. */
export function WaitingOn({ people }: { people: Person[] }) {
  if (!people.length) return null;
  const names = people.map((p) => p.name.split(' ')[0]);
  const text = names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', px: 2, pt: 1.5 }}>
      <AvatarStack people={people} />
      <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>Waiting on {text}</Typography>
    </Stack>
  );
}

// ---- The card's summary ---------------------------------------------------------------------

/** Legs that count toward the price: pushes drop out. */
export const pricedLegs = (card: Card) => card.legs.filter((l) => l.result !== 'push');

/** True when two or more legs share a game (FanDuel prices those as one same-game bet). */
export const hasSameGame = (card: Card) => new Set(card.legs.map((l) => l.pick.gameId)).size < card.legs.length;

/** The card's multiplied price (pushes drop out). No money: Prop Pool logs picks, it doesn't hold stakes. */
export function cardNumbers(card: Card, _pool?: Pool) {
  const prices = pricedLegs(card).map((l) => l.pick.price);
  return { prices, price: parlayAmerican(prices) };
}

/** Courtview's wording, kept: same-game legs get priced together by FanDuel. */
export function SameGameNote() {
  return <Typography sx={{ px: 2, pt: 1.5, fontSize: 13, color: 'text.secondary' }}>Picks from the same game are priced by FanDuel as one bet, usually below the multiplied price shown here.</Typography>;
}

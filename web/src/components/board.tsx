/**
 * FanDuel's league page, for the whole board: featured players, the SPREAD / MONEY / TOTAL
 * columns, a game with its six price boxes, and a player-prop row.
 */
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import type { Game, Market, Selection, Sport } from '../domain/types';
import { fmtTime } from '../domain/format';
import { Caps } from './chrome';
import { PriceButton, sportShort } from './bets';
import { TeamMark } from './markets';
import { PlayerAvatar } from './players';

/** "BUF Bills"; a college team whose name already is its abbreviation just "Duke", not "DUKE Duke". */
const teamLabel = (t: { abbr: string; name: string }) => (t.name.toUpperCase().replace(/[^A-Z]/g, '').startsWith(t.abbr.replace(/[^A-Z]/g, '')) ? t.name : `${t.abbr} ${t.name}`);

export type PickFn = (game: Game, market: Market, selection: Selection) => void;
export type BlockedFn = (game: Game, market: Market, selection: Selection) => boolean;

const BOX = 62;

/** SPREAD · MONEY · TOTAL over the price columns. */
export function ColumnHeads() {
  return (
    <Stack direction="row" spacing={0.75} sx={{ px: 2, pt: 1, pb: 1.25, justifyContent: 'flex-end', borderBottom: 1, borderColor: 'divider' }}>
      {['Spread', 'Money', 'Total'].map((h) => <Caps key={h} sx={{ width: BOX, textAlign: 'center', fontSize: 11 }}>{h}</Caps>)}
    </Stack>
  );
}

function sideOf(market: Market | undefined, suffix: string) {
  return market?.selections.find((s) => s.id.endsWith(suffix));
}

/** One price box, or an empty slot when the market isn't offered (soccer has no spread here). */
function Slot({ game, market, sel, label, onPick, isBlocked }: { game: Game; market?: Market; sel?: Selection; label?: string; onPick?: PickFn; isBlocked?: BlockedFn }) {
  if (!market || !sel) return <Box sx={{ width: BOX, minHeight: 44, borderRadius: '5px', bgcolor: 'background.subtle', display: 'grid', placeItems: 'center', color: 'text.disabled' }}>—</Box>;
  return (
    <Box sx={{ width: BOX }}>
      <PriceButton label={label} price={sel.price} closed={sel.closed} blocked={isBlocked?.(game, market, sel)} onClick={() => onPick?.(game, market, sel)} fullWidth minWidth={BOX} />
    </Box>
  );
}

/** A game as on FanDuel: the blue "BUF Bills @ KC Chiefs ›" link, kickoff, then a row per team. */
export function GameLines({ game, onOpen, onPick, isBlocked, started = false }: { game: Game; onOpen?: () => void; onPick?: PickFn; isBlocked?: BlockedFn; started?: boolean }) {
  const spread = game.markets.find((m) => m.type === 'spread');
  const ml = game.markets.find((m) => m.type === 'moneyline');
  const total = game.markets.find((m) => m.type === 'total');
  const lineOf = (s?: Selection) => (s ? s.short.split(' ').pop() : undefined);
  const totalLabel = (s?: Selection) => (s ? `${s.short.startsWith('o') ? 'O' : 'U'} ${s.short.slice(1)}` : undefined);
  const team = (side: 'a' | 'h') => {
    const t = side === 'a' ? game.away : game.home;
    const sp = sideOf(spread, `-sp-${side}`);
    const m = sideOf(ml, `-ml-${side}`);
    const to = sideOf(total, side === 'a' ? '-tot-o' : '-tot-u');
    return (
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
        <Stack direction="row" spacing={1.25} sx={{ flex: 1, minWidth: 0, alignItems: 'center' }}>
          <TeamMark team={t} size={28} sport={game.sport} />
          <Typography noWrap sx={{ fontSize: 15 }}>{t.name}</Typography>
        </Stack>
        <Slot game={game} market={spread} sel={sp} label={lineOf(sp)} onPick={onPick} isBlocked={isBlocked} />
        <Slot game={game} market={ml} sel={m} onPick={onPick} isBlocked={isBlocked} />
        <Slot game={game} market={total} sel={to} label={totalLabel(to)} onPick={onPick} isBlocked={isBlocked} />
      </Stack>
    );
  };
  return (
    <Box sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider', opacity: started ? 0.5 : 1 }}>
      <ButtonBase onClick={onOpen} sx={{ display: 'flex', justifyContent: 'flex-start', maxWidth: '100%', minHeight: 32, borderRadius: 1, color: 'primary.dark', gap: 0.25 }}>
        <Typography sx={{ fontSize: 15.5, color: 'inherit', minWidth: 0 }} noWrap>{teamLabel(game.away)} @ {teamLabel(game.home)}</Typography>
        <ChevronRightRounded sx={{ fontSize: 20 }} />
      </ButtonBase>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
        <Box component="span" sx={{ px: 0.75, borderRadius: 0.75, border: 1.5, borderColor: 'navy.main', bgcolor: 'navy.main', color: 'accent.main', fontSize: 11.5, fontWeight: 800, fontStyle: 'italic', lineHeight: '18px' }}>{sportShort(game.sport)}</Box>
        <Caps>{started ? 'Started' : `${fmtTime(game.startsAt).replace(' ', '')} ET`}</Caps>
        {!game.fanduelUrl && <Caps sx={{ color: 'text.disabled' }}>· No FanDuel link</Caps>}
      </Stack>
      <Stack spacing={0.75}>
        {team('a')}
        {team('h')}
      </Stack>
    </Box>
  );
}

/** FanDuel's "Featured Players" row: round photos (initials here) with a sport badge. */
export function FeaturedPlayers({ players, onPick }: { players: { name: string; sport: Sport; teams?: string[] }[]; onPick?: (name: string) => void }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ px: 2, pb: 2, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
      {players.map((pl) => {
        return (
          <ButtonBase key={pl.name} onClick={() => onPick?.(pl.name)} sx={{ flexDirection: 'column', width: 84, flexShrink: 0, borderRadius: 2 }}>
            <Box sx={{ p: '3px', borderRadius: '50%', border: 2, borderColor: 'primary.main' }}><PlayerAvatar name={pl.name} sport={pl.sport} size={64} teams={pl.teams} /></Box>
            <Typography sx={{ mt: 0.75, fontSize: 14.5, lineHeight: 1.2, textAlign: 'center' }}>{pl.name}</Typography>
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

/** Every player with props on the board, earliest game first. */
export function featuredPlayers(games: Game[], max = 10): { name: string; sport: Sport; teams: string[] }[] {
  const out = new Map<string, { sport: Sport; teams: string[] }>();
  for (const g of [...games].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    for (const m of g.markets) if (m.type === 'player_prop' && m.player && !out.has(m.player)) out.set(m.player, { sport: g.sport, teams: [g.away.abbr, g.home.abbr] });
  }
  return [...out.entries()].slice(0, max).map(([name, v]) => ({ name, ...v }));
}

/** A player prop on the board: the player, the market and game, Over / Under boxes. */
export function PropLines({ game, market, onPick, isBlocked }: { game: Game; market: Market; onPick?: PickFn; isBlocked?: BlockedFn }) {
  const two = market.selections.length === 2;
  return (
    <Stack direction="row" spacing={1.25} sx={{ px: 2, py: 1.25, alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
      <PlayerAvatar name={market.player ?? market.name} sport={game.sport} size={34} teams={[game.away.abbr, game.home.abbr]} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 14.5, fontWeight: 600, lineHeight: 1.25 }}>{market.player ?? market.name}</Typography>
        <Caps sx={{ display: 'block' }}>{market.name} · {game.away.abbr} @ {game.home.abbr}</Caps>
      </Box>
      {two
        ? market.selections.map((s) => (
            <Box key={s.id} sx={{ width: 60 }}>
              <PriceButton label={`${s.short.split(' ').pop()?.startsWith('o') ? 'O' : 'U'} ${s.short.split(' ').pop()?.slice(1)}`} price={s.price} closed={s.closed} blocked={isBlocked?.(game, market, s)} onClick={() => onPick?.(game, market, s)} fullWidth minWidth={60} />
            </Box>
          ))
        : null}
    </Stack>
  );
}

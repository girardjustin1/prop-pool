/**
 * Browsing FanDuel's board, in Courtview's style: the search field, a game row (Courtview's
 * Games list), a market's selections, and a search hit (Courtview's pick row with its FanDuel
 * button on the right).
 */
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import InputBase from '@mui/material/InputBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SearchRounded from '@mui/icons-material/SearchRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { useState } from 'react';
import type { Game, Market, Selection, Sport, Team } from '../domain/types';
import nflTeams from '../data/teams-nfl.json';
import nhlTeams from '../data/teams-nhl.json';
import nbaTeams from '../data/teams-nba.json';
import ncaaTeams from '../data/teams-ncaa.json';
import eplTeams from '../data/teams-epl.json';
import type { Hit } from '../domain/search';
import { fmtKickoff, fmtTime } from '../domain/format';
import { PriceButton, sportShort } from './bets';
import { TOKENS } from '../theme/theme';

/** Untitled UI's input, as Courtview draws it: white, grey border, 44 pt tall. */
export function SearchField({ value, onChange, placeholder = 'Search teams, players, markets', autoFocus = false }: { value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mx: 2, my: 1.25, px: 1.5, minHeight: 46, borderRadius: 2, border: 1, borderColor: TOKENS.border, bgcolor: 'background.default', boxShadow: '0 1px 2px rgba(10,13,18,0.05)' }}>
      <SearchRounded sx={{ color: 'text.disabled', fontSize: 22 }} />
      <InputBase
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        inputProps={{ 'aria-label': placeholder, enterKeyHint: 'search' }}
        sx={{ flex: 1, fontSize: 16 /* 16+ stops iOS zooming in */ }}
      />
      {value && (
        <ButtonBase aria-label="Clear search" onClick={() => onChange('')} sx={{ width: 44, height: 44, borderRadius: '50%', mr: -1 }}><CloseRounded sx={{ fontSize: 20, color: 'text.secondary' }} /></ButtonBase>
      )}
    </Stack>
  );
}

/**
 * Where logos come from: public/teams/ on this machine; Supabase Storage on the deployed site, where
 * scripts/upload-assets.mjs puts them (they aren't kept in git).
 */
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const LOGOS = import.meta.env.PROD && SUPABASE_URL ? `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/assets/teams` : '/teams';

/** Team colours and logos, by `${sport}:${abbr}` (src/data/teams-*.json). */
const TEAMS: Record<string, { color: string; logo: string }> = Object.fromEntries(
  ([['NFL', nflTeams], ['NHL', nhlTeams], ['NBA', nbaTeams], ['EPL', eplTeams]] as const).flatMap(([sport, data]) =>
    data.teams.map((t) => [`${sport}:${t.abbr}`, { color: t.color, logo: `${LOGOS}/${sport.toLowerCase()}/${t.abbr}.png` }]),
  ),
);
// College: one list for both sports; logo files are named by ESPN id (abbreviations can hold & and -).
for (const sport of ['NCAAB', 'NCAAF']) for (const t of ncaaTeams.teams) TEAMS[`${sport}:${t.abbr}`] = { color: t.color, logo: `${LOGOS}/ncaa/${t.espnId}.png` };

/**
 * A team mark. With a logo on file (NFL, NHL, NBA): the logo on a white circle, as FanDuel shows it.
 * Otherwise, or if the file is missing (it isn't kept in git): the abbreviation on the team's colour (navy if unknown).
 */
export function TeamMark({ team, size = 30, sport }: { team: Team; size?: number; sport?: Sport }) {
  const known = sport ? TEAMS[`${sport}:${team.abbr}`] : undefined;
  const [missing, setMissing] = useState(false);
  if (known && !missing) {
    return (
      <Box aria-hidden sx={{ width: size, height: size, borderRadius: '50%', bgcolor: '#fff', border: 1, borderColor: 'divider', display: 'grid', placeItems: 'center', flexShrink: 0, overflow: 'hidden' }}>
        <Box component="img" src={known.logo} alt="" onError={() => setMissing(true)} sx={{ width: '78%', height: '78%', objectFit: 'contain' }} />
      </Box>
    );
  }
  return (
    <Box aria-hidden sx={{ width: size, height: size, borderRadius: '50%', bgcolor: known?.color ?? 'navy.light', color: '#fff', display: 'grid', placeItems: 'center', fontSize: team.abbr.length > 4 ? 7.5 : team.abbr.length > 3 ? 8.5 : 10.5, fontWeight: 700, flexShrink: 0, letterSpacing: '0.02em' }}>
      {team.abbr}
    </Box>
  );
}

/** A game in Courtview's Games list: both teams, kickoff on the right, how many bets are on FanDuel. */
export function GameRow({ game, onOpen, started = false }: { game: Game; onOpen?: () => void; started?: boolean }) {
  const bets = game.markets.reduce((n, m) => n + m.selections.length, 0);
  const closed = game.markets.reduce((n, m) => n + m.selections.filter((s) => s.closed).length, 0);
  const team = (t: Team) => (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
      <TeamMark team={t} sport={game.sport} />
      <Typography noWrap sx={{ fontSize: 17, fontWeight: 600 }}>{t.name}</Typography>
    </Stack>
  );
  return (
    <ButtonBase onClick={onOpen} sx={{ display: 'flex', width: '100%', px: 2, py: 1.5, gap: 1, textAlign: 'left', borderBottom: 1, borderColor: 'divider', alignItems: 'center', opacity: started ? 0.55 : 1 }}>
      <Stack spacing={1} sx={{ flex: 1, minWidth: 0 }}>
        {team(game.away)}
        {team(game.home)}
      </Stack>
      <Box sx={{ textAlign: 'right', flexShrink: 0, maxWidth: 150 }}>
        <Typography sx={{ fontSize: 15, color: 'text.primary' }}>{started ? 'Started' : `${fmtTime(game.startsAt)} ET`}</Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary', lineHeight: 1.35 }}>
          {sportShort(game.sport)} · {bets} on FanDuel{closed ? `, ${closed} closed` : ''}
        </Typography>
        {!game.fanduelUrl && <Typography sx={{ fontSize: 12, color: 'text.tertiary' }}>No FanDuel link</Typography>}
      </Box>
      <ChevronRightRounded sx={{ color: 'text.secondary' }} />
    </ButtonBase>
  );
}

/**
 * One market as a block of FanDuel buttons. Two-way markets sit side by side (label over
 * price); longer lists (anytime scorers, 3-way results) are rows with the button on the right.
 */
export function MarketBlock({ market, onPick, isBlocked, selectedId }: {
  market: Market;
  onPick?: (s: Selection) => void;
  isBlocked?: (s: Selection) => boolean;
  selectedId?: string;
}) {
  const sideBySide = market.selections.length === 2;
  return (
    <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 1 }}>{market.player ? `${market.player} · ${market.name}` : market.name}</Typography>
      {sideBySide ? (
        <Stack direction="row" spacing={1}>
          {market.selections.map((s) => (
            <PriceButton key={s.id} label={market.player ? s.label.replace(`${market.player} `, '') : s.short} price={s.price} closed={s.closed} blocked={isBlocked?.(s)} selected={selectedId === s.id} onClick={() => onPick?.(s)} fullWidth />
          ))}
        </Stack>
      ) : (
        <Stack spacing={0.75}>
          {market.selections.map((s) => (
            <Stack key={s.id} direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
              <Typography sx={{ flex: 1, fontSize: 15 }}>{market.player ? s.label.replace(`${market.player} `, '') : s.label}</Typography>
              <PriceButton price={s.price} closed={s.closed} blocked={isBlocked?.(s)} selected={selectedId === s.id} onClick={() => onPick?.(s)} />
            </Stack>
          ))}
        </Stack>
      )}
    </Box>
  );
}

/** A search hit, as a Courtview pick row: the bet in blue, market · game · kickoff in grey, the FanDuel button. */
export function HitRow({ hit, onPick, blocked = false }: { hit: Hit; onPick?: () => void; blocked?: boolean }) {
  const { game, market, selection } = hit;
  return (
    <Stack direction="row" spacing={1.5} sx={{ px: 2, py: 1.25, alignItems: 'center', borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 17, fontWeight: 600, lineHeight: 1.25, color: selection.closed ? 'text.secondary' : 'primary.main' }}>{selection.label}</Typography>
        <Typography noWrap sx={{ fontSize: 13.5, color: 'text.secondary' }}>
          {sportShort(game.sport)} · {market.name} · {game.away.abbr} @ {game.home.abbr} · {fmtKickoff(game.startsAt)}
        </Typography>
      </Box>
      <PriceButton price={selection.price} closed={selection.closed} blocked={blocked} onClick={onPick} />
    </Stack>
  );
}

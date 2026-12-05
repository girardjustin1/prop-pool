/**
 * What FanDuel's search sheet shows. Suggestions as you type (grouped: Players, Teams,
 * Markets; Recent and Popular when empty). Then results: for one player, their prop page
 * (each stat's line with Over / Under side by side, the alt ladder as chips, anytime markets);
 * for a team, its game lines grid; otherwise results by sport, game and market. The best match
 * for what was typed ("30+", "over", a line) is highlighted and scrolled into view.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SearchRounded from '@mui/icons-material/SearchRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import TrendingUpRounded from '@mui/icons-material/TrendingUpRounded';
import type { Game, Market, Selection, Sport } from '../domain/types';
import type { Hit, ParsedQuery, Suggestion } from '../domain/searchIndex';
import { fold, statOf } from '../domain/searchIndex';
import { fmtKickoff } from '../domain/format';
import { Caps, Note, UnderlineTabs } from './chrome';
import { PersonAvatar, PriceButton, sportShort } from './bets';
import { ColumnHeads, GameLines } from './board';
import { TeamMark } from './markets';

export type IsBlocked = (h: Hit) => boolean;
export type OnPick = (h: Hit) => void;

const SPORT_FAMILY: Record<Sport, string> = { NFL: 'Football', NCAAF: 'Football', NBA: 'Basketball', NCAAB: 'Basketball', NHL: 'Hockey', MLB: 'Baseball', EPL: 'Soccer' };
const person = (name: string) => ({ id: name, name, handle: '', color: '' });
const gameLine = (g: Game) => `${sportShort(g.sport)} · ${g.away.abbr} @ ${g.home.abbr} · ${fmtKickoff(g.startsAt)} ET`;

/** The typed part in bold, as FanDuel shows suggestions. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const i = q ? fold(text).indexOf(fold(q)) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<b>{text.slice(i, i + q.length)}</b>{text.slice(i + q.length)}</>;
}

/** A price button that scrolls itself into view when it is the highlighted match. */
function FocusButton({ focus, children }: { focus: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focus) ref.current?.scrollIntoView({ block: 'center' }); }, [focus]);
  return <Box ref={ref} sx={{ display: 'contents' }}>{children}</Box>;
}

// ---- Suggestions ---------------------------------------------------------------------------

function Row({ icon, label, sub, query, onClick, aria, onRemove }: { icon: ReactNode; label: string; sub?: string; query: string; onClick: () => void; aria?: string; onRemove?: () => void }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', pr: onRemove ? 1 : 0 }}>
      <ButtonBase onClick={onClick} aria-label={aria ?? label} sx={{ display: 'flex', flex: 1, minWidth: 0, justifyContent: 'flex-start', gap: 1.75, px: 2.5, py: 0.75, minHeight: 56, textAlign: 'left' }}>
        {icon}
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 17 }}><Highlight text={label} query={query} /></Typography>
          {sub && <Caps sx={{ display: 'block', fontSize: 11.5 }}>{sub}</Caps>}
        </Box>
      </ButtonBase>
      {onRemove && <ButtonBase aria-label={`Remove ${label}`} onClick={onRemove} sx={{ width: 44, height: 44, borderRadius: '50%', color: 'text.secondary' }}><CloseRounded sx={{ fontSize: 20 }} /></ButtonBase>}
    </Stack>
  );
}

const GroupHead = ({ children }: { children: ReactNode }) => <Caps sx={{ display: 'block', px: 2.5, pt: 2, pb: 0.5, fontWeight: 700 }}>{children}</Caps>;

export function SuggestionList({ games, query, groups, recent, popular, onChoose, onRemoveRecent }: {
  games: Game[];
  query: string;
  groups: { players: Suggestion[]; teams: Suggestion[]; markets: Suggestion[] };
  recent: string[];
  popular: { name: string; sport: Sport }[];
  onChoose: (q: string) => void;
  onRemoveRecent?: (q: string) => void;
}) {
  const gameOf = (id?: string) => games.find((g) => g.id === id);
  if (!query.trim()) {
    return (
      <>
        {recent.length > 0 && <GroupHead>Recent</GroupHead>}
        {recent.map((r) => <Row key={r} icon={<HistoryRounded sx={{ color: 'text.secondary' }} />} label={r} query="" onClick={() => onChoose(r)} onRemove={() => onRemoveRecent?.(r)} />)}
        <GroupHead>Popular</GroupHead>
        {popular.map((pl) => <Row key={pl.name} icon={<PersonAvatar person={person(pl.name)} sport={pl.sport} size={40} />} label={pl.name} query="" onClick={() => onChoose(pl.name)} sub={(() => { const g = games.find((x) => x.markets.some((m) => m.player === pl.name)); return g ? gameLine(g) : undefined; })()} />)}
        {popular.length > 0 && <Row icon={<TrendingUpRounded sx={{ color: 'text.secondary' }} />} label="Anytime touchdown" query="" onClick={() => onChoose('anytime td')} sub="Every game today" />}
      </>
    );
  }
  const any = groups.players.length + groups.teams.length + groups.markets.length;
  return (
    <>
      <Row icon={<SearchRounded sx={{ color: 'text.secondary' }} />} label={`Search “${query.trim()}”`} aria={`Search for ${query.trim()}`} query="" onClick={() => onChoose(query)} />
      {groups.players.length > 0 && <GroupHead>Players</GroupHead>}
      {groups.players.map((s) => { const g = gameOf(s.gameId); return <Row key={s.label} icon={<PersonAvatar person={person(s.label)} sport={s.sport} size={40} />} label={s.label} sub={g ? gameLine(g) : undefined} query={query} onClick={() => onChoose(s.query)} />; })}
      {groups.teams.length > 0 && <GroupHead>Teams</GroupHead>}
      {groups.teams.map((s) => { const g = gameOf(s.gameId); return <Row key={s.label} icon={s.team ? <TeamMark team={s.team} size={40} /> : null} label={s.label} sub={g ? gameLine(g) : undefined} query={query} onClick={() => onChoose(s.query)} />; })}
      {groups.markets.length > 0 && <GroupHead>Markets</GroupHead>}
      {groups.markets.map((s) => { const g = gameOf(s.gameId); return <Row key={s.label} icon={s.kind === 'market' && s.gameId ? <PersonAvatar person={person(s.label.split(' · ')[0])} sport={s.sport} size={40} /> : <SearchRounded sx={{ color: 'text.secondary' }} />} label={s.label} sub={g ? gameLine(g) : s.count ? `${s.count} game${s.count === 1 ? '' : 's'} today` : undefined} query={query.split(' ').pop() ?? query} onClick={() => onChoose(s.query)} />; })}
      {!any && <Note>Nothing starts with “{query.trim()}”. Press search to look everywhere, typos included.</Note>}
    </>
  );
}

// ---- A player's prop page ------------------------------------------------------------------

/** FanDuel's player page: each stat's line with Over / Under, its alt ladder as chips, then anytime markets. */
export function PlayerResults({ name, games, parsed, focusId, isBlocked, onPick }: { name: string; games: Game[]; parsed: ParsedQuery; focusId?: string; isBlocked: IsBlocked; onPick: OnPick }) {
  const game = games.find((g) => g.markets.some((m) => m.player === name || m.selections.some((s) => s.player === name)));
  if (!game) return null;
  const mine = game.markets.filter((m) => m.player === name || m.selections.some((s) => s.player === name));
  const statKey = (m: Market) => fold(m.stat ?? m.name);
  const mains = mine.filter((m) => !m.alt && m.selections.length === 2 && m.selections.every((s) => s.side === 'over' || s.side === 'under'));
  const ladders = mine.filter((m) => m.alt);
  const yesMarkets = mine.filter((m) => m.selections.some((s) => s.player === name && s.side === 'yes'));
  // The stat that was asked for comes first; the rest keep FanDuel's order.
  const asked = (m: Market) => !!parsed.stat && (statOf(m) === parsed.stat || (parsed.stat === 'yards' && !!statOf(m)?.endsWith('yards')));
  const stats = [...new Set([...mains, ...ladders].sort((a, b) => Number(asked(b)) - Number(asked(a))).map(statKey))];
  const btn = (m: Market, s: Selection, label: string, minWidth = 72, fullWidth = false) => {
    const h = { game, market: m, selection: s };
    return (
      <FocusButton key={s.id} focus={s.id === focusId}>
        <PriceButton label={label} price={s.price} closed={s.closed} blocked={isBlocked(h)} selected={s.id === focusId} onClick={() => onPick(h)} minWidth={minWidth} fullWidth={fullWidth} />
      </FocusButton>
    );
  };
  return (
    <Box>
      <Stack direction="row" spacing={1.5} sx={{ px: 2, py: 2, alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
        <PersonAvatar person={person(name)} sport={game.sport} size={56} />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>{name}</Typography>
          <Caps>{gameLine(game)}</Caps>
        </Box>
      </Stack>
      {stats.map((k) => {
        const main = mains.find((m) => statKey(m) === k);
        const alt = ladders.find((m) => statKey(m) === k);
        const label = (main ?? alt)!.stat ?? (main ?? alt)!.name;
        return (
          <Box key={k} sx={{ px: 2, py: 1.75, borderBottom: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontSize: 17, fontWeight: 700, mb: 1 }}>{label}</Typography>
            {main && (
              <Stack direction="row" spacing={1}>
                {main.selections.map((s) => btn(main, s, `${s.side === 'over' ? 'Over' : 'Under'} ${s.line}`, 64, true))}
              </Stack>
            )}
            {alt && (
              <>
                <Caps sx={{ display: 'block', mt: main ? 1.5 : 0, mb: 0.75 }}>Alt {label.toLowerCase()} · to record N+</Caps>
                <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
                  {alt.selections.map((s) => btn(alt, s, `${(s.line ?? 0) + 0.5}+`))}
                </Stack>
              </>
            )}
          </Box>
        );
      })}
      {yesMarkets.map((m) => {
        const s = m.selections.find((x) => x.player === name)!;
        return (
          <Stack key={m.id} direction="row" sx={{ px: 2, py: 1.5, alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
            <Typography sx={{ flex: 1, fontSize: 17, fontWeight: 700 }}>{m.name}</Typography>
            {btn(m, s, 'Yes', 84)}
          </Stack>
        );
      })}
    </Box>
  );
}

// ---- A team's game -------------------------------------------------------------------------

export function TeamResults({ gameIds, games, hits, focusId, isBlocked, onPick }: { gameIds: string[]; games: Game[]; hits: Hit[]; focusId?: string; isBlocked: IsBlocked; onPick: OnPick }) {
  const best = focusId ? hits.find((h) => h.selection.id === focusId) : undefined;
  return (
    <>
      {best && (
        <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider', bgcolor: 'primary.light' }}>
          <Caps sx={{ display: 'block', mb: 0.75, fontWeight: 700 }}>Best match</Caps>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: 17, fontWeight: 700 }}>{best.selection.label}</Typography>
              <Caps>{best.market.name} · {gameLine(best.game)}</Caps>
            </Box>
            <PriceButton price={best.selection.price} closed={best.selection.closed} blocked={isBlocked(best)} selected onClick={() => onPick(best)} minWidth={78} />
          </Stack>
        </Box>
      )}
      {games.filter((g) => gameIds.includes(g.id)).map((g) => (
        <Box key={g.id}>
          <ColumnHeads />
          <GameLines game={g} onPick={(game, market, selection) => onPick({ game, market, selection })} isBlocked={(game, market, selection) => isBlocked({ game, market, selection })} />
        </Box>
      ))}
    </>
  );
}

// ---- Everything else: by sport, game, market -----------------------------------------------

export function GroupedResults({ hits, focusId, isBlocked, onPick, emptyText }: { hits: Hit[]; focusId?: string; isBlocked: IsBlocked; onPick: OnPick; emptyText: string }) {
  const [family, setFamily] = useState('');
  const families = [...new Set(hits.map((h) => SPORT_FAMILY[h.game.sport]))];
  const fam = families.includes(family) ? family : families[0] ?? '';
  const shown = hits.filter((h) => SPORT_FAMILY[h.game.sport] === fam);
  const byGame = new Map<string, { game: Game; markets: Map<string, Hit[]> }>();
  for (const h of shown) {
    const g = byGame.get(h.game.id) ?? { game: h.game, markets: new Map() };
    g.markets.set(h.market.name, [...(g.markets.get(h.market.name) ?? []), h]);
    byGame.set(h.game.id, g);
  }
  if (!hits.length) return <Note>{emptyText}</Note>;
  return (
    <>
      {families.length > 1 && <UnderlineTabs label="Sport" value={fam} onChange={setFamily} options={families.map((f) => ({ key: f, label: f }))} />}
      {[...byGame.values()].map(({ game, markets }) => (
        <Box key={game.id}>
          <Box sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontSize: 15, fontWeight: 700, color: 'primary.dark' }}>{sportShort(game.sport)}</Typography>
            <Typography sx={{ fontSize: 19, fontWeight: 700 }}>{game.away.name} @ {game.home.name}</Typography>
          </Box>
          {[...markets.entries()].map(([name, list]) => (
            <Box key={name}>
              <Box sx={{ px: 2, py: 1.25, bgcolor: 'background.subtle', borderBottom: 1, borderColor: 'divider' }}>
                <Typography sx={{ fontSize: 16, fontWeight: 700 }}>{name}</Typography>
              </Box>
              {list.map((h) => (
                <Box key={h.selection.id} sx={{ px: 2, pt: 1.25, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    {h.selection.player
                      ? <PersonAvatar person={person(h.selection.player)} sport={game.sport} size={44} />
                      : <TeamMark team={h.selection.side === 'home' ? game.home : game.away} size={40} />}
                    <Typography sx={{ flex: 1, fontSize: 17 }}>{h.selection.label}</Typography>
                    <FocusButton focus={h.selection.id === focusId}>
                      <PriceButton price={h.selection.price} closed={h.selection.closed} blocked={isBlocked(h)} selected={h.selection.id === focusId} onClick={() => onPick(h)} minWidth={84} />
                    </FocusButton>
                  </Stack>
                  <Caps sx={{ display: 'block', mt: 1 }}>{fmtKickoff(game.startsAt)} ET</Caps>
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      ))}
    </>
  );
}

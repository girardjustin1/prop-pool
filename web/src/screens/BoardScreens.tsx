/**
 * Finding a pick, the FanDuel way. Board (tab 1) is FanDuel's league page for the whole day:
 * sport tabs with a search icon, featured players, Games / Player props chips, the SPREAD ·
 * MONEY · TOTAL grid. Search is FanDuel's full-height sheet: suggestions as you type, then
 * results by sport and game. A game opens its markets. Tapping a price opens the Add-a-pick
 * sheet, which says whether the group's rules allow it and what the card becomes.
 */
import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import InputBase from '@mui/material/InputBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SearchRounded from '@mui/icons-material/SearchRounded';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import BlockRounded from '@mui/icons-material/BlockRounded';
import type { Card, Game, Market, Person, Pool, Selection, Sport } from '../domain/types';
import { search, type Hit } from '../domain/search';
import { canAdd, pickOf, slotsLeft, type Check } from '../domain/rules';
import { fmtPrice, parlayAmerican } from '../domain/odds';
import { fmtKickoff, fmtTime } from '../domain/format';
import { AppHeader, Caps, Note, Pills, Screen, SectionTitle, Sheet, UnderlineTabs } from '../components/chrome';
import { PersonAvatar, PriceButton, sportShort } from '../components/bets';
import { ColumnHeads, FeaturedPlayers, GameLines, PropLines, featuredPlayers } from '../components/board';
import { MarketBlock, TeamMark } from '../components/markets';
import { Logo } from '../components/Logo';
import { HeaderRight, TabBottom, type TabChrome } from './shell';

export interface Picked {
  game: Game;
  market: Market;
  selection: Selection;
}

/** What the pickers need to know about the card. */
export interface CardContext {
  pool: Pool;
  card: Card;
  me: string;
  now: string;
}

export const checkFor = (c: CardContext, x: Picked): Check => canAdd(c.card, c.pool, c.me, pickOf(x.game, x.market, x.selection), c.now, !!x.selection.closed);

const SPORT_ORDER: Sport[] = ['NFL', 'NBA', 'NHL', 'NCAAB', 'NCAAF', 'MLB', 'EPL'];
const SPORT_FAMILY: Record<Sport, string> = { NFL: 'Football', NCAAF: 'Football', NBA: 'Basketball', NCAAB: 'Basketball', NHL: 'Hockey', MLB: 'Baseball', EPL: 'Soccer' };

/** One line on what your pick has to fit. */
export function rulesLine(c: CardContext): string {
  const r = c.pool.rules;
  const left = slotsLeft(c.card, c.pool, c.me);
  return [
    left ? `${left} pick${left === 1 ? '' : 's'} left for you` : c.card.status === 'open' ? 'Your picks are in' : 'Picks are closed',
    r.minPrice !== null || r.maxPrice !== null ? `${r.minPrice !== null ? fmtPrice(r.minPrice) : 'any'} to ${r.maxPrice !== null ? fmtPrice(r.maxPrice) : 'any'}` : null,
    r.oneLegPerGame ? 'one per game' : null,
  ].filter(Boolean).join(' · ');
}

// ---- Board ---------------------------------------------------------------------------------

type BoardView = 'games' | 'props' | 'scorers';

export interface BoardScreenProps extends CardContext, TabChrome {
  games: Game[];
  personOf: (id: string) => Person;
  sport?: Sport | 'ALL';
  onSport?: (s: Sport | 'ALL') => void;
  view?: BoardView;
  onOpenGame?: (g: Game) => void;
  onPick?: (x: Picked) => void;
  onSearch?: (query?: string) => void;
}

export function BoardScreen(p: BoardScreenProps) {
  const [sportLocal, setSportLocal] = useState<Sport | 'ALL'>(p.sport ?? 'ALL');
  const [view, setView] = useState<BoardView>(p.view ?? 'games');
  const sport = p.onSport ? p.sport ?? 'ALL' : sportLocal;
  const setSport = p.onSport ?? setSportLocal;
  const games = p.games.filter((g) => sport === 'ALL' || g.sport === sport);
  const upcoming = games.filter((g) => g.startsAt > p.now);
  const started = games.filter((g) => g.startsAt <= p.now);
  const present = SPORT_ORDER.filter((s) => p.games.some((g) => g.sport === s));
  const blocked = (game: Game, market: Market, selection: Selection) => !checkFor(p, { game, market, selection }).ok;
  const pick = (game: Game, market: Market, selection: Selection) => p.onPick?.({ game, market, selection });
  const props = upcoming.flatMap((g) => g.markets.filter((m) => m.type === 'player_prop' && m.selections.length === 2).map((m) => ({ g, m })));
  const scorers = upcoming.flatMap((g) => g.markets.filter((m) => m.type === 'player_prop' && m.selections.length !== 2).map((m) => ({ g, m })));
  return (
    <Screen
      top={<AppHeader title="Today’s board" right={<HeaderRight pool={p.pool} me={p.personOf(p.me)} chrome={p} />} below={
        <UnderlineTabs label="Sport" value={sport} onChange={setSport} onSearch={() => p.onSearch?.()} options={[{ key: 'ALL' as const, label: 'All' }, ...present.map((s) => ({ key: s, label: sportShort(s) }))]} />
      } />}
      bottom={<TabBottom tab="board" pool={p.pool} card={p.card} chrome={p} personOf={p.personOf} />}
    >
      <SectionTitle aside={rulesLine(p)}>Featured players</SectionTitle>
      <FeaturedPlayers players={featuredPlayers(games)} onPick={(name) => p.onSearch?.(name)} />
      <Box sx={{ height: 10, bgcolor: 'background.panel' }} />
      <Pills label="Markets" value={view} onChange={setView} options={[{ key: 'games', label: 'Games' }, { key: 'props', label: 'Player props' }, { key: 'scorers', label: 'TDs & goals' }]} />
      {view === 'games' && (
        <>
          <ColumnHeads />
          {upcoming.map((g) => <GameLines key={g.id} game={g} onOpen={() => p.onOpenGame?.(g)} onPick={pick} isBlocked={blocked} />)}
          {started.map((g) => <GameLines key={g.id} game={g} started onOpen={() => p.onOpenGame?.(g)} onPick={pick} isBlocked={blocked} />)}
        </>
      )}
      {view === 'props' && props.map(({ g, m }) => <PropLines key={m.id} game={g} market={m} onPick={pick} isBlocked={blocked} />)}
      {view === 'scorers' && scorers.map(({ g, m }) => (
        <Box key={m.id}>
          <Box sx={{ px: 2, py: 1, bgcolor: 'background.subtle', borderBottom: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontSize: 15, fontWeight: 700 }}>{m.name} · {g.away.abbr} @ {g.home.abbr}</Typography>
          </Box>
          {m.selections.map((s) => (
            <Stack key={s.id} direction="row" spacing={1.25} sx={{ px: 2, py: 1, alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
              <PersonAvatar person={{ id: s.id, name: s.player ?? s.label, handle: '', color: '' }} sport={g.sport} size={40} />
              <Typography sx={{ flex: 1, fontSize: 16.5 }}>{s.player ?? s.label}</Typography>
              <PriceButton price={s.price} closed={s.closed} blocked={blocked(g, m, s)} onClick={() => pick(g, m, s)} minWidth={78} />
            </Stack>
          ))}
        </Box>
      ))}
      <Note>Only bets on FanDuel are shown. Prices are sample until TheRundown is connected.</Note>
    </Screen>
  );
}

// ---- Search sheet --------------------------------------------------------------------------

/** Names people type: players, teams, markets. */
function suggestionsFor(games: Game[], q: string, max = 8): string[] {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const names = new Set<string>();
  for (const g of games) {
    for (const m of g.markets) {
      if (m.player) names.add(m.player);
      for (const s of m.selections) if (s.player) names.add(s.player);
    }
    names.add(`${g.away.abbr} ${g.away.name}`);
    names.add(`${g.home.abbr} ${g.home.name}`);
  }
  for (const g of games) for (const m of g.markets) names.add(m.name);
  const starts = (n: string) => n.toLowerCase().split(/\s+/).some((w) => w.startsWith(query)) || n.toLowerCase().startsWith(query);
  return [...names].filter(starts).sort((a, b) => Number(!a.toLowerCase().startsWith(query)) - Number(!b.toLowerCase().startsWith(query)) || a.localeCompare(b)).slice(0, max);
}

/** The suggestion with the typed part in bold, as FanDuel shows it. */
function Highlight({ text, query }: { text: string; query: string }) {
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0 || !query) return <>{text}</>;
  return <>{text.slice(0, i)}<b>{text.slice(i, i + query.length)}</b>{text.slice(i + query.length)}</>;
}

export interface SearchSheetProps extends CardContext {
  open: boolean;
  games: Game[];
  query?: string;
  /** Show results rather than suggestions (stories). */
  committed?: boolean;
  onClose?: () => void;
  onPick?: (x: Picked) => void;
}

/** FanDuel's search: a near-full sheet, "Search" and a blue Close, a round search field. */
export function SearchSheet(p: SearchSheetProps) {
  const [q, setQ] = useState(p.query ?? '');
  const [committed, setCommitted] = useState(p.committed ?? !!p.query);
  const [family, setFamily] = useState<string>('');
  const suggestions = useMemo(() => suggestionsFor(p.games, q), [p.games, q]);
  const hits = committed ? search(p.games, q, 'ALL', 120) : [];
  const families = [...new Set(hits.map((h) => SPORT_FAMILY[h.game.sport]))];
  const fam = families.includes(family) ? family : families[0] ?? '';
  const shown = hits.filter((h) => SPORT_FAMILY[h.game.sport] === fam);
  // Group: game → market → hits.
  const byGame = new Map<string, { game: Game; markets: Map<string, Hit[]> }>();
  for (const h of shown) {
    const g = byGame.get(h.game.id) ?? { game: h.game, markets: new Map() };
    g.markets.set(h.market.name, [...(g.markets.get(h.market.name) ?? []), h]);
    byGame.set(h.game.id, g);
  }
  return (
    <Sheet open={p.open} onClose={p.onClose} title="Search" full>
      <Stack direction="row" spacing={1.25} sx={{ px: 2, pb: 1.5, alignItems: 'center', borderBottom: committed ? 1 : 0, borderColor: 'divider' }}>
        <Box sx={{ width: 52, height: 52, borderRadius: '50%', bgcolor: 'background.panel', display: 'grid', placeItems: 'center', flexShrink: 0 }}><Logo size={28} /></Box>
        <Stack direction="row" spacing={1} sx={{ flex: 1, alignItems: 'center', minHeight: 52, px: 1.75, borderRadius: 99, bgcolor: 'background.panel' }}>
          <SearchRounded sx={{ color: 'text.primary' }} />
          <InputBase
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setCommitted(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) setCommitted(true); }}
            placeholder="Players, teams, markets"
            inputProps={{ 'aria-label': 'Search players, teams, markets', enterKeyHint: 'search' }}
            sx={{ flex: 1, fontSize: 17 }}
          />
          {q && <ButtonBase aria-label="Clear search" onClick={() => { setQ(''); setCommitted(false); }} sx={{ width: 40, height: 40, borderRadius: '50%', mr: -1 }}><CancelOutlined /></ButtonBase>}
        </Stack>
      </Stack>
      {!committed && suggestions.map((s) => (
        <ButtonBase key={s} onClick={() => { setQ(s); setCommitted(true); }} sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', gap: 2, px: 3, minHeight: 56, textAlign: 'left' }}>
          <SearchRounded sx={{ color: 'text.secondary' }} />
          <Typography sx={{ fontSize: 17 }}><Highlight text={s} query={q.trim()} /></Typography>
        </ButtonBase>
      ))}
      {!committed && q.trim() && !suggestions.length && <Note>No players, teams or markets start with “{q}”. Press search to look everywhere.</Note>}
      {committed && (
        <>
          {families.length > 0 && <UnderlineTabs label="Sport" value={fam} onChange={setFamily} options={families.map((f) => ({ key: f, label: f }))} />}
          {!hits.length && <Note>No bets match “{q}” on today’s board.</Note>}
          {[...byGame.values()].map(({ game, markets }) => (
            <Box key={game.id}>
              <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
                <Typography sx={{ fontSize: 18, fontWeight: 700, color: 'primary.dark' }}>{sportShort(game.sport)}</Typography>
              </Box>
              <Box sx={{ px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider' }}>
                <Typography sx={{ fontSize: 19, fontWeight: 700 }}>{game.away.name} @ {game.home.name}</Typography>
              </Box>
              {[...markets.entries()].map(([name, list]) => (
                <Box key={name}>
                  <Box sx={{ px: 2, py: 1.5, bgcolor: 'background.subtle', borderBottom: 1, borderColor: 'divider' }}>
                    <Typography sx={{ fontSize: 16, fontWeight: 700 }}>{name}</Typography>
                  </Box>
                  {list.map((h) => (
                    <Box key={h.selection.id} sx={{ px: 2, pt: 1.5, pb: 1.25, borderBottom: 1, borderColor: 'divider' }}>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                        {h.selection.player
                          ? <PersonAvatar person={{ id: h.selection.id, name: h.selection.player, handle: '', color: '' }} sport={game.sport} size={44} />
                          : <TeamMark team={h.selection.id.endsWith('-a') || h.selection.id.endsWith('-o') ? game.away : game.home} size={40} />}
                        <Typography sx={{ flex: 1, fontSize: 17 }}>{h.selection.label}</Typography>
                        <PriceButton price={h.selection.price} closed={h.selection.closed} blocked={!checkFor(p, h).ok} onClick={() => p.onPick?.(h)} minWidth={84} />
                      </Stack>
                      <Caps sx={{ display: 'block', mt: 1.25 }}>{fmtKickoff(game.startsAt)} ET</Caps>
                    </Box>
                  ))}
                </Box>
              ))}
            </Box>
          ))}
        </>
      )}
    </Sheet>
  );
}

// ---- A game's markets ---------------------------------------------------------------------

type GameTab = 'popular' | 'lines' | 'props';

export interface GameScreenProps extends CardContext, TabChrome {
  game: Game;
  personOf: (id: string) => Person;
  tab?: GameTab;
  onBack?: () => void;
  onPick?: (x: Picked) => void;
}

/** A game's markets: Popular · Game lines · Player props. */
export function GameScreen(p: GameScreenProps) {
  const [tab, setTab] = useState<GameTab>(p.tab ?? 'popular');
  const g = p.game;
  const lines = g.markets.filter((m) => m.type !== 'player_prop');
  const props = g.markets.filter((m) => m.type === 'player_prop');
  const shown = tab === 'lines' ? lines : tab === 'props' ? props : [...lines.slice(0, 3), ...props.slice(0, 2)];
  const blocked = (m: Market) => (s: Selection) => !checkFor(p, { game: g, market: m, selection: s }).ok;
  const options = [{ key: 'popular' as const, label: 'Popular' }, { key: 'lines' as const, label: 'Game lines' }, ...(props.length ? [{ key: 'props' as const, label: 'Player props' }] : [])];
  return (
    <Screen
      top={<AppHeader title={`${g.away.abbr} @ ${g.home.abbr}`} subtitle={`${g.away.name} @ ${g.home.name} · ${fmtTime(g.startsAt)} ET`} onBack={p.onBack} below={<UnderlineTabs label="Markets" value={tab} onChange={setTab} options={options} />} />}
      bottom={<TabBottom tab="board" pool={p.pool} card={p.card} chrome={p} personOf={p.personOf} />}
    >
      {shown.map((m) => <MarketBlock key={m.id} market={m} isBlocked={blocked(m)} onPick={(s) => p.onPick?.({ game: g, market: m, selection: s })} />)}
      <Note>{g.fanduelUrl ? 'On FanDuel.' : 'No FanDuel game link yet.'} Prices are sample. {rulesLine(p)}.</Note>
    </Screen>
  );
}

// ---- Add a pick -----------------------------------------------------------------------------

export interface AddPickSheetProps extends CardContext {
  picked: Picked | null;
  onClose?: () => void;
  onConfirm?: (note: string) => void;
}

/** Add a pick to the group's card (Uber Eats' "Add to order"): the bet, the rules' answer, the card after it, a note. */
export function AddPickSheet(p: AddPickSheetProps) {
  const [note, setNote] = useState('');
  if (!p.picked) return null;
  const { game, market, selection } = p.picked;
  const check = checkFor(p, p.picked);
  const prices = [...p.card.legs.map((l) => l.pick.price), selection.price];
  const after = parlayAmerican(prices);
  return (
    <Sheet
      open
      onClose={p.onClose}
      title={check.ok ? `Add to ${p.pool.name}` : 'Can’t add this one'}
      footer={
        check.ok
          ? <Button fullWidth variant="contained" onClick={() => { p.onConfirm?.(note.trim()); setNote(''); }} sx={{ minHeight: 52, fontSize: 17 }}>Add pick · {fmtPrice(selection.price)}</Button>
          : <Button fullWidth variant="outlined" onClick={p.onClose}>Pick another</Button>
      }
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start', py: 0.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 19, fontWeight: 700, lineHeight: 1.25 }}>{selection.label}</Typography>
          <Caps sx={{ display: 'block', mt: 0.25 }}>{market.name}</Caps>
          <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.5 }}>{game.away.name} @ {game.home.name} · {fmtKickoff(game.startsAt)} ET</Typography>
        </Box>
        <Typography sx={{ fontSize: 19, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtPrice(selection.price)}</Typography>
      </Stack>
      {check.ok ? (
        <>
          <Stack direction="row" sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: 'background.subtle', alignItems: 'baseline' }}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 600 }}>The card with your pick</Typography>
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>Prices multiplied; FanDuel’s parlay price can differ.</Typography>
            </Box>
            <Typography sx={{ fontSize: 17, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{prices.length} legs · {after !== null ? fmtPrice(after) : '—'}</Typography>
          </Stack>
          <InputBase
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tell the group why (optional)"
            multiline
            inputProps={{ 'aria-label': 'Note', maxLength: 140 }}
            sx={{ mt: 1.5, width: '100%', px: 1.5, py: 1.25, borderRadius: 2, border: 1, borderColor: 'divider', fontSize: 16 }}
          />
        </>
      ) : (
        <Stack direction="row" spacing={1} sx={{ mt: 2, p: 1.25, borderRadius: 2, bgcolor: 'loss.light', alignItems: 'center' }}>
          <BlockRounded sx={{ fontSize: 18, color: 'loss.main' }} />
          <Typography sx={{ fontSize: 15, fontWeight: 600, color: 'loss.main' }}>{check.reason}</Typography>
        </Stack>
      )}
    </Sheet>
  );
}

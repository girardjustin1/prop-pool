/**
 * What FanDuel's search sheet shows, matched to the owner's FanDuel screenshots (2026-12-05).
 *
 * As you type: plain rows, a magnifier and the suggestion with the typed part in bold. Nothing
 * else on the row. (Empty field: recent searches, then popular ones.)
 *
 * Results, from the owner's FanDuel samples: sport tabs, the league in blue, a collapsible
 * section per game (full team names, "Sun 7:10pm ET - NBA") that opens with the game's lines,
 * then each matched market: "Player - Stat" Over/Under rows, "Player - Alt Stat" tables with
 * OVER / UNDER columns (six rows, then Show all), or a row per player; each market closes with
 * a badge, the time and "More wagers". Games page four at a time. The parser (searchIndex.ts) still decides what matches and in
 * what order: typos, nicknames, "30+ pts" and lines all land on the right rows, and the best
 * match is highlighted and scrolled into view.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SearchRounded from '@mui/icons-material/SearchRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import KeyboardArrowUpRounded from '@mui/icons-material/KeyboardArrowUpRounded';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import type { Game, Market, Selection, Sport, Team } from '../domain/types';
import { TEAM_ALIASES } from '../domain/aliases';
import type { Hit, Suggestion } from '../domain/searchIndex';
import { fold } from '../domain/searchIndex';
import { Caps, Note, UnderlineTabs } from './chrome';
import { PriceButton, sportShort } from './bets';
import { TeamMark } from './markets';
import { PlayerAvatar } from './players';

export type IsBlocked = (h: Hit) => boolean;
export type OnPick = (h: Hit) => void;

const SPORT_FAMILY: Record<Sport, string> = { NFL: 'Football', NCAAF: 'Football', NBA: 'Basketball', NCAAB: 'Basketball', NHL: 'Hockey', MLB: 'Baseball', EPL: 'Soccer' };
const LEAGUE: Record<Sport, string> = { NFL: 'NFL', NCAAF: 'NCAA Football', NBA: 'NBA', NCAAB: 'NCAA Basketball', NHL: 'NHL', MLB: 'MLB', EPL: 'English Premier League' };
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
  // After the sheet has laid out, bring the best match to the middle of the screen.
  useEffect(() => {
    if (!focus) return;
    const t = window.setTimeout(() => ref.current?.firstElementChild?.scrollIntoView({ block: 'center' }), 120);
    return () => window.clearTimeout(t);
  }, [focus]);
  return <Box ref={ref} sx={{ display: 'contents' }}>{children}</Box>;
}

/** FanDuel's game-line columns: every price box the same width, the same gap between them. */
const COL = 62;
const GAP = '6px';

// ---- Suggestions ---------------------------------------------------------------------------

/** FanDuel's suggestion row: magnifier (or clock for a recent search), the text, nothing else. */
function Row({ icon, text, query, onClick, onRemove }: { icon: ReactNode; text: string; query: string; onClick: () => void; onRemove?: () => void }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', pr: onRemove ? 1 : 0 }}>
      <ButtonBase onClick={onClick} aria-label={text} sx={{ display: 'flex', flex: 1, minWidth: 0, justifyContent: 'flex-start', gap: 2, px: 2.5, minHeight: 56, textAlign: 'left' }}>
        {icon}
        <Typography noWrap sx={{ fontSize: 16 }}><Highlight text={text} query={query} /></Typography>
      </ButtonBase>
      {onRemove && <ButtonBase aria-label={`Remove ${text}`} onClick={onRemove} sx={{ width: 44, height: 44, borderRadius: '50%', color: 'text.secondary' }}><CloseRounded sx={{ fontSize: 20 }} /></ButtonBase>}
    </Stack>
  );
}

const glass = <SearchRounded sx={{ fontSize: 26, color: 'text.primary' }} />;
const Head = ({ children }: { children: ReactNode }) => <Typography sx={{ px: 2.5, pt: 2, pb: 0.5, fontSize: 14, fontWeight: 700 }}>{children}</Typography>;

/** "Luka Doncic · Points" reads as FanDuel's "Luka Doncic Points". */
const plain = (label: string) => label.replace(' · ', ' ');

export function SuggestionList({ query, groups, recent, popular, onChoose, onRemoveRecent }: {
  query: string;
  groups: { players: Suggestion[]; teams: Suggestion[]; markets: Suggestion[] };
  recent: string[];
  popular: string[];
  onChoose: (q: string) => void;
  onRemoveRecent?: (q: string) => void;
}) {
  if (!query.trim()) {
    return (
      <>
        {recent.length > 0 && <Head>Recent searches</Head>}
        {recent.map((r) => <Row key={r} icon={<HistoryRounded sx={{ fontSize: 24, color: 'text.secondary' }} />} text={r} query="" onClick={() => onChoose(r)} onRemove={() => onRemoveRecent?.(r)} />)}
        <Head>Popular</Head>
        {popular.map((p) => <Row key={p} icon={glass} text={p} query="" onClick={() => onChoose(p)} />)}
      </>
    );
  }
  const all = [...groups.players, ...groups.teams, ...groups.markets].slice(0, 8);
  const lastWord = query.trim().split(/\s+/).pop() ?? query;
  return (
    <>
      {all.map((s) => <Row key={`${s.kind}-${s.label}`} icon={glass} text={plain(s.label)} query={s.kind === 'market' && s.label.includes(' · ') ? lastWord : query} onClick={() => onChoose(s.query)} />)}
      {!all.length && <Note>Nothing starts with “{query.trim()}”. Press search to look everywhere, typos included.</Note>}
    </>
  );
}

// ---- Results -------------------------------------------------------------------------------

const GAMES_PER_PAGE = 4;
/** Ladders show this many rungs, then "Show all" (as FanDuel's Alt tables do). */
const LADDER_ROWS = 6;

/** Inside a market, FanDuel lists bets in line order (Over before Under). */
const SIDE_ORDER: Record<string, number> = { away: 0, over: 0, yes: 0, home: 1, under: 1 };
const byLine = (a: Hit, b: Hit) => (a.selection.line ?? 0) - (b.selection.line ?? 0) || (SIDE_ORDER[a.selection.side ?? ''] ?? 0) - (SIDE_ORDER[b.selection.side ?? ''] ?? 0);

const city = (g: Game, t: Team) => TEAM_ALIASES[`${g.sport}:${t.abbr}`]?.city;
/** "Los Angeles Lakers @ Golden State Warriors" (FanDuel's section title). */
const fullName = (g: Game, t: Team) => (city(g, t) ? `${city(g, t)} ${t.name}` : t.name);
/** "Sun 10:00pm ET - NBA" under the title. */
const sub = (g: Game) =>
  `${new Date(g.startsAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).replace(' AM', 'am').replace(' PM', 'pm')} ET - ${LEAGUE_SHORT[g.sport]}`;
/** "SUN 10:00PM ET" in a market's footer. */
const footTime = (g: Game) => `${new Date(g.startsAt).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }).replace(/ (AM|PM)$/, '$1')} ET`;
const LEAGUE_SHORT: Record<Sport, string> = { NFL: 'NFL', NCAAF: 'NCAAF', NBA: 'NBA', NCAAB: 'NCAAB', NHL: 'NHL', MLB: 'MLB', EPL: 'EPL' };

/** FanDuel's slanted badge in a market footer; ours carries the league (FanDuel's says SGP). */
function LeagueBadge({ sport }: { sport: Sport }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', height: 24, px: 0.75, borderRadius: 0.75, border: 2, borderColor: 'navy.main', bgcolor: 'navy.main', color: 'accent.main', fontSize: 12, fontWeight: 800, fontStyle: 'italic', transform: 'skewX(-8deg)' }}>
      {sportShort(sport)}
    </Box>
  );
}

/** A market's footer: badge, start time, and (when there's more) "More wagers ›". */
function Footer({ game, onMore }: { game: Game; onMore?: () => void }) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 2, pt: 1, pb: 1.75 }}>
      <LeagueBadge sport={game.sport} />
      <Caps sx={{ flex: 1, fontSize: 11.5, color: 'text.primary' }}>{footTime(game)}</Caps>
      {onMore && (
        <ButtonBase onClick={onMore} sx={{ minHeight: 36, gap: 0.25, fontSize: 14, color: 'primary.main', borderRadius: 1 }}>More wagers<ChevronRightRounded sx={{ fontSize: 18 }} /></ButtonBase>
      )}
    </Stack>
  );
}

/** Pale market header: "Luka Doncic - Points", with optional column heads (OVER · UNDER). */
function MarketHead({ title, columns }: { title: string; columns?: string[] }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', px: 2, py: 1.5, bgcolor: '#F5F8FC', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
      <Typography sx={{ flex: 1, fontSize: 13.5, fontWeight: 700 }}>{title}</Typography>
      {columns?.map((c) => <Caps key={c} sx={{ width: COL, ml: 1, textAlign: 'center', fontSize: 11 }}>{c}</Caps>)}
    </Stack>
  );
}

const avatarFor = (h: Hit) => {
  const who = h.selection.player ?? h.market.player;
  return who
    ? <PlayerAvatar name={who} sport={h.game.sport} size={32} teams={[h.game.away.abbr, h.game.home.abbr]} />
    : <TeamMark team={h.selection.side === 'home' ? h.game.home : h.game.away} size={30} sport={h.game.sport} />;
};

/** A box with nothing to bet (FanDuel's "--"). */
const EmptyBox = () => <Box sx={{ width: COL, minHeight: 44, ml: 1, borderRadius: '5px', border: 1, borderColor: 'divider', display: 'grid', placeItems: 'center', color: 'text.disabled' }}>–</Box>;

interface MarketProps { hits: Hit[]; focusId?: string; isBlocked: IsBlocked; onPick: OnPick; onMore?: () => void }

function priceFor({ h, focusId, isBlocked, onPick, label }: { h: Hit; focusId?: string; isBlocked: IsBlocked; onPick: OnPick; label?: string }) {
  return (
    <FocusButton focus={h.selection.id === focusId}>
      <Box sx={{ width: COL, ml: 1, flexShrink: 0 }}>
        <PriceButton label={label} price={h.selection.price} closed={h.selection.closed} blocked={isBlocked(h)} selected={h.selection.id === focusId} onClick={() => onPick(h)} minWidth={COL} fullWidth />
      </Box>
    </FocusButton>
  );
}

/** "Luka Doncic - Points": an Over row and an Under row, the line in the box. */
function OverUnderMarket({ hits, focusId, isBlocked, onPick, onMore }: MarketProps) {
  const m = hits[0].market;
  const who = m.player ?? hits[0].selection.player ?? '';
  return (
    <Box>
      <MarketHead title={`${who} - ${m.stat ?? m.name}`} />
      {[...hits].sort(byLine).map((h) => (
        <Stack key={h.selection.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', px: 2, pt: 1.5 }}>
          {avatarFor(h)}
          <Typography sx={{ flex: 1, fontSize: 14.5 }}>{who} {h.selection.side === 'under' ? 'Under' : 'Over'}</Typography>
          {priceFor({ h, focusId, isBlocked, onPick, label: `${h.selection.side === 'under' ? 'U' : 'O'} ${h.selection.line}` })}
        </Stack>
      ))}
      <Footer game={hits[0].game} onMore={onMore} />
    </Box>
  );
}

/** "Luka Doncic - Alt Points": a line per row with OVER / UNDER columns; six rows, then "Show all". */
function AltMarket({ hits, focusId, isBlocked, onPick, onMore }: MarketProps) {
  const rows = [...hits].sort(byLine);
  const focusAt = rows.findIndex((h) => h.selection.id === focusId);
  const [all, setAll] = useState(focusAt >= LADDER_ROWS);
  const m = rows[0].market;
  const who = m.player ?? rows[0].selection.player ?? '';
  const shown = all ? rows : rows.slice(0, LADDER_ROWS);
  return (
    <Box>
      <MarketHead title={`${who} - Alt ${m.stat ?? m.name.replace(/^Alt /i, '')}`} columns={['Over', 'Under']} />
      {shown.map((h) => (
        <Stack key={h.selection.id} direction="row" sx={{ alignItems: 'center', px: 2, pt: 1.5 }}>
          {avatarFor(h)}
          <Typography sx={{ flex: 1, fontSize: 14.5, ml: 1.5, fontVariantNumeric: 'tabular-nums' }}>{h.selection.line}</Typography>
          {priceFor({ h, focusId, isBlocked, onPick })}
          <EmptyBox />
        </Stack>
      ))}
      <Footer game={rows[0].game} onMore={onMore} />
      {rows.length > LADDER_ROWS && (
        <ButtonBase onClick={() => setAll((x) => !x)} sx={{ display: 'flex', width: '100%', minHeight: 44, borderTop: 1, borderColor: 'divider', fontSize: 14.5, color: 'primary.main' }}>{all ? 'Show less' : 'Show all'}</ButtonBase>
      )}
    </Box>
  );
}

/** Anything with one price per row (Anytime touchdown, First basket): the market name, then a row per player. */
function ListMarket({ hits, focusId, isBlocked, onPick, onMore }: MarketProps) {
  const m = hits[0].market;
  return (
    <Box>
      <MarketHead title={m.name} />
      {[...hits].sort(byLine).map((h) => (
        <Stack key={h.selection.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', px: 2, pt: 1.5 }}>
          {avatarFor(h)}
          <Typography sx={{ flex: 1, fontSize: 14.5 }}>{h.selection.player ?? h.selection.label}</Typography>
          {priceFor({ h, focusId, isBlocked, onPick })}
        </Stack>
      ))}
      <Footer game={hits[0].game} onMore={onMore} />
    </Box>
  );
}

/**
 * The game's lines at the top of its section: NBA · SPREAD · MONEY · TOTAL, a row per team
 * (logo, "LAL Lakers" in blue, line-over-price boxes) with an "@" rule between, then the footer.
 */
function GameLinesBlock({ game, focusId, isBlocked, onPick, onMore }: { game: Game; focusId?: string; isBlocked: IsBlocked; onPick: OnPick; onMore?: () => void }) {
  const spread = game.markets.find((m) => m.type === 'spread');
  const ml = game.markets.find((m) => m.type === 'moneyline');
  const total = game.markets.find((m) => m.type === 'total');
  const box = (market: Market | undefined, sel: Selection | undefined, label?: string) => {
    if (!market || !sel) return <Box sx={{ width: COL, flexShrink: 0, minHeight: 44, borderRadius: '5px', bgcolor: 'background.subtle', display: 'grid', placeItems: 'center', color: 'text.disabled' }}>–</Box>;
    const h = { game, market, selection: sel };
    return (
      <FocusButton focus={sel.id === focusId}>
        <Box sx={{ width: COL, flexShrink: 0, display: 'flex' }}>
          <PriceButton label={label} price={sel.price} closed={sel.closed} blocked={isBlocked(h)} selected={sel.id === focusId} onClick={() => onPick(h)} minWidth={COL} fullWidth />
        </Box>
      </FocusButton>
    );
  };
  const side = (s: 'a' | 'h') => {
    const t = s === 'a' ? game.away : game.home;
    const sp = spread?.selections.find((x) => x.id.endsWith(`-sp-${s}`));
    const mo = ml?.selections.find((x) => x.id.endsWith(`-ml-${s}`));
    const to = total?.selections.find((x) => x.id.endsWith(s === 'a' ? '-tot-o' : '-tot-u'));
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: GAP }}>
        <Stack direction="row" spacing={1} sx={{ flex: 1, alignItems: 'center', minWidth: 0 }}>
          <TeamMark team={t} size={28} sport={game.sport} />
          <Typography noWrap sx={{ fontSize: 14.5, color: 'primary.dark' }}>{t.abbr} {t.name}</Typography>
        </Stack>
        {box(spread, sp, sp ? sp.short.split(' ').pop() : undefined)}
        {box(ml, mo)}
        {box(total, to, to ? `${to.side === 'under' ? 'U' : 'O'} ${to.line ?? to.short.slice(1)}` : undefined)}
      </Box>
    );
  };
  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: GAP, px: 2, py: 1.25, bgcolor: '#F5F8FC', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Typography sx={{ flex: 1, fontSize: 13.5, fontWeight: 700 }}>{LEAGUE_SHORT[game.sport]}</Typography>
        {['Spread', 'Money', 'Total'].map((c) => <Caps key={c} sx={{ width: COL, flexShrink: 0, textAlign: 'center', fontSize: 11 }}>{c}</Caps>)}
      </Box>
      <Stack spacing={0.5} sx={{ px: 2, pt: 1.25 }}>
        {side('a')}
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', width: `calc(100% - ${3 * 62 + 3 * 6}px)`, pl: 0.75 }}>
          <Typography sx={{ fontSize: 14, color: 'text.disabled' }}>@</Typography>
          <Box sx={{ flex: 1, height: '1px', bgcolor: 'divider' }} />
        </Stack>
        {side('h')}
      </Stack>
      <Footer game={game} onMore={onMore} />
    </Box>
  );
}

const isOverUnder = (m: Market) => !m.alt && m.selections.length === 2 && m.selections.every((s) => s.side === 'over' || s.side === 'under') && !!(m.player);
const isGameLine = (m: Market) => m.type === 'moneyline' || m.type === 'spread' || m.type === 'total';

/**
 * FanDuel's results, from the owner's screenshots: sport tabs, the league, then a section per
 * game (full team names, "Sun 7:10pm ET - NBA", collapsible) that opens with the game's lines
 * and then each matched market — "Player - Stat" Over/Under rows, "Player - Alt Stat" tables
 * with OVER / UNDER columns, or one row per player — each closing with the badge, the time and
 * "More wagers". Games page four at a time.
 */
export function FanDuelResults({ hits, focusId, isBlocked, onPick, onOpenGame, emptyText }: { hits: Hit[]; focusId?: string; isBlocked: IsBlocked; onPick: OnPick; onOpenGame?: (g: Game) => void; emptyText: string }) {
  const [family, setFamily] = useState('');
  const [page, setPage] = useState(0);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  if (!hits.length) return <Note>{emptyText}</Note>;
  const families = [...new Set(hits.map((h) => SPORT_FAMILY[h.game.sport]))];
  const fam = families.includes(family) ? family : families[0] ?? '';
  const shown = hits.filter((h) => SPORT_FAMILY[h.game.sport] === fam);

  // Game → market (in ranked order), games in the order their best hit ranked.
  const games = new Map<string, { game: Game; markets: Map<string, Hit[]> }>();
  for (const h of shown) {
    const g = games.get(h.game.id) ?? { game: h.game, markets: new Map() };
    g.markets.set(h.market.id, [...(g.markets.get(h.market.id) ?? []), h]);
    games.set(h.game.id, g);
  }
  const list = [...games.values()];
  const pages = Math.max(1, Math.ceil(list.length / GAMES_PER_PAGE));
  const at = Math.min(page, pages - 1);
  const slice = list.slice(at * GAMES_PER_PAGE, at * GAMES_PER_PAGE + GAMES_PER_PAGE);
  const leagues = [...new Set(slice.map((x) => x.game.sport))];
  const toggle = (id: string) => setClosed((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <Box>
      <UnderlineTabs label="Sport" value={fam} onChange={(f) => { setFamily(f); setPage(0); }} options={families.map((f) => ({ key: f, label: f }))} />
      {leagues.map((sport) => (
        <Box key={sport}>
          <Box sx={{ mx: 0.5, mt: 0.5, px: 2, py: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Typography sx={{ fontSize: 16, fontWeight: 700, color: 'primary.dark' }}>{LEAGUE[sport]}</Typography>
          </Box>
          <Box sx={{ height: 14, bgcolor: 'background.panel', mt: 1.5, borderTop: 1, borderColor: 'divider' }} />
          {slice.filter((x) => x.game.sport === sport).map(({ game, markets }) => {
            const open = !closed.has(game.id);
            const more = onOpenGame ? () => onOpenGame(game) : undefined;
            const props = [...markets.values()].filter((hs) => !isGameLine(hs[0].market));
            return (
              <Box key={game.id} sx={{ borderTop: 1, borderBottom: 1, borderColor: 'divider', mb: 1.5 }}>
                <ButtonBase onClick={() => toggle(game.id)} aria-expanded={open} sx={{ display: 'flex', width: '100%', px: 2, py: 1.75, gap: 1, textAlign: 'left', alignItems: 'center' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25 }}>{fullName(game, game.away)} @ {fullName(game, game.home)}</Typography>
                    <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>{sub(game)}</Typography>
                  </Box>
                  {open ? <KeyboardArrowUpRounded sx={{ color: 'primary.main' }} /> : <KeyboardArrowDownRounded sx={{ color: 'primary.main' }} />}
                </ButtonBase>
                {open && (
                  <>
                    <GameLinesBlock game={game} focusId={focusId} isBlocked={isBlocked} onPick={onPick} onMore={more} />
                    {props.map((hs) => {
                      const m = hs[0].market;
                      const P = { hits: hs, focusId, isBlocked, onPick, onMore: undefined };
                      return m.alt ? <AltMarket key={m.id} {...P} /> : isOverUnder(m) ? <OverUnderMarket key={m.id} {...P} /> : <ListMarket key={m.id} {...P} />;
                    })}
                  </>
                )}
              </Box>
            );
          })}
        </Box>
      ))}
      {pages > 1 && (
        <Stack direction="row" sx={{ alignItems: 'center', px: 1, py: 1.5 }}>
          <ButtonBase disabled={at === 0} onClick={() => setPage(at - 1)} sx={{ minHeight: 44, px: 1, gap: 0.5, fontSize: 15, color: at === 0 ? 'text.disabled' : 'primary.main' }}><ChevronLeftRounded />Prev</ButtonBase>
          <Typography sx={{ flex: 1, textAlign: 'center', fontSize: 15 }}><b>{at + 1}</b> of {pages}</Typography>
          <ButtonBase disabled={at >= pages - 1} onClick={() => setPage(at + 1)} sx={{ minHeight: 44, px: 1, gap: 0.5, fontSize: 15, color: at >= pages - 1 ? 'text.disabled' : 'primary.main' }}>Next<ChevronRightRounded /></ButtonBase>
        </Stack>
      )}
    </Box>
  );
}

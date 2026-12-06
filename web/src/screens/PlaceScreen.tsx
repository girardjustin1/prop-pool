/**
 * Bet it yourself (optional). Prop Pool logs picks; it doesn't place or track anyone's money.
 * Anyone who wants to bet the card on their own taps once: FanDuel opens with every leg in its betslip
 * (FanDuel's ids come from The Odds API, via the `fanduel-link` Edge Function; tested 12-06). FanDuel groups the
 * legs into same-game parlays and prices the bet. Legs FanDuel no longer offers are named, and each game's
 * FanDuel page stays below as the fallback.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import LinkOffRounded from '@mui/icons-material/LinkOffRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import CircularProgress from '@mui/material/CircularProgress';
import type { SlipResult } from '../../../supabase/functions/_shared/fanduel.ts';
import type { Card, Game, Person, Pool } from '../domain/types';
import { fmtPrice, parlayAmerican } from '../domain/odds';
import { fmtKickoff } from '../domain/format';
import { AppHeader, Note, Panel, Screen, SectionTitle } from '../components/chrome';
import { ClosedPrice, Price, sportShort } from '../components/bets';

export interface PlaceScreenProps {
  card: Card;
  pool: Pool;
  me: string;
  games: Game[];
  personOf: (id: string) => Person;
  onBack?: () => void;
  onCopy?: (text: string) => void;
  onOpenFanDuel?: (url: string) => void;
  /** FanDuel's betslip with every leg: looking, the answer, or why it failed. None: the section doesn't show. */
  slip?: SlipState;
  onRetrySlip?: () => void;
}

export type SlipState = { status: 'loading' } | { status: 'ready'; result: SlipResult } | { status: 'error'; message: string };

/** The one-tap section: "Open all 9 legs in FanDuel", or which legs FanDuel no longer offers. */
function SlipSection({ slip, card, onOpen, onRetry }: { slip: SlipState; card: Card; onOpen?: (url: string) => void; onRetry?: () => void }) {
  if (slip.status === 'loading') {
    return (
      <Box sx={{ px: 2, pt: 2 }}>
        <Button fullWidth variant="contained" disabled startIcon={<CircularProgress size={18} color="inherit" />} sx={{ minHeight: 52, fontSize: 17 }}>Finding the legs on FanDuel…</Button>
      </Box>
    );
  }
  if (slip.status === 'error') {
    return (
      <Box sx={{ px: 2, pt: 2 }}>
        <Typography sx={{ fontSize: 14, color: 'text.secondary', mb: 1 }}>{slip.message}</Typography>
        <Button fullWidth variant="outlined" onClick={onRetry} sx={{ minHeight: 48 }}>Try again</Button>
      </Box>
    );
  }
  const r = slip.result;
  const labelOf = (legId: string) => card.legs.find((l) => l.id === legId)?.pick.label ?? 'A leg';
  const missing = r.legs.filter((l) => !l.ok);
  const moved = r.legs.filter((l) => l.ok && l.moved);
  return (
    <Box sx={{ px: 2, pt: 2 }}>
      {r.url ? (
        <Button fullWidth variant="contained" endIcon={<OpenInNewRounded />} onClick={() => onOpen?.(r.url!)} sx={{ minHeight: 52, fontSize: 17 }}>
          {r.found === r.total ? `Open all ${r.total} legs in FanDuel` : `Open ${r.found} of ${r.total} legs in FanDuel`}
        </Button>
      ) : (
        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{r.capped ? 'FanDuel lookups are paused for today.' : 'None of these legs can go to FanDuel’s betslip right now.'} Use each game’s FanDuel page below.</Typography>
      )}
      {r.url && <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.75, lineHeight: 1.45 }}>FanDuel opens with the legs in its betslip, grouped into same-game parlays, at its own price. Nothing is bet until you place it.</Typography>}
      {(missing.length > 0 || moved.length > 0) && (
        <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 3, bgcolor: 'rgba(196,122,0,0.08)' }}>
          {missing.map((l) => (
            <Stack key={l.legId} direction="row" spacing={1} sx={{ alignItems: 'flex-start', py: 0.4 }}>
              <WarningAmberRounded sx={{ fontSize: 18, color: 'pending.main', mt: 0.2 }} />
              <Typography sx={{ fontSize: 14, lineHeight: 1.35 }}><b>{labelOf(l.legId)}</b> isn’t in the link. {l.reason}.</Typography>
            </Stack>
          ))}
          {moved.map((l) => (
            <Stack key={l.legId} direction="row" spacing={1} sx={{ alignItems: 'flex-start', py: 0.4 }}>
              <WarningAmberRounded sx={{ fontSize: 18, color: 'pending.main', mt: 0.2 }} />
              <Typography sx={{ fontSize: 14, lineHeight: 1.35 }}><b>{labelOf(l.legId)}</b>: the line moved at FanDuel. Check it in the betslip.</Typography>
            </Stack>
          ))}
        </Box>
      )}
    </Box>
  );
}

/** The legs as plain text, to paste in the group chat or keep beside FanDuel. */
export function legsText(card: Card, poolName: string, personOf?: (id: string) => Person): string {
  const price = parlayAmerican(card.legs.map((l) => l.pick.price));
  return [
    `${poolName} · ${card.legs.length}-leg card${price !== null ? ` (${fmtPrice(price)} multiplied)` : ''}`,
    ...card.legs.map((l, i) => `${i + 1}. ${l.pick.label} ${fmtPrice(l.pick.price)} — ${l.pick.game}${personOf ? ` (${personOf(l.personId).name.split(' ')[0]})` : ''}`),
  ].join('\n');
}

export function PlaceScreen(p: PlaceScreenProps) {
  const { card, pool, games } = p;
  const multiplied = parlayAmerican(card.legs.map((l) => l.pick.price));
  const byGame = new Map<string, typeof card.legs>();
  for (const l of [...card.legs].sort((a, b) => a.pick.startsAt.localeCompare(b.pick.startsAt))) byGame.set(l.pick.gameId, [...(byGame.get(l.pick.gameId) ?? []), l]);
  const gameOf = (id: string) => games.find((g) => g.id === id);
  const closed = (selectionId: string) => games.some((g) => g.markets.some((m) => m.selections.some((s) => s.id === selectionId && s.closed)));

  return (
    <Screen top={<AppHeader title="Bet it yourself" subtitle={`${pool.name} · ${card.legs.length} legs · ${byGame.size} games`} onBack={p.onBack} />}>
      <Note>Optional. Prop Pool only logs the group’s picks; it doesn’t place or track bets.</Note>
      {p.slip && <SlipSection slip={p.slip} card={card} onOpen={p.onOpenFanDuel} onRetry={p.onRetrySlip} />}
      {p.slip && <SectionTitle aside="If a leg didn’t make it, add it from its game">Game by game</SectionTitle>}
      <Box sx={{ px: 2, pt: 1.5 }}>
        <Button variant="outlined" startIcon={<ContentCopyRounded />} onClick={() => p.onCopy?.(legsText(card, pool.name, p.personOf))}>Copy the legs</Button>
      </Box>
      {[...byGame.entries()].map(([gameId, legs], i) => {
        const g = gameOf(gameId);
        return (
          <Box key={gameId}>
            <SectionTitle aside={`${fmtKickoff(legs[0].pick.startsAt)} ET`}>{`${i + 1}. ${legs[0].pick.game}`}</SectionTitle>
            <Panel>
              {legs.map((l) => (
                <Stack key={l.id} direction="row" spacing={1.5} sx={{ px: 2, py: 1.25, alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>{l.pick.label}</Typography>
                    <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>{sportShort(l.pick.sport)} · {l.pick.marketName} · {p.personOf(l.personId).name.split(' ')[0]}’s pick</Typography>
                  </Box>
                  {closed(l.pick.selectionId) ? <ClosedPrice value={l.pick.price} /> : <Price value={l.pick.price} />}
                </Stack>
              ))}
              <Box sx={{ p: 1.5 }}>
                {g?.fanduelUrl ? (
                  <Button fullWidth variant="outlined" endIcon={<OpenInNewRounded />} onClick={() => p.onOpenFanDuel?.(g.fanduelUrl!)}>Open {legs[0].pick.game} in FanDuel</Button>
                ) : (
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minHeight: 44, px: 1.5, borderRadius: 2, bgcolor: 'background.subtle' }}>
                    <LinkOffRounded sx={{ fontSize: 18, color: 'text.secondary' }} />
                    <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>No FanDuel link for this game. Find it in the FanDuel app.</Typography>
                  </Stack>
                )}
              </Box>
            </Panel>
          </Box>
        );
      })}
      <Note>Multiplied price {multiplied !== null ? fmtPrice(multiplied) : '—'}. FanDuel’s own parlay price can differ.</Note>
    </Screen>
  );
}

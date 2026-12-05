/**
 * The local prototype: every screen wired to the in-browser store. On a desktop it sits in a
 * phone frame with a control panel beside it; on a phone it fills the screen (the ⚙ button
 * opens the panel).
 */
import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Fab from '@mui/material/Fab';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import type { Sport } from '../domain/types';
import { pickOf, roleOf } from '../domain/rules';
import { GAMES } from '../fixtures/games';
import { DEFAULT_RULES, PEOPLE, personById } from '../fixtures/pools';
import { PhoneFrame, Sheet, type NavKey } from '../components/chrome';
import { CardScreen } from '../screens/CardScreen';
import { AddPickSheet, BoardScreen, GameScreen, SearchSheet, type Picked } from '../screens/BoardScreens';
import { BetsScreen, MemberScreen, RecordScreen } from '../screens/BetsRecord';
import { PlaceScreen } from '../screens/PlaceScreen';
import { InboxScreen, InviteSheet, JoinScreen, MemberSheet, PoolScreen, PoolSwitcherSheet, RulesScreen, WelcomeScreen } from '../screens/PoolScreens';
import { useProtoStore, type Preset, type ProtoStore } from './store';

type Route =
  | { kind: 'game'; gameId: string }
  | { kind: 'place' }
  | { kind: 'rules' }
  | { kind: 'create' }
  | { kind: 'join' }
  | { kind: 'inbox' }
  | { kind: 'member'; personId: string };

const CLOCKS: [string, string][] = [
  ['2026-12-06T15:00:00Z', 'Sun 10:00 AM · picks open'],
  ['2026-12-06T17:45:00Z', 'Sun 12:45 PM · 10 min to close'],
  ['2026-12-06T18:30:00Z', 'Sun 1:30 PM · picks closed'],
  ['2026-12-07T02:00:00Z', 'Sun 9:00 PM · games on'],
];
const PRESETS: [Preset, string][] = [
  ['empty', 'Empty card'], ['filling', '3 of 6 in, your pick open'], ['mine', 'Your pick is in'], ['full', 'Full, ready to publish'],
  ['published', 'Locked'], ['live', 'Live, 3 hit so far'], ['won', 'Settled: hit'], ['lost', 'Settled: missed'],
];

function Panel({ store }: { store: ProtoStore }) {
  const { s, pool, actions, live, devices } = store;
  return (
    <Stack spacing={1.5} sx={{ width: 280, p: 2.5, borderRadius: 4, bgcolor: '#fff', border: 1, borderColor: 'divider' }}>
      <Typography sx={{ fontSize: 17, fontWeight: 700 }}>Prototype controls</Typography>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Sample board and made-up friends. {live === 'local' ? 'Running on this browser only.' : 'Shared live over your Wi‑Fi: open it on your phone too and changes show up on both at once.'}</Typography>
      <Typography sx={{ fontSize: 13, fontWeight: 700, color: live === 'live' ? 'win.main' : live === 'offline' ? 'pending.main' : 'text.secondary' }}>
        {live === 'live' ? `● Live · ${devices} device${devices === 1 ? '' : 's'} connected` : live === 'offline' ? '● Reconnecting…' : live === 'connecting' ? 'Connecting…' : 'Local only'}
      </Typography>
      <Divider />
      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>View as</Typography>
      <Select size="small" value={s.me} onChange={(e) => actions.setMe(e.target.value)}>
        {PEOPLE.map((p) => (
          <MenuItem key={p.id} value={p.id}>{p.name}{roleOf(pool, p.id) === 'organizer' ? ' · organizer' : roleOf(pool, p.id) ? '' : ' · not in group'}</MenuItem>
        ))}
      </Select>
      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Clock</Typography>
      <Select size="small" value={s.now} onChange={(e) => actions.setNow(e.target.value)}>
        {CLOCKS.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
        {!CLOCKS.some(([v]) => v === s.now) && <MenuItem value={s.now}>{s.now}</MenuItem>}
      </Select>
      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Start Sunday Sweat’s card at</Typography>
      <Select size="small" value="" displayEmpty onChange={(e) => actions.reset(e.target.value as Preset)}>
        <MenuItem value="" disabled>Pick a state…</MenuItem>
        {PRESETS.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
      </Select>
      <Stack direction="row" spacing={1}>
        <Button size="small" variant="outlined" onClick={() => actions.reset()}>Reset demo</Button>
        <Button size="small" variant="outlined" onClick={actions.signOut}>Sign out</Button>
      </Stack>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Try live: Mac as Alex (organizer), phone as Dee. Add a pick on the phone, then tap Lock card on the Mac: both update at once.</Typography>
    </Stack>
  );
}

export function App({ framed: framedProp }: { framed?: boolean }) {
  const store = useProtoStore();
  const { s, pool, card, actions, live, message } = store;
  const wide = useMediaQuery('(min-width: 700px)');
  const framed = framedProp ?? wide;

  const [tab, setTab] = useState<NavKey>('card');
  const [stack, setStack] = useState<Route[]>([]);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [switcher, setSwitcher] = useState(false);
  const [invite, setInvite] = useState(false);
  const [member, setMember] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [sport, setSport] = useState<Sport | 'ALL'>('ALL');

  useEffect(() => setStack([]), [s.poolId]);
  // A friend's change arriving live (or your own action refused) shows as a toast.
  useEffect(() => { if (message) setToast(message.text); }, [message]);

  const push = (r: Route) => setStack((x) => [...x, r]);
  const pop = () => setStack((x) => x.slice(0, -1));
  const top = stack.at(-1);
  const unread = s.inbox.filter((i) => i.unread).length;
  const ctx = { pool, card, me: s.me, now: s.now };
  const chrome = { onNav: (k: NavKey) => { setTab(k); setStack([]); }, onSwitchPool: () => setSwitcher(true), onInbox: () => { push({ kind: 'inbox' }); actions.readInbox(); }, unread };
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setToast('Copied');
  };
  const openSearch = (q = '') => { setSearchQuery(q); setSearchOpen(true); };
  const myPools = s.pools.filter((p) => p.members.some((m) => m.personId === s.me));
  const history = s.history[pool.id] ?? [];
  const settled = [...(card.status === 'settled' ? [card] : []), ...history];

  let screen: React.ReactNode;
  if (!s.signedIn) {
    screen = top?.kind === 'join'
      ? <JoinScreen code={joinCode} onCode={setJoinCode} pool={joinCode.length >= 6 ? s.pools.find((p) => p.code === joinCode) ?? null : undefined} personOf={personById} onBack={pop} onJoin={() => { const p = s.pools.find((x) => x.code === joinCode); if (p) { actions.signIn(); actions.joinPool(p.id); setStack([]); setTab('card'); } }} />
      : <WelcomeScreen onContinue={actions.signIn} onJoin={() => push({ kind: 'join' })} />;
  } else if (top?.kind === 'game') {
    const g = GAMES.find((x) => x.id === top.gameId)!;
    screen = <GameScreen {...ctx} {...chrome} personOf={personById} game={g} onBack={pop} onPick={setPicked} />;
  } else if (top?.kind === 'place') {
    screen = <PlaceScreen card={card} pool={pool} me={s.me} games={GAMES} personOf={personById} onBack={pop} onCopy={copy} onOpenFanDuel={(url) => setToast(`Sample link. Live, this opens FanDuel: ${url.split('/').pop()}`)} />;
  } else if (top?.kind === 'rules') {
    screen = <RulesScreen rules={pool.rules} poolName={pool.name} onBack={pop} onSave={(r) => { actions.saveRules(r); pop(); setToast('Rules saved'); }} />;
  } else if (top?.kind === 'create') {
    screen = <RulesScreen creating rules={DEFAULT_RULES} onBack={pop} onSave={(r, name) => { actions.createPool(name, r); setTab('group'); setToast(`${name} created`); }} />;
  } else if (top?.kind === 'join') {
    const found = joinCode.length >= 6 ? s.pools.find((p) => p.code === joinCode) ?? null : undefined;
    screen = <JoinScreen code={joinCode} onCode={setJoinCode} pool={found} personOf={personById} onBack={pop} onJoin={() => { if (found) { actions.joinPool(found.id); setTab('card'); setToast(`You joined ${found.name}`); } }} />;
  } else if (top?.kind === 'inbox') {
    screen = <InboxScreen items={s.inbox} personOf={personById} onBack={pop} />;
  } else if (top?.kind === 'member') {
    screen = <MemberScreen pool={pool} cards={settled} personId={top.personId} me={s.me} personOf={personById} onBack={pop} />;
  } else if (tab === 'board') {
    screen = <BoardScreen {...ctx} {...chrome} games={GAMES} personOf={personById} sport={sport} onSport={setSport} onOpenGame={(g) => push({ kind: 'game', gameId: g.id })} onPick={setPicked} onSearch={openSearch} />;
  } else if (tab === 'bets') {
    screen = <BetsScreen {...chrome} pool={pool} today={card} history={history} me={s.me} personOf={personById} />;
  } else if (tab === 'record') {
    screen = <RecordScreen {...chrome} pool={pool} cards={settled} today={card} me={s.me} personOf={personById} onPerson={(id) => push({ kind: 'member', personId: id })} />;
  } else if (tab === 'group') {
    screen = <PoolScreen {...chrome} pool={pool} today={card} me={s.me} personOf={personById} onRules={() => push({ kind: 'rules' })} onInvite={() => setInvite(true)} onMember={setMember} />;
  } else {
    screen = (
      <CardScreen
        {...chrome}
        {...ctx}
        games={GAMES}
        personOf={personById}
        live={live}
        onAdd={() => openSearch()}
        onRemove={actions.removeLeg}
        onPublish={() => { actions.publish(); setToast('Card locked. Picks are logged.'); }}
        onPlace={() => push({ kind: 'place' })}
        onInvite={() => setInvite(true)}
        onRules={() => push({ kind: 'rules' })}
        onNudge={(id) => setToast(`Nudged ${personById(id).name.split(' ')[0]}`)}
      />
    );
  }

  const overlays = (
    <>
      <SearchSheet key={`${searchOpen}-${searchQuery}`} {...ctx} open={searchOpen} games={GAMES} query={searchQuery} onClose={() => setSearchOpen(false)} onPick={setPicked} />
      <AddPickSheet
        {...ctx}
        picked={picked}
        onClose={() => setPicked(null)}
        onConfirm={(note) => {
          if (!picked) return;
          actions.addLeg(pickOf(picked.game, picked.market, picked.selection), note);
          setPicked(null);
          setSearchOpen(false);
          setStack([]);
          setTab('card');
          setToast(`Added to ${pool.name}`);
        }}
      />
      <PoolSwitcherSheet
        open={switcher}
        pools={myPools}
        current={pool.id}
        me={s.me}
        onClose={() => setSwitcher(false)}
        onPick={(id) => { actions.switchPool(id); setSwitcher(false); }}
        onCreate={() => { setSwitcher(false); push({ kind: 'create' }); }}
        onJoin={() => { setSwitcher(false); setJoinCode(''); push({ kind: 'join' }); }}
      />
      <InviteSheet pool={pool} open={invite} onClose={() => setInvite(false)} onCopy={(t) => { copy(t); setInvite(false); }} />
      <MemberSheet
        person={member ? personById(member) : null}
        role={pool.members.find((m) => m.personId === member)?.role ?? 'member'}
        onClose={() => setMember(null)}
        onRole={(r) => { if (member) actions.setRole(member, r); setMember(null); }}
        onRemove={() => { if (member) actions.removeMember(member); setMember(null); }}
      />
      {!framed && <Sheet open={panel} onClose={() => setPanel(false)} title="Prototype controls"><Panel store={store} /></Sheet>}
      <Snackbar open={!!toast} autoHideDuration={2200} onClose={() => setToast(null)} message={toast} anchorOrigin={{ vertical: 'top', horizontal: 'center' }} sx={{ position: 'absolute' }} />
    </>
  );

  if (framed) {
    return (
      <PhoneFrame aside={<Panel store={store} />}>
        {screen}
        {overlays}
      </PhoneFrame>
    );
  }
  return (
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', position: 'relative', pt: 'env(safe-area-inset-top)' }}>
      {screen}
      {overlays}
      <Fab size="small" aria-label="Prototype controls" onClick={() => setPanel(true)} sx={{ position: 'fixed', left: 8, top: 'calc(env(safe-area-inset-top) + 76px)', opacity: 0.6, width: 36, height: 36, minHeight: 36 }}><SettingsRounded /></Fab>
    </Box>
  );
}

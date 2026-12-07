/**
 * The local prototype: every screen wired to the live store. On a desktop it sits in a phone
 * frame with a control panel beside it; on a phone it fills the screen (the ⚙ button opens
 * the panel). Links like #/j/SWEAT6?from=alex open the invite page, as a shared link would.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Fab from '@mui/material/Fab';
import GlobalStyles from '@mui/material/GlobalStyles';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import type { Sport } from '../domain/types';
import { cardName, pickOf, roleOf, rulesChanges, waitingOn, withCardRules } from '../domain/rules';
import { parseLink, type LinkTarget } from '../domain/invite';
import { DEFAULT_RULES } from '../fixtures/pools';
import { PhoneFrame, Sheet, type NavKey } from '../components/chrome';
import { CardScreen } from '../screens/CardScreen';
import { AddPickSheet, BoardScreen, GameScreen, SearchSheet, type Picked } from '../screens/BoardScreens';
import { BetsScreen, MemberScreen, RecordScreen } from '../screens/BetsRecord';
import { PlaceScreen, type PlaceScreenProps, type SlipState } from '../screens/PlaceScreen';
import type { SlipResult } from '../../../supabase/functions/_shared/fanduel.ts';
import { InboxScreen, JoinScreen, MemberSheet, PoolScreen, PoolSwitcherSheet, RulesScreen } from '../screens/PoolScreens';
import { CardLandingScreen, CodeScreen, InviteLandingScreen, LoadingScreen, NoGroupScreen, PhoneScreen, SetupScreen, WelcomeScreen, emptyDraft, type ProfileDraft } from '../screens/AuthScreens';
import { EditProfileScreen, ProfileScreen, ShareSheet } from '../screens/ProfileScreens';
import { dayCardsOf, useProtoStore, type AppStore, type Preset } from './store';
import { NewCardSheet } from '../components/cards';

type Route =
  | { kind: 'game'; gameId: string }
  | { kind: 'place' }
  | { kind: 'rules' }
  | { kind: 'cardRules'; name: string }
  | { kind: 'create' }
  | { kind: 'join' }
  | { kind: 'inbox' }
  | { kind: 'member'; personId: string }
  | { kind: 'profile'; personId: string }
  | { kind: 'editProfile' };

type AuthStep = 'welcome' | 'phone' | 'code' | 'setup' | 'join';

const CLOCKS: [string, string][] = [
  ['2026-12-06T15:00:00Z', 'Sun 10:00 AM · picks open'],
  ['2026-12-06T17:45:00Z', 'Sun 12:45 PM'],
  ['2026-12-06T18:30:00Z', 'Sun 1:30 PM'],
  ['2026-12-07T02:00:00Z', 'Sun 9:00 PM · games on'],
];
const PRESETS: [Preset, string][] = [
  ['empty', 'Empty card'], ['filling', '3 of 6 in, your pick open'], ['mine', 'Your pick is in'], ['full', 'Full, ready to lock'],
  ['published', 'Locked'], ['live', 'Live, 3 hit so far'], ['won', 'Settled: hit'], ['lost', 'Settled: missed'],
];

function Panel({ store, onInviteDemo }: { store: AppStore; onInviteDemo: () => void }) {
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
        {s.people.map((p) => (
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
      <Button size="small" variant="contained" onClick={onInviteDemo}>Open Alex’s invite as a new friend</Button>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Sign in with any number; (617) 555-0101–0107 are the sample friends. Any 6-digit code works.</Typography>
    </Stack>
  );
}

/** The sample prototype: made-up friends on this Mac's dev server, with the control panel. */
export function PrototypeApp(props: { framed?: boolean }) {
  const store = useProtoStore();
  return <App {...props} store={store} />;
}

/**
 * Every screen, wired to a store: the prototype's (sample friends, demo clock) or the real app's
 * (Clerk + Supabase, src/live). The screens can't tell the difference.
 */
export function App({ framed: framedProp, store }: { framed?: boolean; store: AppStore }) {
  const { s, pool, card, actions, live, message, personOf, account } = store;
  const wide = useMediaQuery('(min-width: 700px)');
  const framed = framedProp ?? wide;

  const [tab, setTab] = useState<NavKey>('card');
  const [stack, setStack] = useState<Route[]>([]);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [switcher, setSwitcher] = useState(false);
  /** The share sheet: a group invite, the card, or a nudge to one friend (texted from your own phone). */
  const [share, setShare] = useState<'group' | 'card' | { nudge: string } | null>(null);
  const [member, setMember] = useState<string | null>(null);
  const [newCard, setNewCard] = useState(false);
  const [panel, setPanel] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [sport, setSport] = useState<Sport | 'ALL'>('ALL');
  // Signing up / in.
  const [auth, setAuth] = useState<AuthStep>('welcome');
  const [phoneInput, setPhoneInput] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft);
  const [setupStep, setSetupStep] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A shared link opened on this device (#/j/CODE?from=handle or #/c/CARD?from=handle).
  // A shared link: prop-pool.com/j/CODE?from=… (or the prototype's #/j/CODE form).
  const linkHere = () => parseLink(window.location.pathname + window.location.search) ?? parseLink(window.location.hash);
  const [link, setLink] = useState<LinkTarget | null>(linkHere);

  useEffect(() => setStack([]), [s.poolId]);
  useEffect(() => { if (store.needsProfile && auth !== 'setup') { setDraft(emptyDraft()); setSetupStep(0); setAuth('setup'); } }, [store.needsProfile, auth]);
  useEffect(() => { if (message) setToast(message.text); }, [message]);
  useEffect(() => {
    const on = () => setLink(linkHere());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const push = (r: Route) => setStack((x) => [...x, r]);
  const pop = () => setStack((x) => x.slice(0, -1));
  const top = stack.at(-1);
  const unread = s.inbox.filter((i) => i.unread).length;
  const me = personOf(s.me);
  // Picks follow the card's own rules when it has them ("NBA only"); the group's rules stay the group's.
  const ctx = { pool: withCardRules(pool, card), card, me: s.me, now: s.now };
  const todayCards = store.todayCards;
  const chrome = { onNav: (k: NavKey) => { setTab(k); setStack([]); }, onSwitchPool: () => setSwitcher(true), onInbox: () => push({ kind: 'profile', personId: s.me }), unread, moreCards: Math.max(0, todayCards.length - 1) };
  const copy = (text: string) => { navigator.clipboard?.writeText(text).catch(() => {}); setToast('Copied'); };
  const openSearch = (q = '') => { setSearchQuery(q); setSearchOpen(true); };
  // Back to the plain address once a link is used (keeping ?live on this Mac).
  const clearLink = () => { setLink(null); window.history.replaceState(null, '', new URLSearchParams(window.location.search).has('live') ? '/?live' : '/'); };
  const myPools = s.pools.filter((p) => p.members.some((m) => m.personId === s.me));
  // Every card counts on the record (owner, 12-06): today's settled cards, then earlier ones.
  const settledOf = (poolId: string) => [...dayCardsOf(s, poolId).filter((c) => c.status === 'settled'), ...(s.history[poolId] ?? [])];
  const history = s.history[pool.id] ?? [];
  const settled = settledOf(pool.id);
  const taken = s.people.map((p) => p.handle).filter((h) => h !== me.handle);
  const linkPool = link?.kind === 'join' ? store.findPool(link.code) ?? null : link?.kind === 'card' ? s.pools.find((p) => dayCardsOf(s, p.id).some((c) => c.id === link.cardId)) ?? null : null;
  const linkInviter = link?.from ? s.people.find((p) => p.handle === link.from) : undefined;
  const startPhone = () => { setPhoneInput(''); setCode(''); setAuthError(null); setAuth('phone'); };
  const joinLinkedPool = () => {
    if (!linkPool) return;
    actions.joinPool(linkPool.id);
    setTab('card');
    setStack([]);
    setToast(`You’re in ${linkPool.name}`);
    clearLink();
  };
  const textMessage = (body: string) => {
    if (/iPhone|iPad|Android/i.test(navigator.userAgent)) window.location.href = `sms:&body=${encodeURIComponent(body)}`;
    else { copy(body); setToast('Message copied (Messages opens on a phone)'); }
  };
  // The message already holds the link: hand the share sheet that one text only, or Messages shows two link previews.
  const nativeShare = (text: string, url: string) => {
    const body = text.includes(url) ? text : `${text} ${url}`;
    if (navigator.share) navigator.share({ text: body }).catch(() => {});
    else copy(body);
  };

  // A game that has dropped off the board (started, or FanDuel took it down) just closes.
  const openGame = top?.kind === 'game' ? store.games.find((x) => x.id === top.gameId) : undefined;
  let screen: React.ReactNode;
  if (!store.ready) {
    screen = <LoadingScreen detail={store.loadingDetail} />;
  } else if (!s.signedIn) {
    // ---- Signed out: invite page (if a link was opened), welcome, phone, code, profile setup.
    if (auth === 'phone') {
      screen = (
        <PhoneScreen
          value={phoneInput}
          onChange={(v) => { setPhoneInput(v); setAuthError(null); }}
          onBack={() => setAuth('welcome')}
          context={linkPool ? `Joining ${linkPool.name}` : undefined}
          error={authError ?? undefined}
          busy={busy}
          onSubmit={async (e164) => {
            setBusy(true);
            const err = await store.auth.start(e164);
            setBusy(false);
            if (err) { setAuthError(err); return; }
            setPhone(e164);
            setCode('');
            setAuthError(null);
            setAuth('code');
          }}
        />
      );
    } else if (auth === 'code') {
      screen = (
        <CodeScreen
          phone={phone}
          value={code}
          onChange={setCode}
          onBack={() => setAuth('phone')}
          error={authError ?? undefined}
          busy={busy}
          note={store.demo ? undefined : ''}
          onResend={async () => { const err = await store.auth.resend(); setToast(err ?? (store.demo ? 'New code sent (prototype)' : 'New code sent')); }}
          onSubmit={async (typed) => {
            setBusy(true);
            const r = await store.auth.verify(typed, phone);
            setBusy(false);
            if (!r.ok) { setAuthError(r.error); setCode(''); return; }
            setAuthError(null);
            if (r.existing) {
              setAuth('welcome');
              setTab('card');
              if (link?.kind === 'join' && linkPool) joinLinkedPool();
              setToast('Welcome back');
            } else {
              setDraft(emptyDraft());
              setSetupStep(0);
              setAuth('setup');
            }
          }}
        />
      );
    } else if (auth === 'setup') {
      screen = (
        <SetupScreen
          draft={draft}
          onChange={setDraft}
          step={setupStep}
          onStep={setSetupStep}
          takenHandles={s.people.map((p) => p.handle)}
          onBack={() => setAuth('code')}
          onDone={async () => {
            await actions.completeSignUp(phone, draft, linkPool ? linkPool.code : undefined);
            setAuth('welcome');
            setTab('card');
            setStack([]);
            setToast(linkPool ? `Welcome to ${linkPool.name}, ${draft.name.split(' ')[0]}` : `Welcome, ${draft.name.split(' ')[0]}`);
            clearLink();
          }}
        />
      );
    } else if (auth === 'join') {
      const found = store.findPool(joinCode);
      screen = <JoinScreen code={joinCode} onCode={setJoinCode} pool={found} personOf={personOf} onBack={() => setAuth('welcome')} onJoin={() => { if (found) { setLink({ kind: 'join', code: found.code }); startPhone(); } }} />;
    } else if (link?.kind === 'card' && linkPool) {
      screen = <CardLandingScreen card={(link.kind === 'card' && dayCardsOf(s, linkPool.id).find((c) => c.id === link.cardId)) || s.cards[linkPool.id]} pool={linkPool} personOf={personOf} inviter={linkInviter} onJoin={() => { setLink({ kind: 'join', code: linkPool.code, from: link.from }); startPhone(); }} />;
    } else if (link) {
      screen = <InviteLandingScreen pool={linkPool} inviter={linkInviter} card={linkPool ? s.cards[linkPool.id] : undefined} personOf={personOf} onJoin={startPhone} onLogIn={startPhone} onBack={clearLink} />;
    } else {
      screen = <WelcomeScreen onContinue={startPhone} onJoin={() => { setJoinCode(''); setAuth('join'); }} />;
    }
  } else if (link && linkPool) {
    // ---- Signed in and opened a friend's link: one tap to join (or open) the group.
    const already = linkPool.members.some((m) => m.personId === s.me);
    screen = <InviteLandingScreen pool={linkPool} inviter={linkInviter} card={s.cards[linkPool.id]} personOf={personOf} signedIn alreadyMember={already} onJoin={() => { if (already) { actions.switchPool(linkPool.id); setTab('card'); clearLink(); } else joinLinkedPool(); }} onBack={clearLink} />;
  } else if (store.noGroup && top?.kind !== 'create' && top?.kind !== 'join' && top?.kind !== 'profile' && top?.kind !== 'editProfile') {
    // ---- Signed in, in no group yet: start one or join with a code.
    screen = <NoGroupScreen name={me.name} onCreate={() => push({ kind: 'create' })} onJoin={() => { setJoinCode(''); push({ kind: 'join' }); }} onProfile={() => push({ kind: 'profile', personId: s.me })} />;
  } else if (openGame) {
    screen = <GameScreen {...ctx} {...chrome} personOf={personOf} game={openGame} priceNote={store.priceNote} onBack={pop} onPick={setPicked} />;
  } else if (top?.kind === 'place') {
    screen = <PlaceRoute fetchSlip={store.fanduelSlip} card={card} pool={pool} me={s.me} games={store.games} personOf={personOf} onBack={pop} onCopy={copy} onOpenFanDuel={(url) => (store.demo ? setToast('Sample card: live, this opens FanDuel with the legs in its betslip.') : window.open(url, '_blank', 'noopener'))} />;
  } else if (top?.kind === 'rules') {
    screen = <RulesScreen rules={pool.rules} poolName={pool.name} onBack={pop} onSave={(r) => { actions.saveRules(r); pop(); setToast('Rules saved'); }} />;
  } else if (top?.kind === 'cardRules') {
    const name = top.name;
    screen = <RulesScreen forCard={name} poolName={pool.name} rules={pool.rules} onBack={pop} onSave={(r) => { actions.newCard(name, rulesChanges(pool.rules, r)); setStack([]); setTab('card'); setToast(`${name} started`); }} />;
  } else if (top?.kind === 'create') {
    screen = <RulesScreen creating rules={DEFAULT_RULES} onBack={pop} onSave={(r, name) => { actions.createPool(name, r); setTab('group'); setToast(`${name} created`); }} />;
  } else if (top?.kind === 'join') {
    const found = store.findPool(joinCode);
    screen = <JoinScreen code={joinCode} onCode={setJoinCode} pool={found} personOf={personOf} onBack={pop} onJoin={() => { if (found) { actions.joinPool(found.id); setTab('card'); setToast(`You joined ${found.name}`); } }} />;
  } else if (top?.kind === 'inbox') {
    screen = <InboxScreen items={s.inbox} personOf={personOf} onBack={pop} />;
  } else if (top?.kind === 'member') {
    screen = <MemberScreen pool={pool} cards={settled} personId={top.personId} me={s.me} personOf={personOf} onBack={pop} />;
  } else if (top?.kind === 'profile') {
    const person = personOf(top.personId);
    const isMe = top.personId === s.me;
    const shared = s.pools.filter((p) => p.members.some((m) => m.personId === top.personId) && (isMe || p.members.some((m) => m.personId === s.me)));
    screen = (
      <ProfileScreen
        person={person}
        isMe={isMe}
        account={isMe ? account : undefined}
        pools={shared}
        cards={Object.fromEntries(shared.map((p) => [p.id, settledOf(p.id)]))}
        unread={unread}
        onBack={pop}
        onInbox={() => { push({ kind: 'inbox' }); actions.readInbox(); }}
        onEdit={() => push({ kind: 'editProfile' })}
        onShare={() => setShare('group')}
        onOpenGroup={(id) => { actions.switchPool(id); setTab('card'); setStack([]); }}
        onNotify={actions.setNotify}
        onSignOut={() => { actions.signOut(); setAuth('welcome'); setStack([]); }}
        onDelete={() => { actions.deleteAccount(); setAuth('welcome'); setStack([]); setToast('Account deleted'); }}
      />
    );
  } else if (top?.kind === 'editProfile') {
    screen = (
      <EditProfileScreen
        draft={{ ...emptyDraft(), photoUrl: me.photoUrl ?? '', name: me.name, handle: me.handle, color: me.color, bio: me.bio ?? '', favoriteSports: me.favoriteSports ?? [], favoriteTeams: me.favoriteTeams ?? [] }}
        takenHandles={taken}
        onBack={pop}
        onSave={(d) => { actions.updateProfile(d); pop(); setToast('Profile saved'); }}
      />
    );
  } else if (tab === 'board') {
    screen = <BoardScreen {...ctx} {...chrome} games={store.games} priceNote={store.priceNote} personOf={personOf} sport={sport} onSport={setSport} onOpenGame={(g) => push({ kind: 'game', gameId: g.id })} onPick={setPicked} onSearch={openSearch} />;
  } else if (tab === 'bets') {
    screen = <BetsScreen {...chrome} pool={pool} today={card} history={history} me={s.me} personOf={personOf} />;
  } else if (tab === 'record') {
    screen = <RecordScreen {...chrome} pool={pool} cards={settled} today={card} me={s.me} personOf={personOf} onPerson={(id) => push({ kind: 'member', personId: id })} />;
  } else if (tab === 'group') {
    screen = <PoolScreen {...chrome} pool={pool} today={card} cards={todayCards} me={s.me} personOf={personOf} onRules={() => push({ kind: 'rules' })} onInvite={() => setShare('group')} onMember={setMember} onOpenCard={(id) => { actions.selectCard(id); setTab('card'); }} onNewCard={() => setNewCard(true)} pastCards={history.length}
      onDeleteGroup={() => { const name = pool.name; actions.deletePool(); setTab('card'); setToast(`${name} deleted`); }}
      onRename={(name) => { actions.renamePool(name); setToast(`Renamed to ${name}`); }}
      onLeaveGroup={() => { const name = pool.name; actions.leavePool(); setTab('card'); setToast(`You left ${name}`); }} />;
  } else {
    screen = (
      <CardScreen
        {...chrome}
        {...ctx}
        pool={pool}
        cards={todayCards}
        onPickCard={actions.selectCard}
        onNewCard={() => setNewCard(true)}
        games={store.games}
        personOf={personOf}
        live={live}
        onAdd={() => openSearch()}
        onRemove={actions.removeLeg}
        onPublish={() => { actions.publish(); setToast('Card locked. Picks are logged.'); }}
        onPlace={() => push({ kind: 'place' })}
        onInvite={() => setShare('group')}
        onShare={() => setShare('card')}
        onPerson={(id) => push({ kind: 'profile', personId: id })}
        onRules={() => push({ kind: 'rules' })}
        onNudge={(id) => setShare({ nudge: id })}
        onSetRole={(id, role) => { actions.setRole(id, role); setToast(`${personOf(id).name.split(' ')[0]} is ${role === 'organizer' ? 'an organizer' : 'a member'} now`); }}
        onSetOut={(id, out) => {
          actions.setOut(id, out);
          const who = id === s.me ? null : personOf(id).name.split(' ')[0];
          setToast(out ? (who ? `${who} is off ${cardName(card)}` : `You’re sitting out ${cardName(card)}`) : (who ? `${who} is back on` : 'You’re back on'));
        }}
        onDeleteCard={() => { const name = cardName(card); actions.deleteCard(); setToast(`${name} deleted`); }}
      />
    );
  }

  const inviteDemo = () => {
    actions.signOut();
    setAuth('welcome');
    setStack([]);
    window.location.hash = '#/j/SWEAT6?from=alex';
    setPanel(false);
  };

  const overlays = (
    <>
      <SearchSheet key={`${searchOpen}-${searchQuery}`} {...ctx} open={searchOpen} games={store.games} priceNote={store.priceNote} query={searchQuery} onClose={() => setSearchOpen(false)} onPick={setPicked} onOpenGame={(g) => { setSearchOpen(false); setTab('board'); setStack([{ kind: 'game', gameId: g.id }]); }} />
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
          setToast(`Added to ${card.name ?? pool.name}`);
        }}
      />
      <NewCardSheet
        key={`new-card-${newCard}`}
        open={newCard}
        pool={pool}
        existing={todayCards}
        onClose={() => setNewCard(false)}
        onCreate={({ name, customRules }) => {
          setNewCard(false);
          if (customRules) { push({ kind: 'cardRules', name }); return; }
          actions.newCard(name);
          setStack([]);
          setTab('card');
          setToast(`${name} started`);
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
      {s.signedIn && (
        <ShareSheet
          open={!!share}
          pool={pool}
          me={me}
          card={share === 'card' || (share && typeof share === 'object') ? card : undefined}
          nudge={share && typeof share === 'object' ? { to: personOf(share.nudge), waiting: waitingOn(card, withCardRules(pool, card)).length } : undefined}
          onClose={() => setShare(null)}
          onText={(body) => { textMessage(body); setShare(null); }}
          onShare={(text, url) => { nativeShare(text, url); setShare(null); }}
          onCopy={(url) => { copy(url); setShare(null); }}
        />
      )}
      <MemberSheet
        key={member ?? 'none'}
        person={member ? personOf(member) : null}
        role={pool.members.find((m) => m.personId === member)?.role ?? 'member'}
        onClose={() => setMember(null)}
        onRole={(r) => { if (member) { actions.setRole(member, r); setToast(`${personOf(member).name.split(' ')[0]} is ${r === 'organizer' ? 'an organizer' : 'a member'} now`); } setMember(null); }}
        onRemove={() => { if (member) { actions.removeMember(member); setToast(`${personOf(member).name.split(' ')[0]} was removed`); } setMember(null); }}
      />
      {store.demo && !framed && <Sheet open={panel} onClose={() => setPanel(false)} title="Prototype controls"><Panel store={store} onInviteDemo={inviteDemo} /></Sheet>}
      {/* Clerk's bot check for new sign-ups renders here when it needs to. */}
      {!store.demo && <Box id="clerk-captcha" sx={{ position: 'absolute', bottom: 96, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 2000 }} />}
      <Snackbar open={!!toast} autoHideDuration={2400} onClose={() => setToast(null)} message={toast} anchorOrigin={{ vertical: 'top', horizontal: 'center' }} sx={{ position: 'absolute' }} />
    </>
  );

  if (framed) {
    return (
      <PhoneFrame aside={store.demo ? <Panel store={store} onInviteDemo={inviteDemo} /> : undefined}>
        {screen}
        {overlays}
      </PhoneFrame>
    );
  }
  return (
    <Box sx={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', pt: 'env(safe-area-inset-top)', bgcolor: 'navy.main' /* behind the phone's status bar */ }}>
      {/* Pinned to the screen like an app: the page never scrolls or bounces; only each screen's middle scrolls. */}
      <GlobalStyles styles={{ 'html, body': { height: '100%', overflow: 'hidden', overscrollBehavior: 'none' }, body: { position: 'fixed', inset: 0 } }} />
      {screen}
      {overlays}
      {store.demo && <Fab size="small" aria-label="Prototype controls" onClick={() => setPanel(true)} sx={{ position: 'fixed', left: 8, top: 'calc(env(safe-area-inset-top) + 76px)', opacity: 0.6, width: 36, height: 36, minHeight: 36 }}><SettingsRounded /></Fab>}
    </Box>
  );
}

/** "Bet it yourself" with FanDuel's betslip link: asks for it on open and again when the card's legs change. */
function PlaceRoute({ fetchSlip, ...p }: PlaceScreenProps & { fetchSlip: (cardId: string) => Promise<SlipResult | { error: string }> }) {
  const [slip, setSlip] = useState<SlipState>({ status: 'loading' });
  const legsKey = p.card.legs.map((l) => l.id).join(',');
  // The store makes a new function each render: keep the latest without asking FanDuel again.
  const fetchRef = useRef(fetchSlip);
  fetchRef.current = fetchSlip;
  const cardId = p.card.id;
  const load = useCallback(() => {
    setSlip({ status: 'loading' });
    let live = true;
    fetchRef.current(cardId).then((r) => { if (live) setSlip('error' in r ? { status: 'error', message: r.error } : { status: 'ready', result: r }); });
    return () => { live = false; };
    // legsKey: ask again when the legs change.
  }, [cardId, legsKey]);
  useEffect(() => load(), [load]);
  return <PlaceScreen {...p} slip={slip} onRetrySlip={load} />;
}

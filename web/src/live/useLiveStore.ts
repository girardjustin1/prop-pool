/**
 * The real app's state: the same shape as the prototype's store (src/prototype/store.ts), so every screen
 * works unchanged, but backed by Clerk (who you are) and Supabase (groups, cards, picks).
 *
 * Reading: on sign-in it loads your profile, your groups and their members, today's card for each group
 * (made on first open) and past cards. Supabase Realtime pushes every pick, lock and join to each open phone;
 * a 15-second check and a check on waking cover anything missed.
 *
 * Writing: every change to a group, a card or a pick goes through a database function that checks the
 * organizer's rules (supabase/migrations). If the database says no — the card was locked a moment ago, the
 * card is full — the person sees its reason. Nothing is shown as saved until the database has it.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth, useClerk, useSignIn, useSignUp, useUser } from '@clerk/react';
import type { Account, Card, Game, Leg, NotifySettings, Person, Pick, Pool, Role, Rules } from '../domain/types';
import nflTeams from '../data/teams-nfl.json';
import nhlTeams from '../data/teams-nhl.json';
import nbaTeams from '../data/teams-nba.json';
import ncaaTeams from '../data/teams-ncaa.json';
import eplTeams from '../data/teams-epl.json';
import type { ProfileDraft } from '../screens/AuthScreens';
import type { InboxItem } from '../screens/PoolScreens';
import type { AppStore, LiveStatus, ProtoState } from '../prototype/store';
import { setTokenGetter, supabase, todayET } from './supabase';
import type { SlipResult } from '../../../supabase/functions/_shared/fanduel.ts';

const SAFETY_POLL_MS = 15_000;

/** The first error the page hits, for the slow-loading screen (a stuck sign-in is otherwise silent on a phone). */
let firstError = '';
if (typeof window !== 'undefined') {
  const note = (msg: unknown) => { if (!firstError) firstError = String(msg).slice(0, 160); };
  window.addEventListener('error', (e) => note(e.message || (e.target as HTMLScriptElement | null)?.src || 'script error'), true);
  window.addEventListener('unhandledrejection', (e) => note((e.reason as Error)?.message ?? e.reason));
}
/** How often the open app asks for FanDuel's board (the server reads TheRundown at most once a minute per sport). */
const BOARD_POLL_MS = 60_000;
/** How often an open app asks the grader to settle finished games (the grader runs at most every two minutes). */
const GRADE_POLL_MS = 3 * 60_000;

/** TheRundown's team abbreviations differ from ESPN's in places (Raiders LAS vs LV); use ours (logos, rosters). */
const OUR_ABBR: Record<string, Record<string, string>> = {
  NFL: Object.fromEntries((nflTeams as { teams: { name: string; abbr: string }[] }).teams.map((t) => [t.name.toLowerCase(), t.abbr])),
  NHL: Object.fromEntries((nhlTeams as { teams: { name: string; abbr: string }[] }).teams.map((t) => [t.name.toLowerCase(), t.abbr])),
  NBA: Object.fromEntries((nbaTeams as { teams: { name: string; abbr: string }[] }).teams.map((t) => [t.name.toLowerCase(), t.abbr])),
  // College teams are named by school ("Duke"), so they match on the school, not the (repeating) mascot.
  NCAAB: Object.fromEntries((ncaaTeams as { teams: { location: string; abbr: string }[] }).teams.map((t) => [t.location.toLowerCase(), t.abbr])),
  NCAAF: Object.fromEntries((ncaaTeams as { teams: { location: string; abbr: string }[] }).teams.map((t) => [t.location.toLowerCase(), t.abbr])),
  // Clubs by full name or short name ("Manchester United", "Man Utd").
  EPL: Object.fromEntries((eplTeams as { teams: { name: string; short: string; abbr: string }[] }).teams.flatMap((t) => [[t.name.toLowerCase(), t.abbr], [t.short.toLowerCase(), t.abbr]])),
};
/** TheRundown's school names that differ from ESPN's (checked on the 12-05 board). */
const SCHOOL_ALIAS: Record<string, string> = {
  'appalachian state': 'app state', 'nebraska omaha': 'omaha', 'md eastern shore': 'maryland eastern shore',
  'st. thomas - minnesota': 'st. thomas', 'presbyterian college': 'presbyterian', 'usc upstate': 'south carolina upstate',
  tarleton: 'tarleton state', "st. mary's": "saint mary's", 'texas a&m-cc': 'texas a&m-corpus christi', 'nicholls state': 'nicholls',
  'siu-edwardsville': 'siu edwardsville', 'boston univ.': 'boston university', 'mcneese state': 'mcneese', 'miami (fl)': 'miami',
  'csu northridge': 'cal state northridge', 'csu bakersfield': 'cal state bakersfield', 'new orleans': 'lsu new orleans',
  'sc state': 'south carolina state', albany: 'ualbany', "st. joseph's": "saint joseph's", 'southern mississippi': 'southern miss',
  seattle: 'seattle u', 'cal irvine': 'uc irvine',
};
function withOurAbbrs(g: Game): Game {
  const map = OUR_ABBR[g.sport];
  if (!map) return g;
  const key = (name: string) => { const k = name.toLowerCase(); return map[k] ?? map[SCHOOL_ALIAS[k] ?? ''] ?? map[k.replace(/^st\. /, 'saint ')] ?? map[k.replace(/ state$/, '')]; };
  const fix = (t: Game['away']) => ({ ...t, abbr: key(t.name) ?? t.abbr });
  return { ...g, away: fix(g.away), home: fix(g.home) };
}
interface BoardReply { date: string; games: Game[]; updatedAt: Record<string, string | null>; capped: boolean; errors: string[] }
/** A photo picked on the phone (data: URL) → uploaded to avatars/<uid>/; a stored address passes through; '' clears it. */
async function savePhoto(uid: string, photo: string | undefined): Promise<string | null> {
  if (!photo) return null;
  if (!photo.startsWith('data:')) return photo;
  const blob = await (await fetch(photo)).blob();
  const path = `${uid}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
  if (error) throw error;
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}
const timeET = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const LOCAL_KEY = 'prop-pool-live-v1';
const DEFAULT_NOTIFY: NotifySettings = { picks: true, lock: true, results: true, nudges: true };

// ---- rows as Supabase returns them -----------------------------------------------------------

interface ProfileRow { id: string; name: string; handle: string; color: string; photo_url: string | null; bio: string | null; favorite_sports: string[]; favorite_teams: string[]; created_at: string }
interface PoolRow { id: string; name: string; code: string; rules: Rules; created_by: string }
interface MemberRow { pool_id: string; person_id: string; role: Role; joined_at: string }
interface LegRow { id: string; card_id: string; person_id: string; pick: Pick; note: string | null; added_at: string; result: Leg['result']; grade_note?: string | null }
interface CardRow { id: string; pool_id: string; date: string; status: Card['status']; published_at: string | null; published_by: string | null; name?: string | null; rules?: Partial<Rules> | null; created_by?: string | null; created_at?: string; sitting_out?: string[] | null; legs?: LegRow[] }

const toPerson = (r: ProfileRow): Person => ({
  id: r.id, name: r.name, handle: r.handle, color: r.color, photoUrl: r.photo_url ?? undefined, bio: r.bio ?? undefined,
  favoriteSports: r.favorite_sports as Person['favoriteSports'], favoriteTeams: r.favorite_teams, joinedAt: todayET(new Date(r.created_at)),
});
const toLeg = (r: LegRow): Leg => ({ id: r.id, personId: r.person_id, pick: r.pick, note: r.note ?? undefined, addedAt: r.added_at, result: r.result, gradeNote: r.grade_note ?? undefined });
const toCard = (r: CardRow): Card => ({
  id: r.id, poolId: r.pool_id, date: r.date, status: r.status, publishedAt: r.published_at ?? undefined, publishedBy: r.published_by ?? undefined,
  name: r.name ?? undefined, rules: r.rules && Object.keys(r.rules).length ? r.rules : undefined, createdBy: r.created_by ?? undefined,
  sittingOut: r.sitting_out?.length ? r.sitting_out : undefined,
  legs: (r.legs ?? []).map(toLeg).sort((a, b) => a.addedAt.localeCompare(b.addedAt)),
});

/** A person we can't see (left the group, deleted their account): shown, never invented. */
const unknownPerson = (id: string): Person => (id.startsWith('member-') ? { id, name: 'Member', handle: '', color: '#c4cdd5' } : { id, name: 'Former member', handle: '', color: '#8a94a6' });
/** A group seen through its invite code before joining: name, size and rules only. */
const PREVIEW = 'code:';
/** Stand-ins while signed in but in no group yet (the app shows "Start or join a group" instead). */
const NO_POOL: Pool = { id: '', name: '', code: '', members: [], rules: { legsPerMember: 1, maxLegs: 6, lock: { kind: 'manual' }, sports: [], marketTypes: [], minPrice: null, maxPrice: null, oneLegPerGame: true } };
const NO_CARD: Card = { id: '', poolId: '', date: '', status: 'open', legs: [] };

interface Loaded {
  people: Person[];
  pools: Pool[];
  /** Today's first card per group. */
  cards: Record<string, Card>;
  /** All of today's cards per group, in the order they were started. */
  dayCards: Record<string, Card[]>;
  history: Record<string, Card[]>;
  notify: NotifySettings;
  hasProfile: boolean;
}
const EMPTY: Loaded = { people: [], pools: [], cards: {}, dayCards: {}, history: {}, notify: DEFAULT_NOTIFY, hasProfile: false };

/** Clerk errors carry a list of codes and messages; this gets a sentence a person can read. */
function clerkText(e: unknown): { codes: string[]; text: string } {
  const err = e as { code?: string; message?: string; longMessage?: string; errors?: { code?: string; message?: string; longMessage?: string }[] } | null;
  const codes = [err?.code, ...(err?.errors ?? []).map((x) => x.code)].filter(Boolean) as string[];
  const text = err?.errors?.[0]?.longMessage ?? err?.errors?.[0]?.message ?? err?.longMessage ?? err?.message ?? 'Something went wrong. Try again.';
  return { codes, text };
}

function readLocal(): { poolId: string; lastRead: string; cardId?: string } {
  try { return { poolId: '', lastRead: '', ...JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}') }; } catch { return { poolId: '', lastRead: '' }; }
}

export function useLiveStore(): AppStore {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const clerk = useClerk();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();

  const [data, setData] = useState<Loaded>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [local, setLocal] = useState(readLocal);
  const [previews, setPreviews] = useState<Record<string, Pool | null>>({});
  const asked = useRef(new Set<string>());
  const pending = useRef(new Set<string>());
  const [now, setNow] = useState(() => new Date().toISOString());
  const [live, setLive] = useState<LiveStatus>('connecting');
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);
  const [board, setBoard] = useState<BoardReply | null>(null);
  /** Why the last data load failed (Supabase's words), shown on the loading screen; cleared by a good load. */
  const [loadError, setLoadError] = useState('');
  const flow = useRef<'signIn' | 'signUp'>('signIn');
  const dataRef = useRef(data);
  dataRef.current = data;

  const say = useCallback((text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 })), []);
  useEffect(() => localStorage.setItem(LOCAL_KEY, JSON.stringify(local)), [local]);
  useEffect(() => { const t = window.setInterval(() => setNow(new Date().toISOString()), 30_000); return () => window.clearInterval(t); }, []);
  // Read the session from Clerk itself at each request, so a query right after sign-in already carries it.
  useEffect(() => { setTokenGetter(async () => (clerk.session ? (await clerk.session.getToken()) ?? null : null)); }, [clerk]);

  /** Everything this person can see, fresh from Supabase. */
  const load = useCallback(async () => {
    if (!isSignedIn || !userId) { setData(EMPTY); setLoaded(true); return; }
    const [people, pools, members, settings] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('pools').select('id,name,code,rules,created_by'),
      supabase.from('pool_members').select('*'),
      supabase.from('account_settings').select('notify').maybeSingle(),
    ]);
    const err = people.error ?? pools.error ?? members.error;
    if (err) { setLive('offline'); setLoadError(err.message); return; } // the 15-second check tries again
    const poolRows = (pools.data ?? []) as PoolRow[];
    const memberRows = (members.data ?? []) as MemberRow[];
    const today = todayET();
    // Today's card for each group (made on first open), then every card with its picks.
    await Promise.all(poolRows.map((p) => supabase.rpc('card_for', { p_pool: p.id, p_date: today })));
    const cardRows = poolRows.length
      ? ((await supabase.from('cards').select('*, legs(*)').in('pool_id', poolRows.map((p) => p.id)).order('date', { ascending: false }).limit(400)).data ?? []) as CardRow[]
      : [];
    const cards: Record<string, Card> = {};
    const dayCards: Record<string, Card[]> = {};
    const history: Record<string, Card[]> = {};
    for (const p of poolRows) { history[p.id] = []; dayCards[p.id] = []; }
    // Today's cards oldest first (the day's first card leads); every earlier card counts on the record.
    for (const c of [...cardRows].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))) {
      if (c.date === today) dayCards[c.pool_id]?.push(toCard(c));
      else if (c.date < today) history[c.pool_id]?.push(toCard(c));
    }
    for (const p of poolRows) { if (dayCards[p.id][0]) cards[p.id] = dayCards[p.id][0]; history[p.id].sort((a, b) => b.date.localeCompare(a.date)); }
    const profileRows = (people.data ?? []) as ProfileRow[];
    setData({
      people: profileRows.map(toPerson),
      pools: poolRows.map((p) => ({
        id: p.id, name: p.name, code: p.code, rules: p.rules,
        members: memberRows.filter((m) => m.pool_id === p.id).map((m) => ({ personId: m.person_id, role: m.role, joinedAt: todayET(new Date(m.joined_at)) })),
      })),
      cards,
      dayCards,
      history,
      notify: (settings.data?.notify as NotifySettings | undefined) ?? DEFAULT_NOTIFY,
      hasProfile: profileRows.some((r) => r.id === userId),
    });
    setLoadError('');
    setLoaded(true);
  }, [isSignedIn, userId]);

  // Load on sign-in; listen for friends' changes; check again every 15 s and on waking.
  useEffect(() => {
    if (!isLoaded) return;
    setLoaded(false);
    load();
    if (!isSignedIn) return;
    let timer: number | undefined;
    const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(load, 250); };
    const first = (id: string) => (dataRef.current.people.find((p) => p.id === id)?.name ?? 'Someone').split(' ')[0];
    const channel = supabase
      .channel(`prop-pool-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'legs' }, (e) => {
        const row = e.new as Partial<LegRow>;
        if (e.eventType === 'INSERT' && row.person_id && row.person_id !== userId) say(`${first(row.person_id)} added ${row.pick?.label ?? 'a pick'}`);
        soon();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cards' }, (e) => {
        const row = e.new as Partial<CardRow>;
        if (e.eventType === 'UPDATE' && row.status === 'published' && row.published_by && row.published_by !== userId) say(`${first(row.published_by)} locked ${row.name ?? 'the card'}`);
        if (e.eventType === 'INSERT' && row.name && row.created_by && row.created_by !== userId) say(`${first(row.created_by)} started ${row.name}`);
        if (e.eventType === 'DELETE') {
          const gone = Object.values(dataRef.current.dayCards).flat().find((c) => c.id === (e.old as Partial<CardRow>).id);
          if (gone) say(`${gone.name ?? 'Today’s card'} was deleted`);
        }
        soon();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pool_members' }, soon)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pools' }, soon)
      .subscribe((status) => setLive(status === 'SUBSCRIBED' ? 'live' : status === 'CLOSED' ? 'connecting' : 'offline'));
    const poll = window.setInterval(load, SAFETY_POLL_MS);
    const wake = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', wake);
    return () => { window.clearTimeout(timer); window.clearInterval(poll); document.removeEventListener('visibilitychange', wake); supabase.removeChannel(channel); };
  }, [isLoaded, isSignedIn, userId, load, say]);

  // FanDuel's board: on sign-in, then every minute while the app is on screen.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let stop = false;
    const get = async () => {
      if (document.visibilityState !== 'visible') return;
      // The board is FanDuel's public prices, no group data: called with the app's public key only (Supabase's
      // gateway checks its own sign-ins, not Clerk's, so a Clerk token there is refused).
      const reply = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/board`, {
        method: 'POST',
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string, 'Content-Type': 'application/json' },
        body: '{}',
      }).then((r) => (r.ok ? (r.json() as Promise<BoardReply>) : null)).catch(() => null);
      if (!stop && reply) setBoard({ ...reply, games: reply.games.map(withOurAbbrs) });
    };
    get();
    const t = window.setInterval(get, BOARD_POLL_MS);
    const wake = () => { if (document.visibilityState === 'visible') get(); };
    document.addEventListener('visibilitychange', wake);
    return () => { stop = true; window.clearInterval(t); document.removeEventListener('visibilitychange', wake); };
  }, [isLoaded, isSignedIn]);

  // Grading: ask the grader to settle finished games, on sign-in and every few minutes while the app is on screen.
  // Results arrive through the live feed like any other change. No group data goes in or out.
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    const grade = () => {
      if (document.visibilityState !== 'visible') return;
      fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/grade`, {
        method: 'POST',
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string, 'Content-Type': 'application/json' },
        body: '{}',
      }).catch(() => undefined);
    };
    grade();
    const t = window.setInterval(grade, GRADE_POLL_MS);
    document.addEventListener('visibilitychange', grade);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', grade); };
  }, [isLoaded, isSignedIn]);

  /** Run a database function; on refusal show its reason. Reloads either way. */
  const call = useCallback(async (fn: string, args: Record<string, unknown>): Promise<unknown | undefined> => {
    const { data: out, error } = await supabase.rpc(fn, args);
    if (error) { say(error.message); load(); return undefined; }
    await load();
    return out ?? null;
  }, [load, say]);

  const me = userId ?? '';
  const myPools = data.pools.filter((p) => p.members.some((m) => m.personId === me));
  const pool = myPools.find((p) => p.id === local.poolId) ?? myPools[0] ?? NO_POOL;
  const todayCards = data.dayCards[pool.id] ?? [];
  const card = todayCards.find((c) => c.id === local.cardId) ?? todayCards[0] ?? NO_CARD;
  const personOf = useCallback((id: string): Person => data.people.find((p) => p.id === id) ?? unknownPerson(id), [data.people]);

  // Inbox: today's picks and locks across your groups, newest first.
  const inbox: InboxItem[] = useMemo(() => {
    const items: InboxItem[] = [];
    for (const p of myPools) for (const c of data.dayCards[p.id] ?? []) {
      const where = c.name ? `${p.name} · ${c.name}` : p.name;
      for (const l of c.legs) items.push({ id: `leg-${l.id}`, personId: l.personId, text: `${personOf(l.personId).name.split(' ')[0]} added ${l.pick.label} to ${where}`, at: l.addedAt, unread: l.personId !== me && l.addedAt > local.lastRead });
      if (c.publishedAt) items.push({ id: `lock-${c.id}`, personId: c.publishedBy, text: `${c.publishedBy ? personOf(c.publishedBy).name.split(' ')[0] : 'An organizer'} locked ${c.name ? `${where}` : `${p.name}’s card`}: ${c.legs.length} legs.`, at: c.publishedAt, unread: c.publishedBy !== me && c.publishedAt > local.lastRead });
    }
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  }, [myPools, data.dayCards, personOf, me, local.lastRead]);

  const account: Account | undefined = isSignedIn ? { personId: me, phone: user?.primaryPhoneNumber?.phoneNumber ?? '', notify: data.notify } : undefined;
  const signedIn = Boolean(isSignedIn && data.hasProfile);
  const s: ProtoState = {
    people: data.people, accounts: account ? [account] : [], pools: data.pools, cards: data.cards, history: data.history,
    extra: Object.fromEntries(Object.entries(data.dayCards).map(([id, list]) => [id, list.slice(1)])),
    now, inbox, signedIn, me, poolId: pool.id, cardId: card.id,
  };

  // Look up groups by invite code (for links and the Join screen), once per code.
  const findPool = useCallback((code: string): Pool | null | undefined => {
    const c = code.trim().toUpperCase();
    if (c.length < 6) return undefined;
    const mine = data.pools.find((p) => p.code === c);
    if (mine) return mine;
    if (c in previews) return previews[c];
    pending.current.add(c); // looked up after this render (never while drawing), see below
    return undefined;
  }, [data.pools, previews]);

  // Codes asked for while drawing are looked up here, after the render, once each.
  useEffect(() => {
    for (const c of pending.current) {
      pending.current.delete(c);
      if (asked.current.has(c)) continue;
      asked.current.add(c);
      supabase.rpc('pool_preview', { p_code: c }).then(({ data: rows }) => {
        const r = (rows as { name: string; code: string; members: number; rules: Rules }[] | null)?.[0];
        setPreviews((x) => ({
          ...x,
          [c]: r ? { id: `${PREVIEW}${r.code}`, name: r.name, code: r.code, rules: r.rules, members: Array.from({ length: r.members }, (_, i) => ({ personId: `member-${i}`, role: 'member' as Role })) } : null,
        }));
      });
    }
  });

  const joinByCode = useCallback(async (code: string) => {
    const id = await call('join_pool', { p_code: code });
    if (typeof id === 'string') setLocal((l) => ({ ...l, poolId: id }));
  }, [call]);

  const auth = {
    /** Text a code to this number: signs in an existing account, or starts a new one. Returns an error sentence or null. */
    start: async (phone: string): Promise<string | null> => {
      const created = await signIn.create({ identifier: phone });
      if (!created.error) {
        flow.current = 'signIn';
        const sent = await signIn.phoneCode.sendCode();
        return sent.error ? clerkText(sent.error).text : null;
      }
      const { codes, text } = clerkText(created.error);
      if (!codes.includes('form_identifier_not_found')) return text;
      flow.current = 'signUp';
      const made = await signUp.create({ phoneNumber: phone });
      if (made.error) return clerkText(made.error).text;
      const sent = await signUp.verifications.sendPhoneCode();
      return sent.error ? clerkText(sent.error).text : null;
    },
    /** Check the texted code. existing: this number already has a profile here. */
    verify: async (code: string): Promise<{ ok: true; existing: boolean } | { ok: false; error: string }> => {
      if (flow.current === 'signIn') {
        const r = await signIn.phoneCode.verifyCode({ code });
        if (r.error) return { ok: false, error: clerkText(r.error).text };
        if (signIn.status !== 'complete') return { ok: false, error: 'This sign-in needs another step we don’t support yet.' };
        await signIn.finalize();
      } else {
        const r = await signUp.verifications.verifyPhoneCode({ code });
        if (r.error) return { ok: false, error: clerkText(r.error).text };
        if (signUp.status !== 'complete') return { ok: false, error: 'This sign-up needs another step we don’t support yet.' };
        await signUp.finalize();
      }
      const { data: mine } = await supabase.from('profiles').select('id').limit(1).maybeSingle();
      return { ok: true, existing: Boolean(mine) };
    },
    resend: async (): Promise<string | null> => {
      const sent = flow.current === 'signIn' ? await signIn.phoneCode.sendCode() : await signUp.verifications.sendPhoneCode();
      return sent.error ? clerkText(sent.error).text : null;
    },
  };

  const noop = () => {};
  return {
    s,
    pool,
    card,
    todayCards,
    personOf,
    account,
    live,
    devices: 1,
    message,
    demo: false,
    loadingDetail: `Sign-in ${clerk.status ?? (isLoaded ? 'ready' : 'loading')} · data ${loaded ? 'ready' : 'loading'}${loadError ? ` · ${loadError}` : ''}${firstError ? ` · ${firstError}` : ''}`,
    games: board?.games ?? [],
    priceNote: (() => {
      if (!board) return 'Loading FanDuel’s board…';
      const times = Object.values(board.updatedAt).filter(Boolean) as string[];
      const last = times.sort().at(-1);
      const when = last ? ` Updated ${timeET(last)} ET.` : '';
      if (board.capped) return `FanDuel prices via TheRundown, paused for today at the usage limit.${when}`;
      if (!board.games.length) return 'No NFL, NBA or NHL games left on FanDuel today.';
      return `FanDuel prices via TheRundown, refreshed every minute.${when}`;
    })(),
    /** FanDuel's betslip with every leg of a card, from the `fanduel-link` Edge Function (The Odds API's FanDuel ids). */
    fanduelSlip: async (cardId: string): Promise<SlipResult | { error: string }> => {
      try {
        const r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fanduel-link`, {
          method: 'POST',
          headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string, 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId }),
        });
        const body = await r.json().catch(() => null);
        return r.ok && body ? (body as SlipResult) : { error: body?.error ?? `FanDuel lookup failed (${r.status})` };
      } catch {
        return { error: 'No connection. Try again.' };
      }
    },
    ready: isLoaded && loaded,
    needsProfile: Boolean(isLoaded && isSignedIn && loaded && !data.hasProfile),
    noGroup: signedIn && myPools.length === 0,
    auth,
    findPool,
    actions: {
      reset: noop,
      setMe: noop,
      setNow: noop,
      signIn: noop,
      signOut: () => { clerk.signOut(); setData(EMPTY); },
      signInWithPhone: () => 'new' as const,
      /** Finish sign-up: the profile, notification settings, then the group from the invite link (if any). */
      completeSignUp: async (_phone: string, d: ProfileDraft, joinCode?: string) => {
        const photo = await savePhoto(me, d.photoUrl).catch(() => { say('Your photo didn’t upload; you can add it from your profile.'); return null; });
        const { error } = await supabase.from('profiles').insert({
          photo_url: photo,
          name: d.name.trim(), handle: d.handle.toLowerCase(), color: d.color, bio: d.bio.trim() || null,
          favorite_sports: d.favoriteSports, favorite_teams: d.favoriteTeams,
        });
        if (error) { say(error.code === '23505' ? 'That handle is taken. Try another.' : error.message); return; }
        await supabase.from('account_settings').upsert({ person_id: me, notify: d.notify });
        if (joinCode) await joinByCode(joinCode);
        else await load();
      },
      updateProfile: async (d: ProfileDraft) => {
        let photo: string | null;
        try { photo = await savePhoto(me, d.photoUrl); } catch (e) { say(`Photo didn’t upload: ${(e as Error).message}`); return; }
        const { error } = await supabase.from('profiles').update({
          photo_url: photo,
          name: d.name.trim(), handle: d.handle.toLowerCase(), color: d.color, bio: d.bio.trim() || null,
          favorite_sports: d.favoriteSports, favorite_teams: d.favoriteTeams,
        }).eq('id', me);
        if (error) say(error.code === '23505' ? 'That handle is taken. Try another.' : error.message);
        await load();
      },
      setNotify: async (n: NotifySettings) => {
        setData((x) => ({ ...x, notify: n }));
        const { error } = await supabase.from('account_settings').upsert({ person_id: me, notify: n, updated_at: new Date().toISOString() });
        if (error) { say(error.message); load(); }
      },
      deleteAccount: async () => {
        const { error } = await supabase.rpc('delete_me');
        if (error) { say(error.message); return; }
        await user?.delete().catch(() => say('Your profile is gone, but the sign-in couldn’t be removed. Sign out and ask the organizer.'));
        setData(EMPTY);
      },
      switchPool: (poolId: string) => setLocal((l) => ({ ...l, poolId, cardId: undefined })),
      selectCard: (cardId: string) => setLocal((l) => ({ ...l, cardId })),
      newCard: async (name: string, rules?: Partial<Rules>) => {
        const made = (await call('create_card', { p_pool: pool.id, p_name: name, p_rules: rules && Object.keys(rules).length ? rules : null, p_date: todayET() })) as CardRow | undefined | null;
        if (made?.id) setLocal((l) => ({ ...l, cardId: made.id }));
      },
      readInbox: () => setLocal((l) => ({ ...l, lastRead: new Date().toISOString() })),
      addLeg: async (pick: Pick, noteText: string) => { await call('add_leg', { p_card: card.id, p_pick: pick, p_note: noteText || null }); },
      removeLeg: async (legId: string) => { await call('remove_leg', { p_leg: legId }); },
      /** Take someone off the card being viewed (they sit it out; their picks come off) or put them back. */
      setOut: async (personId: string, out: boolean) => { await call('set_out', { p_card: card.id, p_person: personId, p_out: out }); },
      /** Delete the card being viewed (open cards only); the app moves to the day's next card. */
      deleteCard: async () => {
        const gone = card.id;
        const done = await call('delete_card', { p_card: gone });
        if (done !== undefined) setLocal((l) => (l.cardId === gone ? { ...l, cardId: undefined } : l));
      },
      publish: async () => { await call('lock_card', { p_card: card.id }); },
      saveRules: async (rules: Rules) => { await call('save_rules', { p_pool: pool.id, p_rules: rules }); },
      createPool: async (name: string, rules: Rules) => {
        const made = (await call('create_pool', { p_name: name, p_rules: rules })) as PoolRow | undefined;
        if (made?.id) setLocal((l) => ({ ...l, poolId: made.id }));
      },
      joinPool: async (poolId: string) => {
        if (poolId.startsWith(PREVIEW)) await joinByCode(poolId.slice(PREVIEW.length));
        else setLocal((l) => ({ ...l, poolId }));
      },
      setRole: async (personId: string, role: Role) => { await call('set_role', { p_pool: pool.id, p_person: personId, p_role: role }); },
      removeMember: async (personId: string) => { await call('remove_member', { p_pool: pool.id, p_person: personId }); },
      /** Delete the group being viewed, for everyone (organizers). The app moves to another group, or "Start or join a group". */
      deletePool: async () => {
        const gone = pool.id;
        const done = await call('delete_pool', { p_pool: gone });
        if (done !== undefined) setLocal((l) => (l.poolId === gone ? { ...l, poolId: '', cardId: undefined } : l));
      },
      /** Rename the group being viewed (organizers). */
      renamePool: async (name: string) => { await call('rename_pool', { p_pool: pool.id, p_name: name }); },
      /** Leave the group being viewed. */
      leavePool: async () => {
        const gone = pool.id;
        const done = await call('remove_member', { p_pool: gone, p_person: me });
        if (done !== undefined) setLocal((l) => (l.poolId === gone ? { ...l, poolId: '', cardId: undefined } : l));
      },
    },
  };
}

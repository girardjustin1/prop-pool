/**
 * The prototype's state, live across devices.
 *
 * Shared (the group's): pools, cards, history, inbox, the demo clock. It lives on the dev
 * server (live-server.ts) and every change is pushed to every open phone and tab at once —
 * lock the card on the Mac and your phone shows it locked within a second.
 * Local (this device's): who you're viewing as, which group, signed in.
 *
 * Writes name the version they're based on. If someone else changed the card first, the
 * server answers with the latest state and the action replays on top of it, with the rules
 * checked again: a pick that arrives after the organizer locked the card is refused, and the
 * person is told. Without the dev server (Storybook) it runs on this browser alone.
 * When Supabase is hooked up, this becomes Supabase Realtime; the screens don't change.
 */
import type { SlipResult } from '../../../supabase/functions/_shared/fanduel.ts';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Account, Card, NotifySettings, Person, Pick, Pool, Role, Rules } from '../domain/types';
import { canAdd, canDeleteCard, canDeletePool, canLeave, canPublish, canSetOut, cardName, withCardRules } from '../domain/rules';
import { ACCOUNTS, CARDS, HISTORY, ME, NOW, PEOPLE, POOLS, TODAY, personById } from '../fixtures/pools';
import { GAMES } from '../fixtures/games';
import type { ProfileDraft } from '../screens/AuthScreens';
import type { InboxItem } from '../screens/PoolScreens';

export interface ProtoShared {
  /** Everyone's public profile. */
  people: Person[];
  /** Private: phone + notification switches (the prototype keeps them here; Clerk/Supabase later). */
  accounts: Account[];
  pools: Pool[];
  /** Today's first card per pool. */
  cards: Record<string, Card>;
  /** Today's other cards per pool, oldest first (anyone in the group can start one). */
  extra: Record<string, Card[]>;
  history: Record<string, Card[]>;
  now: string;
  inbox: InboxItem[];
}

export interface ProtoLocal {
  signedIn: boolean;
  /** Who this device is viewing as. */
  me: string;
  poolId: string;
  /** The card this device is looking at (today's first card when unset or gone). */
  cardId?: string;
}

export type ProtoState = ProtoShared & ProtoLocal;

/** connecting → live (pushes arriving) · offline (reconnecting) · local (no server: this browser only). */
export type LiveStatus = 'connecting' | 'live' | 'offline' | 'local';

const SHARED_KEY = 'prop-pool-prototype-v3';
const LOCAL_KEY = 'prop-pool-device-v1';
/** The safety net: re-check this often in case a push was missed (a phone asleep, a dropped connection). */
const SAFETY_POLL_MS = 15_000;

export type Preset = keyof typeof CARDS;

export function initialShared(preset: Preset = 'filling'): ProtoShared {
  return {
    people: structuredClone(PEOPLE),
    accounts: structuredClone(ACCOUNTS),
    pools: structuredClone(POOLS),
    cards: {
      [POOLS[0].id]: structuredClone(CARDS[preset]),
      [POOLS[1].id]: { id: 'c-office', poolId: POOLS[1].id, date: TODAY, status: 'open', legs: [] },
      [POOLS[2].id]: { id: 'c-degens', poolId: POOLS[2].id, date: TODAY, status: 'open', legs: [] },
    },
    extra: {},
    history: { [POOLS[0].id]: structuredClone(HISTORY), [POOLS[1].id]: [], [POOLS[2].id]: [] },
    now: preset === 'live' || preset === 'won' || preset === 'lost' ? '2026-12-07T02:00:00Z' : NOW,
    inbox: [
      { id: 'i1', personId: 'tony', text: 'Tony added Saquon Barkley anytime TD to Sunday Sweat', at: '2026-12-06T14:40:00Z', unread: true },
      { id: 'i2', personId: 'dee', text: 'Dee added Nikola Jokic Over 9.5 assists', at: '2026-12-06T14:25:00Z', unread: true },
      { id: 'i3', text: 'Sunday Sweat’s card is open. Add your pick.', at: '2026-12-06T13:00:00Z' },
    ],
  };
}

const initialLocal = (): ProtoLocal => ({ signedIn: true, me: ME, poolId: POOLS[0].id });

function read<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    /* fall through */
  }
  return fallback();
}

/** States saved before profiles existed get the sample people and accounts. */
const normalize = (state: Partial<ProtoShared>): ProtoShared => ({ ...initialShared(), ...state, people: state.people ?? structuredClone(PEOPLE), accounts: state.accounts ?? structuredClone(ACCOUNTS) });

const split = (s: ProtoState): [ProtoShared, ProtoLocal] => {
  const { signedIn, me, poolId, cardId, ...shared } = s;
  return [shared, { signedIn, me, poolId, cardId }];
};

/** Today's cards for a group: the first, then the others in the order they were started. */
export const dayCardsOf = (x: ProtoShared, poolId: string): Card[] => [x.cards[poolId], ...(x.extra?.[poolId] ?? [])].filter(Boolean);
/** The card a device is looking at in its group. */
const viewing = (x: ProtoState): Card => { const all = dayCardsOf(x, x.poolId); return all.find((c) => c.id === x.cardId) ?? all[0]; };

/** One id per open tab, so a device doesn't announce its own changes back to itself. */
const DEVICE = Math.random().toString(36).slice(2, 10);

let legSeq = 1000 + Math.floor(Math.random() * 100000);
const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
let peopleNow: Person[] = PEOPLE;
const personOfNow = (id: string): Person => peopleNow.find((p) => p.id === id) ?? personById(id);
const first = (id: string) => personOfNow(id).name.split(' ')[0];

/** What changed on this group's card, in a line, for the "live" toast. */
function describe(prev: ProtoShared, next: ProtoShared, poolId: string): string | null {
  const before = dayCardsOf(prev, poolId);
  const started = dayCardsOf(next, poolId).find((c) => !before.some((x) => x.id === c.id));
  if (started) return `${started.createdBy ? first(started.createdBy) : 'Someone'} started ${cardName(started)}`;
  const b = dayCardsOf(next, poolId).find((c) => { const a = before.find((x) => x.id === c.id); return a && (a.status !== c.status || a.legs.length !== c.legs.length); });
  const a = b && before.find((x) => x.id === b.id);
  if (!a || !b) return next.inbox[0]?.id !== prev.inbox[0]?.id ? next.inbox[0]?.text ?? null : null;
  if (a.status === 'open' && (b.status === 'published' || b.status === 'locked')) return `${b.publishedBy ? first(b.publishedBy) : 'An organizer'} locked ${cardName(b) === 'Today’s card' ? 'the card' : cardName(b)}`;
  if (b.legs.length > a.legs.length) {
    const added = b.legs.find((l) => !a.legs.some((x) => x.id === l.id));
    return added ? `${first(added.personId)} added ${added.pick.label}` : 'A pick was added';
  }
  if (b.legs.length < a.legs.length) return 'A pick was removed';
  if (next.inbox[0]?.id !== prev.inbox[0]?.id) return next.inbox[0]?.text ?? null;
  return null;
}

type Action = (s: ProtoState) => ProtoState | null;

export function useProtoStore() {
  const [shared, setSharedState] = useState<ProtoShared>(() => normalize(read<Partial<ProtoShared>>(SHARED_KEY, () => initialShared())));
  const [local, setLocalState] = useState<ProtoLocal>(() => read(LOCAL_KEY, initialLocal));
  const [live, setLive] = useState<LiveStatus>('connecting');
  const [devices, setDevices] = useState(1);
  /** The latest message for a toast: a friend's change arriving, or your own action refused. */
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);
  const sharedRef = useRef(shared);
  const localRef = useRef(local);
  const version = useRef(0);
  const liveRef = useRef<LiveStatus>('connecting');

  const say = useCallback((text: string) => setMessage((m) => ({ text, n: (m?.n ?? 0) + 1 })), []);
  const setShared = useCallback((s: ProtoShared) => { sharedRef.current = s; setSharedState(s); }, []);
  const setLocal = useCallback((l: ProtoLocal) => { localRef.current = l; setLocalState(l); }, []);
  const setStatus = useCallback((s: LiveStatus) => { liveRef.current = s; setLive(s); }, []);

  useEffect(() => localStorage.setItem(SHARED_KEY, JSON.stringify(shared)), [shared]);
  useEffect(() => localStorage.setItem(LOCAL_KEY, JSON.stringify(local)), [local]);

  const post = useCallback(async (state: ProtoShared, force = false) => {
    const res = await fetch('/api/live', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: version.current, state, from: DEVICE, force }) });
    return res;
  }, []);

  /** A newer state from the server: take it, and say what a friend changed. */
  const receive = useCallback((v: number, raw: Partial<ProtoShared> | null, from: string) => {
    const state = raw ? normalize(raw) : null;
    if (state === null) {
      // A freshly started server with no card yet: give it ours.
      if (liveRef.current !== 'local') post(sharedRef.current, true).then(async (r) => { if (r.ok) version.current = (await r.json()).version; });
      return;
    }
    if (v <= version.current) return;
    version.current = v;
    const text = from !== DEVICE && from !== 'server' ? describe(sharedRef.current, state, localRef.current.poolId) : null;
    setShared(state);
    if (text) say(text);
  }, [post, say, setShared]);

  // Connect: load the shared card, then listen for pushes; re-check every 15 s and on wake.
  useEffect(() => {
    let es: EventSource | null = null;
    let stopped = false;
    const check = () =>
      fetch('/api/live', { cache: 'no-store' })
        .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : Promise.reject(new Error('no live server'))))
        .then((d: { version: number; state: Partial<ProtoShared> | null; clients: number }) => { receive(d.version, d.state, 'server'); setDevices(Math.max(1, d.clients)); });
    check()
      .then(() => {
        if (stopped) return;
        es = new EventSource('/api/live/events');
        es.onopen = () => setStatus('live');
        es.onerror = () => setStatus('offline');
        es.onmessage = (e) => {
          const d = JSON.parse(e.data);
          if (d.type === 'presence') return setDevices(Math.max(1, d.clients));
          receive(d.version, d.state, d.from);
        };
      })
      .catch(() => setStatus('local'));
    const poll = window.setInterval(() => { if (liveRef.current !== 'local') check().catch(() => setStatus('offline')); }, SAFETY_POLL_MS);
    const wake = () => { if (document.visibilityState === 'visible' && liveRef.current !== 'local') check().catch(() => {}); };
    document.addEventListener('visibilitychange', wake);
    return () => { stopped = true; es?.close(); window.clearInterval(poll); document.removeEventListener('visibilitychange', wake); };
  }, [receive, setStatus]);

  /**
   * Run an action: apply it here at once, then send it. If a friend changed the card first,
   * replay it on their version (rules re-checked); an action that no longer applies returns
   * null and the person hears `refused`.
   */
  const update = useCallback(async (f: Action, refused?: string) => {
    const before = sharedRef.current;
    const next = f({ ...structuredClone(before), ...localRef.current });
    if (!next) { if (refused) say(refused); return; }
    const [s, l] = split(next);
    setLocal(l);
    if (JSON.stringify(s) === JSON.stringify(before)) return; // only this device's view changed
    setShared(s);
    if (liveRef.current === 'local') return;
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        const res = await post(sharedRef.current);
        if (res.ok) { version.current = (await res.json()).version; return; }
        if (res.status !== 409) return;
        const latest = (await res.json()) as { version: number; state: Partial<ProtoShared> };
        version.current = latest.version;
        const base = normalize(latest.state);
        const again = f({ ...structuredClone(base), ...localRef.current });
        if (!again) { setShared(base); if (refused) say(refused); return; }
        setShared(split(again)[0]);
      }
    } catch {
      setStatus('offline');
    }
  }, [post, say, setLocal, setShared, setStatus]);

  peopleNow = shared.people;
  const s: ProtoState = { ...shared, ...local };
  const personOf = (id: string): Person => shared.people.find((p) => p.id === id) ?? personById(id);
  const account = shared.accounts.find((a) => a.personId === local.me);
  const pool = s.pools.find((p) => p.id === s.poolId) ?? s.pools[0];
  const todayCards = dayCardsOf(shared, pool.id);
  const card = todayCards.find((c) => c.id === local.cardId) ?? todayCards[0];
  const note = (x: ProtoState, text: string, personId?: string) => {
    x.inbox.unshift({ id: `i${Date.now()}-${DEVICE}`, text, personId, at: x.now, unread: true });
  };
  const poolOf = (x: ProtoState) => x.pools.find((p) => p.id === x.poolId)!;

  const signInWithPhone = (phone: string): 'existing' | 'new' => {
    const acct = sharedRef.current.accounts.find((a) => a.phone === phone);
    if (!acct) return 'new';
    update((x) => {
      x.me = acct.personId;
      x.signedIn = true;
      const firstPool = x.pools.find((pl) => pl.members.some((m) => m.personId === acct.personId));
      if (firstPool) x.poolId = firstPool.id;
      return x;
    });
    return 'existing';
  };

  return {
    s,
    pool,
    card,
    /** Today's cards in this group (the first, then any others started), and the one being viewed is `card`. */
    todayCards,
    personOf,
    account,
    live,
    devices,
    message,
    /** The sample prototype: made-up friends, a demo clock, a control panel. The real app says false. */
    demo: true,
    /** The board: the sample Sunday here; FanDuel via TheRundown in the real app. */
    games: GAMES,
    /** Where prices come from, for the line under the board (undefined: the sample note). */
    priceNote: undefined as string | undefined,
    /** Loaded and ready to show (the real app waits for Clerk and Supabase). */
    ready: true,
    /** While loading takes too long: what's stuck, shown small on the loading screen (the real app: Clerk's status). */
    loadingDetail: undefined as string | undefined,
    /** Signed in but no profile yet (the real app: verified a number, never finished the profile). */
    needsProfile: false,
    /** Signed in but in no group yet. The sample friends always are. */
    noGroup: false,
    /** Phone sign-in. The prototype accepts any number and any 6-digit code. Errors come back as text. */
    auth: {
      start: async (_phone: string): Promise<string | null> => null,
      verify: async (_code: string, phone: string): Promise<{ ok: true; existing: boolean } | { ok: false; error: string }> => ({ ok: true, existing: signInWithPhone(phone) === 'existing' }),
      resend: async (): Promise<string | null> => null,
    },
    /**
     * FanDuel's betslip with every leg of a card. The real app asks the `fanduel-link` Edge Function; the sample
     * says one leg was taken down, after a short wait, so every state can be seen.
     */
    fanduelSlip: async (cardId: string): Promise<SlipResult | { error: string }> => {
      await new Promise((r) => setTimeout(r, 700));
      const c = [...Object.values(shared.cards), ...Object.values(shared.extra ?? {}).flat()].find((x) => x.id === cardId);
      const legs = c?.legs ?? [];
      return {
        url: legs.length > 1 ? 'https://sportsbook.fanduel.com/' : null,
        found: Math.max(0, legs.length - 1),
        total: legs.length,
        legs: legs.map((l, i) => (i === 0 ? { legId: l.id, ok: false, reason: 'FanDuel isn’t offering this bet now' } : { legId: l.id, ok: true })),
        madeAt: new Date().toISOString(),
      };
    },
    /** A group by its invite code: the group, null (no such code) or undefined (still looking). */
    findPool: (code: string): Pool | null | undefined => (code.length >= 6 ? shared.pools.find((p) => p.code === code.toUpperCase()) ?? null : undefined),
    actions: {
      reset: (preset?: Preset) => {
        const fresh = initialShared(preset);
        setShared(fresh);
        if (liveRef.current !== 'local') post(fresh, true).then(async (r) => { if (r.ok) version.current = (await r.json()).version; }).catch(() => {});
      },
      setMe: (me: string) => update((x) => ({ ...x, me })),
      setNow: (now: string) => update((x) => ({ ...x, now })),
      signIn: () => update((x) => ({ ...x, signedIn: true })),
      signOut: () => update((x) => ({ ...x, signedIn: false })),
      /** A verified number: an existing account signs straight in ('existing'); a new one goes on to make a profile ('new'). */
      signInWithPhone,
      /** Finish sign-up: the profile, the private account, then the group from the invite link (if any). */
      completeSignUp: (phone: string, d: ProfileDraft, joinCode?: string) =>
        update((x) => {
          const id = `u-${d.handle.toLowerCase()}-${Date.now() % 100000}`;
          x.people.push({ id, name: d.name.trim(), handle: d.handle, color: d.color, photoUrl: d.photoUrl || undefined, bio: d.bio.trim() || undefined, favoriteSports: d.favoriteSports, favoriteTeams: d.favoriteTeams, joinedAt: TODAY });
          x.accounts.push({ personId: id, phone, notify: d.notify });
          x.me = id;
          x.signedIn = true;
          const pl = joinCode ? x.pools.find((pp) => pp.code === joinCode.toUpperCase()) : undefined;
          if (pl) {
            pl.members.push({ personId: id, role: 'member', joinedAt: TODAY });
            x.poolId = pl.id;
            x.inbox.unshift({ id: `i${Date.now()}-${DEVICE}`, text: `${d.name.trim().split(' ')[0]} joined ${pl.name}`, personId: id, at: x.now, unread: true });
          }
          return x;
        }),
      updateProfile: (d: ProfileDraft) =>
        update((x) => {
          const me = x.people.find((pp) => pp.id === x.me);
          if (me) Object.assign(me, { name: d.name.trim(), handle: d.handle, color: d.color, bio: d.bio.trim() || undefined, photoUrl: d.photoUrl || undefined });
          return x;
        }),
      setNotify: (n: NotifySettings) =>
        update((x) => {
          const a = x.accounts.find((aa) => aa.personId === x.me);
          if (a) a.notify = n;
          return x;
        }),
      deleteAccount: () =>
        update((x) => {
          const id = x.me;
          x.accounts = x.accounts.filter((a) => a.personId !== id);
          x.pools.forEach((pl) => { pl.members = pl.members.filter((m) => m.personId !== id); });
          // Their past picks stay on settled cards (the group's record), shown as a former member.
          x.signedIn = false;
          return x;
        }),
      switchPool: (poolId: string) => update((x) => ({ ...x, poolId, cardId: undefined })),
      /** Look at another of today's cards. */
      selectCard: (cardId: string) => update((x) => ({ ...x, cardId })),
      /** Start another card for today (anyone in the group). `rules`: what it changes from the group's. Names don't repeat in a day. */
      newCard: (name: string, rules?: Partial<Rules>) =>
        update((x) => {
          const clean = name.trim().slice(0, 24);
          if (!clean || dayCardsOf(x, x.poolId).some((c) => cardName(c).toLowerCase() === clean.toLowerCase())) return null;
          const id = `c-${x.poolId}-${Date.now() % 1000000}`;
          (x.extra[x.poolId] ??= []).push({ id, poolId: x.poolId, date: TODAY, status: 'open', name: clean, rules: rules && Object.keys(rules).length ? rules : undefined, createdBy: x.me, legs: [] });
          x.cardId = id;
          note(x, `${first(x.me)} started ${clean}`, x.me);
          return x;
        }, 'There’s already a card with that name today.'),
      readInbox: () => update((x) => ({ ...x, inbox: x.inbox.map((i) => ({ ...i, unread: false })) })),
      addLeg: (pick: Pick, noteText: string) =>
        update((x) => {
          const c = viewing(x);
          if (!canAdd(c, withCardRules(poolOf(x), c), x.me, pick, x.now).ok) return null; // locked (or full) a moment ago
          c.legs.push({ id: `leg-${++legSeq}`, personId: x.me, pick, note: noteText || undefined, addedAt: x.now, result: 'pending' });
          if (c.sittingOut?.includes(x.me)) c.sittingOut = c.sittingOut.filter((id) => id !== x.me); // adding a pick puts you back on
          note(x, `${first(x.me)} added ${pick.label}`, x.me);
          return x;
        }, 'The card was locked before your pick went in.'),
      removeLeg: (legId: string) =>
        update((x) => {
          const c = viewing(x);
          if (c.status !== 'open') return null;
          c.legs = c.legs.filter((l) => l.id !== legId);
          return x;
        }, 'The card is locked; picks can’t change now.'),
      /** Take someone off the card being viewed, or put them back. Their picks come off with them. */
      setOut: (personId: string, out: boolean) =>
        update((x) => {
          const c = viewing(x);
          if (!canSetOut(c, withCardRules(poolOf(x), c), x.me, personId).ok) return null;
          const now = new Set(c.sittingOut ?? []);
          if (out) { now.add(personId); c.legs = c.legs.filter((l) => l.personId !== personId); } else now.delete(personId);
          c.sittingOut = [...now];
          if (out) note(x, personId === x.me ? `${first(x.me)} is sitting out ${cardName(c)}` : `${first(x.me)} took ${first(personId)} off ${cardName(c)}`, x.me);
          return x;
        }, 'The card is locked; the crew can’t change now.'),
      /** Delete the card being viewed (open; organizer or whoever started it). The day keeps at least one card. */
      deleteCard: () =>
        update((x) => {
          const c = viewing(x);
          if (!canDeleteCard(c, withCardRules(poolOf(x), c), x.me).ok) return null;
          const rest = dayCardsOf(x, x.poolId).filter((k) => k.id !== c.id);
          x.cards[x.poolId] = rest[0] ?? { id: `c-${x.poolId}-${Date.now() % 1000000}`, poolId: x.poolId, date: TODAY, status: 'open', legs: [] };
          x.extra[x.poolId] = rest.slice(1);
          x.cardId = undefined;
          note(x, `${first(x.me)} deleted ${cardName(c)}`, x.me);
          return x;
        }, 'Someone locked that card; it stays on the record.'),
      publish: () =>
        update((x) => {
          const c = viewing(x);
          if (!canPublish(c, withCardRules(poolOf(x), c), x.me).ok) return null;
          Object.assign(c, { status: 'published', publishedAt: x.now, publishedBy: x.me });
          note(x, `${first(x.me)} locked ${c.name ? c.name : `${poolOf(x).name}’s card`}: ${c.legs.length} legs.`, x.me);
          return x;
        }, 'Someone already locked the card.'),
      saveRules: (rules: Rules, name?: string) =>
        update((x) => {
          const p = poolOf(x);
          p.rules = rules;
          if (name) p.name = name;
          return x;
        }),
      createPool: (name: string, rules: Rules) =>
        update((x) => {
          const id = `pool-${Date.now()}`;
          x.pools.push({ id, name, code: code(), members: [{ personId: x.me, role: 'organizer' }], rules });
          x.cards[id] = { id: `c-${id}`, poolId: id, date: TODAY, status: 'open', legs: [] };
          x.history[id] = [];
          x.poolId = id;
          return x;
        }),
      joinPool: (poolId: string) =>
        update((x) => {
          const p = x.pools.find((pl) => pl.id === poolId);
          if (p && !p.members.some((m) => m.personId === x.me)) p.members.push({ personId: x.me, role: 'member', joinedAt: TODAY });
          x.poolId = poolId;
          return x;
        }),
      setRole: (personId: string, role: Role) =>
        update((x) => {
          const m = poolOf(x).members.find((mm) => mm.personId === personId);
          if (m) m.role = role;
          return x;
        }),
      /** Delete the group being viewed, for everyone (organizers): its cards and picks go too. */
      deletePool: () =>
        update((x) => {
          const p = poolOf(x);
          if (!canDeletePool(p, x.me)) return null;
          x.pools = x.pools.filter((pl) => pl.id !== p.id);
          delete x.cards[p.id]; delete x.extra[p.id]; delete x.history[p.id];
          x.poolId = x.pools.find((pl) => pl.members.some((m) => m.personId === x.me))?.id ?? x.pools[0]?.id ?? '';
          x.cardId = undefined;
          return x;
        }, 'Only an organizer can delete the group.'),
      /** Rename the group being viewed (organizers). */
      renamePool: (name: string) =>
        update((x) => {
          const p = poolOf(x);
          const clean = name.replace(/\s+/g, ' ').trim();
          if (!canDeletePool(p, x.me) || clean.length < 2 || clean.length > 32) return null;
          p.name = clean;
          return x;
        }, 'Only an organizer can rename the group.'),
      /** Leave the group being viewed (their past picks stay). */
      leavePool: () =>
        update((x) => {
          const p = poolOf(x);
          if (!canLeave(p, x.me).ok) return null;
          p.members = p.members.filter((m) => m.personId !== x.me);
          x.poolId = x.pools.find((pl) => pl.members.some((m) => m.personId === x.me))?.id ?? x.pools[0]?.id ?? '';
          x.cardId = undefined;
          return x;
        }, 'Make someone else an organizer first.'),
      removeMember: (personId: string) =>
        update((x) => {
          const p = poolOf(x);
          p.members = p.members.filter((m) => m.personId !== personId);
          return x;
        }),
    },
  };
}

export type ProtoStore = ReturnType<typeof useProtoStore>;

/**
 * What the screens need from a store: the prototype's (this file) or the real app's (src/live/useLiveStore.ts).
 * Same data and actions; an action may finish later (the real app waits for the database), so its result is
 * not relied on.
 */
export type AppStore = Omit<ProtoStore, 'actions'> & {
  actions: { [K in keyof ProtoStore['actions']]: (...args: Parameters<ProtoStore['actions'][K]>) => unknown };
};

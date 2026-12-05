/**
 * The prototype's state: everything lives in the browser (localStorage), on the sample board.
 * When Supabase is hooked up these actions become its writes; the screens don't change.
 */
import { useCallback, useEffect, useState } from 'react';
import type { Card, Pick, Pool, Role, Rules } from '../domain/types';
import { CARDS, HISTORY, ME, NOW, POOLS, TODAY, personById } from '../fixtures/pools';
import type { InboxItem } from '../screens/PoolScreens';

export interface ProtoState {
  signedIn: boolean;
  /** Who you're viewing as. */
  me: string;
  poolId: string;
  pools: Pool[];
  /** Today's card per pool. */
  cards: Record<string, Card>;
  history: Record<string, Card[]>;
  now: string;
  inbox: InboxItem[];
}

const KEY = 'prop-pool-prototype-v1';

export type Preset = keyof typeof CARDS;

export function initialState(preset: Preset = 'filling'): ProtoState {
  return {
    signedIn: true,
    me: ME,
    poolId: POOLS[0].id,
    pools: structuredClone(POOLS),
    cards: {
      [POOLS[0].id]: structuredClone(CARDS[preset]),
      [POOLS[1].id]: { id: 'c-office', poolId: POOLS[1].id, date: TODAY, status: 'open', legs: [] },
      [POOLS[2].id]: { id: 'c-degens', poolId: POOLS[2].id, date: TODAY, status: 'open', legs: [] },
    },
    history: { [POOLS[0].id]: structuredClone(HISTORY), [POOLS[1].id]: [], [POOLS[2].id]: [] },
    now: preset === 'live' || preset === 'won' || preset === 'lost' ? '2026-12-07T02:00:00Z' : NOW,
    inbox: [
      { id: 'i1', personId: 'tony', text: 'Tony added Saquon Barkley anytime TD to Sunday Sweat', at: '2026-12-06T14:40:00Z', unread: true },
      { id: 'i2', personId: 'dee', text: 'Dee added Nikola Jokic Over 9.5 assists', at: '2026-12-06T14:25:00Z', unread: true },
      { id: 'i3', text: 'Sunday Sweat’s card is open. Add your pick.', at: '2026-12-06T13:00:00Z' },
    ],
  };
}

function load(): ProtoState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as ProtoState;
  } catch {
    /* fall through to a fresh demo */
  }
  return initialState();
}

let legSeq = 1000;
const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');

export function useProtoStore() {
  const [s, setS] = useState<ProtoState>(load);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(s));
  }, [s]);

  const update = useCallback((f: (s: ProtoState) => ProtoState) => setS((x) => f(structuredClone(x))), []);
  const pool = s.pools.find((p) => p.id === s.poolId) ?? s.pools[0];
  const card = s.cards[pool.id];
  const note = (x: ProtoState, text: string, personId?: string) => {
    x.inbox.unshift({ id: `i${Date.now()}`, text, personId, at: x.now, unread: personId !== x.me });
  };

  return {
    s,
    pool,
    card,
    actions: {
      reset: (preset?: Preset) => setS(initialState(preset)),
      setMe: (me: string) => update((x) => ({ ...x, me })),
      setNow: (now: string) => update((x) => ({ ...x, now })),
      signIn: () => update((x) => ({ ...x, signedIn: true })),
      signOut: () => update((x) => ({ ...x, signedIn: false })),
      switchPool: (poolId: string) => update((x) => ({ ...x, poolId })),
      readInbox: () => update((x) => ({ ...x, inbox: x.inbox.map((i) => ({ ...i, unread: false })) })),
      addLeg: (pick: Pick, noteText: string) =>
        update((x) => {
          const c = x.cards[x.poolId];
          c.legs.push({ id: `leg-${++legSeq}`, personId: x.me, pick, note: noteText || undefined, addedAt: x.now, result: 'pending' });
          note(x, `${x.me === ME ? 'You' : personById(x.me).name.split(' ')[0]} added ${pick.label}`, x.me);
          return x;
        }),
      removeLeg: (legId: string) =>
        update((x) => {
          const c = x.cards[x.poolId];
          c.legs = c.legs.filter((l) => l.id !== legId);
          return x;
        }),
      closePicks: () =>
        update((x) => {
          x.cards[x.poolId].status = 'locked';
          return x;
        }),
      publish: () =>
        update((x) => {
          const c = x.cards[x.poolId];
          Object.assign(c, { status: 'published', publishedAt: x.now, publishedBy: x.me });
          note(x, `${x.pools.find((p) => p.id === x.poolId)?.name}’s card is locked: ${c.legs.length} legs.`);
          return x;
        }),
      saveRules: (rules: Rules, name?: string) =>
        update((x) => {
          const p = x.pools.find((pl) => pl.id === x.poolId)!;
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
          if (p && !p.members.some((m) => m.personId === x.me)) p.members.push({ personId: x.me, role: 'member' });
          x.poolId = poolId;
          return x;
        }),
      setRole: (personId: string, role: Role) =>
        update((x) => {
          const m = x.pools.find((pl) => pl.id === x.poolId)!.members.find((mm) => mm.personId === personId);
          if (m) m.role = role;
          return x;
        }),
      removeMember: (personId: string) =>
        update((x) => {
          const p = x.pools.find((pl) => pl.id === x.poolId)!;
          p.members = p.members.filter((m) => m.personId !== personId);
          return x;
        }),
    },
  };
}

export type ProtoStore = ReturnType<typeof useProtoStore>;

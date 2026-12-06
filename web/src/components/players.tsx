/**
 * A player's avatar: their headshot with their team's logo on the corner, as FanDuel shows it.
 *
 * Players come from the rosters scripts/fetch-rosters.mjs saves (NFL, NHL; src/data/generated/, not kept in git).
 * Where those files aren't there (the deployed site), the same index and the headshots load from Supabase Storage,
 * where scripts/upload-assets.mjs puts them. A player we can't find — rosters not loaded yet, another league, a
 * name spelled differently — gets initials with a sport badge instead, so nothing breaks.
 */
import { useState, useSyncExternalStore } from 'react';
import Box from '@mui/material/Box';
import type { Sport, Team } from '../domain/types';
import { fold } from '../domain/searchIndex';
import { PersonAvatar } from './bets';
import { TeamMark } from './markets';

export interface RosterPlayer {
  id: string;
  name: string;
  team: string;
  league: string;
  position: string | null;
  headshot: string | null;
}

const files = import.meta.glob<{ players: RosterPlayer[] }>('../data/generated/players-*.json', { eager: true, import: 'default' });
/** The rosters are on this machine (dev): headshots from public/players/. Otherwise from Supabase Storage. */
const LOCAL = Object.keys(files).length > 0;
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const STORAGE = SUPABASE_URL ? `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/assets` : null;

/** Some names belong to two players (Josh Allen: Bills QB, Jaguars LB), so a name maps to every match. */
const INDEX = new Map<string, RosterPlayer[]>();
function addPlayers(list: RosterPlayer[] | undefined) {
  for (const p of list ?? []) {
    const k = `${p.league}:${fold(p.name)}`;
    INDEX.set(k, [...(INDEX.get(k) ?? []), p]);
  }
}
for (const f of Object.values(files)) addPlayers(f.players);

// No local rosters: fetch the index from Storage once, then tell every avatar to look again.
let loaded = 0;
const listeners = new Set<() => void>();
if (!LOCAL && STORAGE && typeof window !== 'undefined') {
  Promise.all(['nfl', 'nhl', 'nba', 'epl'].map((l) => fetch(`${STORAGE}/index/players-${l}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
    .then((all: ({ players?: RosterPlayer[] } | null)[]) => {
      for (const d of all) addPlayers(d?.players);
      loaded++;
      listeners.forEach((f) => f());
    });
}
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
/** Re-render when the rosters arrive from Storage. */
const useRosters = () => useSyncExternalStore(subscribe, () => loaded, () => loaded);
const headshotUrl = (p: RosterPlayer) => (LOCAL || !STORAGE ? `/players/${p.league.toLowerCase()}/${p.id}.png` : `${STORAGE}/players/${p.league.toLowerCase()}/${p.id}.png`);

/**
 * The roster record for a player, if we have their league's rosters. `teams`: the abbreviations in the game the
 * player appears in; when a name is shared, the one on those teams wins.
 */
export function rosterPlayer(name: string, sport: Sport, teams?: string[]): RosterPlayer | undefined {
  const all = INDEX.get(`${sport}:${fold(name)}`);
  if (!all?.length) return undefined;
  return (teams && all.find((p) => teams.includes(p.team))) ?? (all.length === 1 ? all[0] : undefined);
}
export const rosterSize = () => INDEX.size;

export function PlayerAvatar({ name, sport, size = 44, teams }: { name: string; sport: Sport; size?: number; teams?: string[] }) {
  useRosters();
  const p = rosterPlayer(name, sport, teams);
  const [noPhoto, setNoPhoto] = useState(false);
  if (!p) return <PersonAvatar person={{ id: name, name, handle: '', color: '' }} sport={sport} size={size} />;
  const team: Team = { name: p.team, abbr: p.team };
  const badge = Math.round(size * 0.46);
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  return (
    <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <Box sx={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', bgcolor: 'background.panel', display: 'grid', placeItems: 'center', color: 'navy.light', fontWeight: 600, fontSize: size * 0.36 }}>
        {!noPhoto && p.headshot
          ? <Box component="img" src={headshotUrl(p)} alt="" onError={() => setNoPhoto(true)} sx={{ width: '130%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} />
          : initials}
      </Box>
      <Box sx={{ position: 'absolute', right: -Math.round(badge * 0.25), bottom: -Math.round(badge * 0.15), borderRadius: '50%', boxShadow: (t) => `0 0 0 2px ${t.palette.background.default}` }}>
        <TeamMark team={team} sport={sport} size={badge} />
      </Box>
    </Box>
  );
}

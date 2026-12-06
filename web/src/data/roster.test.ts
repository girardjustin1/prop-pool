import { describe, expect, it } from 'vitest';
// @ts-expect-error: a plain-JS script, tested for its two pure helpers.
import { bodyJson, flattenRoster } from '../../scripts/fetch-rosters.mjs';

/** The shape ESPN's roster endpoint returns: grouped (NFL, NHL) with an items list per group. */
const sample = {
  team: { abbreviation: 'KC' },
  athletes: [
    { position: 'offense', items: [
      { id: '3139477', fullName: 'Patrick Mahomes', shortName: 'P. Mahomes', jersey: '15', position: { abbreviation: 'QB' }, headshot: { href: 'https://a.espncdn.com/i/headshots/nfl/players/full/3139477.png' }, status: { type: 'active' } },
      { id: '15847', fullName: 'Travis Kelce', jersey: '87', position: { abbreviation: 'TE' }, headshot: { href: 'https://a.espncdn.com/i/headshots/nfl/players/full/15847.png' } },
    ] },
    { position: 'defense', items: [{ id: '1', displayName: 'No Photo Guy', position: { abbreviation: 'LB' } }, { nothing: true }] },
  ],
};

describe('roster script helpers', () => {
  it('flattens grouped rosters to one player list', () => {
    const players = flattenRoster(sample, 'nfl', 'KC');
    expect(players).toHaveLength(3);
    expect(players[0]).toMatchObject({ id: '3139477', name: 'Patrick Mahomes', team: 'KC', league: 'NFL', position: 'QB', jersey: '15', group: 'offense' });
    expect(players[2]).toMatchObject({ name: 'No Photo Guy', headshot: null });
  });
  it('reads JSON however Firecrawl wraps it', () => {
    const raw = JSON.stringify(sample);
    expect(bodyJson(raw).team.abbreviation).toBe('KC');
    expect(bodyJson(`<html><body><pre>${raw.replace(/"/g, '&quot;')}</pre></body></html>`).athletes).toHaveLength(2);
    expect(() => bodyJson('<html>nope</html>')).toThrow();
  });
});

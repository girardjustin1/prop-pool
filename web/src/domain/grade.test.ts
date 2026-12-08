import { describe, expect, it } from 'vitest';
import { espnBox, espnGames, findGame, findPlayer, gradeLeg, type Box, type EspnGame } from '../../../supabase/functions/_shared/grade.ts';
import type { Pick } from '../../../supabase/functions/_shared/fanduel.ts';

// Made-up games, lines and stat lines in ESPN's reply shapes (no real prices).
const NOW = new Date('2026-12-07T12:00:00Z');
const pick = (p: Partial<Pick>): Pick => ({ selectionId: 'g1-x', gameId: 'g1', sport: 'NBA', label: '', short: '', marketName: '', startsAt: '2026-12-07T00:00:00Z', ...p });
const event = (id: string, date: string, away: [string, string, string, number], home: [string, string, string, number], status = { name: 'STATUS_FINAL', state: 'post', completed: true }) => ({
  id, date,
  competitions: [{
    status: { type: status },
    competitors: [
      { homeAway: 'home', score: String(home[3]), team: { id: `${id}h`, abbreviation: home[0], name: home[1], location: home[2], displayName: `${home[2]} ${home[1]}` } },
      { homeAway: 'away', score: String(away[3]), team: { id: `${id}a`, abbreviation: away[0], name: away[1], location: away[2], displayName: `${away[2]} ${away[1]}` } },
    ],
  }],
});
const [GAME] = espnGames({ events: [event('9', '2026-12-07T00:00Z', ['LAL', 'Lakers', 'Los Angeles', 117], ['OKC', 'Thunder', 'Oklahoma City', 110])] });

describe('ESPN scoreboard', () => {
  it('reads the teams, the score and whether it is final', () => {
    expect(GAME).toMatchObject({ id: '9', state: 'final', away: { score: 117 }, home: { score: 110 } });
    const [live, off] = espnGames({ events: [
      event('1', '2026-12-07T00:00Z', ['A', 'As', 'A', 0], ['B', 'Bs', 'B', 0], { name: 'STATUS_IN_PROGRESS', state: 'in', completed: false }),
      event('2', '2026-12-07T00:00Z', ['A', 'As', 'A', 0], ['B', 'Bs', 'B', 0], { name: 'STATUS_POSTPONED', state: 'post', completed: false }),
    ] });
    expect(live.state).toBe('in');
    expect(off.state).toBe('off');
  });

  it('finds our game by both teams near the start time, with ESPN spelling the name its own way', () => {
    const games = espnGames({ events: [
      event('5', '2026-12-07T03:00Z', ['MEM', 'Grizzlies', 'Memphis', 1], ['POR', 'Trail Blazers', 'Portland', 2]),
      event('6', '2026-12-08T03:00Z', ['MEM', 'Grizzlies', 'Memphis', 1], ['POR', 'Trail Blazers', 'Portland', 2]),
    ] });
    const ours = { away: { name: 'Grizzlies', abbr: 'MEM' }, home: { name: 'Trailblazers', abbr: 'POR' }, startsAt: '2026-12-07T03:00:00Z' };
    expect(findGame(games, ours)?.id).toBe('5');
    expect(findGame(games, { ...ours, startsAt: '2026-12-09T03:00:00Z' })).toBeNull();
    // College: our school name is ESPN's location.
    const college = espnGames({ events: [event('7', '2026-12-07T00:00Z', ['DUKE', 'Blue Devils', 'Duke', 70], ['UNC', 'Tar Heels', 'North Carolina', 68])] });
    expect(findGame(college, { away: { name: 'Duke', abbr: 'DUKE' }, home: { name: 'North Carolina', abbr: 'UNC' }, startsAt: '2026-12-07T00:00:00Z' })?.id).toBe('7');
  });
});

describe('team bets', () => {
  it('moneyline, spread and total from the final score (overtime counts)', () => {
    expect(gradeLeg(pick({ selectionId: 'g1-ml-a' }), GAME, null, NOW)).toEqual({ result: 'won', note: 'Final 117–110' });
    expect(gradeLeg(pick({ selectionId: 'g1-ml-h' }), GAME, null, NOW)).toMatchObject({ result: 'lost' });
    expect(gradeLeg(pick({ selectionId: 'g1-sp-h', short: 'OKC +6.5' }), GAME, null, NOW)).toMatchObject({ result: 'lost' });
    expect(gradeLeg(pick({ selectionId: 'g1-sp-h', short: 'OKC +7' }), GAME, null, NOW)).toMatchObject({ result: 'push' });
    expect(gradeLeg(pick({ selectionId: 'g1-asp-a--7.5' }), GAME, null, NOW)).toMatchObject({ result: 'lost' });
    expect(gradeLeg(pick({ selectionId: 'g1-tot-o', short: 'o220.5' }), GAME, null, NOW)).toEqual({ result: 'won', note: 'Final 117–110 · 227 total' });
    expect(gradeLeg(pick({ selectionId: 'g1-atot-u-230.5' }), GAME, null, NOW)).toMatchObject({ result: 'won' });
  });

  it('a tie pushes a moneyline, but a Premier League draw loses "to win" and wins the draw and double chance', () => {
    const [draw] = espnGames({ events: [event('3', '2026-12-07T00:00Z', ['FUL', 'Fulham', 'Fulham', 1], ['EVE', 'Everton', 'Everton', 1])] });
    expect(gradeLeg(pick({ selectionId: 'g1-ml-h', sport: 'NFL' }), draw, null, NOW)).toMatchObject({ result: 'push' });
    expect(gradeLeg(pick({ selectionId: 'g1-ml-h', sport: 'EPL' }), draw, null, NOW)).toMatchObject({ result: 'lost' });
    expect(gradeLeg(pick({ selectionId: 'g1-ml-d', sport: 'EPL' }), draw, null, NOW)).toMatchObject({ result: 'won' });
    expect(gradeLeg(pick({ selectionId: 'g1-dc-1x', sport: 'EPL' }), draw, null, NOW)).toMatchObject({ result: 'won' });
    expect(gradeLeg(pick({ selectionId: 'g1-dc-12', sport: 'EPL' }), draw, null, NOW)).toMatchObject({ result: 'lost' });
  });

  it('waits until ESPN calls it final; a game not played is no action after two days', () => {
    const live: EspnGame = { ...GAME, state: 'in' };
    expect(gradeLeg(pick({ selectionId: 'g1-ml-a' }), live, null, NOW)).toEqual({ wait: 'Game not final' });
    expect(gradeLeg(pick({ selectionId: 'g1-ml-a' }), null, null, NOW)).toMatchObject({ wait: expect.any(String) });
    const off: EspnGame = { ...GAME, state: 'off' };
    expect(gradeLeg(pick({ selectionId: 'g1-ml-a' }), off, null, NOW)).toMatchObject({ wait: 'Game postponed' });
    expect(gradeLeg(pick({ selectionId: 'g1-ml-a' }), off, null, new Date('2026-12-10T00:00:00Z'))).toMatchObject({ result: 'push' });
  });
});

describe('box scores', () => {
  const nba = espnBox('NBA', { boxscore: { players: [{ statistics: [{
    keys: ['minutes', 'points', 'threePointFieldGoalsMade-threePointFieldGoalsAttempted', 'rebounds', 'assists', 'steals', 'blocks', 'plusMinus'],
    athletes: [
      { athlete: { id: '1', displayName: 'Luka Dončić' }, stats: ['36', '35', '4-11', '8', '9', '1', '0', '-6'] },
      { athlete: { id: '2', displayName: 'Bench Guy' }, stats: [], didNotPlay: true },
    ],
  }] }] } });

  it('reads made-attempted pairs, negative numbers and who did not play', () => {
    expect(nba.players[0].stats).toMatchObject({ points: 35, threePointFieldGoalsMade: 4, threePointFieldGoalsAttempted: 11, plusMinus: -6 });
    expect(nba.players[1].played).toBe(false);
    expect(findPlayer(nba, 'Luka Doncic')?.id).toBe('1');
  });

  it('grades over/under, ladders and combined stats, with the number on the note', () => {
    const g = (label: string, selectionId = 'g1-p') => gradeLeg(pick({ label, selectionId, marketName: 'Points' }), GAME, nba, NOW);
    expect(g('Luka Doncic Over 32.5 points')).toEqual({ result: 'won', note: '35 points' });
    expect(g('Luka Doncic Under 8.5 rebounds')).toEqual({ result: 'won', note: '8 rebounds' });
    expect(g('Luka Doncic Over 9 assists')).toEqual({ result: 'push', note: '9 assists' });
    expect(g('Luka Doncic 5+ threes')).toEqual({ result: 'lost', note: '4 threes' });
    expect(g('Luka Doncic Over 50.5 pts + reb + ast')).toEqual({ result: 'won', note: '52 pts + reb + ast' });
    expect(g('Luka Doncic 1+ steals')).toEqual({ result: 'won', note: '1 steal' });
    expect(g('Luka Doncic 2+ steals')).toEqual({ result: 'lost', note: '1 steal' });
    expect(g('Luka Doncic Under 0.5 blocks')).toEqual({ result: 'won', note: '0 blocks' });
    expect(g('Bench Guy Over 10.5 points')).toEqual({ result: 'push', note: "Bench Guy didn't play: no action" });
  });

  it('NFL: anytime touchdown counts rushing, receiving and returns, not passing; missing players use the game roster', () => {
    const nfl = espnBox('NFL', { boxscore: { players: [{ statistics: [
      { name: 'passing', keys: ['completions/passingAttempts', 'passingYards', 'passingTouchdowns'], athletes: [{ athlete: { id: 'q', displayName: 'Some Passer' }, stats: ['20/30', '250', '2'] }] },
      { name: 'rushing', keys: ['rushingAttempts', 'rushingYards', 'rushingTouchdowns'], athletes: [{ athlete: { id: 'r', displayName: 'Chris Rodriguez Jr.' }, stats: ['12', '58', '1'] }] },
      { name: 'receiving', keys: ['receptions', 'receivingYards', 'receivingTouchdowns'], athletes: [{ athlete: { id: 'w', displayName: 'Tee Higgins' }, stats: ['5', '71', '0'] }] },
    ] }] } });
    const g = (label: string, played?: (n: string) => boolean | undefined) => gradeLeg(pick({ label, sport: 'NFL', selectionId: 'g1-p', marketName: 'x' }), GAME, nfl, NOW, played);
    expect(g('Chris Rodriguez Jr. anytime touchdown')).toEqual({ result: 'won', note: '1 TD' });
    expect(g('Tee Higgins anytime touchdown')).toEqual({ result: 'lost', note: '0 TDs' });
    expect(g('Some Passer anytime touchdown')).toMatchObject({ result: 'lost' });
    expect(g('Some Passer Over 1.5 passing TDs')).toEqual({ result: 'won', note: '2 passing TDs' });
    expect(g('Tee Higgins Over 60.5 receiving yards')).toEqual({ result: 'won', note: '71 receiving yards' });
    // Not in the box score: played with no stats, sat, or unknown.
    expect(g('Quiet Receiver Over 2.5 receptions', () => true)).toEqual({ result: 'lost', note: '0 receptions' });
    expect(g('Quiet Receiver anytime touchdown', () => false)).toMatchObject({ result: 'push' });
    expect(g('Quiet Receiver anytime touchdown')).toMatchObject({ result: 'push', note: expect.stringContaining("Couldn't confirm") });
  });

  it('Premier League: goals, assists, shots on target and the first goalscorer (own goals skipped)', () => {
    const epl: Box = espnBox('EPL', {
      rosters: [{ roster: [
        { athlete: { id: '1', displayName: 'Striker One' }, starter: true, stats: [{ name: 'totalGoals', value: 1 }, { name: 'goalAssists', value: 0 }, { name: 'shotsOnTarget', value: 2 }, { name: 'appearances', value: 1 }] },
        { athlete: { id: '2', displayName: 'Unused Sub' }, starter: false, stats: [{ name: 'appearances', value: 0 }] },
      ] }],
      keyEvents: [{ type: { text: 'Own Goal' }, participants: [{ athlete: { displayName: 'Unlucky Defender' } }] }, { type: { text: 'Goal - Header' }, participants: [{ athlete: { displayName: 'Striker One' } }] }],
    });
    const g = (label: string) => gradeLeg(pick({ label, sport: 'EPL', selectionId: 'g1-p', marketName: 'x' }), GAME, epl, NOW);
    expect(g('Striker One anytime goalscorer')).toEqual({ result: 'won', note: '1 goal' });
    expect(g('Striker One first goalscorer')).toEqual({ result: 'won', note: 'First goal: Striker One' });
    expect(g('Striker One 2+ shots on target')).toMatchObject({ result: 'won' });
    expect(g('Striker One anytime assist')).toEqual({ result: 'lost', note: '0 assists' });
    expect(g('Striker One to score or assist')).toMatchObject({ result: 'won' });
    expect(g('Unused Sub anytime goalscorer')).toMatchObject({ result: 'push' });
  });
});

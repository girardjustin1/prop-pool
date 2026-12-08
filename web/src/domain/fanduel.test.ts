import { describe, expect, it } from 'vitest';
import { findEvent, findOutcome, slipLink, teamFit, wantOf, type OddsEvent, type OddsMarket, type Pick } from '../../../supabase/functions/_shared/fanduel.ts';

// Made-up legs and odds in the shapes the app and The Odds API use (no real prices).
const pick = (p: Partial<Pick>): Pick => ({ selectionId: 'g1-x', gameId: 'g1', sport: 'NFL', label: '', short: '', marketName: '', startsAt: '2026-12-06T18:00:00Z', ...p });
const link = (m: string, s: string) => `https://sportsbook.fanduel.com/addToBetslip?marketId=${m}&selectionId=${s}`;

describe('what to look up for a leg', () => {
  it('reads team bets from the selection id', () => {
    expect(wantOf(pick({ selectionId: 'g1-ml-h' }))).toEqual({ market: 'h2h', team: 'home' });
    expect(wantOf(pick({ selectionId: 'g1-ml-d', sport: 'EPL' }))).toEqual({ market: 'h2h', outcome: 'Draw' });
    expect(wantOf(pick({ selectionId: 'g1-sp-a', short: 'CAR +7' }))).toEqual({ market: 'spreads', team: 'away', point: 7 });
    expect(wantOf(pick({ selectionId: 'g1-asp-h--10.5', short: 'TB -10.5' }))).toEqual({ market: 'alternate_spreads', team: 'home', point: -10.5 });
    expect(wantOf(pick({ selectionId: 'g1-tot-u', short: 'u44.5' }))).toEqual({ market: 'totals', outcome: 'Under', point: 44.5 });
    expect(wantOf(pick({ selectionId: 'g1-atot-o-51.5' }))).toEqual({ market: 'alternate_totals', outcome: 'Over', point: 51.5 });
  });
  it('reads player bets from the label', () => {
    expect(wantOf(pick({ label: 'Chris Rodriguez Jr. anytime touchdown' }))).toEqual({ market: 'player_anytime_td', outcome: 'Yes', player: 'Chris Rodriguez Jr.' });
    expect(wantOf(pick({ label: 'Carnell Tate Over 51.5 receiving yards' }))).toEqual({ market: 'player_reception_yds', outcome: 'Over', player: 'Carnell Tate', point: 51.5 });
    expect(wantOf(pick({ sport: 'NBA', label: 'Nikola Jokic 10+ assists' }))).toEqual({ market: 'player_assists_alternate', outcome: 'Over', player: 'Nikola Jokic', point: 9.5 });
    expect(wantOf(pick({ sport: 'NBA', label: 'Nikola Jokic Under 29.5 pts + reb + ast' }))).toEqual({ market: 'player_points_rebounds_assists', outcome: 'Under', player: 'Nikola Jokic', point: 29.5 });
    expect(wantOf(pick({ sport: 'NBA', label: 'Dyson Daniels 2+ steals' }))).toEqual({ market: 'player_steals_alternate', outcome: 'Over', player: 'Dyson Daniels', point: 1.5 });
    expect(wantOf(pick({ sport: 'NBA', label: 'Mitchell Robinson Over 1.5 blocks' }))).toEqual({ market: 'player_blocks', outcome: 'Over', player: 'Mitchell Robinson', point: 1.5 });
    expect(wantOf(pick({ sport: 'NHL', label: 'Connor McDavid anytime goal' }))).toEqual({ market: 'player_goal_scorer_anytime', outcome: 'Yes', player: 'Connor McDavid' });
    expect(wantOf(pick({ sport: 'EPL', label: 'Bukayo Saka 1+ shots on target' }))).toEqual({ market: 'player_shots_on_target', outcome: 'Over', player: 'Bukayo Saka', point: 0.5 });
  });
  it('says when a bet can’t be sent yet', () => {
    expect(wantOf(pick({ selectionId: 'g1-dc-1x', sport: 'EPL', marketName: 'Double chance' }))).toEqual({ unsupported: 'Double chance' });
    expect(wantOf(pick({ sport: 'EPL', label: 'Bukayo Saka anytime assist', marketName: 'Anytime assist' }))).toEqual({ unsupported: 'Anytime assist' });
  });
});

describe('matching The Odds API', () => {
  const events: OddsEvent[] = [
    { id: 'e1', sport_key: 'americanfootball_nfl', commence_time: '2026-12-06T18:00:00Z', away_team: 'Jacksonville Jaguars', home_team: 'Chicago Bears' },
    { id: 'e2', sport_key: 'basketball_ncaab', commence_time: '2026-12-06T19:00:00Z', away_team: 'Miami (OH) RedHawks', home_team: 'Duke Blue Devils' },
    { id: 'e3', sport_key: 'basketball_ncaab', commence_time: '2026-12-06T19:00:00Z', away_team: 'Miami Hurricanes', home_team: 'Florida St Seminoles' },
  ];
  it('fits nicknames, full names and schools', () => {
    expect(teamFit('Bears', 'Chicago Bears')).toBe(2);
    expect(teamFit('Arsenal', 'Arsenal')).toBe(3);
    expect(teamFit('Duke', 'Duke Blue Devils')).toBe(1);
    expect(teamFit('Bears', 'Chicago Cubs')).toBe(0);
  });
  it('finds the game by both teams and the start time', () => {
    expect(findEvent(events, { away: 'Jaguars', home: 'Bears', startsAt: '2026-12-06T18:00:00Z' })?.id).toBe('e1');
    expect(findEvent(events, { away: 'Miami', home: 'Florida St', startsAt: '2026-12-06T19:00:00Z' })?.id).toBe('e3');
    expect(findEvent(events, { away: 'Jaguars', home: 'Bears', startsAt: '2026-12-07T18:00:00Z' })).toBeNull();
  });
  it('finds the outcome and its betslip ids, nearest line when it moved', () => {
    const spreads: OddsMarket = { key: 'spreads', outcomes: [
      { name: 'Jacksonville Jaguars', point: 3, link: link('42.1', '11') },
      { name: 'Chicago Bears', point: -3, link: link('42.1', '12') },
    ] };
    expect(findOutcome({ market: 'spreads', team: 'home', point: -3 }, spreads, { away: 'Jaguars', home: 'Bears' })).toEqual({ marketId: '42.1', selectionId: '12', moved: false, point: -3 });
    expect(findOutcome({ market: 'spreads', team: 'home', point: -3.5 }, spreads, { away: 'Jaguars', home: 'Bears' })).toMatchObject({ selectionId: '12', moved: true });
    const td: OddsMarket = { key: 'player_anytime_td', outcomes: [{ name: 'Yes', description: 'Chris Rodriguez', link: link('42.2', '21') }] };
    expect(findOutcome({ market: 'player_anytime_td', outcome: 'Yes', player: 'Chris Rodriguez Jr.' }, td, { away: '', home: '' })).toMatchObject({ selectionId: '21' });
    expect(findOutcome({ market: 'player_anytime_td', outcome: 'Yes', player: 'Tee Higgins' }, td, { away: '', home: '' })).toBeNull();
  });
  it('builds one betslip link for every leg', () => {
    expect(slipLink([{ marketId: '42.1', selectionId: '12' }, { marketId: '42.2', selectionId: '21' }]))
      .toBe('https://sportsbook.fanduel.com/addToBetslip?marketId[0]=42.1&selectionId[0]=12&marketId[1]=42.2&selectionId[1]=21');
  });
});

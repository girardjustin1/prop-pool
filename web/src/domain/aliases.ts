/**
 * What people actually type. Player nicknames, team cities and nicknames, keyed so the search
 * index can attach them to whatever TheRundown sends. First names, last names and initials
 * (SGA, KAT) are worked out automatically; these are the ones that can't be.
 */
import type { Sport } from './types';

/** Full player name → extra names people use. */
export const PLAYER_NICKNAMES: Record<string, string[]> = {
  'Victor Wembanyama': ['wemby', 'wemb', 'alien'],
  'Shai Gilgeous-Alexander': ['sga', 'shai'],
  'Nikola Jokic': ['joker', 'jokic'],
  'Anthony Edwards': ['ant', 'ant man', 'antman'],
  'Stephen Curry': ['steph', 'chef curry'],
  'Luka Doncic': ['luka', 'luka magic'],
  'Karl-Anthony Towns': ['kat'],
  'Jalen Brunson': ['brunson'],
  'Jaylen Brown': ['jb'],
  'Saquon Barkley': ['saquon'],
  'Patrick Mahomes': ['pat mahomes', 'mahomes'],
  'Josh Allen': ['allen'],
  'Travis Kelce': ['kelce'],
  'Lamar Jackson': ['lamar'],
  'Derrick Henry': ['king henry'],
  "Ja'Marr Chase": ['jamarr'],
  'CeeDee Lamb': ['ceedee', 'cd lamb'],
  'Jalen Hurts': ['hurts'],
  'Amon-Ra St. Brown': ['arsb', 'sun god', 'amon ra'],
  'Justin Jefferson': ['jj', 'jjetas'],
  'Jahmyr Gibbs': ['gibbs'],
  'Jared Goff': ['goff'],
  'Connor McDavid': ['mcdavid', 'mcjesus'],
  'Leon Draisaitl': ['drai', 'leon'],
  'Auston Matthews': ['matthews'],
  'Nathan MacKinnon': ['mackinnon', 'mack'],
  'Nikita Kucherov': ['kuch'],
  'Erling Haaland': ['haaland'],
  'Mohamed Salah': ['mo salah', 'salah'],
  'Bukayo Saka': ['saka'],
  'Cole Palmer': ['palmer', 'cold palmer'],
};

/** `${sport}:${abbr}` → the team's city and the names fans use. */
export const TEAM_ALIASES: Record<string, { city: string; aliases: string[] }> = {
  'NFL:BUF': { city: 'Buffalo', aliases: ['bills mafia'] },
  'NFL:KC': { city: 'Kansas City', aliases: ['chiefs kingdom'] },
  'NFL:BAL': { city: 'Baltimore', aliases: [] },
  'NFL:CIN': { city: 'Cincinnati', aliases: ['cincy'] },
  'NFL:DAL': { city: 'Dallas', aliases: ['boys', 'americas team'] },
  'NFL:PHI': { city: 'Philadelphia', aliases: ['birds', 'philly'] },
  'NFL:DET': { city: 'Detroit', aliases: [] },
  'NFL:MIN': { city: 'Minnesota', aliases: ['vikes'] },
  'NBA:BOS': { city: 'Boston', aliases: ['celts'] },
  'NBA:NYK': { city: 'New York', aliases: ['ny'] },
  'NBA:DEN': { city: 'Denver', aliases: ['nugs'] },
  'NBA:OKC': { city: 'Oklahoma City', aliases: [] },
  'NBA:SAS': { city: 'San Antonio', aliases: [] },
  'NBA:MIN': { city: 'Minnesota', aliases: ['wolves', 'twolves'] },
  'NBA:LAL': { city: 'Los Angeles', aliases: ['la'] },
  'NBA:GSW': { city: 'Golden State', aliases: ['dubs'] },
  'NHL:EDM': { city: 'Edmonton', aliases: ['oil'] },
  'NHL:TOR': { city: 'Toronto', aliases: ['leafs'] },
  'NHL:COL': { city: 'Colorado', aliases: ['avs'] },
  'NHL:TB': { city: 'Tampa Bay', aliases: ['bolts', 'tampa'] },
  'NCAAB:KU': { city: 'Kansas', aliases: ['jayhawks', 'rock chalk'] },
  'NCAAB:UK': { city: 'Kentucky', aliases: ['wildcats', 'cats'] },
  'NCAAB:UCONN': { city: 'Connecticut', aliases: ['huskies'] },
  'NCAAB:GONZ': { city: 'Gonzaga', aliases: ['zags'] },
  'EPL:LIV': { city: 'Liverpool', aliases: ['reds', 'lfc'] },
  'EPL:MCI': { city: 'Manchester City', aliases: ['city', 'mcfc'] },
  'EPL:ARS': { city: 'Arsenal', aliases: ['gunners'] },
  'EPL:CHE': { city: 'Chelsea', aliases: ['blues'] },
};

export type StatKey =
  | 'points' | 'rebounds' | 'assists' | 'threes' | 'blocks' | 'steals'
  | 'passing yards' | 'rushing yards' | 'receiving yards' | 'yards' | 'receptions'
  | 'touchdown' | 'goal' | 'shots on goal'
  | 'moneyline' | 'spread' | 'total';

/** Words and phrases for each stat (already folded: lower case, no punctuation). Longest first wins. */
export const STAT_PHRASES: [string, StatKey][] = [
  ['shots on goal', 'shots on goal'], ['sog', 'shots on goal'], ['shots', 'shots on goal'], ['shot', 'shots on goal'],
  ['passing yards', 'passing yards'], ['pass yards', 'passing yards'], ['pass yds', 'passing yards'], ['passing yds', 'passing yards'], ['passing', 'passing yards'], ['pass', 'passing yards'], ['py', 'passing yards'],
  ['rushing yards', 'rushing yards'], ['rush yards', 'rushing yards'], ['rush yds', 'rushing yards'], ['rushing yds', 'rushing yards'], ['rushing', 'rushing yards'], ['rush', 'rushing yards'],
  ['receiving yards', 'receiving yards'], ['rec yards', 'receiving yards'], ['rec yds', 'receiving yards'], ['receiving yds', 'receiving yards'], ['receiving', 'receiving yards'], ['recv', 'receiving yards'],
  ['receptions', 'receptions'], ['reception', 'receptions'], ['catches', 'receptions'], ['recs', 'receptions'], ['rec', 'receptions'],
  ['yards', 'yards'], ['yds', 'yards'], ['yd', 'yards'],
  ['anytime touchdown', 'touchdown'], ['anytime td', 'touchdown'], ['touchdowns', 'touchdown'], ['touchdown', 'touchdown'], ['tds', 'touchdown'], ['td', 'touchdown'],
  ['anytime goal', 'goal'], ['anytime goalscorer', 'goal'], ['goalscorer', 'goal'], ['scorer', 'goal'], ['goals', 'goal'], ['goal', 'goal'],
  ['points', 'points'], ['point', 'points'], ['pts', 'points'], ['pt', 'points'],
  ['rebounds', 'rebounds'], ['rebound', 'rebounds'], ['rebs', 'rebounds'], ['reb', 'rebounds'], ['boards', 'rebounds'], ['board', 'rebounds'],
  ['assists', 'assists'], ['assist', 'assists'], ['asts', 'assists'], ['ast', 'assists'], ['dimes', 'assists'],
  ['made threes', 'threes'], ['threes', 'threes'], ['three pointers', 'threes'], ['3s', 'threes'], ['3pm', 'threes'], ['3pt', 'threes'], ['3pts', 'threes'], ['triples', 'threes'],
  ['blocks', 'blocks'], ['block', 'blocks'], ['blk', 'blocks'], ['swats', 'blocks'],
  ['steals', 'steals'], ['steal', 'steals'], ['stl', 'steals'],
  ['moneyline', 'moneyline'], ['money line', 'moneyline'], ['ml', 'moneyline'], ['to win', 'moneyline'], ['win', 'moneyline'],
  ['puck line', 'spread'], ['spread', 'spread'], ['ats', 'spread'], ['handicap', 'spread'],
  ['totals', 'total'], ['total', 'total'],
];

/** A display name for a stat key. */
export const STAT_LABEL: Record<StatKey, string> = {
  points: 'Points', rebounds: 'Rebounds', assists: 'Assists', threes: 'Threes', blocks: 'Blocks', steals: 'Steals',
  'passing yards': 'Passing yards', 'rushing yards': 'Rushing yards', 'receiving yards': 'Receiving yards', yards: 'Yards', receptions: 'Receptions',
  touchdown: 'Anytime touchdown', goal: 'Anytime goal', 'shots on goal': 'Shots on goal',
  moneyline: 'Moneyline', spread: 'Spread', total: 'Totals',
};

export const sportKey = (sport: Sport, abbr: string) => `${sport}:${abbr}`;

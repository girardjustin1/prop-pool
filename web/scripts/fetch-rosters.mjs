#!/usr/bin/env node
/**
 * NFL and NHL rosters and headshots, through Firecrawl.
 *
 *   node scripts/fetch-rosters.mjs                 every team in both leagues, then headshots
 *   node scripts/fetch-rosters.mjs --league=nhl    one league
 *   node scripts/fetch-rosters.mjs --teams=KC,BUF  some teams (abbreviations from src/data/teams-*.json)
 *   node scripts/fetch-rosters.mjs --dry-run       list what it would fetch; calls nothing
 *   node scripts/fetch-rosters.mjs --no-headshots  rosters only
 *   node scripts/fetch-rosters.mjs --rebuild       rebuild the player index from rosters already saved; calls nothing
 *
 * For each team it asks Firecrawl to fetch ESPN's roster page (site.api.espn.com/.../teams/<id>/roster), one at a
 * time, about 1 Firecrawl credit each (64 for both leagues). It writes:
 *   ../references/rosters/<league>/<ABBR>.json   the roster as fetched, untouched
 *   src/data/generated/players-<league>.json     one record a player: id, name, team, position, jersey, headshot
 *   public/players/<league>/<id>.png             each player's photo (from the address the roster gives)
 * None of these are kept in git (player photos are copyrighted; see .gitignore). Rosters already saved are not
 * fetched again unless --refresh is given, so a rerun costs nothing.
 *
 * Needs FIRECRAWL_API_KEY in prop-pool/.env (or the environment). The key is read, never printed.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(web, '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const SPORT = { nfl: 'football/nfl', nhl: 'hockey/nhl', nba: 'basketball/nba', epl: 'soccer/eng.1' };
const leagues = args.league ? [String(args.league).toLowerCase()] : ['nfl', 'nhl', 'nba', 'epl'];
const only = args.teams ? new Set(String(args.teams).toUpperCase().split(',')) : null;

/** FIRECRAWL_API_KEY from the environment or prop-pool/.env; never printed. */
function apiKey() {
  if (process.env.FIRECRAWL_API_KEY) return process.env.FIRECRAWL_API_KEY.trim();
  const file = join(repo, '.env');
  if (!existsSync(file)) return null;
  const line = readFileSync(file, 'utf8').split(/\r?\n/).find((l) => /^\s*FIRECRAWL_API_KEY\s*=/.test(l));
  return line ? line.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '') || null : null;
}

/** The JSON body of a fetched page, whether Firecrawl hands it back raw, in <pre>, or escaped. */
export function bodyJson(text) {
  try { return JSON.parse(text); } catch { /* try harder */ }
  const unescaped = text.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");
  const a = unescaped.indexOf('{');
  const b = unescaped.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no JSON in the page');
  return JSON.parse(unescaped.slice(a, b + 1));
}

/** ESPN rosters come grouped (NFL: offense/defense/…; NHL: Centers/Defense/…) or flat. One list either way. */
export function flattenRoster(json, league, abbr) {
  const groups = Array.isArray(json.athletes) ? json.athletes : [];
  const items = groups.flatMap((g) => (Array.isArray(g.items) ? g.items.map((it) => ({ ...it, _group: g.position ?? null })) : [g]));
  return items
    .filter((p) => p && p.id && (p.fullName || p.displayName))
    .map((p) => ({
      id: String(p.id),
      name: p.fullName ?? p.displayName,
      short: p.shortName ?? null,
      team: abbr,
      league: league.toUpperCase(),
      position: p.position?.abbreviation ?? null,
      jersey: p.jersey ?? null,
      group: p._group,
      status: p.status?.type ?? p.status?.name ?? null,
      headshot: p.headshot?.href ?? null,
    }));
}

async function scrape(key, url) {
  // Firecrawl's scrape endpoint; v2 first, v1 if this account is still on it.
  for (const version of ['v2', 'v1']) {
    const res = await fetch(`https://api.firecrawl.dev/${version}/scrape`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, formats: ['rawHtml'] }),
    });
    if (res.status === 404 && version === 'v2') continue;
    const out = await res.json().catch(() => ({}));
    if (!res.ok || out.success === false) throw new Error(`Firecrawl ${version} HTTP ${res.status}: ${out.error ?? 'failed'}`);
    return out.data?.rawHtml ?? out.data?.html ?? out.data?.markdown ?? '';
  }
  throw new Error('Firecrawl scrape endpoint not found');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const plan = leagues.flatMap((league) => {
    const { teams } = JSON.parse(readFileSync(join(web, 'src/data', `teams-${league}.json`), 'utf8'));
    return teams.filter((t) => !only || only.has(t.abbr)).map((t) => ({ league, abbr: t.abbr, url: `https://site.api.espn.com/apis/site/v2/sports/${SPORT[league]}/teams/${t.espnId}/roster`, file: join(repo, 'references/rosters', league, `${t.abbr}.json`) }));
  });
  const todo = plan.filter((p) => args.refresh || !existsSync(p.file));
  if (args['dry-run']) {
    console.log(`${plan.length} teams; ${todo.length} to fetch (~${todo.length} Firecrawl credits); ${plan.length - todo.length} already saved.`);
    todo.forEach((p) => console.log(`  ${p.league} ${p.abbr}  ${p.url}`));
    return;
  }
  if (todo.length && !args.rebuild) {
    const key = apiKey();
    if (!key) { console.error('FIRECRAWL_API_KEY is not set. Add a line FIRECRAWL_API_KEY=... to prop-pool/.env (it is git-ignored), then rerun.'); process.exit(2); }
    let calls = 0;
    for (const p of todo) {
      try {
        const json = bodyJson(await scrape(key, p.url));
        mkdirSync(dirname(p.file), { recursive: true });
        writeFileSync(p.file, JSON.stringify(json));
        calls++;
        console.log(`roster ${p.league} ${p.abbr}: ${flattenRoster(json, p.league, p.abbr).length} players`);
      } catch (e) {
        console.error(`roster ${p.league} ${p.abbr} FAILED: ${e.message}`);
      }
      await sleep(400);
    }
    console.log(`Firecrawl calls: ${calls}`);
  }

  // The player index, from every roster on disk.
  for (const league of leagues) {
    const dir = join(repo, 'references/rosters', league);
    if (!existsSync(dir)) continue;
    const players = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => flattenRoster(JSON.parse(readFileSync(join(dir, f), 'utf8')), league, f.replace('.json', '')));
    mkdirSync(join(web, 'src/data/generated'), { recursive: true });
    writeFileSync(join(web, 'src/data/generated', `players-${league}.json`), JSON.stringify({ league: league.toUpperCase(), source: 'ESPN rosters via Firecrawl', built: new Date().toISOString(), players }, null, 1));
    console.log(`index ${league}: ${players.length} players`);

    if (args['no-headshots']) continue;
    const out = join(web, 'public/players', league);
    mkdirSync(out, { recursive: true });
    let got = 0, kept = 0, none = 0;
    for (const p of players) {
      if (!p.headshot) { none++; continue; }
      const file = join(out, `${p.id}.png`);
      if (existsSync(file)) { kept++; continue; }
      const res = await fetch(p.headshot).catch(() => null);
      if (!res?.ok) { none++; continue; }
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      got++;
      await sleep(80);
    }
    console.log(`headshots ${league}: ${got} downloaded, ${kept} already here, ${none} without a photo`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();

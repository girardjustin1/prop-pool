#!/usr/bin/env node
/**
 * College teams (Division I), through Firecrawl: every school's name, mascot, abbreviation, ESPN id, colour and logo.
 *
 *   node scripts/fetch-college-teams.mjs            fetch (about 1 Firecrawl credit) and write src/data/teams-ncaa.json
 *   node scripts/fetch-college-teams.mjs --dry-run  say what it would fetch
 *
 * One list serves college basketball and college football: ESPN gives a school the same team id (and logo) in every
 * sport. Logos are downloaded by scripts/fetch-logos.mjs into public/teams/ncaa/ (not kept in git; trademarks).
 * Needs FIRECRAWL_API_KEY in prop-pool/.env. The key is read, never printed.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bodyJson } from './fetch-rosters.mjs';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const URL = 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams?limit=500';

function apiKey() {
  if (process.env.FIRECRAWL_API_KEY) return process.env.FIRECRAWL_API_KEY.trim();
  const file = join(web, '..', '.env');
  if (!existsSync(file)) return null;
  const line = readFileSync(file, 'utf8').split(/\r?\n/).find((l) => /^\s*FIRECRAWL_API_KEY\s*=/.test(l));
  return line ? line.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '') || null : null;
}

if (process.argv.includes('--dry-run')) { console.log(`would fetch ${URL} through Firecrawl (~1 credit)`); process.exit(0); }
const key = apiKey();
if (!key) { console.error('FIRECRAWL_API_KEY is not set in prop-pool/.env'); process.exit(2); }
const res = await fetch('https://api.firecrawl.dev/v2/scrape', {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ url: URL, formats: ['rawHtml'] }),
});
const out = await res.json().catch(() => ({}));
if (!res.ok || out.success === false) { console.error(`Firecrawl HTTP ${res.status}: ${out.error ?? 'failed'}`); process.exit(1); }
const json = bodyJson(out.data?.rawHtml ?? out.data?.html ?? '');
const raw = json.sports?.[0]?.leagues?.[0]?.teams ?? [];
const teams = raw.map(({ team: t }) => ({
  abbr: t.abbreviation,
  espnId: String(t.id),
  location: t.location,
  name: t.name,
  color: t.color ? `#${String(t.color).toUpperCase()}` : '#05285A',
  logo: `https://a.espncdn.com/i/teamlogos/ncaa/500/${t.id}.png`,
})).sort((a, b) => a.location.localeCompare(b.location));
writeFileSync(join(web, 'src/data/teams-ncaa.json'), JSON.stringify({
  source: 'ESPN team data via Firecrawl (men’s college basketball, Division I)',
  fetched: new Date().toISOString().slice(0, 10),
  note: 'One list for college basketball and college football (ESPN uses the same team ids). Names, abbreviations, colours and logo addresses only; the logos are the schools’ trademarks, downloaded into public/teams/ncaa/ (not kept in git).',
  league: 'NCAA',
  teams,
}, null, 1) + '\n');
console.log(`teams-ncaa.json: ${teams.length} schools`);

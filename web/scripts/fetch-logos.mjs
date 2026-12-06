#!/usr/bin/env node
/**
 * Downloads the NFL, NHL, NBA and college (ncaa) team logos named in src/data/teams-*.json into public/teams/<league>/<ABBR>.png.
 *
 *   node scripts/fetch-logos.mjs
 *
 * The team list (names, colours, logo addresses) came from ESPN through Firecrawl; this only fetches the image
 * files, one at a time, and skips any already on disk. The logos are the teams' trademarks, so public/teams/ is
 * not kept in git (see .gitignore): run this after a fresh checkout.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let fetched = 0, kept = 0, failed = 0;
for (const league of ['nfl', 'nhl', 'nba', 'ncaa', 'epl']) {
  const { teams } = JSON.parse(readFileSync(join(root, 'src/data', `teams-${league}.json`), 'utf8'));
  const dir = join(root, 'public/teams', league);
  mkdirSync(dir, { recursive: true });
  for (const t of teams) {
    // College abbreviations can hold & and - (TA&M, L-MD), so college logos are named by ESPN id.
    const file = join(dir, `${league === 'ncaa' ? t.espnId : t.abbr}.png`);
    if (existsSync(file)) { kept++; continue; }
    const res = await fetch(t.logo);
    if (!res.ok) { console.error(`MISSING ${league} ${t.abbr}: HTTP ${res.status}`); failed++; continue; }
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    fetched++;
  }
}
console.log(`logos: ${fetched} downloaded, ${kept} already here, ${failed} failed`);
process.exit(failed ? 1 : 0);

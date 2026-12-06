#!/usr/bin/env node
/**
 * Team logos, player headshots and the player index → Supabase Storage, so the deployed site can show them.
 * They stay out of git (logos are trademarks, headshots are copyrighted; the repo is public): this copies
 * them into the project's public-read `assets` bucket instead.
 *
 *   node scripts/upload-assets.mjs              upload what's new or changed (NFL + NHL)
 *   node scripts/upload-assets.mjs --dry-run    say what it would upload; changes nothing
 *   node scripts/upload-assets.mjs --league=nhl one league
 *
 * Reads public/teams/{nfl,nhl}/*.png, public/players/{nfl,nhl}/*.png and src/data/generated/players-*.json
 * (made by scripts/fetch-logos.mjs and scripts/fetch-rosters.mjs). Headshots are shrunk to 260 px wide first
 * (macOS `sips`; ESPN's are 600 px, far bigger than any avatar), cached in ../references/asset-cache/.
 * Bucket paths: teams/{league}/{ABBR}.png · players/{league}/{id}.png · index/players-{league}.json.
 * A file already in the bucket at the same size is skipped, so a rerun only sends what changed.
 *
 * Needs SUPABASE_SECRET_KEY in prop-pool/.env and VITE_SUPABASE_URL in web/.env.local. The key is never printed.
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(web, '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const leagues = args.league ? [String(args.league).toLowerCase()] : ['nfl', 'nhl', 'nba', 'ncaa', 'epl'];
const dry = Boolean(args['dry-run']);
const BUCKET = 'assets';
const HEADSHOT_WIDTH = 260;

function envValue(file, name) {
  if (!existsSync(file)) return null;
  const line = readFileSync(file, 'utf8').split(/\r?\n/).find((l) => new RegExp(`^\\s*${name}\\s*=`).test(l));
  return line ? line.split('=').slice(1).join('=').trim().replace(/^["']|["']$/g, '') || null : null;
}
const key = process.env.SUPABASE_SECRET_KEY ?? envValue(join(repo, '.env'), 'SUPABASE_SECRET_KEY');
const url = (process.env.VITE_SUPABASE_URL ?? envValue(join(web, '.env.local'), 'VITE_SUPABASE_URL'))?.replace(/\/$/, '');
if (!key || !url) { console.error('Needs SUPABASE_SECRET_KEY in prop-pool/.env and VITE_SUPABASE_URL in web/.env.local.'); process.exit(2); }
/** Never let the key reach the terminal, whatever an error message contains. */
const safe = (s) => String(s).split(key).join('••••');
const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function api(method, path, body, extra = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${url}/storage/v1${path}`, { method, headers: { ...headers, ...extra }, body });
      if (res.status >= 500 && attempt < 3) { await new Promise((r) => setTimeout(r, 500 * 2 ** attempt)); continue; }
      const text = await res.text();
      let json; try { json = JSON.parse(text); } catch { json = text; }
      return { status: res.status, ok: res.ok, json };
    } catch (e) {
      if (attempt >= 3) return { status: 0, ok: false, json: safe(e.message) };
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }
}

async function ensureBucket() {
  const got = await api('GET', `/bucket/${BUCKET}`);
  if (got.ok) return got.json.public ? 'exists (public)' : 'exists (NOT public)';
  if (dry) return 'missing (would create, public read)';
  const made = await api('POST', '/bucket', JSON.stringify({ id: BUCKET, name: BUCKET, public: true }), { 'Content-Type': 'application/json' });
  if (!made.ok) throw new Error(`could not create bucket: HTTP ${made.status} ${safe(JSON.stringify(made.json))}`);
  return 'created (public read)';
}

/** Sizes of what's already in the bucket under a prefix: name → bytes. */
async function listed(prefix) {
  const out = new Map();
  for (let offset = 0; ; offset += 1000) {
    const r = await api('POST', `/object/list/${BUCKET}`, JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }), { 'Content-Type': 'application/json' });
    if (!r.ok || !Array.isArray(r.json)) break;
    for (const o of r.json) if (o.id) out.set(`${prefix}/${o.name}`, o.metadata?.size ?? -1);
    if (r.json.length < 1000) break;
  }
  return out;
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

/** A headshot shrunk to HEADSHOT_WIDTH, cached; re-made when the source is newer. */
async function shrunk(src, league, file) {
  const out = join(repo, 'references/asset-cache/players', league, file);
  if (existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs) return out;
  mkdirSync(dirname(out), { recursive: true });
  await run('sips', ['-Z', String(HEADSHOT_WIDTH), src, '--out', out]);
  return out;
}

async function main() {
  console.log(`bucket ${BUCKET}: ${await ensureBucket()}${dry ? ' · DRY RUN' : ''}`);
  const jobs = [];
  for (const league of leagues) {
    const teamDir = join(web, 'public/teams', league);
    if (existsSync(teamDir)) for (const f of readdirSync(teamDir).filter((x) => x.endsWith('.png'))) jobs.push({ kind: 'logo', from: join(teamDir, f), to: `teams/${league}/${f}`, type: 'image/png', cache: 604800 });
    const playerDir = join(web, 'public/players', league);
    if (existsSync(playerDir)) for (const f of readdirSync(playerDir).filter((x) => x.endsWith('.png'))) jobs.push({ kind: 'headshot', from: join(playerDir, f), league, file: f, to: `players/${league}/${f}`, type: 'image/png', cache: 604800 });
    const index = join(web, 'src/data/generated', `players-${league}.json`);
    if (existsSync(index)) jobs.push({ kind: 'index', from: index, to: `index/players-${league}.json`, type: 'application/json', cache: 3600 });
  }
  const have = new Map();
  for (const prefix of new Set(jobs.map((j) => j.to.split('/').slice(0, -1).join('/')))) for (const [k, v] of await listed(prefix)) have.set(k, v);

  const counts = {};
  const failed = [];
  const bump = (kind, what) => { counts[kind] ??= { sent: 0, skipped: 0, failed: 0 }; counts[kind][what]++; };
  await pool(jobs, 8, async (j) => {
    try {
      const path = j.kind === 'headshot' ? await shrunk(j.from, j.league, j.file) : j.from;
      const body = readFileSync(path);
      if (have.get(j.to) === body.length) return bump(j.kind, 'skipped');
      if (dry) return bump(j.kind, 'sent');
      const r = await api('POST', `/object/${BUCKET}/${j.to}`, body, { 'Content-Type': j.type, 'x-upsert': 'true', 'cache-control': `max-age=${j.cache}` });
      if (!r.ok) { bump(j.kind, 'failed'); failed.push(`${j.to}: HTTP ${r.status} ${safe(JSON.stringify(r.json)).slice(0, 120)}`); return; }
      bump(j.kind, 'sent');
    } catch (e) {
      bump(j.kind, 'failed'); failed.push(`${j.to}: ${safe(e.message).slice(0, 120)}`);
    }
  });
  for (const [kind, c] of Object.entries(counts)) console.log(`${kind}: ${c.sent} ${dry ? 'to upload' : 'uploaded'}, ${c.skipped} unchanged, ${c.failed} failed`);
  failed.slice(0, 20).forEach((f) => console.log(`  FAILED ${f}`));
  if (failed.length) process.exitCode = 1;
  console.log(`public base: ${url}/storage/v1/object/public/${BUCKET}/`);
}

main().catch((e) => { console.error(safe(e.message)); process.exit(1); });

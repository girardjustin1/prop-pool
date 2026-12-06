#!/usr/bin/env node
/**
 * Run the Supabase CLI with this project's credentials from prop-pool/.env (never printed).
 *
 *   node scripts/sb.mjs migration list
 *   node scripts/sb.mjs db push --dry-run
 *
 * Reads SUPABASE_ACCESS_TOKEN and SUPABASE_DB_PASSWORD from .env (git-ignored) and passes them to the CLI
 * through its environment. Any line of output that would contain either value is masked.
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(repo, '.env');
const env = { ...process.env };
const secrets = [];
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(SUPABASE_ACCESS_TOKEN|SUPABASE_DB_PASSWORD)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const value = m[2].replace(/^["']|["']$/g, '');
    if (value) { env[m[1]] = value; secrets.push(value); }
  }
}
const mask = (s) => secrets.reduce((out, v) => out.split(v).join('••••'), s);

const child = spawn('supabase', process.argv.slice(2), { cwd: repo, env, stdio: ['inherit', 'pipe', 'pipe'] });
child.stdout.on('data', (d) => process.stdout.write(mask(d.toString())));
child.stderr.on('data', (d) => process.stderr.write(mask(d.toString())));
child.on('close', (code) => process.exit(code ?? 1));

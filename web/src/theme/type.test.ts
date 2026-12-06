import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The app's text follows one scale (TYPE in theme.ts, after FanDuel's app). Half sizes are how screens drifted
// apart before (13.5 here, 14.5 there), so they're refused. Team-logo initials scale with the abbreviation and
// the tab bar's count badge is the only small exception.
const ROOT = join(__dirname, '..');
const files = ['components', 'screens', 'theme'].flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts')).filter((f) => !f.includes('.test.')).map((f) => join(d, f)));
const ALLOWED = [/abbr\.length/, /lineHeight: '17px'/];

describe('type scale', () => {
  it('uses whole sizes from the scale, never half sizes', () => {
    const off: string[] = [];
    for (const f of files) {
      readFileSync(join(ROOT, f), 'utf8').split('\n').forEach((line, i) => {
        if (/fontSize: \d+\.5\b/.test(line) && !ALLOWED.some((a) => a.test(line))) off.push(`${f}:${i + 1}: ${line.trim().slice(0, 90)}`);
      });
    }
    expect(off).toEqual([]);
  });
});

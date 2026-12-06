import { describe, expect, it } from 'vitest';
import { builtEntry } from './freshVersion';

describe('builtEntry', () => {
  it('finds the built entry script', () => {
    const html = '<!doctype html><head><script type="module" crossorigin src="/assets/index-AbC_12-3.js"></script><link rel="stylesheet" href="/assets/index-x.css"></head>';
    expect(builtEntry(html)).toBe('/assets/index-AbC_12-3.js');
  });
  it('tells two builds apart', () => {
    expect(builtEntry('<script type="module" src="/assets/index-one.js"></script>')).not.toBe(builtEntry('<script type="module" src="/assets/index-two.js"></script>'));
  });
  it('is null on the dev server page', () => {
    expect(builtEntry('<script type="module" src="/src/main.tsx"></script>')).toBeNull();
  });
});

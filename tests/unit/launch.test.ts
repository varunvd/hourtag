// Keeps the launch copy inside each store's limits, and the manifest summary in sync with it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const FIELD =
  /<!-- field: (?<name>[\w.]+)(?: min=(?<min>\d+))? max=(?<max>\d+) -->\s*```text\n(?<body>[\s\S]*?)\n\s*```/g;

function fields(file: string) {
  const text = readFileSync(resolve(root, file), 'utf8');
  return [...text.matchAll(FIELD)].map((m) => {
    const g = m.groups!;
    // Fields inside list items are indented; strip the indent the Markdown adds.
    const indent = /^ */.exec(g.body!)![0].length;
    const body = g
      .body!.split('\n')
      .map((l) => l.slice(Math.min(indent, /^ */.exec(l)![0].length)))
      .join('\n')
      .trim();
    return { name: g.name!, min: Number(g.min ?? 1), max: Number(g.max), body };
  });
}

const all = [...fields('launch/producthunt.md'), ...fields('launch/store-listings.md')];

describe('launch copy', () => {
  it('finds every field', () => {
    expect(all.map((f) => f.name).sort()).toEqual(
      [
        'amo.buildnotes',
        'amo.name',
        'amo.reviewer',
        'amo.summary',
        'cws.purpose',
        'ph.comment',
        'ph.description',
        'ph.name',
        'ph.tagline',
        'store.long',
        'store.short',
      ].sort(),
    );
  });

  it.each(all)('$name fits its limit', ({ body, min, max }) => {
    const length = [...body].length;
    expect(length).toBeGreaterThanOrEqual(min);
    expect(length).toBeLessThanOrEqual(max);
  });

  it('matches the manifest description', () => {
    const config = readFileSync(resolve(root, 'wxt.config.ts'), 'utf8');
    const short = all.find((f) => f.name === 'store.short')!.body;
    expect(config).toContain(JSON.stringify(short));
  });
});

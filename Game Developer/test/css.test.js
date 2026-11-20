import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Robin, 2026-11-10: "When i stop at a spot, i cant click anything, for example kör vidare". The stick's rules were
// written `.stick .rows` and `.stick .row`, and the game puts the class `stick` on <body> while the stick is the
// control: so they caught the place panel's rows (laid over its "Kör vidare" button), the job board's and the
// log's. A class the code puts on <body> must never start a selector by itself.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const selectors = [...css.matchAll(/(^|[{}])\s*([^{}@]+?)\s*\{/g)].flatMap((m) => m[2].split(',').map((s) => s.trim())).filter(Boolean);

describe('the page styles', () => {
  it('are read as selectors', () => {
    expect(selectors.length).toBeGreaterThan(300);
    expect(selectors).toContain('.zone.stick .rows');
    expect(selectors).toContain('#placePanel .rows');
  });

  it('never start a selector with a class that sits on <body> (stick, pad-left, pad-middle, pad-right, onFoot)', () => {
    const loose = selectors.filter((s) => /^\.(stick|pad-left|pad-middle|pad-right|onFoot)(?![\w-])/.test(s));
    expect(loose).toEqual([]);
  });

  it('keep the shared names "rows" and "row" inside their own part of the screen', () => {
    // Inside an id, the stick's own zone, or a sheet (the sheets' rows are meant to look alike).
    const loose = selectors.filter((s) => /\.rows?(?![\w-])/.test(s) && !/^(#[\w-]+|\.zone\.stick|\.sheet)\s/.test(s));
    expect(loose).toEqual([]);
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The simulation (src/sim), the rules (src/rules) and the data (src/data) are pure functions of their inputs: no
// screen, no Three.js, no clock, no Math.random, no network. This test reads the source and refuses the things that
// would break that.
const DIRS = ['sim', 'rules', 'data'].map((d) => join(import.meta.dirname, '..', 'src', d));
const FORBIDDEN = [/Math\.random/, /Date\.now/, /new Date\b/, /performance\.now/, /\bsetTimeout\b/, /\bsetInterval\b/, /\bwindow\b/, /\bdocument\b/, /\bnavigator\b/, /\blocalStorage\b/, /\bfetch\(/, /\bconsole\./, /\bprocess\./, /\brequire\(/, /from 'three'/];
const files = DIRS.flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => ({ dir, f })));

describe('the simulation stays pure', () => {
  it('has files to check', () => {
    expect(files.length).toBeGreaterThan(0);
  });
  for (const { dir, f: name } of files) {
    const text = readFileSync(join(dir, name), 'utf8');
    it(`${name} touches no screen, clock, network or Math.random`, () => {
      for (const pattern of FORBIDDEN) expect(text, `${name} matches ${pattern}`).not.toMatch(pattern);
    });
    it(`${name} imports only the pure folders`, () => {
      for (const m of text.matchAll(/from\s+'([^']+)'/g)) expect(/^\.\/|^\.\.\/(sim|rules|data)\//.test(m[1]), `${name} imports ${m[1]}`).toBe(true);
    });
  }
});

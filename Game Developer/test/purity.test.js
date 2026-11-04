import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The simulation (src/sim) is a pure function of its inputs: no screen, no Three.js, no clock, no Math.random,
// no network. This test reads the source and refuses the things that would break that.
const SRC = join(import.meta.dirname, '..', 'src', 'sim');
const FORBIDDEN = [/Math\.random/, /Date\.now/, /new Date\b/, /performance\.now/, /\bsetTimeout\b/, /\bsetInterval\b/, /\bwindow\b/, /\bdocument\b/, /\bnavigator\b/, /\blocalStorage\b/, /\bfetch\(/, /\bconsole\./, /\bprocess\./, /\brequire\(/, /from 'three'/];
const files = readdirSync(SRC).filter((f) => f.endsWith('.js'));

describe('the simulation stays pure', () => {
  it('has files to check', () => {
    expect(files.length).toBeGreaterThan(0);
  });
  for (const name of files) {
    const text = readFileSync(join(SRC, name), 'utf8');
    it(`${name} touches no screen, clock, network or Math.random`, () => {
      for (const pattern of FORBIDDEN) expect(text, `${name} matches ${pattern}`).not.toMatch(pattern);
    });
    it(`${name} imports only its own folder`, () => {
      for (const m of text.matchAll(/from\s+'([^']+)'/g)) expect(m[1].startsWith('./'), `${name} imports ${m[1]}`).toBe(true);
    });
  }
});

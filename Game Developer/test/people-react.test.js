// What the player's car does to the people (Robin, 2026-12-13: "make walking people react to you, so they dont just
// visually bounce weirdly when you hit them. They should jump to the side or be flown away if hit").
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoadGraph } from '../src/sim/roads.js';
import { createPeople } from '../src/sim/people.js';

const town = JSON.parse(readFileSync(new URL('../public/towns/knivsta.json', import.meta.url), 'utf8'));
const graph = buildRoadGraph(town.roads);
const DT = 1 / 30;

/** People round a junction, the first step taken, and somebody to drive at. */
function scene() {
  const start = graph.nodes.find((n) => n.out.length >= 3);
  const far = { x: start.x, z: start.z, heading: 0, speed: 0 };
  const people = createPeople(graph, town.spots || [], { seed: 7, count: 30 });
  people.step(DT, far);
  return { people, far, p: people.people[0] };
}
/** A car `back` metres behind the person (to his south), going north at `v` m/s, `aside` metres to his right. */
const carAt = (p, back, v, aside = 0) => ({ x: p.x - aside, z: p.z + back, heading: 0, speed: v });

/** Drives straight at the person from `from` metres at `v`; returns what was seen of him. */
function driveAt(v, { from = 30, aside = 0, soft = false, seconds = 6 } = {}) {
  const { people, p } = scene();
  if (soft) people.setVehicle(0.6, 1.7, true);
  const me = carAt(p, from, v, aside);
  const seen = { modes: new Set(), top: 0, moved: 0, jump: 0, hits: 0, turned: 0 };
  const x0 = p.x;
  const z0 = p.z;
  let last = { x: p.x, z: p.z };
  for (let i = 0; i < seconds / DT; i++) {
    me.z -= v * DT;
    people.step(DT, me);
    seen.modes.add(p.mode || 'walk');
    seen.top = Math.max(seen.top, p.hop || 0);
    seen.moved = Math.max(seen.moved, Math.hypot(p.x - x0, p.z - z0));
    seen.jump = Math.max(seen.jump, Math.hypot(p.x - last.x, p.z - last.z));
    seen.turned = Math.max(seen.turned, Math.abs(p.tumble || 0));
    last = { x: p.x, z: p.z };
    seen.hits += people.takeHits().length;
  }
  return { ...seen, p };
}

describe('a car coming at somebody', () => {
  it('at a town pace he jumps aside once, takes fright and walks on: never thrown, never a jump in his place', () => {
    const r = driveAt(8);
    expect([...r.modes]).toContain('dodge');
    expect([...r.modes]).toContain('fright');
    expect(r.modes.has('fly')).toBe(false);
    expect(r.hits).toBe(0);
    expect(r.top).toBeGreaterThan(0.3);
    expect(r.top).toBeLessThan(0.8);
    // The jump is a movement over time: the most he moves in a step is the jump's own speed.
    expect(r.jump).toBeLessThan(3.6 * DT + 0.1);
    expect(r.p.mode).toBeUndefined();
    expect(r.p.walking).toBe(true);
    expect(r.p.panic).toBe(false);
  });

  it('fast and dead on, the car reaches him: he is thrown ahead, turns over, lands, lies, gets up and comes back', () => {
    const r = driveAt(30);
    expect(r.hits).toBe(1);
    for (const m of ['fly', 'down', 'up']) expect([...r.modes]).toContain(m);
    expect(r.top).toBeGreaterThan(1.5);
    expect(r.moved).toBeGreaterThan(8);
    expect(r.turned).toBeGreaterThan(Math.PI);
    // On his feet again in the end, and walking.
    expect(r.p.mode).toBeUndefined();
    expect(r.p.lie).toBe(0);
    expect(r.p.walking).toBe(true);
    expect(r.p.hop).toBe(0);
  });

  it('a car passing three metres beside him throws nobody and moves nobody', () => {
    const r = driveAt(30, { aside: 3 });
    expect(r.hits).toBe(0);
    expect(r.modes.has('fly')).toBe(false);
    expect(r.modes.has('dodge')).toBe(false);
    expect(r.moved).toBeLessThan(1.5 * 6 + 1); // his own walk in six seconds
  });

  it('a car standing still beside him is nothing to him', () => {
    const r = driveAt(0, { from: 1 });
    expect([...r.modes]).toEqual(['walk']);
  });

  it('a bicycle throws nobody: he jumps out of its way', () => {
    const r = driveAt(12, { soft: true });
    expect(r.hits).toBe(0);
    expect(r.modes.has('fly')).toBe(false);
    expect([...r.modes]).toContain('dodge');
  });

  it('the same drive gives the same throw (seeded)', () => {
    const a = driveAt(25);
    const b = driveAt(25);
    expect(a.p.x).toBe(b.p.x);
    expect(a.p.z).toBe(b.p.z);
  });
});

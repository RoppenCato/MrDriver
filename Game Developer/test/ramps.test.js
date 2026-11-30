// Robin, 2026-11-21: "Do 4, 5 and 8". 4 was "A skatepark and ramps. Somewhere to use the jump"; 5 "Jobs for the new
// vehicles. Bus routes ..., ice-cream selling in the parks with the ice-cream van, mowing a park with the mower".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rampsOf, rampHeight, profileAt, railCatch, railStep, overRail } from '../src/sim/ramps.js';
import { CARS, ALL_RIDES, CAR_CATS, catOf } from '../src/data/cars.js';
import { newGame, apply } from '../src/rules/game.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { TOUR_KINDS, tourOf, makeTour, parksOf } from '../src/sim/jobs.js';
import { sightsOf } from '../src/sim/sights.js';
import { CAR_BY_ID } from '../src/data/cars.js';
import { JOB_PAY } from '../src/data/economy.js';

const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);
const clear = (x, z) => !world.collide(x, z, 1.5).hit;

describe('the ramps and the skatepark', () => {
  const r = rampsOf(town, clear);

  it('a ramp is a wedge: nothing beside it, its height at its lip, and the shapes differ', () => {
    expect(profileAt('kicker', 0.5)).toBeCloseTo(0.5);
    expect(profileAt('quarter', 0.5)).toBeCloseTo(0.25);
    expect(profileAt('box', 0.5)).toBe(1);
    expect(profileAt('box', 1)).toBeCloseTo(0);
    expect(profileAt('kicker', 1.2)).toBe(0);
    const k = r.ramps.find((x) => !x.park);
    const at = (t, v) => rampHeight(r.ramps, k.x + k.fx * k.len * t - k.fz * v, k.z + k.fz * k.len * t + k.fx * v);
    expect(at(0.5, 0)).toBeCloseTo(k.h * 0.5, 2);
    expect(at(0.99, 0)).toBeGreaterThan(k.h * 0.95);
    expect(at(1.05, 0)).toBe(0); // past the lip: the ground again
    expect(at(-0.1, 0)).toBe(0);
    expect(at(0.5, k.w / 2 + 0.2)).toBe(0);
  });

  it('the skatepark is near the start, paved and clear, with two quarter pipes, a box, two kickers and a rail', () => {
    expect(r.park).toBeTruthy();
    const c = town.spawn || { x: 0, z: 0 };
    const d = Math.hypot(r.park.x - c.x, r.park.z - c.z);
    expect(d).toBeGreaterThan(150);
    expect(d).toBeLessThan(1200);
    const mine = r.ramps.filter((x) => x.park);
    expect(mine.map((x) => x.profile).sort()).toEqual(['box', 'kicker', 'kicker', 'quarter', 'quarter']);
    expect(r.rails.filter((x) => x.park)).toHaveLength(3);
    expect(r.rails.length).toBeGreaterThan(6); // and one beside a small ramp here and there
    for (const x of mine) {
      expect(world.onRoad(x.x, x.z), x.profile).toBe(true);
      expect(clear(x.x + x.fx * x.len * 0.5, x.z + x.fz * x.len * 0.5), x.profile).toBe(true);
    }
  });

  it('other squares and car parks have a ramp each, well apart, some big ones for cars; the same every time', () => {
    const rest = r.ramps.filter((x) => !x.park);
    expect(rest.length).toBeGreaterThan(15);
    expect(rest.filter((x) => x.h > 1).length).toBeGreaterThan(3);
    for (const a of rest) {
      expect(world.onRoad(a.x, a.z)).toBe(true);
      for (const b of rest) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(240);
    }
    expect(rampsOf(town, clear).ramps.map((x) => [x.x, x.z])).toEqual(r.ramps.map((x) => [x.x, x.z]));
  });
});

describe('a vehicle\'s own jobs', () => {
  const free = (x, z) => !world.collide(x, z, 2).hit;
  const parks = parksOf(town, graph, free);
  const places = sightsOf(town, graph, free);
  const ctx = { places, parks, near: town.spawn || { x: 0, z: 0 } };

  it('the bus, the ice-cream van and the mower each have one, with pay of its own', () => {
    expect(tourOf('buss')).toBe('bus');
    expect(tourOf('glassbil')).toBe('ice');
    expect(tourOf('mower')).toBe('mow');
    expect(tourOf('up')).toBeNull();
    for (const [k, K] of Object.entries(TOUR_KINDS)) {
      expect(CAR_BY_ID[K.model], k).toBeTruthy();
      expect(JOB_PAY[k], k).toBeTruthy();
    }
  });

  it('the bus goes round sights and the ice-cream van round parks: stops apart, the same from the same seed', () => {
    expect(parks.length).toBeGreaterThan(10);
    for (const kind of ['bus', 'ice']) {
      const t = makeTour(kind, ctx, 5);
      expect(t.tour).toBe(true);
      expect(t.stops.length).toBeGreaterThanOrEqual(3);
      expect(new Set(t.stops).size).toBe(t.stops.length);
      for (let i = 1; i < t.stops.length; i++) expect(Math.hypot(t.stops[i].sx - t.stops[i - 1].sx, t.stops[i].sz - t.stops[i - 1].sz)).toBeGreaterThan(120);
      expect(t.km).toBeGreaterThan(0.3);
      expect(makeTour(kind, ctx, 5).stops.map((s) => s.name)).toEqual(t.stops.map((s) => s.name));
    }
    expect(makeTour('bus', ctx, 5).stops.every((s) => s.kind === 'sight')).toBe(true);
  });

  it('the mower gets a park near him and so many metres of grass', () => {
    const t = makeTour('mow', ctx, 1);
    expect(t.metres).toBe(TOUR_KINDS.mow.metres);
    expect(Math.hypot(t.park.x - ctx.near.x, t.park.z - ctx.near.z)).toBeLessThan(1500);
    expect(world.onRoad(t.park.x, t.park.z)).toBe(false);
  });

  it('a town without the places has no tour', () => {
    expect(makeTour('bus', { places: [], parks: [], near: { x: 0, z: 0 } }, 1)).toBeNull();
    expect(makeTour('mow', { places: [], parks: [], near: { x: 0, z: 0 } }, 1)).toBeNull();
  });
});

// Robin, 2026-11-21: "there should be rails to grind on with the skateboard."
describe('a rail to grind', () => {
  const rail = { x: 10, z: 20, heading: Math.PI / 2, len: 8, h: 0.44 }; // lying east-west
  it('catches a board over the bar going its way, either way, and not one across it or beside it', () => {
    expect(railCatch([rail], 8, 20.3, Math.PI / 2)).toMatchObject({ dir: 1 });
    expect(railCatch([rail], 8, 20.3, Math.PI / 2).u).toBeCloseTo(-2);
    expect(railCatch([rail], 8, 20.3, -Math.PI / 2 + 0.4)).toMatchObject({ dir: -1 });
    expect(railCatch([rail], 8, 20.3, 0)).toBe(null); // across it
    expect(railCatch([rail], 8, 21.5, Math.PI / 2)).toBe(null); // beside it
    expect(railCatch([rail], 15, 20, Math.PI / 2)).toBe(null); // past its end
    expect(overRail(rail, 13.9, 20)).toBe(true);
    expect(overRail(rail, 14.2, 20)).toBe(false);
  });
  it('slides the board along the bar to its end, keeping most of its speed', () => {
    let g = { rail, u: -3, dir: 1, v: 6 };
    let t = 0;
    let n;
    do {
      n = railStep(g, 1 / 60);
      g = { ...g, u: n.u, v: n.v };
      t += 1 / 60;
    } while (n.on && t < 10);
    expect(n.u).toBeGreaterThan(4);
    expect(n.z).toBeCloseTo(20);
    expect(n.v).toBeGreaterThan(5);
    expect(t).toBeLessThan(1.5);
    console.log(`  a grind of 7 m at 6 m/s: ${t.toFixed(2)} s, off at ${n.v.toFixed(2)} m/s`);
    expect(railStep({ rail, u: 0, dir: -1, v: 6 }, 0.1).heading).toBeCloseTo(Math.PI * 1.5);
    expect(railStep({ rail, u: 0, dir: 1, v: 1 }, 0.1).on).toBe(false); // all but stopped: off it
  });
  it('is counted by the rules, with the longest', () => {
    let s = newGame();
    s = apply(s, { t: 'grind', metres: 4.26 }, Math.random).state;
    s = apply(s, { t: 'grind', metres: 2 }, Math.random).state;
    expect(s.stats.grinds).toBe(2);
    expect(s.stats.bestGrind).toBe(4.3);
    expect(apply(s, { t: 'grind', metres: 0.4 }, Math.random).events.some((e) => e.t === 'refused')).toBe(true);
  });
});

// Robin, 2026-11-21: "There needs to be vehicle cathegories in the stores."
describe("the hall's shelves", () => {
  it('every vehicle stands on one shelf, and no shelf is empty', () => {
    const keys = CAR_CATS.map(([k]) => k);
    const n = Object.fromEntries(keys.map((k) => [k, 0]));
    // (The boats stand on the boat station's shelves: test/miami.test.js.)
    for (const c of [...ALL_RIDES.filter((x) => !x.water), ...CARS.filter((x) => x.price > 0)]) {
      expect(keys, c.id).toContain(catOf(c));
      n[catOf(c)]++;
    }
    console.log('  the shelves:', JSON.stringify(n));
    for (const k of keys) expect(n[k], k).toBeGreaterThan(1);
    expect(catOf({ ride: 'board' })).toBe('board');
    expect(catOf({ cls: 'super' })).toBe('sport');
  });
});

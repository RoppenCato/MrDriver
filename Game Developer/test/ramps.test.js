// Robin, 2026-11-21: "Do 4, 5 and 8". 4 was "A skatepark and ramps. Somewhere to use the jump"; 5 "Jobs for the new
// vehicles. Bus routes ..., ice-cream selling in the parks with the ice-cream van, mowing a park with the mower".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rampsOf, rampHeight, profileAt } from '../src/sim/ramps.js';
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
    expect(r.rails).toHaveLength(1);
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

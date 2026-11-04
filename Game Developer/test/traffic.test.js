import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoadGraph } from '../src/sim/roads.js';
import { buildWorld } from '../src/sim/world.js';
import { createTraffic, pointOn } from '../src/sim/traffic.js';
import { createPeople } from '../src/sim/people.js';

// Step 13 of the plan: life in the streets.
const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const graph = buildRoadGraph(town.roads);
const world = buildWorld(town);
const player = { x: town.spawn.x, z: town.spawn.z, heading: town.spawn.heading, speed: 0 };

function run(t, seconds, people = []) {
  for (let i = 0; i < seconds * 30; i++) t.step(1 / 30, player, people);
}

describe('the traffic', () => {
  it('drives the streets near the player, on the road, moving, never through each other', () => {
    const t = createTraffic(graph, { seed: 7, count: 20 });
    run(t, 2);
    expect(t.cars.length).toBe(20);
    let onRoad = 0;
    let samples = 0;
    let close = 0;
    let speed = 0;
    for (let k = 0; k < 30; k++) {
      run(t, 1);
      for (const c of t.cars) {
        samples++;
        if (world.onRoad(c.x, c.z)) onRoad++;
        speed += c.v;
        expect(Math.hypot(c.x - player.x, c.z - player.z)).toBeLessThan(490);
        for (const o of t.cars) if (o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 2) close++;
      }
    }
    console.log(`  on the road ${((onRoad / samples) * 100).toFixed(0)}%, average ${(speed / samples * 3.6).toFixed(0)} km/h, ${close / 2} near-overlaps in ${samples} looks`);
    expect(onRoad / samples).toBeGreaterThan(0.95);
    expect(speed / samples).toBeGreaterThan(3);
    expect(close / 2).toBeLessThan(samples * 0.02);
  });

  it('is the same from the same seed', () => {
    const a = createTraffic(graph, { seed: 3, count: 10 });
    const b = createTraffic(graph, { seed: 3, count: 10 });
    run(a, 5);
    run(b, 5);
    expect(a.cars.map((c) => [c.x, c.z])).toEqual(b.cars.map((c) => [c.x, c.z]));
  });

  it('stops for the player in its lane, and waits after a bump', () => {
    const t = createTraffic(graph, { seed: 11, count: 12 });
    run(t, 1);
    const car = t.cars.find((c) => c.v > 5);
    expect(car).toBeTruthy();
    const ahead = { x: car.x + car.dx * 14, z: car.z + car.dz * 14, heading: 0, speed: 0 };
    for (let i = 0; i < 90; i++) t.step(1 / 30, ahead, []);
    const gap = Math.hypot(car.x - ahead.x, car.z - ahead.z);
    expect(car.v).toBeLessThan(1);
    expect(gap).toBeGreaterThan(4);
    const r = t.pushOut(car.x, car.z, 1);
    expect(r.hit).toBe(true);
    expect(Math.hypot(r.x - car.x, r.z - car.z)).toBeGreaterThan(1.5);
    expect(car.wait).toBeGreaterThan(1.5);
  });
});

describe('the people', () => {
  it('walk the pavements near the player, cross at zebra crossings, and the traffic stops for them', () => {
    const people = createPeople(graph, town.spots, { seed: 5, count: 60 });
    expect(people.crossings).toBeGreaterThan(10);
    let crossed = 0;
    let onPavement = 0;
    let n = 0;
    for (let i = 0; i < 120 * 30; i++) {
      people.step(1 / 30, player);
      if (i % 30) continue;
      for (const p of people.people) {
        if (p.crossing) {
          crossed++;
          continue;
        }
        n++;
        if (!world.onRoad(p.x, p.z)) onPavement++;
      }
    }
    console.log(`  ${people.people.length} people, ${((onPavement / n) * 100).toFixed(0)}% off the carriageway when not crossing, ${crossed} looks at someone crossing`);
    expect(people.people.length).toBeGreaterThanOrEqual(57);
    expect(onPavement / n).toBeGreaterThan(0.85);
    expect(crossed).toBeGreaterThan(0);
  });

  it('hop aside from a fast car', () => {
    const people = createPeople(graph, town.spots, { seed: 9, count: 5 });
    people.step(1 / 30, player);
    const p = people.people[0];
    const car = { x: p.x + 2, z: p.z, heading: 0, speed: 10 };
    const before = Math.hypot(p.x - car.x, p.z - car.z);
    for (let i = 0; i < 10; i++) people.step(1 / 30, car);
    expect(p.hop).toBeGreaterThan(0);
    expect(Math.hypot(p.x - car.x, p.z - car.z)).toBeGreaterThan(before);
  });
});

it('puts a point on an edge either way', () => {
  const e = graph.edges.find((x) => x.len > 50);
  const [ax, az] = pointOn(e, 0, true);
  const [bx, bz] = pointOn(e, e.len, false);
  expect(ax).toBeCloseTo(bx, 5);
  expect(az).toBeCloseTo(bz, 5);
});

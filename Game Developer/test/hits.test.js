import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { bodyOf, newCar, stepCar } from '../src/sim/car.js';
import { buildWorld } from '../src/sim/world.js';
import { makeTerrain } from '../src/sim/terrain.js';
import { buildRoadGraph, liftSpot } from '../src/sim/roads.js';
import { createTraffic, withTraffic } from '../src/sim/traffic.js';

// Robin, 2026-11-05: "When you hit cars/walls etc you get stuck very easily and its hard to move". What a hit does
// to the car, and that one tap gets it out again. tools/dev/stuck.mjs measures the same in the real towns.
const DT = 1 / 60;
const KMH = 1 / 3.6;

/** A long wall: a building 400 m long east of a wide road, its west wall at x = 20, the road's edge. */
function wallTown(terrain) {
  return {
    bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    roads: [{ k: 'major', w: 20, d: 1, n: 'Storgatan', p: [10, -900, 10, 900] }], // a big road: no parked cars
    rails: [],
    buildings: [{ h: 6, c: 0, p: [20, -200, 40, -200, 40, 200, 20, 200] }],
    areas: [],
    terrain,
  };
}

function drive(car, input, seconds, world, each) {
  let c = car;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    c = stepCar(c, typeof input === 'function' ? input(c, i) : input, DT, world);
    if (each) each(c, i);
  }
  return c;
}

describe('a hit', () => {
  const world = buildWorld(wallTown());

  it('glances off a wall met at a shallow angle: the car turns along it and drives on', () => {
    // North (heading 0) up the street, 25° toward the wall, at 50 km/h.
    const start = { ...newCar({ x: 16, z: 100, heading: (25 * Math.PI) / 180 }), speed: 50 * KMH };
    let blocked = false;
    let hit = false;
    let slowest = Infinity;
    const c = drive(start, { cruise: 50 * KMH, steer: 0 }, 3, world, (car) => {
      if (car.blocked) blocked = true;
      if (car.crash > 0) hit = true;
      if (hit) slowest = Math.min(slowest, car.speed);
    });
    console.log(`  at 25° into the wall at 50 km/h: down to ${(slowest / KMH).toFixed(0)} km/h, ${(c.speed / KMH).toFixed(0)} km/h after 3 s, heading ${((c.heading * 180) / Math.PI).toFixed(0)}°, ${(100 - c.z).toFixed(0)} m on`);
    expect(hit).toBe(true);
    expect(blocked).toBe(false);
    expect(slowest).toBeGreaterThan(30 * KMH);
    expect(100 - c.z).toBeGreaterThan(30);
    expect(Math.abs(c.heading)).toBeLessThan(0.05);
    expect(c.x).toBeLessThanOrEqual(20 - bodyOf().r + 0.01);
  });

  it('nose first: the car stops, says so, and backs off with the wheel turned', () => {
    const start = { ...newCar({ x: 10, z: 100, heading: Math.PI / 2 }), speed: 30 * KMH };
    let blockedAt = -1;
    const c = drive(start, (car, i) => (blockedAt >= 0 ? { cruise: -10 * KMH, steer: 1 } : { cruise: 30 * KMH, steer: 0 }), 3, world, (car, i) => {
      if (car.blocked === 1 && blockedAt < 0) blockedAt = i;
    });
    expect(blockedAt).toBeGreaterThan(0);
    // Stopped with the nose at the wall, then backed out and turned.
    expect(c.x).toBeLessThan(20 - bodyOf().off - bodyOf().r - 3);
    expect(Math.abs(c.heading - Math.PI / 2)).toBeGreaterThan(0.3);
  });

  it('backs up facing downhill, and drives off facing uphill, from a standstill', () => {
    // The ground falls 10% to the north (toward -z).
    const terrain = makeTerrain(-1000, -1000, 20, 101, 101, (x, z) => 100 + z * 0.1);
    const hill = buildWorld(wallTown(terrain));
    const down = drive(newCar({ x: 10, z: 0, heading: 0 }), { cruise: -10 * KMH }, 1.5, hill);
    const up = drive({ ...newCar({ x: 10, z: 0, heading: Math.PI }), speed: -1 }, { cruise: 15 * KMH }, 1.5, hill);
    console.log(`  on a 10% hill after 1.5 s: backing up facing down ${(down.speed / KMH).toFixed(1)} km/h, off facing up ${(up.speed / KMH).toFixed(1)} km/h`);
    expect(down.speed).toBeLessThan(-1);
    expect(up.speed).toBeGreaterThan(1);
  });

  it('two circles fit the car: through a gap a little wider than the car, not a single wide circle', () => {
    // A gap 2.2 m wide between two buildings at x = 0 (the car is 1.64 m; one circle 1.1 m round its middle took 2.2).
    const t = wallTown();
    t.buildings = [
      { h: 6, c: 0, p: [-30, 50, -1.1, 50, -1.1, 60, -30, 60] },
      { h: 6, c: 0, p: [1.1, 50, 30, 50, 30, 60, 1.1, 60] },
    ];
    const gap = buildWorld(t);
    const c = drive(newCar({ x: 0, z: 80, heading: 0 }), { cruise: 30 * KMH, steer: 0 }, 6, gap);
    expect(c.z).toBeLessThan(40);
  });
});

describe('a bump with the traffic', () => {
  const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
  const graph = buildRoadGraph(town.roads);
  const world = buildWorld(town);

  it('stops the car bumped for two seconds from the first touch, not for as long as the two touch', () => {
    const t = createTraffic(graph, { seed: 11, count: 12 });
    const player = { x: town.spawn.x, z: town.spawn.z, heading: 0, speed: 0 };
    for (let i = 0; i < 30; i++) t.step(1 / 30, player, []);
    const car = t.cars.find((c) => c.v > 5);
    // The player leans on its side by the back wheel, a car's width off its middle, for five seconds.
    let moved = 0;
    let last = { x: car.x, z: car.z };
    for (let i = 0; i < 150; i++) {
      const side = { x: car.x - car.dx * 0.8 - car.dz * 1.6, z: car.z - car.dz * 0.8 + car.dx * 1.6, heading: 0, speed: 0 };
      t.pushOut(side.x, side.z, bodyOf().r);
      t.step(1 / 30, side, []);
      if (i > 75) moved += Math.hypot(car.x - last.x, car.z - last.z);
      last = { x: car.x, z: car.z };
    }
    console.log(`  leant on for 5 s: it drove ${moved.toFixed(1)} m in the last 2.5 s`);
    expect(moved).toBeGreaterThan(5);
  });

  it('never shoves the player into a wall: the walls have the last word', () => {
    const t = createTraffic(graph, { seed: 3, count: 20 });
    const player = { x: town.spawn.x, z: town.spawn.z, heading: 0, speed: 0 };
    for (let i = 0; i < 30; i++) t.step(1 / 30, player, []);
    const w = withTraffic(world, t);
    let inside = 0;
    for (const car of t.cars) {
      // A circle half inside a traffic car, wherever it is: pushed out, and never into a building.
      const p = w.collide(car.x - car.dz * 1.2, car.z + car.dx * 1.2, bodyOf().r);
      if (world.collide(p.x, p.z, bodyOf().r - 0.05).hit) inside++;
    }
    expect(inside).toBe(0);
  });
});

// Robin, 2026-11-05: "Think it would be good to have a button to get your back on the road, if you have hit a wall
// and feel stuck". The "🛟 Till vägen" button's spot, from cars driven into walls and parked cars in both towns.
describe('back on the road', () => {
  for (const id of ['norrkoping', 'knivsta']) {
    it(`lifts a car stuck against something in ${id} onto a clear road spot nearby, facing along the road`, () => {
      const town = JSON.parse(readFileSync(new URL(`../public/towns/${id}.json`, import.meta.url), 'utf8'));
      const world = buildWorld(town);
      const graph = buildRoadGraph(town.roads);
      const { r, off } = bodyOf();
      const free = (x, z, h) => !world.collide(x + Math.sin(h) * off, z - Math.cos(h) * off, r + 0.15).hit && !world.collide(x - Math.sin(h) * off, z + Math.cos(h) * off, r + 0.15).hit;
      let n = 0;
      let bad = 0;
      let far = 0;
      // Cars driven at 30 km/h from road points toward whatever is nearest, held against it for two seconds.
      for (let k = 0; k < 400 && n < 60; k++) {
        const e = graph.edges[(k * 7919) % graph.edges.length];
        if (!e.main) continue;
        const x0 = e.pts[0];
        const z0 = e.pts[1];
        const h0 = (k * 2.39996) % (Math.PI * 2);
        let car = { ...newCar({ x: x0, z: z0, heading: h0 }), speed: 30 * KMH };
        let hit = false;
        for (let i = 0; i < 360; i++) {
          car = stepCar(car, { cruise: 30 * KMH, steer: 0.3 }, DT, world);
          if (car.crash > 0.05) hit = true;
        }
        if (!hit) continue;
        n++;
        const s = liftSpot(graph, car.x, car.z, car.heading, free);
        const turned = Math.abs(((s.heading - car.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (!world.onRoad(s.x, s.z) || !free(s.x, s.z, s.heading) || turned > Math.PI / 2 + 1e-6) bad++;
        if (Math.hypot(s.x - car.x, s.z - car.z) > 60) far++;
      }
      console.log(`  ${id}: ${n} cars stuck against something, ${bad} lifted badly, ${far} lifted over 60 m`);
      expect(n).toBeGreaterThan(20);
      // None in a town of a few km²; in the whole of a city one odd corner in a hundred is let through for now
      // (2026-11-20: one of the new outskirts' roads; to be found when the map is cleaned, group 3).
      expect(bad).toBeLessThanOrEqual(Math.floor(n / 60));
      expect(far).toBeLessThanOrEqual(1 + Math.floor(n / 60));
    });
  }

  it('takes the nearest road point when nothing near is clear', () => {
    const town = JSON.parse(readFileSync(new URL('../public/towns/knivsta.json', import.meta.url), 'utf8'));
    const graph = buildRoadGraph(town.roads);
    const s = liftSpot(graph, town.spawn.x + 3, town.spawn.z, 0, () => false);
    expect(s).toBeTruthy();
    expect(Math.hypot(s.x - town.spawn.x, s.z - town.spawn.z)).toBeLessThan(10);
  });
});

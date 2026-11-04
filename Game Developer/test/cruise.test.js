import { describe, expect, it } from 'vitest';
import { CAR, newCar, stepCar } from '../src/sim/car.js';
import { buildWorld } from '../src/sim/world.js';
import { makeTerrain } from '../src/sim/terrain.js';

// Robin, 2026-11-04: "just tap the break or gas a number of times to increase/decrease speed": the car holds a
// cruise speed by itself. These tests drive it with cruise inputs as the controls send them.
const DT = 1 / 60;

function run(car, input, seconds, world = null) {
  let c = car;
  for (let i = 0; i < Math.round(seconds / DT); i++) c = stepCar(c, input, DT, world);
  return c;
}

/** A flat town with one long street, and the same town on a hill that climbs 1 m per 10 m northward. */
function town(sloped) {
  const t = {
    id: 'hill',
    bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    roads: [{ k: 'street', w: 6, d: 1, n: 'Backgatan', p: [0, -900, 0, 900] }],
    rails: [],
    buildings: [],
    areas: [],
  };
  if (sloped) t.terrain = makeTerrain(-1000, -1000, 20, 101, 101, (x, z) => 100 - z * 0.1);
  return t;
}

describe('cruise', () => {
  it('reaches the set speed and holds it, within a km/h', () => {
    let c = run(newCar(), { cruise: 50 / 3.6 }, 8);
    const at8 = c.speed * 3.6;
    c = run(c, { cruise: 50 / 3.6 }, 8);
    console.log(`  cruise 50: ${at8.toFixed(1)} km/h after 8 s, ${(c.speed * 3.6).toFixed(1)} after 16 s`);
    expect(Math.abs(at8 - 50)).toBeLessThan(1);
    expect(Math.abs(c.speed * 3.6 - 50)).toBeLessThan(1);
  });

  it('slows to a lower notch with the brake, gently', () => {
    let c = run(newCar(), { cruise: 90 / 3.6 }, 15);
    const t0 = c.speed;
    let t = 0;
    while (c.speed * 3.6 > 30.5 && t < 20) {
      c = stepCar(c, { cruise: 30 / 3.6 }, DT);
      t += DT;
    }
    console.log(`  ${(t0 * 3.6).toFixed(0)} to 30 km/h in ${t.toFixed(1)} s`);
    expect(t).toBeGreaterThan(1.5);
    expect(t).toBeLessThan(8);
  });

  it('stops with the brake held, then backs up on the reverse notch', () => {
    let c = run(newCar(), { cruise: 50 / 3.6 }, 8);
    c = run(c, { cruise: 0, stop: true }, 3);
    expect(c.speed).toBe(0);
    c = run(c, { cruise: -10 / 3.6 }, 6);
    console.log(`  backing up at ${(c.speed * 3.6).toFixed(1)} km/h`);
    expect(c.speed * 3.6).toBeLessThan(-9);
    expect(c.speed * 3.6).toBeGreaterThan(-11);
    c = run(c, { cruise: 0 }, 6);
    expect(Math.abs(c.speed)).toBeLessThan(0.3);
  });

  it('cannot hold 90 on the grass', () => {
    const world = buildWorld(town(false));
    const c = run(newCar({ x: -100, z: 100, heading: 0 }), { cruise: 90 / 3.6 }, 15, world);
    console.log(`  cruise 90 on the grass: ${(c.speed * 3.6).toFixed(0)} km/h (the road allows ${(CAR.maxSpeed * CAR.offRoadFactor * 3.6).toFixed(0)})`);
    expect(c.speed).toBeLessThanOrEqual(CAR.maxSpeed * CAR.offRoadFactor + 0.01);
    expect(c.onRoad).toBe(false);
  });
});

describe('the hill', () => {
  it('reads heights between the grid points', () => {
    const world = buildWorld(town(true), { terrainScale: 1 });
    expect(world.heightAt(0, 0)).toBeCloseTo(100, 1);
    expect(world.heightAt(0, -100)).toBeCloseTo(110, 1);
    expect(world.heightAt(37, 55)).toBeCloseTo(94.5, 1);
    expect(buildWorld(town(false)).heightAt(5, 5)).toBe(0);
  });

  it('is felt with the notch set: slower up, faster down', () => {
    const world = buildWorld(town(true), { terrainScale: 1 });
    const up = run(newCar({ x: 0, z: 0, heading: 0 }), { cruise: 50 / 3.6 }, 12, world);
    const down = run(newCar({ x: 0, z: 0, heading: Math.PI }), { cruise: 50 / 3.6 }, 12, world);
    console.log(`  notch 50 on a 10% slope: ${(up.speed * 3.6).toFixed(0)} km/h climbing, ${(down.speed * 3.6).toFixed(0)} descending`);
    expect(up.speed * 3.6).toBeLessThan(42);
    expect(up.speed * 3.6).toBeGreaterThan(30);
    expect(down.speed * 3.6).toBeGreaterThan(54);
  });

  it('rolls down when coasting, and is slower up than down with the gas', () => {
    const world = buildWorld(town(true), { terrainScale: 1 });
    // Facing south (heading π) is downhill; facing north is uphill.
    const down = run(newCar({ x: 0, z: 0, heading: Math.PI }), {}, 10, world);
    const flat = run(newCar({ x: 0, z: 0, heading: Math.PI }), {}, 10, buildWorld(town(false)));
    const up = run(newCar({ x: 0, z: 0, heading: 0 }), { gas: 1 }, 2.5, world);
    const downGas = run(newCar({ x: 0, z: 0, heading: Math.PI }), { gas: 1 }, 2.5, world);
    console.log(`  coasting 10 s on a 10% slope: ${(down.speed * 3.6).toFixed(1)} km/h downhill, ${(flat.speed * 3.6).toFixed(1)} flat; gas 2.5 s: ${(up.speed * 3.6).toFixed(0)} up, ${(downGas.speed * 3.6).toFixed(0)} down`);
    expect(down.speed).toBeGreaterThan(1);
    expect(flat.speed).toBe(0);
    expect(up.speed).toBeLessThan(downGas.speed);
  });
});

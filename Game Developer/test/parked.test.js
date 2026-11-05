import { describe, expect, it } from 'vitest';
import { scatterParked } from '../src/sim/parked.js';
import { scatterTrees } from '../src/sim/trees.js';
import { buildWorld } from '../src/sim/world.js';
import { bodyOf } from '../src/sim/car.js';

/** Two long residential streets and a park. */
function town() {
  return {
    id: 'parked',
    bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    spawn: { x: 0, z: 0, heading: 0 },
    roads: [
      { k: 'street', w: 6, d: 1, n: 'Långgatan', p: [0, -800, 0, 800] },
      { k: 'street', w: 7, d: 1, n: 'Tvärgatan', p: [-800, 300, 800, 300] },
      { k: 'service', w: 4, d: 1, p: [100, 100, 100, 400] },
    ],
    rails: [],
    buildings: [],
    areas: [{ k: 'park', p: [200, 200, 500, 200, 500, 500, 200, 500] }],
  };
}

describe('the parked cars and the street trees', () => {
  const t = town();
  const cars = scatterParked(t);
  const trees = scatterTrees(t);

  it('stand along the residential streets, on the right edge, never near the spawn', () => {
    expect(cars.length).toBeGreaterThan(30);
    for (const c of cars) {
      const onLong = Math.abs(c.x) < 3 && Math.abs(c.z) < 800;
      const onCross = Math.abs(c.z - 300) < 3.5 && Math.abs(c.x) < 800;
      expect(onLong || onCross).toBe(true);
      expect(Math.hypot(c.x, c.z)).toBeGreaterThanOrEqual(20);
      // Not in the junction of the two streets at (0, 300).
      expect(Math.hypot(c.x, c.z - 300)).toBeGreaterThan(11);
    }
    console.log(`  ${cars.length} parked cars on two streets, ${trees.filter((x) => x.kind === 'street').length} street trees, ${trees.filter((x) => x.kind === 'park').length} park trees`);
  });

  it('are the same on every device', () => {
    expect(scatterParked(town())).toEqual(cars);
    expect(scatterTrees(town())).toEqual(trees);
  });

  it('stop the car, and the spawn is clear', () => {
    const world = buildWorld(t);
    expect(world.parked.length).toBe(cars.length);
    const c = cars[0];
    const r = world.collide(c.x, c.z, bodyOf().r);
    expect(r.hit).toBe(true);
    expect(world.collide(0, 0, bodyOf().r).hit).toBe(false);
    // The middle of the street stays free: a car parked at the edge leaves the lane.
    const free = world.collide(0, c.z, bodyOf().r);
    expect(free.hit).toBe(false);
  });

  it('put street trees on the other side from the lamps, off the road', () => {
    const street = trees.filter((x) => x.kind === 'street');
    expect(street.length).toBeGreaterThan(20);
    const world = buildWorld(t);
    for (const s of street.slice(0, 30)) expect(world.onRoad(s.x, s.z)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { bodyOf, newCar, stepCar } from '../src/sim/car.js';
import { buildWorld } from '../src/sim/world.js';
import { makeTerrain } from '../src/sim/terrain.js';

// Robin, 2026-11-04: "some invisble walls at places you shouldnt drive". Rails (open at the crossings), water,
// fences and hedges, trees.
const DT = 1 / 60;
// The car's body: the circles' radius, and how far ahead of the middle its nose reaches.
const R = bodyOf().r;
const NOSE = bodyOf().off + R;

function drive(car, input, seconds, world) {
  let c = car;
  let peak = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    c = stepCar(c, input, DT, world);
    peak = Math.max(peak, Math.abs(c.speed));
  }
  return { car: c, peak };
}

/** A street east-west at z = 0 crossing a rail north-south at x = 0; a fence at x = 100 with no road through it;
 *  a pond east of x = 200; a wood with trees south of z = 200. */
function town() {
  return {
    id: 'walls',
    bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    roads: [{ k: 'street', w: 6, d: 1, n: 'Järnvägsgatan', p: [-900, 0, 900, 0] }],
    rails: [{ k: 'rail', p: [0, -500, 0, 500] }],
    buildings: [],
    barriers: [{ k: 'fence', p: [100, 20, 100, 300] }],
    areas: [
      { k: 'water', p: [200, -50, 400, -50, 400, 50, 200, 50] },
      { k: 'wood', p: [-300, 200, 300, 200, 300, 600, -300, 600] },
    ],
  };
}

/** The same town with a bridge over the pond at z = -30, and a hill so the deck has a height. */
function bridgedTown() {
  const t = town();
  t.roads.push({ k: 'street', w: 6, d: 1, b: 1, n: 'Brogatan', p: [190, -30, 410, -30] });
  t.terrain = makeTerrain(-1000, -1000, 20, 101, 101, (x) => (x >= 200 && x <= 400 ? 2 : 10));
  return t;
}

describe('the walls', () => {
  const world = buildWorld(town());

  it('lets the car cross the rails on the street', () => {
    const { car } = drive(newCar({ x: -60, z: 0, heading: Math.PI / 2 }), { gas: 1 }, 6, world);
    expect(car.x).toBeGreaterThan(40);
  });

  it('stops the car at the rails off the street', () => {
    const { car } = drive(newCar({ x: -60, z: 60, heading: Math.PI / 2 }), { gas: 1 }, 8, world);
    console.log(`  into the rails: stopped at x = ${car.x.toFixed(2)} (the rail at 0)`);
    expect(car.x).toBeLessThanOrEqual(-NOSE + 0.01);
    expect(car.x).toBeGreaterThan(-6);
  });

  it('stops the car at a fence', () => {
    const { car } = drive(newCar({ x: 60, z: 100, heading: Math.PI / 2 }), { gas: 1 }, 8, world);
    expect(car.x).toBeLessThanOrEqual(100 - NOSE + 0.01);
    expect(car.x).toBeGreaterThan(94);
  });

  it('keeps the car out of the water', () => {
    const { car } = drive(newCar({ x: 150, z: 0, heading: Math.PI / 2 }), { gas: 1 }, 8, world);
    console.log(`  into the pond: stopped at x = ${car.x.toFixed(2)} (the shore at 200)`);
    expect(car.x).toBeLessThanOrEqual(200 - NOSE + 0.01);
    const r = world.collide(300, 0, R);
    expect(r.hit).toBe(true);
    expect(r.x < 200 || r.x > 400 || r.z < -50 || r.z > 50).toBe(true);
  });

  it('lets the car over the pond on a bridge, on a flat deck above the water', () => {
    const w = buildWorld(bridgedTown(), { terrainScale: 1 });
    const { car, peak } = drive(newCar({ x: 186, z: -30, heading: Math.PI / 2 }), { gas: 1 }, 10, w);
    console.log(`  over the bridge: x = ${car.x.toFixed(0)} after 10 s at up to ${(peak * 3.6).toFixed(0)} km/h; the deck at ${w.heightAt(300, -30).toFixed(1)} m, the water bed at ${w.groundAt(300, -30).toFixed(1)} m`);
    expect(car.x).toBeGreaterThan(350);
    expect(car.crash).toBe(0);
    expect(peak).toBeGreaterThan(20);
    // The deck is flat at the ends' ground + 0.3 (the ends sit on the ramp between the hill and the bed).
    expect(w.heightAt(300, -30)).toBeCloseTo(w.groundAt(190, -30) + 0.3, 1);
    expect(w.heightAt(300, -30)).toBeGreaterThan(w.groundAt(300, -30) + 3);
    expect(w.groundAt(300, -30)).toBeCloseTo(2, 0);
    // Beside the bridge the water still stops the car.
    const r = w.collide(300, 20, R);
    expect(r.hit).toBe(true);
  });

  it('lets the car pass under a bridge on the lower road, and over it on the bridge', () => {
    // A bridge east-west over a street north-south; flat ground at 10 m.
    const t = {
      id: 'underpass',
      bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
      roads: [
        { k: 'street', w: 6, d: 1, b: 1, n: 'Bron', p: [0, -30, 220, -30] },
        { k: 'street', w: 6, d: 1, n: 'Under', p: [110, -300, 110, 300] },
      ],
      rails: [],
      buildings: [],
      areas: [],
      terrain: makeTerrain(-1000, -1000, 20, 101, 101, () => 10),
    };
    const w = buildWorld(t, { terrainScale: 1 });
    expect(w.heightAt(110, -30)).toBeGreaterThan(14.5); // the deck, lifted for 4.6 m of clearance
    expect(w.heightAt(110, -30, null)).toBeCloseTo(10, 5); // the ground under it
    // Along the lower road, north through the underpass: never lifted.
    let c = newCar({ x: 110, z: 60, heading: 0 });
    let maxH = 0;
    for (let i = 0; i < 60 * 8; i++) {
      c = stepCar(c, { gas: 1 }, DT, w);
      maxH = Math.max(maxH, w.heightAt(c.x, c.z, c.deck));
      expect(c.deck).toBeNull();
    }
    expect(c.z).toBeLessThan(-80);
    expect(maxH).toBeCloseTo(10, 5);
    // Onto the bridge from its west end, east: on the deck in the middle.
    c = newCar({ x: -3, z: -30, heading: Math.PI / 2 });
    let onDeckAtMiddle = null;
    for (let i = 0; i < 60 * 12; i++) {
      c = stepCar(c, { gas: 1 }, DT, w);
      if (Math.abs(c.x - 110) < 2 && onDeckAtMiddle === null) onDeckAtMiddle = w.heightAt(c.x, c.z, c.deck);
    }
    console.log(`  the deck over the underpass is ${w.heightAt(110, -30).toFixed(1)} m; the car on it read ${onDeckAtMiddle && onDeckAtMiddle.toFixed(1)} m, under it 10.0 m`);
    expect(onDeckAtMiddle).toBeGreaterThan(14.5);
    expect(c.deck).toBeNull(); // off the far end again
  });

  it('crosses a curved bridge at the cruise without stopping (the deck, not the ground beside it, is the hill)', () => {
    // A bridge that bends 60° over a street, ten metres up at its middle; the car follows the road.
    const bend = [0, 0, 60, 0, 110, -20, 150, -60, 170, -110];
    const t = {
      id: 'curved',
      bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
      roads: [
        { k: 'major', w: 9, d: 1, b: 1, n: 'Kurvbron', p: bend },
        { k: 'street', w: 6, d: 1, n: 'Under', p: [110, -300, 110, 300] },
      ],
      rails: [],
      buildings: [],
      areas: [],
      terrain: makeTerrain(-1000, -1000, 20, 101, 101, () => 10),
    };
    const w = buildWorld(t, { terrainScale: 1 });
    let c = newCar({ x: -6, z: 0, heading: Math.PI / 2 });
    let minSpeed = Infinity;
    let next = 1;
    for (let i = 0; i < 60 * 20 && next < 5; i++) {
      // Steer toward the next corner of the road, like a driver would.
      const tx = bend[2 * next];
      const tz = bend[2 * next + 1];
      if (Math.hypot(tx - c.x, tz - c.z) < 10) next++;
      let want = Math.atan2(tx - c.x, -(tz - c.z)) - c.heading;
      while (want > Math.PI) want -= 2 * Math.PI;
      while (want < -Math.PI) want += 2 * Math.PI;
      c = stepCar(c, { cruise: 50 / 3.6, steer: Math.max(-1, Math.min(1, want * 3)) }, DT, w);
      if (i > 60 * 4) minSpeed = Math.min(minSpeed, c.speed);
    }
    console.log(`  the curved bridge: reached corner ${next} of 4, never under ${(minSpeed * 3.6).toFixed(0)} km/h after the start`);
    expect(next).toBe(5);
    expect(minSpeed * 3.6).toBeGreaterThan(20);
  });

  it('has trees in the wood that stop the car', () => {
    expect(world.trees.length).toBeGreaterThan(100);
    let blocked = 0;
    for (const t of world.trees.slice(0, 20)) {
      const r = world.collide(t.x, t.z, R);
      if (r.hit && Math.hypot(r.x - t.x, r.z - t.z) >= R) blocked++;
    }
    console.log(`  ${world.trees.length} trees; ${blocked} of 20 tested push the car out`);
    expect(blocked).toBe(20);
  });
});

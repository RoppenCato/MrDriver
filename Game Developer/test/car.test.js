import { describe, expect, it } from 'vitest';
import { CAR, bodyOf, newCar, stepCar } from '../src/sim/car.js';
import { buildWorld } from '../src/sim/world.js';

const DT = 1 / 60;

function run(car, input, seconds, world = null) {
  let c = car;
  for (let i = 0; i < Math.round(seconds / DT); i++) c = stepCar(c, input, DT, world);
  return c;
}

/** A tiny town: one long street north-south through the origin, one 20 m square building east of it. */
function tinyTown() {
  return {
    bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    roads: [{ k: 'street', w: 6, d: 1, n: 'Storgatan', p: [0, -900, 0, 900] }],
    rails: [],
    buildings: [{ h: 6, c: 0, p: [20, -10, 40, -10, 40, 10, 20, 10] }],
    areas: [{ k: 'parking', p: [-60, -60, -40, -60, -40, -40, -60, -40] }],
  };
}

describe('the car', () => {
  it('starts at the spawn, at rest', () => {
    const c = newCar({ x: 3, z: 4, heading: 1 });
    expect(c).toMatchObject({ x: 3, z: 4, heading: 1, speed: 0, steer: 0 });
  });

  it('gas gets it going north; it reaches the top speed and no more', () => {
    const c = run(newCar(), { gas: 1 }, 20);
    const kmh = c.speed * 3.6;
    console.log(`  top speed on the road: ${kmh.toFixed(1)} km/h after 20 s (max ${(CAR.maxSpeed * 3.6).toFixed(0)})`);
    expect(c.speed).toBeGreaterThan(CAR.maxSpeed * 0.9);
    expect(c.speed).toBeLessThanOrEqual(CAR.maxSpeed + 1e-9);
    expect(c.z).toBeLessThan(-100); // north is -z
    expect(Math.abs(c.x)).toBeLessThan(1e-6);
  });

  it('0 to 50 km/h takes a few seconds, not a blink', () => {
    let c = newCar();
    let t = 0;
    while (c.speed * 3.6 < 50 && t < 30) {
      c = stepCar(c, { gas: 1 }, DT);
      t += DT;
    }
    console.log(`  0 to 50 km/h: ${t.toFixed(1)} s`);
    expect(t).toBeGreaterThan(1.5);
    expect(t).toBeLessThan(6);
  });

  it('the brake stops it, then backs it up, slowly', () => {
    let c = run(newCar(), { gas: 1 }, 5);
    c = run(c, { brake: 1 }, 4);
    expect(c.speed).toBeLessThan(0);
    expect(c.speed).toBeGreaterThanOrEqual(-CAR.maxReverse);
  });

  it('coasting brings it to a stop', () => {
    let c = run(newCar(), { gas: 1 }, 5);
    const v = c.speed;
    c = run(c, {}, 30);
    console.log(`  coast from ${(v * 3.6).toFixed(0)} km/h: stopped after at most 30 s, speed ${c.speed.toFixed(3)}`);
    expect(c.speed).toBe(0);
  });

  it('steering right turns clockwise, steering left turns back', () => {
    let c = run(newCar(), { gas: 1 }, 2);
    c = run(c, { gas: 1, steer: 1 }, 1);
    expect(c.heading).toBeGreaterThan(0.2);
    expect(c.x).toBeGreaterThan(0); // it went east
    c = run(c, { gas: 1, steer: -1 }, 2);
    expect(c.heading).toBeLessThan(0);
  });

  it('turns tighter at low speed than at high speed', () => {
    const slow = run(run(newCar(), { gas: 1 }, 1), { gas: 0, steer: 1 }, 1);
    const fast = run(run(newCar(), { gas: 1 }, 12), { gas: 1, steer: 1 }, 1);
    const slowRate = slow.heading / 1;
    const fastRate = fast.heading / 1;
    const v = (c) => (c.speed / CAR.wheelbase) * Math.tan(c.steer * CAR.steerMax);
    console.log(`  yaw at ${(slow.speed * 3.6).toFixed(0)} km/h: ${slowRate.toFixed(2)} rad/s; at ${(fast.speed * 3.6).toFixed(0)} km/h: ${fastRate.toFixed(2)} rad/s (full lock would be ${v(fast).toFixed(2)})`);
    expect(fastRate).toBeLessThan(v(fast));
  });

  it('is slower off the road', () => {
    const world = buildWorld(tinyTown());
    const onRoad = run(newCar({ x: 0, z: 100, heading: 0 }), { gas: 1 }, 15, world);
    const offRoad = run(newCar({ x: -100, z: 100, heading: 0 }), { gas: 1 }, 15, world);
    console.log(`  after 15 s of gas: on the road ${(onRoad.speed * 3.6).toFixed(0)} km/h, off it ${(offRoad.speed * 3.6).toFixed(0)} km/h`);
    expect(onRoad.onRoad).toBe(true);
    expect(offRoad.onRoad).toBe(false);
    expect(offRoad.speed).toBeLessThan(onRoad.speed * 0.6);
  });

  it('a parking lot counts as road', () => {
    const world = buildWorld(tinyTown());
    expect(world.onRoad(-50, -50)).toBe(true);
    expect(world.onRoad(-50, -70)).toBe(false);
  });

  it('stops at a wall instead of driving through it', () => {
    const world = buildWorld(tinyTown());
    // Heading east (π/2) from x = 0 toward the building's west wall at x = 20.
    let c = newCar({ x: 0, z: 0, heading: Math.PI / 2 });
    let peak = 0;
    for (let i = 0; i < 60 * 6; i++) {
      c = stepCar(c, { gas: 1 }, DT, world);
      peak = Math.max(peak, c.speed);
    }
    console.log(`  into the wall at up to ${(peak * 3.6).toFixed(0)} km/h: stopped at x = ${c.x.toFixed(2)} (wall at 20, the nose ${(bodyOf().off + bodyOf().r).toFixed(2)} m ahead)`);
    expect(c.x).toBeLessThanOrEqual(20 - bodyOf().off - bodyOf().r + 0.01);
    expect(c.x).toBeGreaterThan(17);
    expect(Math.abs(c.speed)).toBeLessThan(2);
    expect(c.crash).toBeGreaterThanOrEqual(0);
  });

  it('is pushed out of a building it starts inside', () => {
    const world = buildWorld(tinyTown());
    const r = world.collide(22, 0, bodyOf().r);
    expect(r.hit).toBe(true);
    expect(r.x).toBeLessThanOrEqual(20 - bodyOf().r + 1e-6);
  });

  it('stays inside the town', () => {
    const world = buildWorld(tinyTown());
    const c = run(newCar({ x: 0, z: 800, heading: Math.PI }), { gas: 1 }, 20, world);
    expect(c.z).toBeLessThanOrEqual(1000 - bodyOf().r + 1e-6);
  });

  it('never produces a NaN', () => {
    const world = buildWorld(tinyTown());
    let c = newCar({ x: 19, z: 0, heading: Math.PI / 2 });
    for (let i = 0; i < 600; i++) {
      c = stepCar(c, { gas: i % 2, brake: (i >> 1) % 2, steer: Math.sin(i) }, DT, world);
      for (const k of ['x', 'z', 'heading', 'speed', 'steer']) expect(Number.isFinite(c[k]), `${k} at step ${i}`).toBe(true);
    }
  });
});

describe('the handbrake (step 15)', () => {
  it('swings the tail out and tightens the turn, losing speed', async () => {
    const { newCar: nc, stepCar: sc, CAR: P } = await import('../src/sim/car.js');
    const go = (handbrake) => {
      let car = { ...nc({ x: 0, z: 0, heading: 0 }), speed: 20 };
      let maxDrift = 0;
      const h0 = car.heading;
      for (let i = 0; i < 40; i++) {
        car = sc(car, { steer: 1, cruise: 20, handbrake }, 1 / 60, null, P);
        maxDrift = Math.max(maxDrift, Math.abs(car.drift));
      }
      return { drift: maxDrift, turned: Math.abs(car.heading - h0), speed: car.speed };
    };
    const plain = go(false);
    const slide = go(true);
    console.log(`  in 2/3 s at 72 km/h, full lock: drift ${plain.drift.toFixed(2)} → ${slide.drift.toFixed(2)}, turned ${plain.turned.toFixed(2)} → ${slide.turned.toFixed(2)} rad, speed ${plain.speed.toFixed(1)} → ${slide.speed.toFixed(1)} m/s`);
    expect(slide.drift).toBeGreaterThan(plain.drift * 1.5);
    expect(slide.turned).toBeGreaterThan(plain.turned);
    expect(slide.speed).toBeLessThan(plain.speed);
  });
});

describe('off the road (step 16: the bot found a car stuck on a grass bank)', () => {
  it('can back up and drive off the grass, even facing up a slope', () => {
    const world = buildWorld(tinyTown());
    let car = newCar({ x: -100, z: 100, heading: 0 });
    for (let i = 0; i < 120; i++) car = stepCar(car, { cruise: -10 / 3.6 }, 1 / 60, world, CAR);
    expect(car.onRoad).toBe(false);
    expect(car.speed).toBeLessThan(-0.8);
    car = newCar({ x: -100, z: 100, heading: 0 });
    for (let i = 0; i < 120; i++) car = stepCar(car, { cruise: 12 / 3.6 }, 1 / 60, world, CAR);
    expect(car.speed).toBeGreaterThan(2);
  });
});

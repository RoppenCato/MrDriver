// Robin, 2026-11-21: "I want you to make a driving range you can go to through the menu, to test your vehicles.
// Also make options with some ramps and stuff to jump or skate."
import { describe, expect, it } from 'vitest';
// Robin, 2026-12-22: "you start offroad. You should start on the road", "its better if the map is one of those
// classic racing maps where you go in a big arena with some longer paths, some turns, some ramps", and the
// vehicles "cathegoriesed and easy to browse through".
import { RANGE_ID, RANGE_LAYOUTS, circuitAt, onCircuit, rangeCircuit, rangeLayout, rangeSpawn, rangeTown, rangeRamps } from '../src/sim/range.js';
import { RANGE_GROUPS, rangeGroup, rangeGroupOf } from '../src/ui/range.js';
import { ALL_RIDES, CARS } from '../src/data/cars.js';
import { rampHeight } from '../src/sim/ramps.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { newCar, stepCar, CAR } from '../src/sim/car.js';
import { CAR_BY_ID, physicsOf } from '../src/data/cars.js';

describe('the test ground', () => {
  const town = rangeTown();
  const world = buildWorld(town);

  it('is a place of its own: a racing circuit on grass in a walled arena, with a paved yard inside it', () => {
    expect(town.id).toBe(RANGE_ID);
    expect(town.range).toBe(true);
    expect(buildRoadGraph(town.roads).edges.length).toBeGreaterThan(2);
    // On the circuit, in the yard, on the grass: flat everywhere; the grass is not road.
    for (const [x, z] of [[-320, 0], [352, -60], [-200, 100]]) {
      expect(world.onRoad(x, z), `${x},${z}`).toBe(true);
      expect(world.collide(x, z, 2).hit).toBe(false);
      expect(world.heightAt(x, z)).toBeCloseTo(0, 5);
    }
    expect(world.onRoad(100, 60)).toBe(false);
    expect(world.onRoad(480, 480)).toBe(false);
    // The wall stops a car at the arena's edge.
    expect(world.collide(420, 0, 2).hit).toBe(true);
  });

  it('the circuit is a closed lap with long stretches and bends a car can take, and never meets itself', () => {
    const c = rangeCircuit();
    let length = 0;
    let longest = 0;
    let run = 0;
    for (let i = 0; i < c.length; i++) {
      const [p, q, r] = [c[i], c[(i + 1) % c.length], c[(i + 2) % c.length]];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      length += d;
      expect(world.onRoad(p[0], p[1])).toBe(true);
      let turn = Math.abs(Math.atan2(r[0] - q[0], r[1] - q[1]) - Math.atan2(q[0] - p[0], q[1] - p[1]));
      if (turn > Math.PI) turn = 2 * Math.PI - turn;
      // No bend tighter than 20 m in the middle of a road 16 m wide.
      if (turn > 1e-3) expect(d / turn, `bend at ${q}`).toBeGreaterThan(20);
      run = turn < 0.01 ? run + d : 0;
      longest = Math.max(longest, run);
    }
    expect(length).toBeGreaterThan(2500);
    expect(length).toBeLessThan(4000);
    expect(longest).toBeGreaterThan(200); // dead straight for that far: a stretch to reach top speed on
    for (let i = 0; i < c.length; i++) for (let j = i + 14; j < c.length; j++) {
      if (c.length - j + i < 14) continue;
      expect(Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1])).toBeGreaterThan(40);
    }
    expect(circuitAt(-320, 0)).toBeGreaterThan(200);
    const p = onCircuit(circuitAt(352, -60));
    expect(Math.hypot(p.x - 352, p.z + 60)).toBeLessThan(15);
  });

  it('he starts on the road and along it in every layout', () => {
    for (const l of Object.keys(RANGE_LAYOUTS)) {
      const t = rangeTown(l);
      const w = buildWorld(t);
      const s = t.spawn;
      expect(s).toEqual(rangeSpawn(l));
      expect(w.onRoad(s.x, s.z), l).toBe(true);
      // Road for 30 m ahead and 2 m to each side: on it, not across it.
      for (const d of [5, 15, 30]) for (const side of [-2, 2]) expect(w.onRoad(s.x + Math.sin(s.heading) * d + Math.cos(s.heading) * side, s.z - Math.cos(s.heading) * d + Math.sin(s.heading) * side), `${l} ${d}`).toBe(true);
      expect(t.roads.some((r) => r.n === s.road)).toBe(true);
      expect(rampHeight(rangeRamps(l).ramps, s.x, s.z)).toBe(0);
    }
    expect(rangeLayout('open')).toBe('race'); // an older save's layout
    expect(rangeLayout(undefined)).toBe('race');
  });

  it('a car steered along the circuit goes round the whole lap without leaving the road', () => {
    const P = physicsOf(CAR_BY_ID.passat, {}, CAR);
    const c = rangeCircuit();
    let car = newCar(town.spawn);
    let seen = new Set();
    let off = 0;
    for (let i = 0; i < 60 * 400 && seen.size < c.length; i++) {
      // Aim at the line 14 m ahead; 45 km/h.
      const m = circuitAt(car.x, car.z);
      const aim = onCircuit(m + 14);
      let want = Math.atan2(aim.x - car.x, -(aim.z - car.z)) - car.heading;
      while (want > Math.PI) want -= 2 * Math.PI;
      while (want < -Math.PI) want += 2 * Math.PI;
      car = stepCar(car, { steer: Math.max(-1, Math.min(1, want * 2.5)), gas: car.speed < 12.5 ? 0.7 : 0 }, 1 / 60, world, P);
      if (!world.onRoad(car.x, car.z)) off++;
      let best = 0;
      for (let k = 1; k < c.length; k++) if (Math.hypot(c[k][0] - car.x, c[k][1] - car.z) < Math.hypot(c[best][0] - car.x, c[best][1] - car.z)) best = k;
      seen.add(best);
    }
    expect(seen.size).toBeGreaterThan(c.length * 0.95);
    expect(off).toBe(0);
    expect(car.crash).toBe(0);
  });

  it('any vehicle drives off from the start and reaches its speed on the open ground', () => {
    for (const id of ['up', 'board', 'jesko', 'gokart']) {
      // (the start straight: 440 m of road ahead)
      const P = physicsOf(CAR_BY_ID[id], {}, CAR);
      let car = newCar(town.spawn);
      for (let i = 0; i < 60 * 6; i++) car = stepCar(car, { steer: 0, gas: 1 }, 1 / 60, world, P);
      expect(car.speed, id).toBeGreaterThan(P.maxSpeed * 0.5);
      expect(car.z, id).toBeLessThan(town.spawn.z - 10); // north, the way he faces
      expect(car.crash, id).toBe(0);
    }
  });

  it('has three layouts: the circuit with jumps on it, ramps to jump, a skate layout', () => {
    expect(Object.keys(RANGE_LAYOUTS)).toEqual(['race', 'ramps', 'skate']);
    const race = rangeRamps('race');
    expect(race.ramps.length).toBeGreaterThanOrEqual(5);
    for (const r of race.ramps) {
      // Each stands on the circuit, along it.
      expect(world.onRoad(r.x, r.z)).toBe(true);
      const at = onCircuit(circuitAt(r.x, r.z));
      expect(Math.abs(Math.cos(r.heading - at.heading))).toBeGreaterThan(0.95);
    }
    const jump = rangeRamps('ramps');
    const skate = rangeRamps('skate');
    expect(jump.ramps.length).toBeGreaterThan(8);
    expect(Math.max(...jump.ramps.map((r) => r.h))).toBeGreaterThanOrEqual(3);
    expect(skate.ramps.filter((r) => r.profile === 'quarter').length).toBeGreaterThanOrEqual(4);
    expect(skate.ramps.some((r) => r.profile === 'box')).toBe(true);
    expect(skate.rails.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...skate.ramps.map((r) => r.h))).toBeLessThan(2); // a board's sizes
    for (const l of [jump, skate]) {
      for (const r of l.ramps) {
        // On the paving, and not on the start line.
        expect(world.onRoad(r.x + r.fx * r.len, r.z + r.fz * r.len)).toBe(true);
        expect(Math.hypot(r.x - rangeSpawn('ramps').x, r.z - rangeSpawn('ramps').z)).toBeGreaterThan(15);
      }
    }
  });

  it('the first ramp of each layout is straight ahead of the start', () => {
    for (const l of ['ramps', 'skate']) {
      const { ramps } = rangeRamps(l);
      let found = 0;
      const s = rangeSpawn(l);
      for (let d = 10; d < 80; d += 0.5) if (rampHeight(ramps, s.x, s.z - d) > 0.2) found++;
      expect(found, l).toBeGreaterThan(2);
    }
  });
});

describe('the test ground\'s vehicle picker', () => {
  const all = [...CARS, ...ALL_RIDES].filter((c) => !c.water).map((c) => ({ id: c.id, name: c.name, cls: c.cls, owned: c.id === 'passat' }));

  it('every vehicle is in exactly one group, and no group is longer than a screen or two', () => {
    const ids = RANGE_GROUPS.map((g) => g[0]);
    expect(ids[0]).toBe('mine');
    let n = 0;
    for (const g of ids.slice(1)) {
      const list = rangeGroup(all, g);
      expect(list.length, g).toBeGreaterThan(0);
      expect(list.length, g).toBeLessThanOrEqual(18);
      n += list.length;
    }
    expect(n).toBe(all.length);
    // No class is in two groups.
    const cls = RANGE_GROUPS.flatMap((g) => g[2] || []);
    expect(new Set(cls).size).toBe(cls.length);
    for (const v of all) expect(cls, v.cls).toContain(v.cls);
  });

  it('"Mina" holds what he owns; a supercar is under the supercars', () => {
    expect(rangeGroup(all, 'mine').map((v) => v.id)).toEqual(['passat']);
    expect(rangeGroupOf(all.find((v) => v.id === 'jesko'))).toBe('super');
    expect(rangeGroupOf(all.find((v) => v.id === 'passat'))).toBe('daily');
  });
});

// Robin, 2026-12-22: "add a skating park on the main menu too. There you should only be able to drive what makes
// sense, like skate, bike etc".
describe('the skate park', async () => {
  const { SKATE_CLASSES, SKATE_ID, skateRamps, skateTown } = await import('../src/sim/range.js');
  const { SKATE_GROUPS } = await import('../src/ui/range.js');
  const town = skateTown();
  const world = buildWorld(town);

  it('is a place of its own: a fenced paved yard on grass, and he starts on the path, facing the gate', () => {
    expect(town.id).toBe(SKATE_ID);
    expect(town.range && town.skate).toBe(true);
    const s = town.spawn;
    expect(world.onRoad(s.x, s.z)).toBe(true);
    // Nothing between him and the yard: the gate is open.
    for (let d = 2; d < 30; d += 2) expect(world.collide(s.x, s.z - d, 0.6).hit, `d ${d}`).toBe(false);
    expect(world.onRoad(0, 0)).toBe(true);
    expect(world.collide(34, 0, 1).hit).toBe(true); // the fence
  });

  it('has quarter pipes, a pyramid, kickers and rails of a board\'s size, all inside the fence and clear of the gate', () => {
    const { ramps, rails } = skateRamps();
    expect(ramps.filter((r) => r.profile === 'quarter').length).toBeGreaterThanOrEqual(6);
    expect(ramps.filter((r) => r.profile === 'box').length).toBeGreaterThanOrEqual(3);
    expect(ramps.filter((r) => r.profile === 'kicker').length).toBeGreaterThanOrEqual(3);
    expect(rails.length).toBeGreaterThanOrEqual(3);
    for (const r of ramps) {
      expect(r.h).toBeLessThan(2);
      for (const t of [0, 1]) {
        const [x, z] = [r.x + r.fx * r.len * t, r.z + r.fz * r.len * t];
        expect(Math.abs(x), `${r.x},${r.z}`).toBeLessThan(33);
        expect(Math.abs(z), `${r.x},${r.z}`).toBeLessThan(25.5);
      }
    }
    for (let z = 42; z > 8; z -= 1) expect(rampHeight(ramps, 0, z)).toBe(0);
  });

  it('only boards, bicycles and kick-scooters go there, each in a group', () => {
    expect(SKATE_CLASSES).toEqual(['board', 'bike', 'kick']);
    const fit = [...CARS, ...ALL_RIDES].filter((c) => SKATE_CLASSES.includes(c.cls)).map((c) => ({ id: c.id, cls: c.cls, owned: false }));
    expect(fit.length).toBeGreaterThanOrEqual(9);
    expect(fit.some((v) => !['board', 'bike', 'kick'].includes(v.cls))).toBe(false);
    let n = 0;
    for (const [g] of SKATE_GROUPS.slice(1)) n += rangeGroup(fit, g, SKATE_GROUPS).length;
    expect(n).toBe(fit.length);
    expect(rangeGroupOf(fit.find((v) => v.cls === 'bike'), SKATE_GROUPS)).toBe('bike');
  });
});

// Robin, 2026-12-22, of the skate park: "the character just jumps automatically when touching a ramp. It should be
// from the velocity, angles etc"; the quarter pipes "more like in a skategame where you swing up in the air and
// can do a trick, then land back down in the ramp".
describe('how a ramp is ridden', async () => {
  const { makeRamp, rampLedge, rampSlope, slopePull, lipOf, lipFlight } = await import('../src/sim/ramps.js');
  const N = 0;
  const quarter = makeRamp(0, 0, N, 3.2, 10, 1.6, 'quarter', true); // foot at z 0, lip at z -3.2
  const kicker = makeRamp(20, 0, N, 3, 3, 0.9);

  it('a ramp\'s back and sides are ledges; its foot and its slope are not', () => {
    expect(rampLedge([quarter], 0, -3.4, 0, -3.15)).toBe(true); // from behind, into its high end
    expect(rampLedge([kicker], 21.6, -2.5, 21.45, -2.5)).toBe(true); // from the side, near the top
    expect(rampLedge([kicker], 20, 0.1, 20, -0.1)).toBe(false); // onto its foot
    expect(rampLedge([kicker], 20, -1, 20, -1.2)).toBe(false); // up its slope
    expect(rampLedge([kicker], 20, -2.9, 20, -3.2)).toBe(false); // off its high end: a drop, not a ledge
  });

  it('a slope takes speed going up and gives it going down, more the steeper it is', () => {
    expect(rampSlope([kicker], 20, -1.5, N)).toBeCloseTo(0.3, 2);
    expect(rampSlope([kicker], 20, -1.5, Math.PI)).toBeCloseTo(-0.3, 2);
    expect(rampSlope([kicker], 20, 5, N)).toBe(0);
    expect(slopePull(0.3)).toBeLessThan(-2);
    expect(slopePull(-0.3)).toBeGreaterThan(2);
    expect(Math.abs(slopePull(1))).toBeGreaterThan(Math.abs(slopePull(0.3)));
    expect(slopePull(0)).toBeCloseTo(0, 9);
  });

  it('a rider going up a quarter pipe reaches its lip; along it, down it, beside it or on a kicker he does not', () => {
    expect(lipOf([quarter, kicker], 0, -3, N)).toMatchObject({ ramp: quarter });
    expect(lipOf([quarter], 0, -1.5, N)).toBeNull(); // not at the top yet
    expect(lipOf([quarter], 0, -3, Math.PI)).toBeNull(); // going down
    expect(lipOf([quarter], 0, -3, Math.PI / 2)).toBeNull(); // along the lip
    expect(lipOf([quarter], 6, -3, N)).toBeNull(); // beside it
    expect(lipOf([kicker], 20, -2.9, N)).toBeNull(); // a kicker is jumped off, not swung up
  });

  it('off the lip he goes up with the speed he came with, and comes down turned back into the ramp', () => {
    const slow = lipFlight(quarter, N, 4);
    const fast = lipFlight(quarter, N, 8);
    expect(fast.up).toBeGreaterThan(slow.up * 1.8);
    expect(fast.seconds).toBeGreaterThan(0.7); // time for a trick
    // Never thrown high (Robin, 2026-12-22: "The quarter pipes throw you too high"): at most 1.3 m over the lip.
    expect((lipFlight(quarter, N, 20).up ** 2) / (2 * 9.81 * 1.25)).toBeLessThan(1.3);
    expect(Math.abs(Math.cos(fast.out) - Math.cos(Math.PI))).toBeLessThan(1e-6); // straight in, straight back
    expect(fast.side).toBeCloseTo(0, 6);
    // At an angle: he drifts along the lip, and comes out as a ball off a wall.
    const a = lipFlight(quarter, 0.5, 8);
    expect(a.side).toBeGreaterThan(3);
    expect(a.out).toBeCloseTo(Math.PI - 0.5, 6);
    expect(a.up).toBeLessThan(fast.up);
    expect(lipFlight(quarter, N, 1.3).up).toBeGreaterThanOrEqual(1.6); // slow: still a small swing, never over the back
  });
});

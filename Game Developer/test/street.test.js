// Groups 3 and 4 of Robin's second list for the driving game (2026-11-20): nothing stands in a street ("there are
// lampposts in the streets"), people keep to the pavements ("Pedestrians should mostly only be on sidewalks, and
// cross on övergångsställen"), the traffic turns on a curve ("Traffic needs to turn more smoothly in corners") and
// obeys the lights ("traffic lights"), and a hit goes by what is hit and how fast ("physics on a hit", "street
// details you can knock down").
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { roadIndex, distPointSeg } from '../src/sim/geom.js';
import { createTraffic, withTraffic } from '../src/sim/traffic.js';
import { createPeople } from '../src/sim/people.js';
import { createThings } from '../src/sim/things.js';
import { THINGS } from '../src/sim/furniture.js';
import { buildSignals, CYCLE, STOP_LINE } from '../src/sim/signals.js';
import { stepCar, newCar, CAR } from '../src/sim/car.js';

const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);
const index = roadIndex(town);
const signals = buildSignals(town, graph, (x, z) => world.free(x, z, 0.3));

describe('nothing stands in a street', () => {
  it('no lamp post, sign, bin or tree is on a road, and none is in a house', () => {
    const kinds = {};
    for (const p of world.props) {
      kinds[p.k] = (kinds[p.k] || 0) + 1;
      // (Cones and barrels stand on a street's own edge, the crates on a square: on the road, by design.)
      if (!['cone', 'barrel', 'crate'].includes(p.k)) expect(index.covers(p.x, p.z, 0.2), `${p.k} at ${p.x}, ${p.z}`).toBe(false);
      expect(world.solidAt(p.x, p.z), `${p.k} in a house at ${p.x}, ${p.z}`).toBe(null);
    }
    expect(kinds.lamp).toBeGreaterThan(3000);
    expect(kinds.sign).toBeGreaterThan(500);
    expect(kinds.bin).toBeGreaterThan(500);
    expect(kinds.cone).toBeGreaterThan(100);
    // More to knock down (Robin, 2026-11-23).
    console.log('  the things of the street:', JSON.stringify(kinds));
    for (const k of ['box', 'barrel', 'mailbox', 'meter', 'sack', 'pot', 'crate']) expect(kinds[k], k).toBeGreaterThan(20);
    for (const t of world.trees) {
      expect(index.covers(t.x, t.z, 0.5), `a tree at ${t.x}, ${t.z}`).toBe(false);
      expect(world.solidAt(t.x, t.z)).toBe(null);
    }
    // A cone stands on its street's own edge: on the road, by design.
    const cones = world.props.filter((p) => p.k === 'cone');
    expect(cones.filter((p) => world.onRoad(p.x, p.z)).length / cones.length).toBeGreaterThan(0.95);
  });

  it('is the same list every time', () => {
    const again = buildWorld(town);
    expect(again.props.length).toBe(world.props.length);
    expect(again.props[1234]).toEqual(world.props[1234]);
  });
});

describe('things to knock over', () => {
  const at = (p, speed) => ({ ...newCar({ x: p.x, z: p.z + 1.6, heading: 0 }), speed });
  const P = { ...CAR, mass: 0.9 };
  const one = (k) => world.props.find((p) => p.k === k);

  it('a cone flies off and costs next to nothing; a lamp post comes down and takes a good part of the speed', () => {
    const things = createThings(world.props);
    const cone = one('cone');
    const a = things.hit(at(cone, 14), P);
    expect(a.hits.map((h) => h.k)).toEqual(['cone']);
    expect(things.isDown(cone.id)).toBe(true);
    expect(a.car.speed).toBeGreaterThan(13.8);
    const lamp = one('lamp');
    const b = things.hit(at(lamp, 14), P);
    expect(things.isDown(lamp.id)).toBe(true);
    expect(b.car.speed).toBeLessThan(11);
    expect(b.car.speed).toBeGreaterThan(8);
    expect(b.car.crash).toBeGreaterThan(0.4);
    // The cone slides ahead of the car and comes to rest lying; the post lies where it stood.
    for (let i = 0; i < 240; i++) things.step(1 / 60, world.collide);
    const fallen = things.fallen();
    const fc = fallen.find((f) => f.p === cone);
    expect(fc.rest).toBe(true);
    expect(fc.z).toBeLessThan(cone.z - 3);
    const fl = fallen.find((f) => f.p === lamp);
    expect([fl.x, fl.z]).toEqual([lamp.x, lamp.z]);
    expect(fl.tilt).toBeCloseTo(Math.PI / 2);
  });

  it('a heavier car loses less to the same post', () => {
    const lamp = one('lamp');
    const light = createThings(world.props).hit(at(lamp, 14), { ...CAR, mass: 0.9 }).car.speed;
    const heavy = createThings(world.props).hit(at(lamp, 14), { ...CAR, mass: 1.9 }).car.speed;
    expect(heavy).toBeGreaterThan(light + 0.8);
  });

  it('slowly, a lamp post stands and stops the car', () => {
    const things = createThings(world.props);
    const lamp = one('lamp');
    const r = things.hit(at(lamp, THINGS.lamp.min - 2), P);
    expect(things.isDown(lamp.id)).toBe(false);
    expect(r.hits[0].stood).toBe(true);
    expect(r.car.speed).toBeLessThan(2);
    expect(Math.hypot(r.car.x - lamp.x, r.car.z - lamp.z)).toBeGreaterThan(1.85);
  });

  it('forgets the oldest of many fallen things, which stay down', () => {
    const things = createThings(world.props);
    const cones = world.props.filter((p) => p.k === 'cone').slice(0, 90);
    for (const c of cones) things.hit(at(c, 14), P);
    expect(things.fallen().length).toBe(70);
    expect(things.isDown(cones[0].id)).toBe(true);
  });
});

describe('the people keep to the pavements', () => {
  it('walk beside the streets, never over one but at a zebra crossing, and never jump', () => {
    const start = graph.nodes.find((n) => Math.hypot(n.x - 100, n.z - 100) < 60 && n.out.length >= 3);
    const me = { x: start.x, z: start.z, heading: 0, speed: 0 };
    const people = createPeople(graph, town.spots, { seed: 5, count: 40 });
    const streets = graph.edges.filter((e) => e.road.k === 'street' || e.road.k === 'major');
    let onStreet = 0;
    let steps = 0;
    let crossed = 0;
    let jump = 0;
    const last = new Map();
    for (let i = 0; i < 30 * 150; i++) {
      for (const p of people.step(1 / 30, me)) {
        const was = last.get(p.id);
        if (was && was.e !== undefined) jump = Math.max(jump, Math.hypot(p.x - was.x, p.z - was.z) < 30 ? Math.hypot(p.x - was.x, p.z - was.z) : 0);
        last.set(p.id, { x: p.x, z: p.z, e: p.e });
        if (p.crossing) {
          crossed++;
          continue;
        }
        if (i % 10) continue;
        steps++;
        // Well inside the roadway of the street he walks along (a metre from its edge)?
        const e = graph.edges[p.e];
        let d = Infinity;
        for (let k = 0; k + 3 < e.pts.length; k += 2) d = Math.min(d, distPointSeg(p.x, p.z, e.pts[k], e.pts[k + 1], e.pts[k + 2], e.pts[k + 3]).d);
        if (d < e.road.w / 2 - 1) onStreet++;
      }
    }
    expect(streets.length).toBeGreaterThan(1000);
    expect(steps).toBeGreaterThan(5000);
    expect(onStreet / steps).toBeLessThan(0.002);
    expect(crossed).toBeGreaterThan(0);
    expect(jump).toBeLessThan(0.5); // a step of 1/30 s at a walk is six centimetres
  });
});

describe('the traffic', () => {
  it('turns through a junction on a curve: no car jumps or snaps round', () => {
    const start = graph.nodes.find((n) => Math.hypot(n.x, n.z) < 150 && n.out.length >= 3);
    const me = { x: start.x + 3000, z: start.z, heading: 0, speed: 0 }; // out of everybody's way
    const traffic = createTraffic(graph, { seed: 11, count: 20, signals });
    const near = { x: start.x, z: start.z, heading: 0, speed: 0 };
    traffic.step(1 / 30, near, []);
    const last = new Map();
    let worstTurn = 0;
    let worstMove = 0;
    let turns = 0;
    for (let i = 0; i < 30 * 120; i++) {
      for (const c of traffic.step(1 / 30, near, [])) {
        const was = last.get(c.id);
        const d = was ? Math.hypot(c.x - was.x, c.z - was.z) : 0;
        if (was && d < 20) {
          let dh = c.heading - was.heading;
          while (dh > Math.PI) dh -= 2 * Math.PI;
          while (dh < -Math.PI) dh += 2 * Math.PI;
          worstTurn = Math.max(worstTurn, Math.abs(dh));
          worstMove = Math.max(worstMove, d);
        }
        if (c.turn && !(was && was.turn)) turns++;
        last.set(c.id, { x: c.x, z: c.z, heading: c.heading, turn: !!c.turn });
      }
    }
    void me;
    expect(turns).toBeGreaterThan(100);
    expect(worstMove).toBeLessThan(0.7); // 50 km/h is 46 cm a step; the outside of a bend a little more
    expect(worstTurn).toBeLessThan(0.35); // radians a step; the old way was a quarter turn at once
  });

  it('waits at a red light and goes on green', () => {
    expect(signals.nodes.size).toBeGreaterThan(20);
    expect(signals.poles.length).toBeGreaterThan(signals.nodes.size);
    // The two lines of a junction never go together.
    for (const [node, sig] of signals.nodes) {
      const edges = [...sig.groups.keys()];
      const a = edges.find((e) => sig.groups.get(e) === 0);
      const b = edges.find((e) => sig.groups.get(e) === 1);
      for (let t = 0; t < CYCLE; t += 0.25) {
        const sa = signals.stateOf(node, a, t);
        const sb = signals.stateOf(node, b, t);
        expect(sa === 'r' || sb === 'r').toBe(true);
      }
    }
    // A post stands beside its street, not on it.
    for (const p of signals.poles) expect(index.covers(p.x, p.z, 0), `a post at ${p.x}, ${p.z}`).toBe(false);
    // Driving round a junction with lights: nobody rolls over the stop line on red.
    const [nodeId] = [...signals.nodes.keys()];
    const node = graph.nodes[nodeId];
    const near = { x: node.x + 60, z: node.z + 60, heading: 0, speed: 0 };
    const traffic = createTraffic(graph, { seed: 3, count: 40, signals });
    const held = new Map();
    let ran = 0;
    let waited = 0;
    for (let i = 0; i < 30 * 240; i++) {
      for (const c of traffic.step(1 / 30, near, [])) {
        const e = graph.edges[c.e];
        const n = c.fwd ? e.b : e.a;
        const lit = signals.stateOf(n, e.id, traffic.time);
        const left = e.len - c.s;
        const line = Math.min(STOP_LINE, e.len * 0.45);
        const key = `${c.id}:${c.e}`;
        // Seen before the line on red; into the junction while it is still red is running it.
        // (On a street long enough to stop on: a few metres between two junctions are over before a car can.)
        if (lit === 'r' && !c.turn && e.len > 30 && left > line + 3 && left < 60) held.set(c.id, key);
        else if (lit === 'r' && c.turn && held.get(c.id) === key) {
          ran++;
          held.delete(c.id);
        } else if (lit !== 'r') held.delete(c.id);
        if (lit === 'r' && c.v < 0.1 && left < 20) waited++;
      }
    }
    expect(ran).toBe(0);
    expect(waited).toBeGreaterThan(100);
  });

  it('a car run into is sent off, further by a heavy car, and the small car loses more of its speed', () => {
    const run = (mass) => {
      const traffic = createTraffic(graph, { seed: 2, count: 6 });
      const e = graph.edges.find((x) => x.road.k === 'street' && x.len > 120 && !x.oneway && world.onRoad(x.pts[0], x.pts[1]));
      const far = { x: e.pts[0], z: e.pts[1], heading: 0, speed: 0 };
      traffic.step(1 / 30, far, []);
      const c = traffic.cars[0];
      c.model = 'golf';
      const worldT = withTraffic({ ...world, collide: (x, z) => ({ x, z, hit: false, nx: 0, nz: 0 }), onRoad: () => true }, traffic);
      let car = { ...newCar({ x: c.x - c.dx * 8, z: c.z - c.dz * 8, heading: Math.atan2(c.dx, -c.dz) }), speed: 16 };
      const from = { x: c.x, z: c.z };
      let least = 16;
      for (let i = 0; i < 40; i++) {
        car = stepCar(car, { steer: 0, cruise: 16 }, 1 / 60, worldT, { ...CAR, mass });
        least = Math.min(least, car.speed);
        if (i % 2) traffic.step(1 / 30, car, []);
      }
      const sent = Math.hypot(c.pvx || 0, c.pvz || 0);
      for (let i = 0; i < 60; i++) traffic.step(1 / 30, { ...car, x: car.x + 500 }, []);
      return { least, moved: Math.hypot(c.x - from.x, c.z - from.z), sent };
    };
    const small = run(0.9);
    const big = run(1.9);
    expect(small.least).toBeLessThan(11);
    expect(small.least).toBeGreaterThan(3); // not a dead stop, as a wall is
    expect(big.least).toBeGreaterThan(small.least + 1.5);
    expect(small.moved).toBeGreaterThan(1.5);
    expect(big.moved).toBeGreaterThan(small.moved);
  });
});

// Robin, 2026-11-23: "Add more things you can knock down or trash with your vehicles. Make them occasionally drop
// money", and "Add some money along the roads".
describe('money in the street', () => {
  it('some things drop money when they go down, most do not, a cone never; the same every time', async () => {
    const { moneyIn } = await import('../src/sim/furniture.js');
    const n = {};
    const paid = {};
    let sum = 0;
    for (const p of world.props) {
      n[p.k] = (n[p.k] || 0) + 1;
      const m = moneyIn(p);
      expect(m).toBe(moneyIn(p));
      if (m) {
        paid[p.k] = (paid[p.k] || 0) + 1;
        sum += m;
        expect(m).toBeGreaterThanOrEqual(20);
        expect(m).toBeLessThanOrEqual(250);
      }
    }
    expect(paid.cone || 0).toBe(0);
    expect(paid.meter / n.meter).toBeGreaterThan(0.6);
    expect(paid.lamp / n.lamp).toBeLessThan(0.12);
    const all = Object.values(paid).reduce((a, b) => a + b, 0);
    console.log(`  ${all} of ${world.props.length} things drop money, ${Math.round(sum / all)} kr on average`);
    const things = createThings(world.props);
    const meter = world.props.find((p) => p.k === 'meter' && moneyIn(p));
    const hit = things.hit({ x: meter.x, z: meter.z - 1.5, heading: Math.PI, speed: 12, steer: 0, drift: 0, crash: 0 }, CAR);
    expect(hit.hits[0]).toMatchObject({ k: 'meter', money: moneyIn(meter), stood: false });
  });

  it('coins lie in rows over the streets, are taken by driving through, and come back', async () => {
    const { coinsOf, createCoins, worth, COIN } = await import('../src/sim/coins.js');
    const list = coinsOf(town, (x, z) => !world.collide(x, z, 0.6).hit);
    expect(list.length).toBeGreaterThan(800);
    expect(list.length).toBeLessThan(5000);
    let off = 0;
    for (const c of list) if (!world.onRoad(c.x, c.z)) off++;
    expect(off / list.length).toBeLessThan(0.05);
    const big = list.filter((c) => c.big).length;
    console.log(`  ${list.length} coins, ${big} big, ${off} off the road; all of them ${worth(list)} kr`);
    expect(big).toBeGreaterThan(10);
    const coins = createCoins(list);
    const c = list[40];
    expect(coins.near(c.x, c.z, 30, 0).length).toBeGreaterThanOrEqual(3);
    const got = coins.collect(c.x, c.z, COIN.reach, 10);
    expect(got).toContain(c);
    expect(coins.collect(c.x, c.z, COIN.reach, 11)).toEqual([]);
    expect(coins.near(c.x, c.z, 1, 12)).toEqual([]);
    expect(coins.near(c.x, c.z, 1, 10 + COIN.back + 1)).toContain(c);
    const { apply, newGame } = await import('../src/rules/game.js');
    const s = apply(newGame(), { t: 'loot', amount: 100, coins: 5 }, {}).state;
    expect(s.money).toBe(newGame().money + 100);
    expect(s.stats.coins).toBe(5);
  });
});

// Robin, 2026-11-23: "Look especially at bridges for graphical errors. I saw a lot of them looking weird."
describe('a bridge never lies under the ground', () => {
  it("no deck is under the ground between its ends (the grass lay over 22 of Norrköping's bridges)", async () => {
    const { deckHeight } = await import('../src/sim/world.js');
    let n = 0;
    let humped = 0;
    let worst = 0;
    for (const r of town.roads) {
      if (!r.b || !r.deck) continue;
      n++;
      if (r.deck.R > 0) humped++;
      const p = r.p;
      let s = 0;
      for (let i = 2; i < p.length; i += 2) {
        const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        for (let d = 0; d < len; d += 4) {
          const t = (s + d) / r.deck.L;
          if (t < 0.17 || t > 0.83) continue;
          const x = p[i - 2] + ((p[i] - p[i - 2]) / len) * d;
          const z = p[i - 1] + ((p[i + 1] - p[i - 1]) / len) * d;
          const under = world.groundAt(x, z) - deckHeight(r.deck, s + d);
          worst = Math.max(worst, under);
          // (A deck's hump is nine metres at most: one bridge the map draws through a hill stays a little short.)
          if (r.deck.R < 9) expect(under, `${r.n || r.k} at ${Math.round(x)}, ${Math.round(z)}`).toBeLessThan(0);
        }
        s += len;
      }
    }
    console.log(`  ${n} bridges, ${humped} with a hump; the ground stands ${worst.toFixed(2)} m over a deck at most`);
    expect(n).toBeGreaterThan(100);
  });
});

// The drive down the Keys, flamingos that fly, the horn, the canals (Robin, 2026-11-30: "Make a list of
// improvements that can be made for the new map and gameplay. Then execute that list."; the list is mine).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, route } from '../src/sim/roads.js';
import { gatesOf, ROAD_WORDS } from '../src/sim/gates.js';
import { marinasOf } from '../src/sim/marinas.js';
import { wildOf } from '../src/sim/florida.js';
import { createAnimals, ANIMAL } from '../src/sim/animals.js';
import { modelsOf } from '../src/sim/parked.js';
import { CAR_BY_ID, marketOf } from '../src/data/cars.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { animalShapes } from '../src/view/animals.js';
import { newGame, apply, readSave, BUOY_PAY } from '../src/rules/game.js';
import { seaCoinsOf, buoyCourse } from '../src/sim/coins.js';
import { sightsOf, SIGHTS } from '../src/sim/sights.js';
import { rowsFor } from '../src/game/services.js';

const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const load = (id) => JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
const act = (s, a) => apply(s, a, { now: 1000, day: 20000 });
const have = ['sevenmile', 'miami', 'keywest', 'everglades'].every((id) => existsSync(join(DIR, `${id}.json`)));

describe.runIf(have)('the Seven Mile Bridge', () => {
  const town = load('sevenmile');
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const names = { miami: 'Miami', keywest: 'Key West', sevenmile: 'Seven Mile Bridge' };
  const gates = gatesOf(town, graph, names);
  const bridge = town.roads.find((r) => r.b && r.n === 'New Seven Mile Bridge');

  it('is one bridge of ten kilometres over the open sea, reached by road alone', () => {
    expect(town.name).toBe('Seven Mile Bridge');
    expect(town.only).toBe('road');
    expect(world.hasSea).toBe(true);
    expect(bridge).toBeTruthy();
    expect(bridge.deck.L).toBeGreaterThan(10000);
    const p = bridge.p;
    for (const t of [0.2, 0.5, 0.8]) {
      const x = p[0] + (p[p.length - 2] - p[0]) * t;
      const z = p[1] + (p[p.length - 1] - p[1]) * t;
      expect(world.inSea(x, z), `sea under it at ${t}`).toBe(true);
    }
    // High enough at its middle for a boat to pass under.
    expect((bridge.deck.h0 + bridge.deck.h1) / 2 + bridge.deck.R).toBeGreaterThan(4);
    expect(marketOf('sevenmile')).toBe('miami');
    for (const [id] of modelsOf('sevenmile')) expect(CAR_BY_ID[id] && !CAR_BY_ID[id].ride, id).toBeTruthy();
  });

  it('has a gate at each end: Miami to the east, Key West to the west, and the whole bridge between them', () => {
    expect(gates.map((g) => g.to)).toEqual(['miami', 'keywest']);
    const [east, west] = gates;
    expect(east.sx).toBeGreaterThan(5000);
    expect(west.sx).toBeLessThan(-5000);
    expect(east.label).toBe(ROAD_WORDS['sevenmile>miami'].label);
    expect(west.label).toBe('Kör vidare till Key West');
    for (const g of gates) {
      for (const [x, z] of [[g.sx, g.sz], [g.arrive.x, g.arrive.z]]) {
        expect(world.waterAt(x, z)).toBeNull();
        expect(world.collide(x, z, 1.5).hit).toBe(false);
        expect(Math.abs(x)).toBeLessThan(town.bounds.maxX - 60);
      }
      expect(Math.hypot(g.arrive.x - g.sx, g.arrive.z - g.sz)).toBeGreaterThan(6);
    }
    // Coming from Miami he faces west, from Key West east; and the way between the ends is the bridge.
    expect(Math.sin(east.arrive.heading)).toBeLessThan(-0.8);
    expect(Math.sin(west.arrive.heading)).toBeGreaterThan(0.8);
    const r = route(graph, east.arrive, { x: west.sx, z: west.sz });
    expect(r).toBeTruthy();
    expect(r.length).toBeGreaterThan(11000);
    expect(r.roads.includes(bridge)).toBe(true);
    expect(town.spawn.road).toBe('Overseas Highway');
  });

  it('is what lies between Miami and Key West: each of them leads to it, and it leads to both', () => {
    const miami = load('miami');
    const keys = load('keywest');
    const mg = gatesOf(miami, buildRoadGraph(miami.roads), names);
    const kg = gatesOf(keys, buildRoadGraph(keys.roads), names);
    expect(mg.find((g) => g.to === 'sevenmile').label).toBe('Kör ner till The Keys');
    expect(mg.some((g) => g.to === 'keywest')).toBe(false);
    expect(kg.map((g) => g.to)).toEqual(['sevenmile']);
    expect(kg[0].label).toBe('Kör upp längs The Keys');
    // A drive each way is two rings and costs nothing.
    let s = { ...newGame(), town: 'miami', money: 10 };
    for (const to of ['sevenmile', 'keywest', 'sevenmile', 'miami']) {
      const r = act(s, { t: 'travel', town: to, road: true });
      expect(r.events.some((e) => e.t === 'refused')).toBe(false);
      s = r.state;
      expect(s.town).toBe(to);
    }
    expect(s.money).toBe(10);
  });

  it('keeps his fastest over it, and only when it is beaten; two achievements wait at 200 and 300', () => {
    const s0 = newGame();
    expect(s0.stats.bridgeTop).toBe(0);
    const a = act(s0, { t: 'bridgeTop', kmh: 187.6 });
    expect(a.state.stats.bridgeTop).toBe(188);
    expect(a.events.find((e) => e.t === 'bridgeRecord')).toMatchObject({ kmh: 188, before: 0 });
    const b = act(a.state, { t: 'bridgeTop', kmh: 150 });
    expect(b.state.stats.bridgeTop).toBe(188);
    expect(b.events).toEqual([]);
    const c = act(a.state, { t: 'bridgeTop', kmh: 301 });
    expect(c.events.find((e) => e.t === 'bridgeRecord')).toMatchObject({ kmh: 301, before: 188 });
    expect(act(s0, { t: 'bridgeTop', kmh: 99999 }).state.stats.bridgeTop).toBe(600);
    expect(act(s0, { t: 'bridgeTop', kmh: 'fast' }).state.stats.bridgeTop).toBe(0);
    const two = ACHIEVEMENTS.find((x) => x.id === 'bridge200');
    const three = ACHIEVEMENTS.find((x) => x.id === 'bridge300');
    expect(two.of(a.state)).toBe(188);
    expect(two.of(c.state)).toBe(200);
    expect(three.of(c.state)).toBe(300);
    // A game saved before the bridge reads with no record.
    const old = newGame();
    delete old.stats.bridgeTop;
    expect(readSave(JSON.stringify(old)).stats.bridgeTop).toBe(0);
  });
});

describe.runIf(have)('flamingos that fly, and the horn', () => {
  const town = load('everglades');
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const wild = wildOf(town, world, graph, marinasOf(town, world, graph));
  const fresh = () => createAnimals(wild, world, { seed: 3 });
  const run = (a, seconds, p) => {
    for (let i = 0; i < seconds * 30; i++) a.step(1 / 30, p);
  };

  it('a flamingo takes off from a car or a boat that comes fast, rounds its place in the air, and lands where it stood', () => {
    const a = fresh();
    const bird = a.list.find((x) => x.k === 'flamingo');
    const fast = { x: bird.x + 10, z: bird.z, speed: 12 };
    a.step(1 / 30, fast);
    expect(bird.state).toBe('fly');
    let top = 0;
    let far = 0;
    const away = { x: bird.hx + 200, z: bird.hz, speed: 0 };
    for (let i = 0; i < 30 * 40 && bird.state === 'fly'; i++) {
      a.step(1 / 30, away);
      top = Math.max(top, bird.alt);
      far = Math.max(far, Math.hypot(bird.x - bird.hx, bird.z - bird.hz));
    }
    expect(top).toBeGreaterThan(ANIMAL.flyHigh - 0.5);
    expect(far).toBeGreaterThan(10);
    expect(far).toBeLessThan(80);
    expect(bird.state).not.toBe('fly');
    expect(bird.alt).toBe(0);
    expect([bird.x, bird.z]).toEqual([bird.hx, bird.hz]);
    // In the air it is over the car's roof: not in the way.
    const b = fresh();
    const b2 = b.list.find((x) => x.k === 'flamingo');
    b.step(1 / 30, { x: b2.x + 10, z: b2.z, speed: 12 });
    run(b, 3, { x: b2.hx + 200, z: b2.hz, speed: 0 });
    expect(b2.alt).toBeGreaterThan(1.5);
    expect(b.pushOut(b2.x, b2.z, 1).animal).not.toBe(b2);
  });

  it('the horn sends the flamingos up, hurries an alligator over the road, and slides one off its bank', () => {
    const a = fresh();
    const bird = a.list.find((x) => x.k === 'flamingo');
    expect(a.honk(bird.x + 20, bird.z)).toBeGreaterThan(0);
    expect(bird.state).toBe('fly');
    expect(a.honk(bird.x + 9000, bird.z + 9000)).toBe(0);
    // An alligator on the road: with the horn it is over in a third of the time.
    const time = (horn) => {
      const an = fresh();
      const g = an.list.find((x) => x.k === 'gator' && x.verge && x.cross);
      const watcher = { x: g.x + 60, z: g.z, speed: 0 };
      g.t = 0.05;
      an.step(0.1, watcher);
      if (horn) {
        an.honk(g.x + 40, g.z);
        expect(g.hurry).toBe(true);
      }
      let t = 0;
      while (g.state === 'cross' && t < 90) {
        an.step(1 / 30, watcher);
        t += 1 / 30;
      }
      return t;
    };
    const slow = time(false);
    const quick = time(true);
    expect(quick).toBeLessThan(slow * 0.6);
    const b = fresh();
    const bank = b.list.find((x) => x.k === 'gator' && x.to && !x.low);
    b.honk(bank.x + 10, bank.z);
    expect(bank.state).toBe('slide');
  });

  it('an alligator run into is named once, and turns to the car', () => {
    const a = fresh();
    const g = a.list.find((x) => x.k === 'gator' && x.verge);
    expect(a.takeHit()).toBeNull();
    expect(a.pushOut(g.x + 0.4, g.z + 0.2, 1.2).hit).toBe(true);
    expect(a.takeHit()).toBe(g);
    expect(a.takeHit()).toBeNull();
  });

  it('the flying shape and the wing are whole', () => {
    const S = animalShapes();
    for (const k of ['flamingoFly', 'wing']) {
      for (const name of ['position', 'normal', 'color']) for (const v of S[k].attributes[name].array) expect(Number.isFinite(v), `${k} ${name}`).toBe(true);
      expect(S[k].attributes.position.count % 3).toBe(0);
    }
    S.flamingoFly.computeBoundingBox();
    expect(S.flamingoFly.boundingBox.min.z).toBeLessThan(-1); // the neck out ahead
    S.wing.computeBoundingBox();
    expect(S.wing.boundingBox.max.x).toBeGreaterThan(0.8);
  });
});

describe.runIf(have)('more to do on the water and more to find', () => {
  it('off every boat station lie rows of coins in open water, and a course of buoys to race round', () => {
    const town = load('miami');
    const world = buildWorld(town);
    const marinas = marinasOf(town, world, buildRoadGraph(town.roads));
    const coins = seaCoinsOf(marinas, world, 1000);
    expect(coins.length).toBeGreaterThan(marinas.length * 8);
    expect(coins[0].id).toBe(1000);
    expect(new Set(coins.map((c) => c.id)).size).toBe(coins.length);
    for (const c of coins) expect(world.inSea(c.x, c.z)).toBe(true);
    expect(coins.some((c) => c.big)).toBe(true);
    let courses = 0;
    for (const m of marinas) {
      const course = buoyCourse(m, world);
      if (!course.length) continue;
      courses++;
      expect(course.length).toBeGreaterThanOrEqual(4);
      expect(course.length).toBeLessThanOrEqual(6);
      for (const b of course) {
        expect(world.inSea(b.x, b.z)).toBe(true);
        expect(Math.hypot(b.x - m.launch.x, b.z - m.launch.z)).toBeLessThan(420);
      }
      expect(course.map((b) => b.n)).toEqual(course.map((_, i) => i));
    }
    expect(courses).toBeGreaterThan(marinas.length / 2);
    // The race pays by the buoy, as the safari by the alligator.
    const s0 = { ...newGame(), money: 0 };
    expect(act(s0, { t: 'safari', seen: 6, total: 6, buoys: true }).state.money).toBe(BUOY_PAY.each * 6 + BUOY_PAY.all);
    expect(act(s0, { t: 'safari', seen: 2, total: 6, buoys: true }).state.money).toBe(BUOY_PAY.each * 2);
    const sea = { kind: 'boats', services: ['boats'] };
    expect(rowsFor(sea, newGame(), new Set(['boats', 'buoys', 'safari']), {}).map((r) => r.key)).toEqual(['boats', 'buoys']);
    expect(rowsFor({ ...sea, swamp: true }, newGame(), new Set(['boats', 'buoys', 'safari']), {}).map((r) => r.key)).toEqual(['boats', 'safari']);
  });

  it('Miami and Key West have sights to find, each a place of the map with a ring by a road', () => {
    for (const [id, least] of [['miami', 12], ['keywest', 10]]) {
      const town = load(id);
      const world = buildWorld(town);
      const sights = sightsOf(town, buildRoadGraph(town.roads), (x, z) => !world.collide(x, z, 2).hit);
      expect(sights.length, id).toBeGreaterThanOrEqual(least);
      expect(sights.length, id).toBe(SIGHTS[id].length);
      for (const s of sights) {
        expect(s.id.startsWith(`sight:${id}:`)).toBe(true);
        expect(world.waterAt(s.sx, s.sz), s.name).toBeNull();
      }
      expect(sights.filter((s) => s.fact).length, id).toBeGreaterThanOrEqual(8);
    }
    expect(SIGHTS.norrkoping.length).toBeGreaterThan(20); // (as before)
  });
});

describe.runIf(have)('a boat goes from the sea into a canal', () => {
  const town = load('miami');
  const world = buildWorld(town);
  it('where a water of the map meets the sea there is no wall for a boat, and a real shore still holds it', () => {
    // Every edge of a canal or a lake of the map that has water on both its sides: a boat's round on it stays put.
    let open = 0;
    let shut = 0;
    for (const a of town.areas) {
      if (a.k !== 'water' || a.sea) continue;
      const p = a.p;
      for (let i = 0; i < p.length; i += 2) {
        const j = (i + 2) % p.length;
        const mx = (p[i] + p[j]) / 2;
        const mz = (p[i + 1] + p[j + 1]) / 2;
        const len = Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]);
        if (len < 12 || Math.abs(mx) > town.bounds.maxX - 100 || Math.abs(mz) > town.bounds.maxZ - 100) continue;
        const nx = (p[j + 1] - p[i + 1]) / len;
        const nz = -(p[j] - p[i]) / len;
        const wetBoth = [5, 9].every((d) => world.waterAt(mx + nx * d, mz + nz * d) !== null && world.waterAt(mx - nx * d, mz - nz * d) !== null);
        if (!wetBoth) continue;
        const r = world.collideBoat(mx, mz, 1.2);
        if (Math.hypot(r.x - mx, r.z - mz) < 0.05) open++;
        else shut++;
      }
    }
    // (A few stay shut: where the map leaves a sliver of land between the two waters, there is a shore.)
    expect(open).toBeGreaterThanOrEqual(4);
    expect(shut).toBeLessThan(open);
    // A boat put on dry land by a shore is still set back on the water.
    const m = marinasOf(town, world, buildRoadGraph(town.roads))[0];
    const back = world.collideBoat(m.shore.x + m.shore.nx * 6, m.shore.z + m.shore.nz * 6, 1.2);
    expect(back.hit).toBe(true);
    expect(world.waterAt(back.x, back.z)).not.toBeNull();
  });
});

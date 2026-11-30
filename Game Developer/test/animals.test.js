// The animals that live, Little Havana's walkers, the safari, and a lighter Key West (Robin, 2026-11-30): "Nothing
// moves: a flamingo does not walk, a gator does not slide into the water or cross the road. You drive straight
// through the animals. They are not in the way. … No Cubans among the people who walk … no jobs, shops or houses in
// the Everglades … Key West around Duval Street is the heaviest place in the game … All the shapes are simple ones".
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, snapToRoad } from '../src/sim/roads.js';
import { marinasOf } from '../src/sim/marinas.js';
import { wildOf } from '../src/sim/florida.js';
import { createAnimals, withAnimals, ANIMAL } from '../src/sim/animals.js';
import { placesOf } from '../src/sim/places.js';
import { homesOf } from '../src/sim/jobs.js';
import { housesFor } from '../src/sim/houses.js';
import { lookOf, CUBAN_SHARE, HAIR_STYLES } from '../src/data/looks.js';
import { animalShapes, loft } from '../src/view/animals.js';
import { addSigns } from '../src/view/town/signs.js';
import { addPropSpots } from '../src/view/town/props.js';
import { Tiles } from '../src/view/town/kit.js';
import { roadIndex } from '../src/sim/geom.js';
import { getLook } from '../src/view/look.js';
import { newGame, apply, SAFARI_PAY } from '../src/rules/game.js';
import { rowsFor } from '../src/game/services.js';

const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const load = (id) => JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
const act = (s, a) => apply(s, a, { now: 1000, day: 20000 });
const have = existsSync(join(DIR, 'everglades.json')) && existsSync(join(DIR, 'miami.json'));
const run = (animals, seconds, player) => {
  for (let i = 0; i < seconds * 30; i++) animals.step(1 / 30, typeof player === 'function' ? player(i / 30) : player);
};

describe('the animals\' shapes', () => {
  it('are whole and rounded: a flamingo with its neck and its own legs, an alligator with its own tail', () => {
    const S = animalShapes();
    for (const k of ['flamingoStand', 'flamingoFeed', 'leg', 'gator', 'gatorTail']) {
      const g = S[k];
      expect(g.attributes.position.count % 3, k).toBe(0);
      for (const name of ['position', 'normal', 'color']) for (const v of g.attributes[name].array) expect(Number.isFinite(v), `${k} ${name}`).toBe(true);
      g.computeBoundingBox();
    }
    expect(S.flamingoStand.boundingBox.max.y).toBeGreaterThan(1.3);
    expect(S.flamingoFeed.boundingBox.max.y).toBeLessThan(1.0); // its head is down
    expect(S.leg.boundingBox.min.y).toBeCloseTo(-0.66, 1);
    expect(S.gator.boundingBox.max.y).toBeLessThan(0.45);
    expect(S.gator.boundingBox.max.z - S.gator.boundingBox.min.z + S.gatorTail.boundingBox.max.z).toBeGreaterThan(4);
    // Light enough for a hundred birds and forty alligators at once.
    expect(S.flamingoStand.attributes.position.count / 3).toBeLessThan(400);
    expect(S.gator.attributes.position.count / 3 + S.gatorTail.attributes.position.count / 3).toBeLessThan(700);
  });
  it('a lofted body faces out all round', () => {
    const g = loft([{ z: -1, w: 0.1, h: 0.1, y: 0 }, { z: 0, w: 1, h: 0.5, y: 0 }, { z: 1, w: 0.1, h: 0.1, y: 0 }], 8);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    // The middle ring: each point's normal leans away from the body's middle line.
    for (let k = 8; k < 16; k++) expect(n.getX(k) * p.getX(k) + n.getY(k) * (p.getY(k) - 0.25)).toBeGreaterThan(0);
  });
});

describe.runIf(have)('the animals that live', () => {
  const town = load('everglades');
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const wild = wildOf(town, world, graph, marinasOf(town, world, graph));
  const wet = (x, z) => world.waterAt(x, z) !== null;
  const fresh = () => createAnimals(wild, world, { seed: 7 });

  it('are the town\'s flamingos and alligators, each with a home, and the same on every phone', () => {
    const a = fresh();
    const b = fresh();
    expect(a.list.length).toBe(wild.filter((w) => w.k === 'flamingo' || w.k === 'gator').length);
    const p = { x: a.list[0].x + 30, z: a.list[0].z, speed: 0 };
    run(a, 20, p);
    run(b, 20, p);
    expect(a.list.map((x) => [x.x, x.z, x.state])).toEqual(b.list.map((x) => [x.x, x.z, x.state]));
    expect(createAnimals([], world).list).toEqual([]);
    createAnimals([], world).step(1, { x: 0, z: 0, speed: 3 });
  });

  it('a flamingo left alone takes a few steps about its place and never leaves its water or its land', () => {
    const a = fresh();
    const bird = a.list.find((x) => x.k === 'flamingo' && x.inWater);
    const far = { x: bird.x + 60, z: bird.z, speed: 0 };
    let walked = false;
    for (let i = 0; i < 30 * 60; i++) {
      a.step(1 / 30, far);
      if (bird.moving) walked = true;
      expect(wet(bird.x, bird.z)).toBe(true);
    }
    expect(walked).toBe(true);
    expect(Math.hypot(bird.x - bird.hx, bird.z - bird.hz)).toBeLessThan(9);
    for (const land of a.near(bird.x, bird.z, 80).filter((x) => x.k === 'flamingo' && !x.inWater)) expect(wet(land.x, land.z)).toBe(false);
  });

  it('runs off from a car or a boat that comes close, away from it, and stands again', () => {
    const a = fresh();
    const bird = a.list.find((x) => x.k === 'flamingo' && x.inWater);
    const from = { x: bird.x, z: bird.z };
    const p = { x: bird.x + 6, z: bird.z, speed: 3 }; // (coming slowly: it runs; fast, it flies)
    a.step(1 / 30, p);
    expect(bird.state).toBe('flee');
    run(a, 1.2, p);
    expect(Math.hypot(bird.x - from.x, bird.z - from.z)).toBeGreaterThan(0.8);
    expect(wet(bird.x, bird.z)).toBe(true);
    // A car that stands still frightens nobody.
    const calm = fresh();
    const b2 = calm.list.find((x) => x.k === 'flamingo' && x.inWater);
    run(calm, 2, { x: b2.x + 6, z: b2.z, speed: 0 });
    expect(b2.state).not.toBe('flee');
  });

  it('an alligator on a bank slides into the water when he comes close, swims, and climbs back when he is gone', () => {
    const a = fresh();
    const g = a.list.find((x) => x.k === 'gator' && x.to && !x.low);
    expect(g.state).toBe('bask');
    expect(g.sunk).toBe(0);
    const close = { x: g.x + 5, z: g.z, speed: 6 };
    a.step(1 / 30, close);
    expect(g.state).toBe('slide');
    run(a, 8, close);
    expect(g.state).toBe('swim');
    expect(wet(g.x, g.z)).toBe(true);
    expect(g.sunk).toBeGreaterThan(0.9);
    // He goes; after a while it is back on its bank, dry.
    run(a, 80, { x: g.hx + 90, z: g.hz, speed: 0 });
    expect(g.state).toBe('bask');
    expect(Math.hypot(g.x - g.hx, g.z - g.hz)).toBeLessThan(0.1);
    expect(g.sunk).toBeLessThan(0.1);
  });

  it('an alligator on the verge crosses the road, slowly, and the traffic is told; it waits for a car that is on it', () => {
    const a = fresh();
    const g = a.list.find((x) => x.k === 'gator' && x.verge && x.cross);
    const watcher = { x: g.x + 60, z: g.z, speed: 0 };
    g.t = 0.1;
    a.step(0.2, watcher);
    expect(g.state).toBe('cross');
    run(a, 3, watcher);
    expect(a.onRoad().some((p) => p.x === g.x && p.z === g.z)).toBe(true);
    const on = snapToRoad(graph, g.x, g.z, 12);
    expect(on).toBeTruthy();
    // A car nearly on it: it stops where it is.
    const at = { x: g.x, z: g.z };
    run(a, 2, { x: g.x + 4, z: g.z, speed: 5 });
    expect(Math.hypot(g.x - at.x, g.z - at.z)).toBeLessThan(0.05);
    run(a, 40, watcher);
    expect(g.state).toBe('bask');
    expect([g.x, g.z]).toEqual(g.cross);
    expect(a.onRoad().some((p) => p.x === g.x && p.z === g.z)).toBe(false);
    // And back again another time.
    g.t = 0.1;
    run(a, 45, { x: g.x + 60, z: g.z, speed: 0 });
    expect([g.x, g.z]).toEqual([g.hx, g.hz]);
    expect(ANIMAL.gatorCross).toBeLessThan(ANIMAL.gatorCrawl);
  });

  it('they are in the way: a car is stopped by an alligator, a flamingo and a table, not by one that swims', () => {
    const a = createAnimals(wild, world, { seed: 7, solids: [{ x: 500, z: 2000, r: 1.25 }] });
    const g = a.list.find((x) => x.k === 'gator' && x.verge);
    const hit = a.pushOut(g.x + 0.5, g.z, 1.2);
    expect(hit.hit).toBe(true);
    expect(Math.hypot(hit.x - g.x, hit.z - g.z)).toBeGreaterThan(1.2);
    expect(a.pushOut(g.x + 30, g.z + 30, 1.2).hit).toBe(false);
    const w = withAnimals(world, a);
    expect(w.collide(g.x + 0.5, g.z, 1.2).hit).toBe(true);
    expect(w.groundAt).toBe(world.groundAt);
    expect(withAnimals(world, null)).toBe(world);
    expect(a.pushOut(500.5, 2000, 1).hit).toBe(true); // the table
    const swimmer = a.list.find((x) => x.k === 'gator' && x.low);
    expect(a.pushOut(swimmer.x, swimmer.z, 1).hit).toBe(false);
    // A flamingo bumped runs.
    const bird = a.list.find((x) => x.k === 'flamingo');
    expect(a.pushOut(bird.x + 0.1, bird.z, 1).hit).toBe(true);
    expect(bird.state).toBe('flee');
  });
});

describe('Little Havana\'s walkers', () => {
  it('a warm town has them: about one in five in a straw hat and a light shirt, some with a cigar', () => {
    expect(HAIR_STYLES).toContain('straw');
    let cubans = 0;
    let cigars = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const cold = lookOf(i * 13 + 5);
      const warm = lookOf(i * 13 + 5, { warm: true });
      expect(cold.cuban).toBeUndefined();
      expect(cold.hairStyle).not.toBe('straw');
      if (!warm.cuban) expect(warm).toEqual(cold); // the others are who they would be anywhere
      else {
        cubans++;
        if (warm.cigar) cigars++;
        expect(warm.hairStyle).toBe('straw');
        expect(warm.sleeves).toBe('short');
        expect(warm.skin).toBe(cold.skin);
      }
    }
    expect(cubans / N).toBeGreaterThan(CUBAN_SHARE - 0.04);
    expect(cubans / N).toBeLessThan(CUBAN_SHARE + 0.04);
    expect(cigars).toBeGreaterThan(cubans * 0.2);
    expect(cigars).toBeLessThan(cubans * 0.6);
  });
});

describe.runIf(have)('the Everglades has shops, cabins and a job', () => {
  const town = load('everglades');
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const free = (x, z) => !world.collide(x, z, 2).hit;

  it('its houses have numbers along the Trail, as the county counts them', () => {
    const with_ = town.buildings.filter((b) => b.a);
    expect(with_.length).toBeGreaterThan(30);
    expect(new Set(with_.map((b) => b.a)).size).toBe(with_.length);
    for (const b of with_) expect(b.a).toMatch(/^2\d{4} Southwest 8th Street$/);
  });

  it('makes up a pump and a grill in the small houses it has, and has homes to drive to and cabins for sale', () => {
    const places = placesOf(town, graph, free);
    const made = places.filter((p) => p.madeUp);
    expect(made.map((p) => p.kind).sort()).toEqual(['food', 'fuel']);
    expect(made.find((p) => p.kind === 'food').name).toBe('Gator Grill');
    expect(places.some((p) => p.kind === 'dealer' || p.kind === 'carwash')).toBe(false);
    for (const p of made) Object.assign(town.buildings[p.b], { n: p.name, t: p.kind });
    const homes = homesOf(town, graph, free, 500);
    expect(homes.length).toBeGreaterThanOrEqual(8);
    const sale = housesFor(town, homes, 14);
    expect(sale.length).toBeGreaterThanOrEqual(3);
    for (const h of sale) expect(h.price).toBeGreaterThan(20000);
  });

  it('a swamp\'s boat station offers the safari, and it pays by the alligator', () => {
    const station = marinasOf(town, world, graph)[0];
    const rows = rowsFor(station, newGame(), new Set(['boats', 'safari']), {});
    expect(rows.map((r) => r.key)).toEqual(['boats', 'safari']);
    expect(rows[1].label).toBe('Kör en alligatorsafari');
    expect(rowsFor(station, newGame(), new Set(['boats']), {}).map((r) => r.key)).toEqual(['boats']);
    const s0 = { ...newGame(), money: 0 };
    const all = act(s0, { t: 'safari', seen: 5, total: 5 });
    expect(all.state.money).toBe(SAFARI_PAY.each * 5 + SAFARI_PAY.all);
    expect(all.state.stats.jobs).toBe((s0.stats.jobs || 0) + 1);
    expect(all.events.find((e) => e.t === 'safariPaid')).toMatchObject({ seen: 5, total: 5 });
    expect(act(s0, { t: 'safari', seen: 3, total: 5 }).state.money).toBe(SAFARI_PAY.each * 3);
    const none = act(s0, { t: 'safari', seen: 0, total: 5 });
    expect(none.state.money).toBe(0);
    expect(none.events.some((e) => e.t === 'safariPaid')).toBe(false);
    expect(act(s0, { t: 'safari', seen: 99, total: 5 }).state.money).toBe(SAFARI_PAY.each * 5 + SAFARI_PAY.all);
  });
});

describe('a lighter town', () => {
  it('a tile shows six signs at most, the ones a driver looks for first', () => {
    const marks = [];
    for (let i = 0; i < 20; i++) marks.push({ n: `Café ${i}`, t: 'food', x: 10 + i * 5, z: 20, b: -1 });
    marks.push({ n: 'Station', t: 'station', x: 150, z: 60, b: -1 }, { n: 'Mack', t: 'fuel', x: 160, z: 80, b: -1 }, { n: 'Far away', t: 'food', x: 900, z: 900, b: -1 });
    const tiles = new Tiles(200);
    const shown = addSigns(tiles, { landmarks: marks }, {}, () => 0, getLook('varm'), 6);
    expect(shown).toBe(7);
    const first = tiles.tile(50, 50).spots.get('sign').map((s) => s.text);
    expect(first).toHaveLength(6);
    expect(first.slice(0, 2)).toEqual(['Station', 'Mack']);
    expect(tiles.tile(900, 900).spots.get('sign')).toHaveLength(1);
    // A town with few signs keeps every one.
    const few = new Tiles(200);
    expect(addSigns(few, { landmarks: marks.slice(0, 4) }, {}, () => 0, getLook('varm'), 6)).toBe(4);
  });

  it('a tile\'s parked cars are drawn in two shapes at most, each where it stood', () => {
    const parked = [];
    const models = ['up', 'golf', 'v70', 'model3', 'xc90'];
    for (let i = 0; i < 40; i++) parked.push({ x: 5 + (i % 8) * 20, z: 5 + Math.floor(i / 8) * 30, heading: 0, c: i % 4, m: models[i % 5] });
    const town = { id: 't', roads: [], areas: [], landmarks: [], bounds: { minX: 0, maxX: 200, minZ: 0, maxZ: 200 } };
    const tiles = new Tiles(200);
    const counts = addPropSpots(tiles, town, () => 0, 1, roadIndex(town), { trees: [], parked, furniture: [] });
    expect(counts.parked).toBe(40);
    const kinds = [...tiles.tile(50, 50).spots.keys()].filter((k) => k.startsWith('parked:'));
    expect(kinds).toHaveLength(2);
    expect(kinds.reduce((n, k) => n + tiles.tile(50, 50).spots.get(k).length, 0)).toBe(40);
  });
});

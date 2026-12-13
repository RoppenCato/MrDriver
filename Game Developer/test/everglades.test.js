// The Everglades (Robin, 2026-11-30): "you should also add Everglades to the west of Miami, and that you can drive
// one of those hover-thingies (whatever they are called) in the swamps and scout for crocodiles. Needs to be swampy
// and gators. Also gators around the roads outside the city".
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { swampAreas } from '../tools/swamp.mjs';
import { landmarkOf } from '../tools/osm.mjs';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, route, snapToRoad } from '../src/sim/roads.js';
import { marinasOf } from '../src/sim/marinas.js';
import { gatesOf } from '../src/sim/gates.js';
import { wildOf, gatorNear, WILD } from '../src/sim/florida.js';
import { mixed, unit } from '../src/sim/rand.js';
import { pointInRing } from '../src/sim/geom.js';
import { CAR, newCar, stepCar } from '../src/sim/car.js';
import { BOATS, SWAMP_BOATS, CAR_BY_ID, marketOf, physicsOf } from '../src/data/cars.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { modelsOf } from '../src/sim/parked.js';
import { newGame, apply, readSave, STATE_VERSION, GATOR_REWARD } from '../src/rules/game.js';
import { rowsFor } from '../src/game/services.js';
import { getLook, LOOKS } from '../src/view/look.js';

const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const load = (id) => JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
const act = (s, a) => apply(s, a, { now: 1000, day: 20000 });
const have = existsSync(join(DIR, 'everglades.json')) && existsSync(join(DIR, 'miami.json'));

describe('a swamp made from a map', () => {
  const rect = { minX: -400, maxX: 400, minZ: -400, maxZ: 400 };
  const road = (p, extra = {}) => ({ p, w: 8, ...extra });
  const opts = { hammocks: 0 };

  it('is water everywhere but along the road: one piece of land, the road\'s bank', () => {
    const { areas, islands } = swampAreas({ roads: [road([-300, 0, 300, 0])] }, rect, rect, opts);
    expect(islands).toBe(1);
    expect(areas).toHaveLength(1);
    const sea = areas[0];
    expect(sea).toMatchObject({ k: 'water', sea: 1, swamp: 1 });
    expect(sea.p).toEqual([-400, -400, 400, -400, 400, 400, -400, 400]);
    const bank = sea.i[0];
    // On the road and eight metres off it is land; thirty metres off is water.
    expect(pointInRing(0, 0, bank)).toBe(true);
    expect(pointInRing(100, 8, bank)).toBe(true);
    expect(pointInRing(100, 30, bank)).toBe(false);
    expect(pointInRing(350, 0, bank)).toBe(false);
    // A straight bank is a few points, not a staircase.
    expect(bank.length / 2).toBeLessThan(40);
  });

  it('runs under a bridge: the road in two pieces of land with water between', () => {
    const { areas, islands } = swampAreas({ roads: [road([-300, 0, -60, 0]), road([-60, 0, 60, 0], { b: 1 }), road([60, 0, 300, 0])] }, rect, rect, opts);
    expect(islands).toBe(2);
    expect(areas[0].i.some((h) => pointInRing(0, 0, h))).toBe(false);
    expect(areas[0].i.some((h) => pointInRing(-200, 0, h))).toBe(true);
    expect(areas[0].i.some((h) => pointInRing(200, 0, h))).toBe(true);
  });

  it('fills a pond the open marsh cannot reach, and keeps a house\'s yard and a car park dry', () => {
    const ringRoad = [-100, -100, 100, -100, 100, 100, -100, 100, -100, -100];
    const { areas, islands } = swampAreas({ roads: [road(ringRoad)], buildings: [{ p: [200, 200, 220, 200, 220, 220, 200, 220] }], areas: [{ k: 'parking', p: [-300, 200, -260, 200, -260, 240, -300, 240] }, { k: 'pool', p: [-50, -50, 50, -50, 50, 50, -50, 50] }] }, rect, rect, opts);
    expect(islands).toBe(3);
    const land = (x, z) => areas[0].i.some((h) => pointInRing(x, z, h));
    expect(land(0, 0)).toBe(true); // inside the ring of road
    expect(land(210, 210)).toBe(true);
    expect(land(210, 226)).toBe(true); // the yard
    expect(land(-280, 220)).toBe(true);
    expect(land(250, -250)).toBe(false);
  });

  it('makes up tree islands in the open marsh, the same every time, clear of the road and of each other', () => {
    const map = { roads: [road([-390, 0, 390, 0])] };
    const a = swampAreas(map, rect, rect, { hammocks: 6, seed: 'test' });
    const b = swampAreas(map, rect, rect, { hammocks: 6, seed: 'test' });
    expect(a.areas).toEqual(b.areas);
    expect(a.hammocks).toBeGreaterThan(1);
    const woods = a.areas.filter((x) => x.k === 'wood');
    expect(woods).toHaveLength(a.hammocks);
    // (The road's bank, and the islands: one that is too small to keep is dropped as land, its wood stays.)
    expect(a.islands).toBeGreaterThanOrEqual(a.hammocks);
    expect(a.islands).toBeLessThanOrEqual(1 + a.hammocks);
    for (const w of woods) {
      expect(w.made).toBe(1);
      for (let i = 0; i < w.p.length; i += 2) expect(Math.abs(w.p[i + 1])).toBeGreaterThan(30);
    }
  });

  it('knows where the airboats go out from', () => {
    expect(landmarkOf({ tourism: 'attraction', name: 'Coopertown Airboat' }, 'en')).toMatchObject({ t: 'marina' });
    expect(landmarkOf({ tourism: 'attraction', name: 'Old Museum' }, 'en')).toMatchObject({ t: 'culture' });
  });
});

describe('numbers that are well mixed', () => {
  it('keys that differ in their last character give numbers apart, where the plain hash gives neighbours', () => {
    const plain = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => unit(`fa2704,-170,${i}`));
    const good = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => mixed(`fa2704,-170,${i}`));
    const spread = (v) => Math.max(...v) - Math.min(...v);
    expect(spread(plain)).toBeLessThan(0.1);
    expect(spread(good)).toBeGreaterThan(0.5);
    for (const v of good) expect(v >= 0 && v < 1).toBe(true);
    expect(mixed('a')).toBe(mixed('a'));
  });
});

describe.runIf(have)('the Everglades', () => {
  const town = load('everglades');
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const marinas = marinasOf(town, world, graph);
  const wild = wildOf(town, world, graph, marinas);
  const gators = wild.filter((w) => w.k === 'gator');
  const wet = (x, z) => world.waterAt(x, z) !== null;

  it('is a road on a bank through water: the Tamiami Trail, the marsh north and south of it', () => {
    expect(town.swamp.islands).toBeGreaterThan(20);
    expect(town.swamp.hammocks).toBeGreaterThan(30);
    expect(town.only).toBe('road');
    expect(town.look).toBe('everglades');
    const sea = town.areas.filter((a) => a.sea);
    expect(sea).toHaveLength(1);
    expect(sea[0].swamp).toBe(1);
    expect(town.areas.some((a) => a.k === 'water' && !a.sea)).toBe(false); // the map's ponds are pools in it
    expect(town.areas.filter((a) => a.k === 'pool').length).toBeGreaterThan(5);
    expect(world.hasSea).toBe(true);
    expect(town.spawn.road).toBe('Southwest 8th Street');
    expect(wet(town.spawn.x, town.spawn.z)).toBe(false);
    expect(wet(town.spawn.x, town.spawn.z + 60)).toBe(true);
    expect(wet(town.spawn.x + 400, 1500)).toBe(true);
    // The index says no train or flight goes there.
    const index = JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8'));
    expect(index.towns.find((t) => t.id === 'everglades').only).toBe('road');
    expect(index.towns.find((t) => t.id === 'miami').only).toBeUndefined();
  });

  it('a car driven at the swamp is held on the bank; an airboat runs on the water and is held off the land', () => {
    let car = newCar({ x: town.spawn.x, z: town.spawn.z, heading: Math.PI }); // nose to the south
    for (let i = 0; i < 60 * 8; i++) car = stepCar(car, { steer: 0, cruise: 12 }, 1 / 60, world, CAR);
    expect(world.inSea(car.x, car.z)).toBe(false);
    const m = marinas[0];
    const phys = physicsOf(CAR_BY_ID.sumpbat, {}, CAR);
    const worldB = { onRoad: () => true, collide: (x, z, r) => world.collideBoat(x, z, r) };
    let boat = newCar(m.launch);
    for (let i = 0; i < 60 * 6; i++) boat = stepCar(boat, { steer: 0, cruise: 14 }, 1 / 60, worldB, phys);
    expect(Math.hypot(boat.x - m.launch.x, boat.z - m.launch.z)).toBeGreaterThan(25);
    // Round and round for half a minute, at the banks and the islands: never on the land.
    for (let i = 0; i < 60 * 30; i++) {
      boat = stepCar(boat, { steer: i % 600 < 200 ? 1 : 0, cruise: 20 }, 1 / 60, worldB, phys);
      expect(wet(boat.x, boat.z), `at step ${i}`).toBe(true);
    }
  });

  it('has a few boat stations, the map\'s own airboat parks first, and they have an airboat and a kayak', () => {
    expect(marinas.length).toBeGreaterThanOrEqual(2);
    expect(marinas.length).toBeLessThanOrEqual(5);
    const names = marinas.map((m) => m.name);
    expect(names).toContain('Coopertown Airboat');
    expect(names).toContain('Everglades Airboat Tours');
    expect(new Set(names).size).toBe(names.length);
    for (const m of marinas) {
      expect(m.swamp).toBe(true);
      expect(wet(m.launch.x, m.launch.z)).toBe(true);
      expect(wet(m.sx, m.sz)).toBe(false);
      const [row] = rowsFor(m, newGame(), new Set(['boats']), {});
      expect(row.label).toBe('Sumpbåt och kajak');
    }
    for (const id of SWAMP_BOATS) expect(BOATS.some((b) => b.id === id), id).toBe(true);
    expect(SWAMP_BOATS).toContain('sumpbat');
    expect(marketOf('everglades')).toBe('miami');
    for (const [id] of modelsOf('everglades')) expect(CAR_BY_ID[id] && !CAR_BY_ID[id].ride, id).toBeTruthy();
  });

  it('has alligators: on the banks, swimming, and on the verge of the road; a few are crocodiles', () => {
    expect(gators.length).toBeGreaterThan(100);
    expect(gators.map((g) => g.id)).toEqual(gators.map((_, i) => i));
    const swimming = gators.filter((g) => g.low);
    const verge = gators.filter((g) => g.verge);
    const crocs = gators.filter((g) => g.croc);
    expect(swimming.length).toBeGreaterThan(10);
    expect(verge.length).toBeGreaterThan(20);
    expect(crocs.length).toBeGreaterThan(2);
    expect(crocs.length).toBeLessThan(gators.length / 5);
    expect(gators.length - verge.length).toBeLessThanOrEqual(WILD.swampGators);
    for (const g of gators) {
      if (g.low) expect(wet(g.x, g.z), `gator ${g.id} swims`).toBe(true);
      else {
        expect(wet(g.x, g.z), `gator ${g.id} lies dry`).toBe(false);
        expect(world.free(g.x, g.z, 1), `gator ${g.id} is off the road`).toBe(true);
      }
    }
    // The ones on the verge are found from the car: within reach of the middle of the Trail.
    for (const g of verge) {
      const s = snapToRoad(graph, g.x, g.z, 30);
      expect(s && s.d, `gator ${g.id} by the road`).toBeLessThan(WILD.spot - 4);
    }
    // And those of the marsh from a boat: open water within reach of each.
    for (const g of gators.filter((x) => !x.verge)) {
      let reach = false;
      for (let a = 0; a < 16 && !reach; a++) if (world.inSea(g.x + Math.cos(a * 0.3927) * 10, g.z + Math.sin(a * 0.3927) * 10)) reach = true;
      expect(reach, `gator ${g.id} can be come near`).toBe(true);
    }
    const at = snapToRoad(graph, verge[0].x, verge[0].z, 30);
    expect(gatorNear(wild, at.x, at.z, new Set())).toBeTruthy();
  });

  it('has flamingos and mangroves too, and no domino tables', () => {
    expect(wild.filter((w) => w.k === 'flamingo').length).toBeGreaterThan(30);
    expect(wild.filter((w) => w.k === 'mangrove').length).toBeGreaterThan(200);
    expect(wild.filter((w) => w.k === 'domino')).toHaveLength(0);
  });

  it('looks like a marsh: dark water, leafy trees with a palm among them', () => {
    expect(LOOKS.everglades.area.water).not.toBe(LOOKS.miami.area.water);
    const look = getLook('everglades');
    expect(look.palms).toBe(0.3); // a share, kept a number
    expect(getLook('miami').palms).toBe(true);
  });

  it('is reached from Miami by road, and by road alone: a ring each way, an arrival on the Trail', () => {
    const miami = load('miami');
    const mg = gatesOf(miami, buildRoadGraph(miami.roads), { everglades: 'Everglades' }).find((g) => g.to === 'everglades');
    const eg = gatesOf(town, graph, { miami: 'Miami' });
    expect(mg).toMatchObject({ id: 'road:miami:everglades', name: 'Vägen till Everglades', label: 'Kör ut till Everglades' });
    expect(mg.road.n).toBe('Southwest 7th Street');
    expect(eg).toHaveLength(1);
    expect(eg[0]).toMatchObject({ to: 'miami', label: 'Kör in till Miami' });
    expect(eg[0].road.n).toBe('Southwest 8th Street');
    for (const p of [eg[0].arrive, { x: eg[0].sx, z: eg[0].sz }]) {
      expect(wet(p.x, p.z)).toBe(false);
      expect(world.collide(p.x, p.z, 1.5).hit).toBe(false);
    }
    // He comes in heading west, into the marsh, clear of the ring; and there is a way to the airboats.
    expect(Math.sin(eg[0].arrive.heading)).toBeLessThan(-0.9);
    expect(Math.hypot(eg[0].arrive.x - eg[0].sx, eg[0].arrive.z - eg[0].sz)).toBeGreaterThan(6);
    const coop = marinas.find((m) => m.name === 'Coopertown Airboat');
    const r = route(graph, eg[0].arrive, { x: coop.sx, z: coop.sz });
    expect(r).toBeTruthy();
    expect(r.length).toBeGreaterThan(500);
  });
});

describe('an alligator in the rules', () => {
  it('is found once: a little money, more for a crocodile, a prize for all of a town', () => {
    const s0 = { ...newGame(), money: 0 };
    const a = act(s0, { t: 'gator', id: 'everglades:3', total: 3 });
    expect(a.state.gators).toEqual(['everglades:3']);
    expect(a.state.money).toBe(GATOR_REWARD.money);
    expect(a.events.find((e) => e.t === 'gatorFound')).toMatchObject({ found: 1, total: 3, croc: false });
    expect(act(a.state, { t: 'gator', id: 'everglades:3', total: 3 }).events.some((e) => e.t === 'refused')).toBe(true);
    const b = act(a.state, { t: 'gator', id: 'everglades:1', croc: true, total: 3 });
    expect(b.state.money).toBe(GATOR_REWARD.money + GATOR_REWARD.croc);
    // One of another town does not count toward this one's.
    const c = act(b.state, { t: 'gator', id: 'miami:0', total: 59 });
    expect(c.events.find((e) => e.t === 'gatorFound')).toMatchObject({ found: 1, total: 59 });
    const d = act(c.state, { t: 'gator', id: 'everglades:0', total: 3 });
    expect(d.events.some((e) => e.t === 'gatorsAll')).toBe(true);
    expect(d.state.money).toBe(GATOR_REWARD.money * 3 + GATOR_REWARD.croc + GATOR_REWARD.all);
  });

  it('a game saved before there were any is read with none found', () => {
    expect(STATE_VERSION).toBeGreaterThanOrEqual(7);
    const old = { ...newGame(), v: 6 };
    delete old.gators;
    const s = readSave(JSON.stringify(old));
    expect(s).toBeTruthy();
    expect(s.v).toBe(STATE_VERSION);
    expect(s.gators).toEqual([]);
  });

  it('ten and forty of them are achievements', () => {
    const ten = ACHIEVEMENTS.find((a) => a.id === 'gators10');
    const forty = ACHIEVEMENTS.find((a) => a.id === 'gators40');
    expect(ten.goal).toBe(10);
    expect(forty.goal).toBe(40);
    expect(ten.of({ gators: ['a:1', 'a:2'] })).toBe(2);
    expect(ten.of({})).toBe(0);
    expect(forty.money).toBeGreaterThan(ten.money);
  });
});

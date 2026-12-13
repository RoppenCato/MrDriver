// Miami (Robin, 2026-11-30): "Lets add Miami to the available towns. With new fancy sports cars ... Also add other
// typical fun vehicles that would be in Miami, like buggys, tricycles, spyder etc. Add different types of boats and
// other water vehicles for driving on the water around the beach. There will need to be stations around the
// beaches where you can rent (or buy permanent vehicle) those to go in the water."
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { seaAreas, chainDirected, simplify } from '../tools/sea.mjs';
import { classifyArea, classifyRoad, landmarkOf, addressOf, classifyBuilding } from '../tools/osm.mjs';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { marinasOf, marinaNear, MARINA } from '../src/sim/marinas.js';
import { CARS, CAR_BY_ID, BOATS, MIAMI_RIDES, BOAT_CATS, CAR_CATS, catOf, physicsOf, defaultLook, engineOf } from '../src/data/cars.js';
import { CAR, newCar, stepCar } from '../src/sim/car.js';
import { newGame, apply, activeCar, landCars } from '../src/rules/game.js';
import { shellGeometries, createCarModel } from '../src/view/car/build.js';
import { lowCarGeometry } from '../src/view/car/low.js';
import { createRideModel } from '../src/view/car/ride.js';
import { EXOTIC } from '../src/view/car/exotic.js';
import { hullGeometry } from '../src/view/car/extra.js';
import { sideLines, taper, smoothLine } from '../src/view/car/shape.js';
import { PLACE_KINDS } from '../src/data/places.js';

const act = (s, a) => apply(s, a, { now: 1000, day: 20000 });

describe('the sea from a coastline', () => {
  const rect = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
  it('chains ways head to tail and keeps their direction', () => {
    const chains = chainDirected([[[5, 5], [9, 9]], [[0, 0], [5, 5]], [[20, 20], [21, 20], [21, 21], [20, 20]]]);
    expect(chains).toHaveLength(2);
    expect(chains[0]).toEqual([[0, 0], [5, 5], [9, 9]]);
    expect(chains[1][0]).toEqual(chains[1][chains[1].length - 1]);
  });
  it('a coast running north with the land on its left gives the sea to the east, an island a hole in it', () => {
    // The town's z runs south: north is z growing smaller. The island runs counter-clockwise on a north-up map.
    const { areas, dropped } = seaAreas([[[0, 200], [0, -200]], [[50, 10], [60, 10], [60, -10], [50, -10], [50, 10]]], rect, { tolerance: 0.1, minIsland: 1 });
    expect(dropped).toBe(0);
    expect(areas).toHaveLength(1);
    expect(areas[0]).toMatchObject({ k: 'water', sea: 1 });
    expect(areas[0].p).toEqual([0, 100, 0, -100, 100, -100, 100, 100]);
    expect(areas[0].i).toEqual([[50, 10, 60, 10, 60, -10, 50, -10]]);
  });
  it('the same coast run the other way gives the sea to the west', () => {
    const { areas } = seaAreas([[[0, -200], [0, 200]]], rect, { tolerance: 0.1 });
    expect(areas).toHaveLength(1);
    const xs = areas[0].p.filter((_, i) => i % 2 === 0);
    expect(Math.min(...xs)).toBe(-100);
    expect(Math.max(...xs)).toBe(0);
  });
  it('islands alone make the whole rectangle sea; a coast that ends in mid-air is dropped', () => {
    const only = seaAreas([[[50, 10], [60, 10], [60, -10], [50, -10], [50, 10]]], rect, { minIsland: 1 });
    expect(only.areas).toHaveLength(1);
    expect(only.areas[0].i).toHaveLength(1);
    const loose = seaAreas([[[0, 200], [0, 0]]], rect);
    expect(loose.areas).toHaveLength(0);
    expect(loose.dropped).toBe(1);
  });
  it('simplifies a line without moving its ends', () => {
    const out = simplify([[0, 0], [1, 0.01], [2, -0.01], [3, 0], [3, 5]], 0.5);
    expect(out).toEqual([[0, 0], [3, 0], [3, 5]]);
  });
});

describe('the map tool in an American town', () => {
  it('knows sand and marinas, English words, a number first in an address, wide streets, tall towers', () => {
    expect(classifyArea({ natural: 'beach' })).toBe('sand');
    expect(landmarkOf({ leisure: 'marina', name: 'Miami Beach Marina' })).toMatchObject({ t: 'marina', n: 'Miami Beach Marina' });
    expect(landmarkOf({ amenity: 'fuel' }, 'en')).toMatchObject({ n: 'Gas' });
    expect(landmarkOf({ amenity: 'fuel' })).toMatchObject({ n: 'Bensin' });
    expect(landmarkOf({ railway: 'station' }, 'en')).toBeNull(); // a nameless stop of the elevated railway
    expect(addressOf({ 'addr:street': 'Ocean Drive', 'addr:housenumber': '1020' }, true)).toBe('1020 Ocean Drive');
    expect(classifyRoad({ highway: 'primary', lanes: '6' }, { lanes: true }).width).toBeCloseTo(19.8, 5);
    expect(classifyRoad({ highway: 'primary', lanes: '6' }).width).toBe(10);
    expect(classifyBuilding({ building: 'yes', height: '240' }, 1, 900, 260).h).toBe(240);
    expect(classifyBuilding({ building: 'yes', height: '240' }, 1, 900).h).toBe(90);
  });
});

const file = join(import.meta.dirname, '..', 'public', 'towns', 'miami.json');
describe.runIf(existsSync(file))('Miami', () => {
  const town = JSON.parse(readFileSync(file, 'utf8'));
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const marinas = marinasOf(town, world, graph);

  it('has the sea round it, with its islands, sand on its beaches and level ground', () => {
    const sea = town.areas.filter((a) => a.sea);
    expect(sea).toHaveLength(1);
    expect(sea[0].i.length).toBeGreaterThan(10);
    expect(town.areas.filter((a) => a.k === 'sand').length).toBeGreaterThan(20);
    expect(town.terrain.flat).toBe(0);
    expect(world.hasSea).toBe(true);
    expect(town.spawn.road).toBe('Ocean Drive');
    // The start is on dry land; a kilometre east of it is the Atlantic.
    expect(world.waterAt(town.spawn.x, town.spawn.z)).toBeNull();
    expect(world.waterAt(town.spawn.x + 1000, town.spawn.z)).toBeCloseTo(world.seaLevel, 5);
    expect(world.inSea(town.spawn.x + 1000, town.spawn.z)).toBe(true);
    expect(world.openSea(town.spawn.x + 1000, town.spawn.z)).toBe(true);
    expect(world.openSea(town.spawn.x, town.spawn.z)).toBe(false);
  });

  it('no tree, parked car or lamp post stands in the sea', () => {
    let wet = 0;
    for (const t of [...world.trees, ...world.parked, ...world.props]) if (world.inSea(t.x, t.z)) wet++;
    expect(wet).toBe(0);
  });

  it('a car that tries to drive into the sea is held at the shore', () => {
    // From the beach by the first station, straight out to sea.
    const m = marinas.find((x) => x.beach) || marinas[0];
    let car = newCar({ x: m.shore.x + m.shore.nx * 12, z: m.shore.z + m.shore.nz * 12, heading: Math.atan2(-m.shore.nx, m.shore.nz) });
    for (let i = 0; i < 60 * 8; i++) car = stepCar(car, { steer: 0, cruise: 15 }, 1 / 60, world, CAR);
    expect(world.inSea(car.x, car.z)).toBe(false);
    // Put down far out, it is brought ashore.
    const out = world.collide(m.launch.x, m.launch.z, 1);
    expect(out.hit).toBe(true);
    expect(world.inSea(out.x, out.z)).toBe(false);
  });

  it('has boat stations on its shores: open water in front, a street for the ring, some on the beaches', () => {
    expect(marinas.length).toBeGreaterThanOrEqual(8);
    expect(marinas.length).toBeLessThanOrEqual(MARINA.cap);
    expect(marinas.some((m) => m.beach)).toBe(true);
    expect(new Set(marinas.map((m) => m.name)).size).toBe(marinas.length);
    for (const m of marinas) {
      expect(m.kind).toBe('boats');
      expect(m.services).toEqual(['boats']);
      expect(world.waterAt(m.launch.x, m.launch.z), m.name).not.toBeNull();
      expect(world.waterAt(m.x, m.z), m.name).toBeNull();
      expect(world.waterAt(m.sx, m.sz), m.name).toBeNull();
      expect(world.onRoad(m.sx, m.sz), m.name).toBe(true);
      expect(marinaNear(marinas, m.launch.x, m.launch.z)).toBe(m);
      for (const o of marinas) if (o !== m) expect(Math.hypot(o.shore.x - m.shore.x, o.shore.z - m.shore.z)).toBeGreaterThanOrEqual(MARINA.gap);
    }
    // One within a walk of the start on Ocean Drive.
    expect(Math.min(...marinas.map((m) => Math.hypot(m.sx - town.spawn.x, m.sz - town.spawn.z)))).toBeLessThan(400);
    expect(marinaNear(marinas, town.spawn.x, town.spawn.z)).toBeNull();
    expect(PLACE_KINDS.boats.icon).toBeTruthy();
    console.log(`  ${marinas.length} boat stations: ${marinas.map((m) => m.name).join(', ')}`);
  });

  it('a boat keeps to the water: it runs out, turns, and is stopped by the shore it is driven at', () => {
    const m = marinas.find((x) => x.beach) || marinas[0];
    const sea = { onRoad: () => true, collide: (x, z, r) => world.collideBoat(x, z, r) };
    for (const id of ['vattenskoter', 'kajak', 'racerbat']) {
      const P = physicsOf(CAR_BY_ID[id], {}, CAR);
      let car = newCar(m.launch);
      for (let i = 0; i < 60 * 6; i++) car = stepCar(car, { steer: 0, cruise: 40 }, 1 / 60, sea, P);
      const out = Math.hypot(car.x - m.launch.x, car.z - m.launch.z);
      expect(out, id).toBeGreaterThan(8);
      expect(car.speed, id).toBeLessThanOrEqual(P.maxSpeed + 1e-6);
      // Round, and back at the shore, for half a minute: never on the land.
      for (let i = 0; i < 60 * 30; i++) {
        car = stepCar(car, { steer: i < 60 * 5 ? 1 : 0, cruise: 40 }, 1 / 60, sea, P);
        expect(world.waterAt(car.x, car.z), `${id} at step ${i}`).not.toBeNull();
      }
    }
    // Put on the land near a shore, a boat is set back on the water.
    const back = world.collideBoat(m.shore.x + m.shore.nx * 6, m.shore.z + m.shore.nz * 6, 1);
    expect(back.hit).toBe(true);
    expect(world.waterAt(back.x, back.z)).not.toBeNull();
  });
});

describe("Miami's vehicles", () => {
  const exotics = CARS.filter((c) => c.detail && c.town === 'miami');
  it('are nine cars with their own faces, sold in Miami', () => {
    expect(exotics.map((c) => c.id).sort()).toEqual(['c8', 'chiron', 'countach', 'f8', 'g63', 'm720s', 'mustang', 'svj', 'testarossa']);
    for (const c of exotics) {
      expect(c.town, c.id).toBe('miami');
      expect(EXOTIC[c.detail], c.id).toBeTruthy();
      expect(typeof EXOTIC[c.detail].build).toBe('function');
    }
    // The Chiron is the fastest car a level opens.
    expect(Math.max(...CARS.filter((c) => !c.unlock).map((c) => c.stats.top))).toBe(CAR_BY_ID.chiron.stats.top);
  });
  it('each has its real size and lines that hold together', () => {
    for (const c of exotics) {
      const s = c.shape;
      const lines = sideLines(s);
      for (const line of [lines.top, lines.glass]) {
        for (let i = 1; i < line.length; i++) expect(line[i][0], `${c.id} line runs forward`).toBeGreaterThanOrEqual(line[i - 1][0]);
        for (const [, y] of line) {
          expect(y, c.id).toBeGreaterThan(s.sill);
          expect(y, c.id).toBeLessThanOrEqual(s.H + 0.03);
        }
      }
      for (const u of [0, 0.25, 0.5, 0.75, 1]) {
        expect(taper(u, s), c.id).toBeGreaterThan(0.5);
        expect(taper(u, s), c.id).toBeLessThanOrEqual(1.03);
      }
      expect(s.L).toBeGreaterThan(4);
      expect(s.W).toBeGreaterThan(1.9);
      // The bodies build, whole and low; so does the model with its face (no canvas here: the plate is plain).
      const { bodyGeom, glassGeom } = shellGeometries(s);
      expect(bodyGeom.attributes.position.count).toBeGreaterThan(200);
      expect(glassGeom.attributes.position.count).toBeGreaterThan(50);
      for (const v of bodyGeom.attributes.position.array) expect(Number.isFinite(v)).toBe(true);
      expect(lowCarGeometry(c).attributes.position.count).toBeGreaterThan(100);
      const m = createCarModel(c, defaultLook(c));
      let parts = 0;
      m.group.traverse((o) => {
        if (o.isMesh) parts++;
      });
      expect(parts, c.id).toBeGreaterThan(30);
      m.roll(10, 0.3, 1 / 60);
      m.setNight(1);
      m.setDirt(0.5);
      m.dispose();
    }
    // The open Mustang shows its driver; the Chiron is in two colours.
    const mustang = createCarModel(CAR_BY_ID.mustang, defaultLook(CAR_BY_ID.mustang));
    expect(mustang.driver).toBeTruthy();
    mustang.dispose();
    expect(CAR_BY_ID.chiron.paint2).toBeTruthy();
    expect(shellGeometries(CAR_BY_ID.chiron.shape).bodyGeom.groups.some((g) => g.materialIndex === 3)).toBe(true);
  });
  it('a smooth line passes through its points', () => {
    const pts = [[0, 1], [0.3, 2], [0.7, 1.5], [1, 0.5]];
    const line = smoothLine(pts, 30);
    expect(line[0]).toEqual([0, 1]);
    expect(line[line.length - 1][1]).toBeCloseTo(0.5, 6);
    expect(line.find(([u]) => Math.abs(u - 0.3) < 1e-9)[1]).toBeCloseTo(2, 6);
  });

  it('the fun ones: a quad, a buggy, a Slingshot, a Spyder, a trike, an open jeep and a beach bicycle', () => {
    expect(MIAMI_RIDES.map((r) => r.id).sort()).toEqual(['buggy', 'cruiser', 'jeep', 'quad', 'slingshot', 'spyder', 'trike']);
    for (const r of MIAMI_RIDES) {
      expect(r.town).toBe('miami');
      expect(CAR_CATS.map(([k]) => k)).toContain(catOf(r));
      const P = physicsOf(r, {}, CAR);
      if (r.id !== 'cruiser') expect(P.light, r.id).toBe(false); // on three or four wheels nobody falls off
      const m = createRideModel(r);
      m.roll(8, 0.5, 1 / 60);
      m.roll(8, -0.5, 1 / 60, {});
      let bad = 0;
      m.group.traverse((o) => {
        if (o.isMesh) for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) bad++;
      });
      expect(bad, r.id).toBe(0);
      expect(m.doll, r.id).toBeTruthy();
      m.dispose();
    }
    // A buggy and a quad are at home on the sand; a Slingshot is not.
    expect(physicsOf(CAR_BY_ID.buggy, {}, CAR).offRoadFactor).toBe(1);
    expect(physicsOf(CAR_BY_ID.quad, {}, CAR).offRoadFactor).toBe(1);
    expect(physicsOf(CAR_BY_ID.slingshot, {}, CAR).offRoadFactor).toBeLessThan(0.5);
  });

  it('the boats: nine of them, each with a rent and a price, a shelf, and a model that floats', () => {
    expect(BOATS).toHaveLength(9);
    for (const b of BOATS) {
      expect(b.water).toBe(true);
      expect(b.rent).toBeGreaterThan(0);
      expect(b.rent).toBeLessThan(b.price / 20);
      expect(BOAT_CATS.map(([k]) => k)).toContain(catOf(b));
      expect(engineOf(b)).toBeTruthy();
      const P = physicsOf(b, {}, CAR);
      expect(P.boat).toBe(true);
      expect(P.light).toBe(false);
      expect(P.offRoadFactor).toBe(1);
      const m = createRideModel(b);
      for (let i = 0; i < 30; i++) m.roll(P.maxSpeed, 0.6, 1 / 60, {});
      let bad = 0;
      m.group.traverse((o) => {
        if (o.isMesh) for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) bad++;
      });
      expect(bad, b.id).toBe(0);
      expect(Number.isFinite(m.lean), b.id).toBe(true);
      m.dispose();
    }
    for (const [k] of BOAT_CATS) expect(BOATS.filter((b) => catOf(b) === k).length, k).toBeGreaterThan(1);
    // A boat slides more than a car and reaches its speed; a kayak is slow, a racing boat fast.
    const speed = (id) => {
      const P = physicsOf(CAR_BY_ID[id], {}, CAR);
      let car = newCar();
      for (let i = 0; i < 60 * 30; i++) car = stepCar(car, { steer: 0, cruise: 99 }, 1 / 60, null, P);
      return car.speed * 3.6;
    };
    expect(speed('kajak')).toBeCloseTo(11, 0);
    expect(speed('racerbat')).toBeGreaterThan(150);
    expect(physicsOf(CAR_BY_ID.vattenskoter, {}, CAR).driftMax).toBeGreaterThan(CAR.driftMax);
    const g = hullGeometry({ L: 6, W: 2, H: 0.7 });
    expect(g.groups).toHaveLength(2);
    for (const v of g.attributes.position.array) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('a boat in the rules', () => {
  const rich = () => ({ ...newGame(), money: 2000000, level: 20 });
  it('is rented for a trip: the hire is paid, and nothing else changes', () => {
    const s = newGame();
    const r = act(s, { t: 'rentBoat', model: 'vattenskoter' });
    expect(r.events.some((e) => e.t === 'rented' && e.model === 'vattenskoter')).toBe(true);
    expect(r.state.money).toBe(s.money - CAR_BY_ID.vattenskoter.rent);
    expect(r.state.cars).toHaveLength(s.cars.length);
    expect(act({ ...s, money: 10 }, { t: 'rentBoat', model: 'yacht' }).events[0].t).toBe('refused');
    expect(act(s, { t: 'rentBoat', model: 'up' }).events[0].t).toBe('refused');
  });
  it('is bought, his, and never what he drives on the road', () => {
    const s = rich();
    const before = activeCar(s).uid;
    const r = act(s, { t: 'buyCar', model: 'motorbat' });
    expect(r.events.some((e) => e.t === 'boughtCar')).toBe(true);
    expect(r.state.cars.some((c) => c.model === 'motorbat')).toBe(true);
    expect(r.state.active).toBe(before);
    expect(landCars(r.state)).toHaveLength(landCars(s).length);
    const boat = r.state.cars.find((c) => c.model === 'motorbat');
    expect(act(r.state, { t: 'selectCar', uid: boat.uid }).events[0].t).toBe('refused');
    // His last car is not sold though a boat is left; the boat itself is.
    const one = { ...r.state, cars: r.state.cars.filter((c) => c.uid === before || c.uid === boat.uid) };
    expect(act(one, { t: 'sellCar', uid: before }).events[0].t).toBe('refused');
    const sold = act(one, { t: 'sellCar', uid: boat.uid });
    expect(sold.events.some((e) => e.t === 'sold')).toBe(true);
    expect(sold.state.active).toBe(before);
    // A boat needs no garage place.
    let full = s;
    for (const id of ['v240']) full = act(full, { t: 'buyCar', model: id }).state;
    expect(act(full, { t: 'buyCar', model: 'kajak' }).events.some((e) => e.t === 'boughtCar')).toBe(true);
  });
});

// The beaches and the life of the sea (Robin, 2026-11-30): "Make the beaches look nice, people tanning, chilling,
// bathing. Buggys etc should probably be moer convinent and easy on beaches than cars. Add some life in the water
// like dolphins and sharks".
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAR, newCar, stepCar } from '../src/sim/car.js';
import { CAR_BY_ID, physicsOf, defaultLook } from '../src/data/cars.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { marinasOf } from '../src/sim/marinas.js';
import { wildOf, WILD, BEACH } from '../src/sim/florida.js';
import { createAnimals, ANIMAL } from '../src/sim/animals.js';
import { animalShapes } from '../src/view/animals.js';
import { propKit } from '../src/view/town/props.js';
import { surfMesh } from '../src/view/town/ground.js';
import { getLook } from '../src/view/look.js';
import { newGame, apply, RIDE_RENT, RIDE_RENT_SECONDS } from '../src/rules/game.js';
import { rowsFor } from '../src/game/services.js';

const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const load = (id) => JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
const have = existsSync(join(DIR, 'miami.json')) && existsSync(join(DIR, 'sevenmile.json')) && existsSync(join(DIR, 'norrkoping.json'));
const act = (s, a) => apply(s, a, { now: 1000, day: 20000 });
const DT = 1 / 60;
const P = (id) => physicsOf(CAR_BY_ID[id], CAR_BY_ID[id].ride ? {} : defaultLook(CAR_BY_ID[id]), CAR);

/** A street north-south, a beach east of it from x 20 to 220, grass west of it. */
function shore() {
  return buildWorld({
    bounds: { minX: -400, maxX: 400, minZ: -1000, maxZ: 1000 },
    roads: [{ k: 'street', w: 6, d: 1, n: 'Ocean Drive', p: [0, -900, 0, 900] }],
    rails: [],
    buildings: [],
    areas: [{ k: 'sand', p: [20, -900, 220, -900, 220, 900, 20, 900] }],
    landmarks: [],
    spawn: { x: 0, z: 0, heading: 0 },
  });
}
/** The speed a vehicle reaches asked for all it has (the speed strip at its top), from (x, 800) north, in km/h. */
function topAt(id, x) {
  const world = shore();
  const p = P(id);
  let c = newCar({ x, z: 800, heading: 0 });
  let top = 0;
  for (let i = 0; i < 18 / DT; i++) {
    c = stepCar(c, { cruise: 90 }, DT, world, p);
    top = Math.max(top, c.speed);
  }
  return { kmh: top * 3.6, car: c };
}

describe('sand under the wheels', () => {
  it('the world knows where the sand is, and the car says when it is on it', () => {
    const world = shore();
    expect(world.sandAt(100, 0)).toBe(true);
    expect(world.sandAt(-100, 0)).toBe(false);
    expect(world.sandAt(0, 0)).toBe(false);
    expect(topAt('golf', 100).car.sand).toBe(true);
    expect(topAt('golf', -100).car.sand).toBe(false);
    expect(topAt('golf', 0).car.sand).toBe(false); // on the street
  });
  it('a road car wades: slower on sand than on grass, and never past thirty-odd', () => {
    for (const id of ['up', 'golf', 'v70', 'c8']) {
      const sand = topAt(id, 100).kmh;
      const grass = topAt(id, -100).kmh;
      expect(sand, id).toBeLessThan(grass * 0.75);
      expect(sand, id).toBeLessThan(36);
      expect(sand, id).toBeGreaterThan(12); // (it gets off the beach again)
    }
  });
  it('a buggy, a quad and a jeep go on sand as they do on grass, and far faster there than any road car', () => {
    const golf = topAt('golf', 100).kmh;
    for (const id of ['buggy', 'quad', 'jeep']) {
      const sand = topAt(id, 100).kmh;
      const grass = topAt(id, -100).kmh;
      expect(sand, id).toBeGreaterThan(grass * 0.95);
      expect(sand, id).toBeGreaterThan(golf * 2.5);
    }
    // What is built half for it lies between: a G 63 well ahead of a Golf, behind itself on grass.
    const g = topAt('g63', 100).kmh;
    expect(g).toBeGreaterThan(golf * 3);
    expect(g).toBeLessThan(topAt('g63', -100).kmh);
    // The beach bicycle is the beach's own.
    expect(P('cruiser').sandFactor).toBeCloseTo(P('cruiser').offRoadFactor, 5);
  });
  it('the sand holds a road car that lifts off harder than the grass does', () => {
    expect(P('golf').sandDrag).toBeGreaterThan(P('golf').offRoadDrag * 1.5);
    expect(P('buggy').sandDrag).toBeLessThan(P('buggy').offRoadDrag);
  });
});

describe('a beach buggy for hire', () => {
  it('is paid for, five minutes, and nothing else changes; what is not for hire is refused', () => {
    const s = newGame();
    const r = act(s, { t: 'rentRide', model: 'buggy' });
    expect(r.events.some((e) => e.t === 'rented' && e.model === 'buggy')).toBe(true);
    expect(r.state.money).toBe(s.money - RIDE_RENT.buggy);
    expect(r.state.cars).toHaveLength(s.cars.length);
    expect(RIDE_RENT_SECONDS).toBe(300);
    expect(act({ ...s, money: 10 }, { t: 'rentRide', model: 'buggy' }).events[0].t).toBe('refused');
    expect(act(s, { t: 'rentRide', model: 'c8' }).events[0].t).toBe('refused');
    expect(act(s, { t: 'rentRide', model: 'nothing' }).events[0].t).toBe('refused');
  });
  it('is offered at a boat station on a beach, and nowhere else', () => {
    const doors = new Set(['boats', 'buoys', 'buggy', 'safari']);
    const sea = { kind: 'boats', services: ['boats'] };
    expect(rowsFor({ ...sea, beach: true }, newGame(), doors, {}).map((r) => r.key)).toEqual(['boats', 'buggy', 'buoys']);
    expect(rowsFor(sea, newGame(), doors, {}).map((r) => r.key)).toEqual(['boats', 'buoys']);
    expect(rowsFor({ ...sea, beach: true, swamp: true }, newGame(), doors, {}).map((r) => r.key)).toEqual(['boats', 'safari']);
    const row = rowsFor({ ...sea, beach: true }, { ...newGame(), money: 20 }, doors, {}).find((r) => r.key === 'buggy');
    expect(row.price).toBe(RIDE_RENT.buggy);
    expect(row.disabled).toBe(true);
  });
});

describe.skipIf(!have)('a beach in Miami', () => {
  const town = load('miami');
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const marinas = marinasOf(town, world, graph);
  const wild = wildOf(town, world, graph, marinas);
  const of = (k) => wild.filter((w) => w.k === k);
  const wet = (x, z) => world.waterAt(x, z) !== null;

  it('has camps of sunbathers on its sand, of every kind, none in the water, on a street or on top of another', () => {
    const camps = of('camp');
    expect(camps.length).toBeGreaterThan(300);
    expect(camps.length).toBeLessThanOrEqual(WILD.camps);
    expect(new Set(camps.map((c) => c.v)).size).toBe(BEACH.kinds);
    // (A place is kept to a tenth of a metre: at the sand's very edge that can round it just out.)
    const sandy = (x, z) => [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([dx, dz]) => world.sandAt(x + dx, z + dz));
    for (const c of camps) {
      expect(sandy(c.x, c.z), `${c.x},${c.z}`).toBe(true);
      expect(wet(c.x, c.z)).toBe(false);
      expect(world.onRoad(c.x, c.z)).toBe(false);
    }
    const sorted = camps.slice().sort((a, b) => a.x - b.x);
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length && sorted[j].x - sorted[i].x < 5; j++) expect(Math.hypot(sorted[j].x - sorted[i].x, sorted[j].z - sorted[i].z)).toBeGreaterThan(5);
    }
  });
  it('leaves the sand by the water free to drive along: no camp within the lane of the surf', () => {
    const surf = of('surf');
    expect(surf.length).toBeGreaterThan(5);
    const edge = [];
    for (const s of surf) for (let i = 0; i < s.p.length; i += 4) edge.push([s.p[i], s.p[i + 1]]);
    expect(edge.length).toBeGreaterThan(500); // some kilometres of beach
    let near = Infinity;
    for (const c of of('camp')) for (const [x, z] of edge) near = Math.min(near, Math.hypot(c.x - x, c.z - z));
    expect(near).toBeGreaterThan(BEACH.lane - 0.5);
  });
  it('has lifeguards\' towers in three colours, well apart, and beach grass and palms where the sand ends', () => {
    const towers = of('tower');
    expect(towers.length).toBeGreaterThan(10);
    expect(new Set(towers.map((t) => t.c)).size).toBe(3);
    for (const t of towers) {
      expect(world.sandAt(t.x, t.z)).toBe(true);
      for (const o of towers) if (o !== t) expect(Math.hypot(o.x - t.x, o.z - t.z)).toBeGreaterThan(60);
    }
    expect(of('dune').length).toBeGreaterThan(500);
    expect(of('bpalm').length).toBeGreaterThan(50);
    for (const d of of('dune').concat(of('bpalm'))) expect(world.sandAt(d.x, d.z)).toBe(true);
  });
  it('has bathers in the sea off it, from the ankles to the neck, and none among the flamingos\' flocks', () => {
    const bathers = of('bather');
    expect(bathers.length).toBeGreaterThan(100);
    expect(bathers.length).toBeLessThanOrEqual(WILD.bathers);
    for (const b of bathers) {
      expect(world.inSea(b.x, b.z)).toBe(true);
      expect(b.deep).toBeGreaterThan(0);
      expect(b.deep).toBeLessThanOrEqual(1);
    }
    expect(bathers.some((b) => b.deep < 0.5)).toBe(true);
    expect(bathers.some((b) => b.deep === 1)).toBe(true);
  });
  it('has pods of dolphins and sharks out in the open sea, a pod off every beach\'s boat station', () => {
    const dolphins = of('dolphin');
    const pods = new Map();
    for (const d of dolphins) pods.set(d.pod, (pods.get(d.pod) || []).concat(d));
    expect(pods.size).toBe(WILD.pods);
    for (const [, list] of pods) {
      expect(list.length).toBeGreaterThanOrEqual(3);
      expect(list.length).toBeLessThanOrEqual(5);
      expect(world.openSea(list[0].x, list[0].z, 30)).toBe(true);
    }
    expect(of('shark')).toHaveLength(WILD.sharks);
    for (const s of of('shark')) expect(world.openSea(s.x, s.z, 30)).toBe(true);
    const firsts = [...pods.values()].map((l) => l[0]);
    const beach = marinas.filter((m) => m.beach);
    expect(beach.length).toBeGreaterThan(3);
    const served = beach.filter((m) => firsts.some((p) => Math.hypot(p.x - m.launch.x, p.z - m.launch.z) < 300));
    expect(served.length).toBeGreaterThan(beach.length / 2);
  });
  it('the surf is one mesh that faces up, with the wet sand, the foam and the waves in it', () => {
    const mesh = surfMesh(of('surf'), world.groundAt, getLook('miami'), world.inSea);
    const p = mesh.geometry.attributes.position;
    const band = mesh.geometry.attributes.aSlide;
    expect(mesh.geometry.attributes.color.itemSize).toBe(4);
    expect(p.count / 3).toBeGreaterThan(5000);
    expect(p.count / 3).toBeLessThan(30000);
    const bands = new Set();
    for (let i = 0; i < p.count; i += 3) {
      bands.add(band.getZ(i));
      const ux = p.getX(i + 1) - p.getX(i);
      const uz = p.getZ(i + 1) - p.getZ(i);
      const vx = p.getX(i + 2) - p.getX(i);
      const vz = p.getZ(i + 2) - p.getZ(i);
      expect(uz * vx - ux * vz).toBeGreaterThanOrEqual(0); // its normal's y
    }
    expect([...bands].sort()).toEqual([0, 1, 2, 2.5]);
    expect(surfMesh([], world.groundAt, getLook('miami'))).toBe(null);
  });
  it('a town that is not warm has none of it', () => {
    const cold = load('norrkoping');
    expect(wildOf(cold, buildWorld(cold), null, [])).toHaveLength(0);
  });
});

describe.skipIf(!have)('by the Seven Mile Bridge', () => {
  it('the dolphins and the sharks keep near the road, where they are seen from it', () => {
    const town = load('sevenmile');
    const world = buildWorld(town);
    const graph = buildRoadGraph(town.roads);
    // (Without its boat station: a station on a beach has a pod of its own, straight out from it.)
    const wild = wildOf(town, world, graph, []);
    const firsts = wild.filter((w) => w.k === 'dolphin' && w.ox === 0);
    expect(firsts.length).toBe(WILD.pods);
    const major = town.roads.filter((r) => r.k === 'major');
    const toSeg = (x, z, ax, az, bx, bz) => {
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
      return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
    };
    const toRoad = (x, z) => {
      let best = Infinity;
      for (const r of major) for (let i = 2; i < r.p.length; i += 2) best = Math.min(best, toSeg(x, z, r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]));
      return best;
    };
    for (const p of firsts) expect(p.roam).toBeLessThan(60);
    for (const p of firsts.concat(wild.filter((w) => w.k === 'shark'))) {
      expect(toRoad(p.x, p.z)).toBeLessThan(50);
      expect(toRoad(p.x, p.z)).toBeGreaterThan(10);
      expect(world.onRoad(p.x, p.z)).toBe(false);
    }
  });
});

describe('the beach\'s and the sea\'s own, alive', () => {
  // A sea everywhere east of x = 0, land west of it.
  const sea = {
    bounds: { minX: -2000, maxX: 2000, minZ: -2000, maxZ: 2000 },
    waterAt: (x) => (x > 0 ? 0 : null),
    inSea: (x) => x > 0,
    openSea: (x) => x > 20,
    onRoad: () => false,
    free: () => true,
  };
  const run = (animals, seconds, player) => {
    for (let i = 0; i < seconds * 30; i++) animals.step(1 / 30, typeof player === 'function' ? player(i / 30) : player);
  };
  const pod = (x, z) => [0, 1, 2, 3].map((i) => ({ k: 'dolphin', x, z, rot: 0, s: 1, pod: 0, ox: i ? (i % 2 ? 2 : -2) : 0, oz: i * 2 }));

  it('a bather bobs about its place, gets out of a fast boat\'s way, and is in a boat\'s way', () => {
    const animals = createAnimals([{ k: 'bather', x: 30, z: 0, rot: 0, s: 1, deep: 1, look: 0 }], sea, { seed: 3 });
    const b = animals.list[0];
    run(animals, 60, { x: 30, z: 200, speed: 0, heading: 0 });
    expect(Math.hypot(b.x - 30, b.z)).toBeLessThan(12);
    expect(sea.inSea(b.x)).toBe(true);
    // A boat coming up at it from the south, fast.
    const at = { x: b.x, z: b.z };
    run(animals, 2, (t) => ({ x: at.x, z: at.z + 14 - t * 5, speed: 5, heading: 0, afloat: true }));
    expect(b.state).toBe('dodge');
    expect(Math.abs(b.x - at.x)).toBeGreaterThan(1.5);
    const hit = animals.pushOut(b.x + 0.3, b.z, 1);
    expect(hit.hit).toBe(true);
    expect(Math.hypot(hit.x - b.x, hit.z - b.z)).toBeCloseTo(1.4, 5);
  });
  it('a camp and a tower on the sand are in a car\'s way', () => {
    const animals = createAnimals([], sea, { solids: [{ x: -50, z: 0, r: BEACH.campR }, { x: -500, z: 300, r: BEACH.towerR }] });
    expect(animals.pushOut(-50.5, 0, 1).hit).toBe(true);
    expect(animals.pushOut(-500, 302, 1).hit).toBe(true);
    expect(animals.pushOut(-60, 0, 1).hit).toBe(false);
  });
  it('the dolphins swim together in the open sea, come up to breathe, and leap now and then', () => {
    const animals = createAnimals(pod(400, 0), sea, { seed: 5 });
    const far = { x: 400, z: 250, speed: 0, heading: 0 };
    let up = 0;
    let high = 0;
    let n = 0;
    for (let i = 0; i < 240 * 30; i++) {
      animals.step(1 / 30, far);
      for (const a of animals.list) {
        n++;
        if (a.alt > -0.3) up++;
        high = Math.max(high, a.alt);
        expect(sea.openSea(a.x), `at ${a.x}`).toBe(true);
      }
    }
    expect(up / n).toBeGreaterThan(0.08);
    expect(up / n).toBeLessThan(0.6);
    expect(high).toBeGreaterThan(ANIMAL.leapHigh * 0.9);
    const [a, b] = animals.list;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(12);
    // They are in nobody's way.
    expect(animals.pushOut(a.x, a.z, 1).hit).toBe(false);
  });
  it('a boat going fast draws them: they run before its bow and leap the more; a car on the shore does not', () => {
    const boat = (t) => ({ x: 380, z: 60 - t * 12, speed: 12, heading: 0, afloat: true });
    const animals = createAnimals(pod(400, 0), sea, { seed: 5 });
    run(animals, 25, boat);
    const p = boat(25);
    const lead = animals.list[0];
    // Ahead of it (to the north: -z), within a few metres of its line.
    expect(p.z - lead.z).toBeGreaterThan(4);
    expect(p.z - lead.z).toBeLessThan(ANIMAL.podAhead + 6);
    expect(Math.abs(lead.x - p.x)).toBeLessThan(4);
    expect(lead.podOf.joy).toBeGreaterThan(0);
    let leaps = 0;
    for (let i = 0; i < 20 * 30; i++) {
      animals.step(1 / 30, boat(25 + i / 30));
      for (const a of animals.list) if (a.leap && a.alt > 1) leaps++;
    }
    expect(leaps).toBeGreaterThan(20);
    // The same speed in a car (on a bridge, on the shore): they keep to themselves.
    const calm = createAnimals(pod(400, 0), sea, { seed: 5 });
    run(calm, 25, (t) => ({ x: 380, z: 60 - t * 12, speed: 12, heading: 0 }));
    expect(Math.hypot(calm.list[0].x - 400, calm.list[0].z)).toBeLessThan(ANIMAL.podRoam + 20);
    expect(calm.list[0].podOf.joy).toBe(0);
  });
  it('a shark goes round its place with its fin out, dives from a boat that comes fast, and circles one that lies still', () => {
    const shark = () => createAnimals([{ k: 'shark', x: 500, z: 0, rot: 0, s: 1, round: 20 }], sea, { seed: 9 });
    let animals = shark();
    let s = animals.list[0];
    run(animals, 90, { x: 500, z: 200, speed: 0, heading: 0 });
    expect(s.state).toBe('patrol');
    expect(s.depth).toBe(0);
    expect(Math.hypot(s.x - 500, s.z)).toBeGreaterThan(10);
    expect(Math.hypot(s.x - 500, s.z)).toBeLessThan(32);
    // A boat straight at it, fast: down it goes.
    const from = { x: s.x, z: s.z };
    run(animals, 4, (t) => ({ x: from.x, z: from.z + 40 - t * 10, speed: 10, heading: 0, afloat: true }));
    expect(s.state).toBe('dive');
    expect(s.depth).toBeGreaterThan(0.5);
    // A boat lying still sixty metres off: it comes, and goes round it.
    animals = shark();
    s = animals.list[0];
    const still = { x: 560, z: 0, speed: 0, heading: 0, afloat: true };
    run(animals, 70, still);
    expect(s.state).toBe('circle');
    const d = Math.hypot(s.x - still.x, s.z - still.z);
    expect(d).toBeGreaterThan(ANIMAL.sharkRing - 4);
    expect(d).toBeLessThan(ANIMAL.sharkRing + 5);
    // A car standing as near on a pier is nothing to it.
    animals = shark();
    run(animals, 70, { x: 560, z: 0, speed: 0, heading: 0 });
    expect(animals.list[0].state).toBe('patrol');
  });
});

describe('the shapes of it', () => {
  it('a bather in three, its arm, a dolphin and a shark are whole', () => {
    const S = animalShapes();
    expect(S.bathers).toHaveLength(3);
    for (const g of [...S.bathers, S.arm, S.dolphin, S.shark]) {
      expect(g.attributes.position.count % 3).toBe(0);
      for (const name of ['position', 'normal', 'color']) for (const v of g.attributes[name].array) expect(Number.isFinite(v)).toBe(true);
    }
    // A dolphin's middle is at the water; a shark's fin stands well over its back.
    const top = (g) => Math.max(...Array.from({ length: g.attributes.position.count }, (_, i) => g.attributes.position.getY(i)));
    expect(top(S.dolphin)).toBeGreaterThan(0.5);
    expect(top(S.shark)).toBeGreaterThan(0.8);
    expect(S.dolphin.attributes.position.count / 3).toBeLessThan(200);
    expect(S.shark.attributes.position.count / 3).toBeLessThan(200);
  });
  it('the four camps and the three towers are light enough to stand by the hundred', () => {
    for (const lite of [false, true]) {
      const kit = propKit(getLook('miami'), lite);
      expect(kit.camps).toHaveLength(BEACH.kinds);
      expect(kit.towers).toHaveLength(3);
      for (const c of kit.camps) expect(c.geom.attributes.position.count / 3).toBeLessThan(330);
      for (const t of kit.towers) expect(t.geom.attributes.position.count / 3).toBeLessThan(260);
    }
  });
});

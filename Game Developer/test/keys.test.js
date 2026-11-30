// The Keys (Robin, 2026-11-30): "Jag vill att man ska kunna åka ner till The keys också". Key West as a town of
// its own, a road between it and Miami that he drives himself, an airport to fly home from.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { landmarkOf } from '../tools/osm.mjs';
import { TOWNS } from '../tools/towns.config.mjs';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, route } from '../src/sim/roads.js';
import { gatesOf, ROAD_WORDS } from '../src/sim/gates.js';
import { marinasOf } from '../src/sim/marinas.js';
import { placesOf, placeAt, SERVICES, ALWAYS } from '../src/sim/places.js';
import { modelsOf } from '../src/sim/parked.js';
import { CAR_BY_ID, marketOf } from '../src/data/cars.js';
import { PLACE_KINDS } from '../src/data/places.js';
import { PRICES } from '../src/data/economy.js';
import { newGame, apply } from '../src/rules/game.js';
import { rowsFor } from '../src/game/services.js';

const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const load = (id) => JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
const act = (s, a) => apply(s, a, { now: 1000, day: 20000 });
const have = existsSync(join(DIR, 'keywest.json')) && existsSync(join(DIR, 'miami.json'));

describe('the map tool', () => {
  it('knows an airport people fly from, and not the navy\'s', () => {
    expect(landmarkOf({ aeroway: 'aerodrome', name: 'Key West International Airport' }, 'en')).toMatchObject({ t: 'airport' });
    expect(landmarkOf({ aeroway: 'terminal', building: 'yes' }, 'en')).toMatchObject({ t: 'airport', n: 'Airport' });
    expect(landmarkOf({ aeroway: 'terminal' }, 'sv')).toMatchObject({ t: 'airport', n: 'Flygplats' });
    expect(landmarkOf({ aeroway: 'aerodrome', military: 'airfield', name: 'Naval Air Station' }, 'en')).toBeNull();
    expect(landmarkOf({ aeroway: 'aerodrome', landuse: 'military', name: 'Naval Air Station' }, 'en')).toBeNull();
  });
  it('the two towns name each other as the town a road leads to', () => {
    const cfg = Object.fromEntries(TOWNS.map((t) => [t.id, t]));
    // (Down the Keys by way of the Seven Mile Bridge, which lies between the two: test/bridge.test.js.)
    expect(cfg.miami.gates.map((g) => g.to)).toContain('sevenmile');
    expect(cfg.keywest.gates.map((g) => g.to)).toEqual(['sevenmile']);
    expect(cfg.sevenmile.gates.map((g) => g.to)).toEqual(['miami', 'keywest']);
    for (const t of TOWNS) for (const g of t.gates || []) expect(cfg[g.to], `${t.id} → ${g.to}`).toBeTruthy();
  });
});

describe.runIf(have)('Key West', () => {
  const town = load('keywest');
  const graph = buildRoadGraph(town.roads);
  const world = buildWorld(town);
  const places = placesOf(town, graph, (x, z) => !world.collide(x, z, 2).hit);

  it('is the island with the sea round it, starting on Duval Street', () => {
    expect(town.name).toBe('Key West');
    expect(town.country).toBe('USA');
    expect(world.hasSea).toBe(true);
    expect(town.terrain.flat).toBe(0);
    expect(town.spawn.road).toBe('Duval Street');
    expect(world.waterAt(town.spawn.x, town.spawn.z)).toBeNull();
    // South of the island is open sea.
    expect(world.inSea(town.spawn.x, 4000)).toBe(true);
    expect(town.buildings.length).toBeGreaterThan(8000);
  });

  it('has boat stations on its shores, as any town by the sea', () => {
    const marinas = marinasOf(town, world, graph);
    expect(marinas.length).toBeGreaterThanOrEqual(8);
    for (const m of marinas) {
      expect(world.waterAt(m.launch.x, m.launch.z), m.name).not.toBeNull();
      expect(world.waterAt(m.sx, m.sz), m.name).toBeNull();
    }
  });

  it('has an airport with a ring, where the flights leave and a taxi fare waits', () => {
    const air = places.filter((p) => p.kind === 'airport');
    expect(air).toHaveLength(1);
    expect(SERVICES.airport).toEqual(['train', 'taxi']);
    expect(ALWAYS.has('airport')).toBe(true);
    expect(PLACE_KINDS.airport.icon).toBe('✈️');
    expect(world.collide(air[0].sx, air[0].sz, 1.5).hit).toBe(false);
    // The rows there: a flight to every other town, none by train. At the bus station: no flights (the airport has them).
    const towns = [{ id: 'norrkoping', name: 'Norrköping', far: true }, { id: 'miami', name: 'Miami', far: true }];
    const s = { ...newGame(), money: 5000 };
    const rows = rowsFor(air[0], s, new Set(), { towns, airport: true });
    expect(rows.map((r) => r.label)).toEqual(['Flyget till Norrköping', 'Flyget till Miami']);
    expect(rows.every((r) => r.price === PRICES.train * 5)).toBe(true);
    const station = places.find((p) => p.kind === 'station');
    expect(rowsFor(station, s, new Set(), { towns, airport: true })).toEqual([]);
    // In a town with no airport the station has them all, as before.
    expect(rowsFor(station, s, new Set(), { towns: [{ id: 'knivsta', name: 'Knivsta', far: false }, ...towns], airport: false }).map((r) => r.label)).toEqual(['Tåget till Knivsta', 'Flyget till Norrköping', 'Flyget till Miami']);
  });

  it('sells what Miami sells, and has its own cars on its streets', () => {
    expect(marketOf('keywest')).toBe('miami');
    expect(marketOf('miami')).toBe('miami');
    expect(marketOf('norrkoping')).toBe('norrkoping');
    const models = modelsOf('keywest');
    expect(models).not.toBe(modelsOf('norrkoping'));
    for (const [id, w] of models) {
      expect(CAR_BY_ID[id], id).toBeTruthy();
      expect(CAR_BY_ID[id].ride, id).toBeFalsy();
      expect(w).toBeGreaterThan(0);
    }
  });
});

describe.runIf(have)('the road between Miami and the Keys', () => {
  const towns = { miami: load('miami'), keywest: load('keywest') };
  const names = { miami: 'Miami', keywest: 'Key West' };
  const graphs = { miami: buildRoadGraph(towns.miami.roads), keywest: buildRoadGraph(towns.keywest.roads) };
  const worlds = { miami: buildWorld(towns.miami), keywest: buildWorld(towns.keywest) };
  // (Miami has a second road, to the Everglades: test/everglades.test.js.)
  const gates = { miami: gatesOf(towns.miami, graphs.miami, names).filter((g) => g.to === 'sevenmile'), keywest: gatesOf(towns.keywest, graphs.keywest, names) };

  it('each town has one gate to the other: a ring on a big named road, inside the map, clear of the houses', () => {
    for (const [id, other] of [['miami', 'sevenmile'], ['keywest', 'sevenmile']]) {
      expect(gates[id]).toHaveLength(1);
      const g = gates[id][0];
      const b = towns[id].bounds;
      expect(g).toMatchObject({ id: `road:${id}:${other}`, kind: 'road', to: other, services: ['road'], always: true });
      expect(g.name).toBe(ROAD_WORDS[`${id}>${other}`].name);
      expect(g.road.k).toBe('major');
      expect(g.road.n).toBeTruthy();
      for (const [x, z] of [[g.sx, g.sz], [g.arrive.x, g.arrive.z]]) {
        expect(x > b.minX + 60 && x < b.maxX - 60 && z > b.minZ + 60 && z < b.maxZ - 60, `${id} inside`).toBe(true);
        expect(worlds[id].collide(x, z, 1.5).hit, `${id} free`).toBe(false);
        expect(worlds[id].waterAt(x, z), `${id} dry`).toBeNull();
      }
      // He comes in outside the ring (it would open at once), heading into the town.
      expect(placeAt(gates[id], g.arrive.x, g.arrive.z, 6)).toBeNull();
      const toMiddle = -(g.arrive.x * Math.sin(g.arrive.heading) - g.arrive.z * Math.cos(g.arrive.heading));
      expect(toMiddle, `${id} heads in`).toBeGreaterThan(0);
      // The ring is where the road leaves the town: further out than where he comes in, heading out.
      const out = g.sx * Math.sin(g.heading) - g.sz * Math.cos(g.heading);
      expect(out, `${id} heads out`).toBeGreaterThan(0);
    }
  });

  it('the names on the panel say where the road goes', () => {
    const s = newGame();
    const [row] = rowsFor(gates.miami[0], s, new Set(), {});
    expect(row).toMatchObject({ key: 'road:sevenmile', label: 'Kör ner till The Keys', go: true });
    expect(row.price).toBeUndefined();
    expect(rowsFor(gates.keywest[0], s, new Set(), {})[0]).toMatchObject({ key: 'road:sevenmile', label: 'Kör upp längs The Keys' });
    expect(PLACE_KINDS.road.icon).toBe('🛣️');
    // A road with no words of its own is named after the town it goes to.
    const plain = gatesOf({ id: 'a', gates: [{ ...towns.miami.gates[0], to: 'keywest' }] }, graphs.miami, names);
    expect(plain[0]).toMatchObject({ name: 'Vägen till Key West', label: 'Kör till Key West' });
  });

  it('from where he comes in in Key West the way to Duval Street is over the bridge, and it is a drive', () => {
    const g = gates.keywest[0];
    const r = route(graphs.keywest, g.arrive, towns.keywest.spawn);
    expect(r).toBeTruthy();
    expect(r.wrongWay).toBe(false);
    expect(r.length).toBeGreaterThan(8000);
    const bridge = r.roads.filter((road) => road && road.b && road.n === 'Overseas Highway');
    expect(bridge.length).toBeGreaterThan(0);
    // The bridge is over the sea, and stands high enough for a boat to pass under.
    const p = bridge[0].p;
    const mx = (p[0] + p[p.length - 2]) / 2;
    const mz = (p[1] + p[p.length - 1]) / 2;
    expect(worlds.keywest.inSea(mx, mz)).toBe(true);
    const d = bridge[0].deck;
    expect((d.h0 + d.h1) / 2 + d.R).toBeGreaterThan(3.5);
  });

  it('and from where he comes in in Miami there is a way to Ocean Drive', () => {
    const r = route(graphs.miami, gates.miami[0].arrive, towns.miami.spawn);
    expect(r).toBeTruthy();
    expect(r.length).toBeGreaterThan(4000);
  });

  it('by road is free: he drives himself; the train and the flight cost as before', () => {
    const s0 = { ...newGame(), town: 'miami', money: 50 };
    const r = act(s0, { t: 'travel', town: 'keywest', road: true });
    expect(r.events.some((e) => e.t === 'refused')).toBe(false);
    expect(r.state.town).toBe('keywest');
    expect(r.state.money).toBe(50);
    expect(act(s0, { t: 'travel', town: 'keywest', far: true }).events.some((e) => e.t === 'refused')).toBe(true);
    const rich = { ...s0, money: 5000 };
    expect(act(rich, { t: 'travel', town: 'keywest', far: true }).state.money).toBe(5000 - PRICES.train * 5);
    expect(act(rich, { t: 'travel', town: 'keywest' }).state.money).toBe(5000 - PRICES.train);
  });
});

// The whole of Norrköping (Robin, 2026-11-20: "we need to expand the map. You should be able to drive all the way
// to Haga, Hageby, Ingelsta, stadiumlagret, eneby") and the flat he starts in ("a small home (apartment) on
// lindövägen. Its a rental ... Your parking spot is some public one closeby on the street").
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, route } from '../src/sim/roads.js';
import { homesOf } from '../src/sim/jobs.js';
import { housesFor, starterHome, START_STREET } from '../src/sim/houses.js';
import { createTraffic } from '../src/sim/traffic.js';
import { createPeople } from '../src/sim/people.js';
import { createTownChunks, CHUNK } from '../src/view/town/chunks.js';
import { QUALITY } from '../src/view/quality.js';

const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);

describe('the whole town', () => {
  it('is a 7.2 km square round the old centre, with ten thousand houses and one road network', () => {
    expect(town.radius).toBe(3600);
    expect(town.center).toEqual([58.5912, 16.192]);
    expect(town.buildings.length).toBeGreaterThan(8000);
    expect(graph.edges.filter((e) => e.main).length / graph.edges.length).toBeGreaterThan(0.97);
    expect(town.terrain.min).toBeGreaterThanOrEqual(-2);
  });

  it('has a way by road from the start to its far corners, found in a blink', () => {
    const corners = [(n) => n.z > 2600, (n) => n.z < -2600, (n) => n.x < -2600, (n) => n.x > 2600];
    for (const pred of corners) {
      const n = graph.nodes.filter((x) => pred(x) && x.out.some((o) => graph.edges[o.e].main))[0];
      const t0 = performance.now();
      const r = route(graph, town.spawn, { x: n.x, z: n.z });
      expect(r, `to ${Math.round(n.x)}, ${Math.round(n.z)}`).toBeTruthy();
      expect(r.length).toBeGreaterThan(2500);
      expect(performance.now() - t0).toBeLessThan(250);
    }
  });

  it('has traffic and people near the player wherever he is, also far out', () => {
    const out = graph.nodes.filter((n) => n.z > 2400 && n.out.length >= 3)[0];
    const me = { x: out.x, z: out.z, heading: 0, speed: 0 };
    const traffic = createTraffic(graph, { seed: 7, count: 20 });
    for (let i = 0; i < 60; i++) traffic.step(1 / 30, me, []);
    expect(traffic.cars.length).toBe(20);
    for (const c of traffic.cars) expect(Math.hypot(c.x - me.x, c.z - me.z)).toBeLessThan(500);
    const people = createPeople(graph, town.spots, { seed: 3, count: 30 });
    expect(people.step(1 / 30, me).length).toBeGreaterThan(20);
  });
});

describe('the picture of the town, a square at a time', () => {
  it('builds only what is near the start, and stays inside the budget of a small town', () => {
    const chunks = createTownChunks(town, { quality: QUALITY.high, heightAt: world.groundAt, trees: world.trees, parked: world.parked });
    chunks.ensure(town.spawn.x, town.spawn.z, QUALITY.high.drawDistance);
    const n = chunks.chunks.size;
    expect(n).toBeGreaterThanOrEqual(9);
    expect(n).toBeLessThanOrEqual(25);
    expect(chunks.stats.triangles).toBeLessThan(1700000);
    for (const c of chunks.chunks.values()) expect(Math.hypot(c.cx - town.spawn.x, c.cz - town.spawn.z)).toBeLessThan(QUALITY.high.drawDistance + CHUNK * 1.5);
    // Every tile kept is inside its own chunk: nothing is drawn twice.
    const seen = new Set();
    for (const c of chunks.chunks.values()) {
      for (const t of c.tiles) {
        expect(Math.abs(t.cx - c.cx)).toBeLessThanOrEqual(CHUNK / 2);
        expect(Math.abs(t.cz - c.cz)).toBeLessThanOrEqual(CHUNK / 2);
        const key = `${t.cx},${t.cz}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    }
    // The parked cars drawn are the world's own, each once.
    expect(chunks.stats.parked).toBe(world.parked.filter((p) => [...chunks.chunks.values()].some((c) => Math.abs(p.x - c.cx) <= CHUNK / 2 && Math.abs(p.z - c.cz) <= CHUNK / 2 && p.x - c.cx < CHUNK / 2 && p.z - c.cz < CHUNK / 2)).length);
    chunks.dispose();
  });

  it('builds a chunk a picture as he drives, and frees what is far behind', () => {
    const chunks = createTownChunks(town, { quality: QUALITY.low, heightAt: world.groundAt, trees: world.trees, parked: world.parked });
    const d = QUALITY.low.drawDistance;
    chunks.ensure(0, 0, d);
    const first = new Set(chunks.chunks.keys());
    // One picture two kilometres south: one chunk more, and the old ones gone.
    chunks.update(0, 2000, d);
    expect([...chunks.chunks.keys()].filter((k) => !first.has(k)).length).toBe(1);
    expect([...chunks.chunks.keys()].filter((k) => first.has(k)).length).toBe(0);
    // A few pictures later everything round him is there.
    for (let i = 0; i < 40; i++) chunks.update(0, 2000, d);
    const there = chunks.chunks.size;
    chunks.update(0, 2000, d);
    expect(chunks.chunks.size).toBe(there);
    expect(there).toBeGreaterThanOrEqual(4);
    chunks.dispose();
    expect(chunks.chunks.size).toBe(0);
  });
});

describe('the flat he starts in', () => {
  const homes = homesOf(town, graph, (x, z) => !world.collide(x, z, 2).hit, 5000);
  const flat = starterHome(town, homes);

  it('is a block of flats on Lindövägen, his from the start, with a spot on the street beside it', () => {
    expect(START_STREET.norrkoping).toBe('Lindövägen');
    expect(flat.name.startsWith('Lindövägen ')).toBe(true);
    expect(town.buildings[flat.b].h).toBeGreaterThanOrEqual(9);
    expect(flat).toMatchObject({ kind: 'myhouse', rented: true, home: true, services: ['sleep', 'cars', 'homeGarage', 'blocket', 'rent'] });
    expect(world.onRoad(flat.sx, flat.sz)).toBe(true);
    expect(world.collide(flat.sx, flat.sz, 1.2).hit).toBe(false);
    expect(Math.hypot(flat.sx - flat.x, flat.sz - flat.z)).toBeLessThan(60);
    expect(starterHome(town, homes)).toEqual(flat);
  });

  it('is not for sale, and a town with no start street has none', () => {
    expect(housesFor(town, homes, 40).some((h) => h.name === flat.name)).toBe(false);
    expect(starterHome({ ...town, id: 'elsewhere' }, homes)).toBe(null);
  });
});

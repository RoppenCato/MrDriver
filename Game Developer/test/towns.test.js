import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildWorld } from '../src/sim/world.js';
import { TOWNS } from '../tools/towns.config.mjs';

// Every town the game lists must be there, whole, and playable: a spawn on a road inside the bounds.
const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const indexFile = join(DIR, 'index.json');

describe('the towns', () => {
  it('has an index with at least one town', () => {
    expect(existsSync(indexFile), 'public/towns/index.json is missing: run npm run towns').toBe(true);
    const index = JSON.parse(readFileSync(indexFile, 'utf8'));
    expect(index.v).toBe(1);
    expect(index.towns.length).toBeGreaterThan(0);
    for (const t of index.towns) expect(TOWNS.map((c) => c.id)).toContain(t.id);
  });

  const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : { towns: [] };
  for (const entry of index.towns) {
    it(`${entry.name} is whole and playable`, () => {
      const file = join(DIR, `${entry.id}.json`);
      const town = JSON.parse(readFileSync(file, 'utf8'));
      const kb = Math.round(statSync(file).size / 1024);
      expect(town.v).toBe(1);
      expect(town.roads.length).toBeGreaterThan(50);
      expect(town.buildings.length).toBeGreaterThan(50);
      const b = town.bounds;
      expect(town.spawn.x).toBeGreaterThan(b.minX);
      expect(town.spawn.x).toBeLessThan(b.maxX);
      expect(town.spawn.z).toBeGreaterThan(b.minZ);
      expect(town.spawn.z).toBeLessThan(b.maxZ);
      let numbers = 0;
      for (const list of [town.roads, town.buildings, town.areas, town.rails]) {
        for (const item of list) {
          expect(item.p.length % 2).toBe(0);
          for (const v of item.p) expect(Number.isFinite(v)).toBe(true);
          numbers += item.p.length;
        }
      }
      for (const bd of town.buildings) {
        expect(bd.h).toBeGreaterThanOrEqual(2.5);
        expect(bd.h).toBeLessThanOrEqual(90);
        expect(bd.c).toBeGreaterThanOrEqual(0);
        expect(bd.c).toBeLessThanOrEqual(7);
      }
      const world = buildWorld(town);
      expect(world.onRoad(town.spawn.x, town.spawn.z), 'the spawn is on a road').toBe(true);
      const r = world.collide(town.spawn.x, town.spawn.z, 1.25);
      expect(r.hit, 'the spawn is clear of walls').toBe(false);
      console.log(`  ${town.name}: ${town.stats.roads} roads (${town.stats.drivable} drivable), ${town.stats.buildings} buildings, ${town.stats.areas} areas, ${town.stats.rails} rails, ${numbers} coordinates, ${kb} kB, fetched ${town.fetched}; spawn on ${town.spawn.road}`);
      expect(kb).toBeLessThan(2500);
    });
  }
});

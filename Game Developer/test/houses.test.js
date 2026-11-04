import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoadGraph } from '../src/sim/roads.js';
import { buildWorld } from '../src/sim/world.js';
import { homesOf } from '../src/sim/jobs.js';
import { housesFor, FEATURED_STREETS } from '../src/sim/houses.js';
import { housePrice, houseIncome } from '../src/data/economy.js';

// Step 11 of the plan: the houses for sale.
describe('houses for sale', () => {
  for (const id of ['norrkoping', 'knivsta']) {
    it(`${id}: a dozen homes with an address, spread out, priced, the same every time`, () => {
      const town = JSON.parse(readFileSync(new URL(`../public/towns/${id}.json`, import.meta.url), 'utf8'));
      const world = buildWorld(town);
      const graph = buildRoadGraph(town.roads);
      const homes = homesOf(town, graph, (x, z) => !world.collide(x, z, 2).hit);
      const houses = housesFor(town, homes);
      console.log(`  ${id}: ${houses.length} houses, ${houses.map((h) => `${h.name} ${h.area} m² ${h.floors} vån ${Math.round(h.price / 1000)}k`).slice(0, 6).join('; ')} …`);
      expect(houses.length).toBeGreaterThanOrEqual(8);
      for (const h of houses) {
        expect(h.price).toBeGreaterThanOrEqual(40000);
        expect(h.price).toBeLessThanOrEqual(1000000);
        expect(h.name).toMatch(/\d/);
      }
      for (let i = 0; i < houses.length; i++) for (let j = 0; j < i; j++) {
        if (j === 0 && (FEATURED_STREETS[id] || []).length) continue; // the featured house may stand near another
        expect(Math.hypot(houses[i].x - houses[j].x, houses[i].z - houses[j].z)).toBeGreaterThanOrEqual(140);
      }
      expect(housesFor(town, homes)).toEqual(houses);
      if (id === 'norrkoping') {
        expect(houses[0].name.startsWith('Östra Promenaden ')).toBe(true);
        expect(houses.some((h) => h.name === 'Östra Promenaden 37')).toBe(false);
      }
    });
  }

  it('prices a small house as a goal of hours, a big central one of many, and pays rent', () => {
    expect(housePrice(90, 900)).toBe(65000);
    expect(housePrice(300, 100, 3)).toBeGreaterThan(500000);
    expect(houseIncome(100000)).toBe(400);
  });
});

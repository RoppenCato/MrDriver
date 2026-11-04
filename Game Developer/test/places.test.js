import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoadGraph } from '../src/sim/roads.js';
import { placesOf, placeAt, ALWAYS } from '../src/sim/places.js';
import { buildWorld } from '../src/sim/world.js';

// Step 7 of the plan: the places with a purpose and their drive-in spots.
const load = (id) => JSON.parse(readFileSync(new URL(`../public/towns/${id}.json`, import.meta.url), 'utf8'));

describe('the places of the real towns', () => {
  for (const id of ['norrkoping', 'knivsta']) {
    it(`${id}: every kind the game needs, each spot on a drivable road, never two on one spot`, () => {
      const town = load(id);
      const world = buildWorld(town);
      const free = (x, z) => !world.collide(x, z, 2).hit;
      const places = placesOf(town, buildRoadGraph(town.roads), free);
      const kinds = {};
      for (const p of places) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
      const made = places.filter((p) => p.madeUp).map((p) => `${p.name} (${p.kind})`);
      console.log(`  ${id}: ${places.length} places ${JSON.stringify(kinds)}; made up: ${made.join(', ') || 'none'}`);
      for (const k of ['fuel', 'carwash', 'garage', 'dealer', 'estate', 'station']) expect(kinds[k], k).toBeGreaterThan(0);
      for (const p of places) {
        expect(world.onRoad(p.sx, p.sz), `${p.name} ${p.kind}`).toBe(true);
        if (p.always) expect(free(p.sx, p.sz), `${p.name} ${p.kind} has room for a car`).toBe(true);
        expect(Math.hypot(p.sx - p.x, p.sz - p.z)).toBeLessThan(120);
      }
      const always = places.filter((p) => p.always);
      for (let i = 0; i < always.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(always[i].sx - always[j].sx, always[i].sz - always[j].sz)).toBeGreaterThan(6);
      // The same town gives the same places.
      expect(placesOf(town, buildRoadGraph(town.roads), free)).toEqual(places);
    });
  }
});

describe('stopping at a place', () => {
  it('finds the place whose spot the car is in, the always-out kinds or the ones a job asked for', () => {
    const places = [
      { id: 'fuel:0', kind: 'fuel', sx: 0, sz: 0, always: ALWAYS.has('fuel') },
      { id: 'food:1', kind: 'food', sx: 20, sz: 0, always: ALWAYS.has('food') },
    ];
    expect(placeAt(places, 1, 2)).toBe(places[0]);
    expect(placeAt(places, 10, 0)).toBeNull();
    expect(placeAt(places, 21, 0)).toBeNull();
    expect(placeAt(places, 21, 0, 4, new Set(['food:1']))).toBe(places[1]);
  });
});

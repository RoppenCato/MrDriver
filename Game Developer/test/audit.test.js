import { describe, expect, it } from 'vitest';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, route } from '../src/sim/roads.js';
import { placesOf } from '../src/sim/places.js';
import { homesOf } from '../src/sim/jobs.js';
import { housesFor } from '../src/sim/houses.js';
import { loadTown, runBot } from '../tools/bot.mjs';

// Step 16 of the plan: the town audit, and the bot.
for (const id of ['norrkoping', 'knivsta']) {
  describe(`${id}: the audit`, () => {
    const town = loadTown(id);
    const world = buildWorld(town);
    const graph = buildRoadGraph(town.roads);
    const free = (x, z) => !world.collide(x, z, 2).hit;
    const places = placesOf(town, graph, free);
    const houses = housesFor(town, homesOf(town, graph, free));
    const station = places.find((p) => p.kind === 'station');

    it('has one main road network that holds nearly all the drivable streets', () => {
      const main = graph.edges.filter((e) => e.main).reduce((t, e) => t + e.len, 0);
      const all = graph.edges.reduce((t, e) => t + e.len, 0);
      console.log(`  ${id}: the main network is ${((main / all) * 100).toFixed(1)}% of ${Math.round(all / 1000)} km of road`);
      expect(main / all).toBeGreaterThan(0.85);
    });

    it('starts the car on a road, with room', () => {
      expect(world.onRoad(town.spawn.x, town.spawn.z)).toBe(true);
      expect(free(town.spawn.x, town.spawn.z)).toBe(true);
    });

    it('reaches every place and every house by road from the start and from the station, and every ring has room', () => {
      const targets = [...places.filter((p) => p.always), ...houses];
      const bad = [];
      for (const p of targets) {
        if (!free(p.sx, p.sz)) bad.push(`${p.name || p.kind}: no room`);
        for (const [from, name] of [[town.spawn, 'the start'], [{ x: station.sx, z: station.sz }, 'the station']]) {
          if (!route(graph, from, { x: p.sx, z: p.sz })) bad.push(`${p.name || p.kind}: no way from ${name}`);
        }
      }
      console.log(`  ${id}: ${targets.length} places and houses checked${bad.length ? ': ' + bad.join('; ') : ', all reachable'}`);
      expect(bad).toEqual([]);
    });
  });
}

describe('the bot', () => {
  it('takes jobs in both towns and gets paid, and nothing it was sent to is unreachable', () => {
    for (const id of ['norrkoping', 'knivsta']) {
      const r = runBot(loadTown(id), { seed: 4, jobs: 3 });
      console.log(`  ${id}: ${r.done}/3 jobs, ${r.earned} kr in ${Math.round(r.seconds / 60)} min of play (${r.perHour} kr/h), ${r.stuck.length} stuck moments`);
      expect(r.done).toBeGreaterThanOrEqual(2);
      expect(r.unreachable).toEqual([]);
      expect(r.earned).toBeGreaterThan(0);
    }
  });
});

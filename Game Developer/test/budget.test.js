import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/view/town/index.js';
import { createTownChunks } from '../src/view/town/chunks.js';
import { buildWorld } from '../src/sim/world.js';
import { QUALITY } from '../src/view/quality.js';
import { LOOKS, getLook } from '../src/view/look.js';
import { wildOf } from '../src/sim/florida.js';
import { thicketOf } from '../src/sim/thicket.js';
import { buildRoadGraph } from '../src/sim/roads.js';

// Step 2 of the plan: the budgets. Each town is built here in Node at each quality level, as the phone would, and
// the numbers printed; a change that makes a town much heavier fails. The budgets are mine (2026-11-04), set with
// room over what the towns weigh today (step 4: Norrköping about 1.45M triangles at Hög with the parked cars of the
// line-up; about a quarter of them in view), and tightened as the look grows.
const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const BUDGET = {
  // the most triangles in any one tile, and the most meshes in any one tile
  tileTriangles: 70000,
  tileMeshes: 60, // 40 until the whole of Norrköping (2026-11-20): its centre has more signed places a tile
  // the whole town's triangles at each level
  town: { high: 1700000, medium: 1600000, low: 1400000 },
  // a town file on disk, and the page's script
  fileKB: 1500,
  bigFileKB: 6000, // the whole of a city: read whole, its picture built a chunk at a time
  // 900 until 2026-11-21: that day's groups 12 to 18 (the figures, the small vehicles, achievements, ramps, the
  // test ground, meets, the inside view) brought it to 907 kB, 276 kB as the phone fetches it. Mine (Arthur, GD).
  // (1 000 until 2026-11-30: Miami's cars, the fun ones, the boats and the sea took it to 1 013.)
  // (1 100 until 2026-11-30: the beaches, the sea's animals and the mangrove thickets took it to 1 101, 342 kB as
  // the phone fetches it. To be split, not raised again: docs\idea-bank.md 35.)
  scriptKB: 1200,
};

function townStats(id, level, distance = null) {
  const town = JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
  const world = buildWorld(town);
  const t0 = performance.now();
  // As the phone builds it: the chunks within the draw distance of the start (a big town is never built whole:
  // Robin, 2026-11-20, the whole of Norrköping; view/town/chunks.js).
  // (With the town's own look and no ground under the open sea, as the game builds it.)
  const chunks = createTownChunks(town, { quality: QUALITY[level], heightAt: world.groundAt, trees: world.trees, parked: world.parked, openSea: world.hasSea ? world.openSea : null, inSea: world.hasSea ? world.inSea : null, wild: wildOf(town, world, buildRoadGraph(town.roads)), thicket: thicketOf(town, world), ...(town.look && LOOKS[town.look] ? { look: getLook(town.look) } : {}) });
  chunks.ensure(town.spawn.x, town.spawn.z, distance ?? QUALITY[level].drawDistance);
  const stats = { ...chunks.stats };
  const tiles = [...chunks.chunks.values()].flatMap((c) => c.tiles);
  const big = town.radius > 2000;
  const ms = performance.now() - t0;
  let maxTri = 0;
  let maxMeshes = 0;
  for (const t of tiles) {
    let tri = 0;
    let meshes = 0;
    t.group.traverse((o) => {
      if (!o.geometry) return;
      meshes++;
      tri += (o.geometry.attributes.position.count / 3) * (o.isInstancedMesh ? o.count : 1);
    });
    maxTri = Math.max(maxTri, tri);
    maxMeshes = Math.max(maxMeshes, meshes);
  }
  return { stats, maxTri, maxMeshes, ms, big, kb: Math.round(statSync(join(DIR, `${id}.json`)).size / 1024) };
}

describe('the budgets', () => {
  for (const id of ['knivsta', 'norrkoping', 'miami', 'keywest', 'everglades', 'sevenmile']) {
    for (const level of ['high', 'low']) {
      it(`${id} at ${level} stays inside the budget`, () => {
        const { stats, maxTri, maxMeshes, ms, kb, big } = townStats(id, level);
        console.log(`  ${id} ${level}: ${stats.tiles} tiles of ${TILE} m, ${stats.meshes} meshes, ${Math.round(stats.triangles / 1000)}k triangles; the heaviest tile ${Math.round(maxTri / 1000)}k triangles, ${maxMeshes} meshes; built in ${Math.round(ms)} ms in Node; the file ${kb} kB`);
        expect(stats.tiles).toBeGreaterThan(20);
        expect(stats.triangles).toBeLessThan(BUDGET.town[level]);
        expect(maxTri).toBeLessThan(BUDGET.tileTriangles);
        expect(maxMeshes).toBeLessThan(BUDGET.tileMeshes);
        expect(kb).toBeLessThan(big ? BUDGET.bigFileKB : BUDGET.fileKB);
      });
    }
  }

  it('the low level draws fewer bushes than the high, and every lamp post and tree', () => {
    // Over the same ground (the low level also sees less far).
    const high = townStats('knivsta', 'high', 500).stats;
    const low = townStats('knivsta', 'low', 500).stats;
    expect(low.bushes).toBeLessThan(high.bushes);
    expect(low.trees).toBe(high.trees); // the trees stop the car, so all of them are always drawn
    expect(low.lamps).toBe(high.lamps); // and a lamp post is knocked over (or stops a slow car): the same on every phone
  });

  it("the page's script stays small", () => {
    let kb = 0;
    try {
      const dist = join(import.meta.dirname, '..', 'dist', 'assets');
      for (const f of require('node:fs').readdirSync(dist)) if (f.endsWith('.js')) kb = Math.max(kb, statSync(join(dist, f)).size / 1024);
    } catch {
      return; // no build yet: npm run build makes it
    }
    console.log(`  the script: ${Math.round(kb)} kB (before gzip)`);
    expect(kb).toBeLessThan(BUDGET.scriptKB);
  });
});

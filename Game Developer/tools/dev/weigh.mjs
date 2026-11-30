// What a town weighs round a point, by kind of thing: the triangles of the chunks within the draw distance, as
// the phone builds them (the same way test/budget.test.js counts them), listed heaviest first.
//
//   node tools/dev/weigh.mjs keywest            round the town's start, at Hög
//   node tools/dev/weigh.mjs miami medium       at another level
//   node tools/dev/weigh.mjs miami high -3900 2400   round another point
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWorld } from '../../src/sim/world.js';
import { createTownChunks } from '../../src/view/town/chunks.js';
import { QUALITY } from '../../src/view/quality.js';
import { LOOKS, getLook } from '../../src/view/look.js';
import { wildOf } from '../../src/sim/florida.js';
import { thicketOf } from '../../src/sim/thicket.js';
import { buildRoadGraph } from '../../src/sim/roads.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [id = 'norrkoping', level = 'high', px, pz] = process.argv.slice(2);
const town = JSON.parse(readFileSync(join(ROOT, 'public', 'towns', `${id}.json`), 'utf8'));
const world = buildWorld(town);
const x = px !== undefined ? Number(px) : town.spawn.x;
const z = pz !== undefined ? Number(pz) : town.spawn.z;
const chunks = createTownChunks(town, { quality: QUALITY[level], heightAt: world.groundAt, trees: world.trees, parked: world.parked, openSea: world.hasSea ? world.openSea : null, inSea: world.hasSea ? world.inSea : null, wild: wildOf(town, world, buildRoadGraph(town.roads)), thicket: thicketOf(town, world), ...(town.look && LOOKS[town.look] ? { look: getLook(town.look) } : {}) });
chunks.ensure(x, z, QUALITY[level].drawDistance);
const by = new Map();
let total = 0;
for (const c of chunks.chunks.values()) {
  for (const t of c.tiles) {
    t.group.traverse((o) => {
      if (!o.geometry || !o.geometry.attributes.position) return;
      const n = o.isInstancedMesh ? o.count : 1;
      const tri = ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * n;
      const e = by.get(o.name || '?') || { tri: 0, n: 0, meshes: 0 };
      e.tri += tri;
      e.n += n;
      e.meshes++;
      by.set(o.name || '?', e);
      total += tri;
    });
  }
}
console.log(`${town.name} at ${level}, round (${Math.round(x)}, ${Math.round(z)}): ${Math.round(total / 1000)}k triangles in ${chunks.chunks.size} chunks (the test's count: ${Math.round(chunks.stats.triangles / 1000)}k)`);
for (const [name, e] of [...by].sort((a, b) => b[1].tri - a[1].tri)) console.log(`  ${name.padEnd(14)} ${String(Math.round(e.tri / 1000)).padStart(5)}k  ${e.n} of them in ${e.meshes} meshes`);

// What the world says round a point: wet or dry in a small grid, and the water areas that hold it.
//   node tools/dev/probe.mjs miami 1614.9 -1704.8
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWorld } from '../../src/sim/world.js';
import { pointInRing, signedArea } from '../../src/sim/geom.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [id, xs, zs, steps = '2'] = process.argv.slice(2);
const x = Number(xs);
const z = Number(zs);
const step = Number(steps);
const town = JSON.parse(readFileSync(join(ROOT, 'public', 'towns', `${id}.json`), 'utf8'));
const world = buildWorld(town);
for (let dz = -6; dz <= 6; dz++) {
  let row = '';
  for (let dx = -10; dx <= 10; dx++) {
    const px = x + dx * step;
    const pz = z + dz * step;
    row += dx === 0 && dz === 0 ? 'X' : world.waterAt(px, pz) !== null ? (world.inSea(px, pz) ? '~' : 'w') : world.free(px, pz, 0.5) ? '.' : '#';
  }
  console.log(row);
}
town.areas.forEach((a, i) => {
  if (a.k !== 'water' && a.k !== 'sand') return;
  if (pointInRing(x, z, a.p)) console.log(`in area ${i}: ${a.k}${a.sea ? ' sea' : ''}, ${Math.round(Math.abs(signedArea(a.p)))} m2, ${a.p.length / 2} points, in a hole: ${(a.i || []).some((h) => pointInRing(x, z, h))}`);
});

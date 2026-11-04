// Which buildings of a town file stand at (x, z), and what the map says of them: `node tools/dev/which-building.mjs norrkoping -1075.8 -556.3`
import { readFileSync } from 'node:fs';
import { pointInRing, distPointSeg } from '../../src/sim/geom.js';
const [id, xs, zs] = process.argv.slice(2);
const x = Number(xs);
const z = Number(zs);
const town = JSON.parse(readFileSync(new URL(`../../public/towns/${id}.json`, import.meta.url), 'utf8'));
town.buildings.forEach((b, i) => {
  let d = Infinity;
  for (let k = 0; k < b.p.length; k += 2) {
    const n = (k + 2) % b.p.length;
    d = Math.min(d, distPointSeg(x, z, b.p[k], b.p[k + 1], b.p[n], b.p[n + 1]).d);
  }
  if (pointInRing(x, z, b.p) || d < 12) console.log(i, pointInRing(x, z, b.p) ? 'inside' : `${d.toFixed(1)} m`, JSON.stringify({ ...b, p: b.p.length / 2 + ' points' }));
});

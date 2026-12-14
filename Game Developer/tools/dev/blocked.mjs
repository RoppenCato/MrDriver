// Finds where a drivable road is blocked by something solid (Robin, 2026-12-14: "vägen verkar blockerad", from Max
// to Ingelsta and City Gross). Walks every drivable road's middle in a box and reports where a car's body hits.
//   node tools/dev/blocked.mjs norrkoping minX minZ maxX maxZ
import { loadTown } from '../bot.mjs';
import { buildWorld } from '../../src/sim/world.js';

const [id = 'norrkoping', x0 = -1e9, z0 = -1e9, x1 = 1e9, z1 = 1e9, r = 1.0] = process.argv.slice(2);
const town = loadTown(id);
const world = buildWorld(town);
const runs = [];
let checked = 0;
for (const road of town.roads) {
  if (!road.d) continue;
  const p = road.p;
  let run = null;
  for (let i = 2; i < p.length; i += 2) {
    const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    for (let d = 0; d <= len; d += 1.5) {
      const x = p[i - 2] + ((p[i] - p[i - 2]) * d) / len;
      const z = p[i - 1] + ((p[i + 1] - p[i - 1]) * d) / len;
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      checked++;
      const c = world.collide(x, z, Number(r));
      if (c.hit) {
        if (!run) runs.push((run = { road, x, z, n: 0, what: world.solidAt ? world.solidAt(x, z) : null }));
        run.n++;
      } else run = null;
    }
  }
}
console.log(`${id}: ${checked} points on drivable roads, ${runs.length} blocked stretches`);
for (const b of runs) console.log(`  (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) ${b.road.k} "${b.road.n || ''}" w${b.road.w}${b.road.b ? ' bridge' : ''}${b.road.t ? ' tunnel' : ''} ${(b.n * 1.5).toFixed(0)} m ${JSON.stringify(b.what)}`);

// Counts a town's triangles by kind of mesh at a quality level: node tools/dev/count-triangles.mjs norrkoping high
import { readFileSync } from 'node:fs';
import { buildTownGroup } from '../../src/view/town/index.js';
import { buildWorld } from '../../src/sim/world.js';
import { QUALITY } from '../../src/view/quality.js';
const id = process.argv[2] || 'norrkoping';
const level = process.argv[3] || 'high';
const town = JSON.parse(readFileSync(new URL(`../../public/towns/${id}.json`, import.meta.url), 'utf8'));
const world = buildWorld(town);
const { group } = buildTownGroup(town, { quality: QUALITY[level], heightAt: world.groundAt });
const by = {};
group.traverse((o) => {
  if (!o.geometry || o.isPoints) return;
  const tri = (o.geometry.attributes.position.count / 3) * (o.isInstancedMesh ? o.count : 1);
  const k = o.name || 'other';
  by[k] = (by[k] || 0) + tri;
});
console.log(id, level, Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v / 1000)}k`).join(', '));

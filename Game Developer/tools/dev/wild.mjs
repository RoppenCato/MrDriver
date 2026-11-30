// What lives in a warm town (src/sim/florida.js): how many flamingos, alligators, mangroves and domino tables,
// and how long it took to find them.   node tools/dev/wild.mjs miami
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWorld } from '../../src/sim/world.js';
import { buildRoadGraph } from '../../src/sim/roads.js';
import { marinasOf } from '../../src/sim/marinas.js';
import { wildOf } from '../../src/sim/florida.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const id = process.argv[2] || 'miami';
const town = JSON.parse(readFileSync(join(ROOT, 'public', 'towns', `${id}.json`), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);
const marinas = marinasOf(town, world, graph);
const t0 = performance.now();
const wild = wildOf(town, world, graph, marinas);
const ms = Math.round(performance.now() - t0);
const by = {};
for (const w of wild) by[w.k] = (by[w.k] || 0) + 1;
console.log(`${town.name}: ${JSON.stringify(by)} in ${ms} ms`);
const near = (k) => wild.filter((w) => w.k === k).map((w) => ({ ...w, d: Math.round(Math.hypot(w.x - town.spawn.x, w.z - town.spawn.z)) })).sort((a, b) => a.d - b.d).slice(0, 3).map((w) => `(${w.x}, ${w.z}) ${w.d} m${w.place ? ' ' + w.place : ''}`);
for (const k of Object.keys(by)) console.log(`  the nearest ${k} to the start: ${near(k).join('; ')}`);

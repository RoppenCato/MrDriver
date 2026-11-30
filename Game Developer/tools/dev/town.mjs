// What a town has for the game: its places (a made-up one marked *), its homes, its houses for sale.
//   node tools/dev/town.mjs everglades
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWorld } from '../../src/sim/world.js';
import { buildRoadGraph } from '../../src/sim/roads.js';
import { placesOf } from '../../src/sim/places.js';
import { homesOf } from '../../src/sim/jobs.js';
import { housesFor } from '../../src/sim/houses.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const id = process.argv[2] || 'everglades';
const town = JSON.parse(readFileSync(join(ROOT, 'public', 'towns', `${id}.json`), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);
const free = (x, z) => !world.collide(x, z, 2).hit;
const places = placesOf(town, graph, free);
const kinds = {};
for (const p of places) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
console.log(`${town.name}: ${town.buildings.length} buildings, ${town.buildings.filter((b) => b.a).length} with an address`);
console.log(`  places: ${JSON.stringify(kinds)}`);
console.log(`  made up: ${places.filter((p) => p.madeUp).map((p) => `${p.kind} "${p.name}" at (${Math.round(p.sx)}, ${Math.round(p.sz)})`).join('; ') || 'none'}`);
// (As the game does at a town's start: a made-up place's house carries its name, and is no home.)
for (const p of places) if (p.madeUp && p.b >= 0) Object.assign(town.buildings[p.b], { n: p.name, t: p.kind });
const homes = homesOf(town, graph, free, 500);
console.log(`  homes: ${homes.length}${homes.length ? ` (${homes.slice(0, 4).map((h) => h.name).join('; ')} …)` : ''}`);
const sale = housesFor(town, homes, 14);
console.log(`  for sale: ${sale.length}${sale.length ? ` (${sale.slice(0, 5).map((h) => `${h.name} ${h.price} kr`).join('; ')} …)` : ''}`);

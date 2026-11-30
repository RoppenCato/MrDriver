// Prints a town's boat stations: node tools/dev/marinas.mjs miami
import { readFileSync } from 'node:fs';
import { buildWorld } from '../../src/sim/world.js';
import { buildRoadGraph } from '../../src/sim/roads.js';
import { marinasOf } from '../../src/sim/marinas.js';

const id = process.argv[2] || 'miami';
const town = JSON.parse(readFileSync(new URL(`../../public/towns/${id}.json`, import.meta.url), 'utf8'));
let t0 = Date.now();
const world = buildWorld(town);
console.log('world', Date.now() - t0, 'ms', world.counts, 'sea', world.hasSea);
t0 = Date.now();
const graph = buildRoadGraph(town.roads);
const list = marinasOf(town, world, graph);
console.log('stations', list.length, Date.now() - t0, 'ms');
for (const m of list) console.log(`${m.name.padEnd(40)} hut ${Math.round(m.x)},${Math.round(m.z)} ring ${Math.round(m.sx)},${Math.round(m.sz)} (${Math.round(Math.hypot(m.sx - m.x, m.sz - m.z))} m) ${m.beach ? 'beach' : ''} launch water ${world.waterAt(m.launch.x, m.launch.z)}`);
const sp = town.spawn;
console.log('spawn in sea?', world.inSea(sp.x, sp.z), 'collide', world.collide(sp.x, sp.z, 1.2).hit, 'boat at spawn', JSON.stringify(world.collideBoat(sp.x, sp.z, 1.2)));

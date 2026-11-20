// Fetches a town from OpenStreetMap (the Overpass API at overpass-api.de) and writes its town file and the index:
//
//   npm run town knivsta          one town (its id from tools/towns.config.mjs)
//   npm run towns                 every town in the config
//   npm run town knivsta -- --fresh   fetch again instead of using the cached answer in tools/cache/
//
// The raw answer is kept in tools/cache/<id>.osm.json (not in git) so the processing can be rerun without the
// network. The processing itself is tools/osm.mjs. Prints the numbers a person wants to see.
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWNS } from './towns.config.mjs';
import { overpassQuery, processOsm } from './osm.mjs';
import { fetchTerrain } from './terrain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'tools', 'cache');
const OUT = join(ROOT, 'public', 'towns');
const OVERPASS = 'https://overpass-api.de/api/interpreter';

import { makeGridTown } from './gridtown.mjs';
import { readMap } from '../src/sim/mapfile.js';

const args = process.argv.slice(2);
const fresh = args.includes('--fresh');
const all = args.includes('--all');
const ids = all ? TOWNS.map((t) => t.id) : args.filter((a) => !a.startsWith('--'));
if (!ids.length) {
  console.error('Say which town: npm run town <id>, or npm run towns for all. Ids: ' + TOWNS.map((t) => t.id).join(', '));
  process.exit(1);
}

mkdirSync(CACHE, { recursive: true });
mkdirSync(OUT, { recursive: true });

for (const id of ids) {
  const cfg = TOWNS.find((t) => t.id === id);
  if (!cfg) {
    console.error(`No town "${id}" in tools/towns.config.mjs`);
    process.exit(1);
  }
  // A made-up town, or a file somebody made another way: no network, only the check every map goes through.
  if (cfg.make === 'grid' || cfg.given) {
    const file = join(OUT, `${id}.json`);
    if (cfg.given && !existsSync(file)) {
      console.error(`${cfg.name}: public/towns/${id}.json is not there. Put the map file there first (docs/map-format.md).`);
      process.exit(1);
    }
    const made = cfg.given ? JSON.parse(readFileSync(file, 'utf8')) : makeGridTown(cfg);
    const { map, problems, notes } = readMap(made, { id });
    for (const n of notes) console.log(`  note: ${n}`);
    if (!map) {
      console.error(`${cfg.name}: the map cannot be played:\n  ${problems.join('\n  ')}`);
      process.exit(1);
    }
    if (!cfg.given) writeFileSync(file, JSON.stringify(made));
    console.log(`${cfg.name}: ${cfg.given ? 'checked' : 'made'} ${file} (${map.stats.roads} roads, ${map.stats.buildings} buildings, ${Math.round(statSync(file).size / 1024)} kB)`);
    continue;
  }
  const cacheFile = join(CACHE, `${id}.osm.json`);
  let raw;
  let fetched;
  if (!fresh && existsSync(cacheFile)) {
    raw = JSON.parse(readFileSync(cacheFile, 'utf8'));
    fetched = statSync(cacheFile).mtime.toISOString().slice(0, 10);
    console.log(`${cfg.name}: using the cached answer from ${fetched} (${cacheFile})`);
  } else {
    console.log(`${cfg.name}: asking Overpass for ${cfg.radius * 2} m × ${cfg.radius * 2} m round ${cfg.center.join(', ')} …`);
    raw = await fetchOverpass(overpassQuery(cfg));
    writeFileSync(cacheFile, JSON.stringify(raw));
    fetched = new Date().toISOString().slice(0, 10);
    console.log(`  ${raw.elements.length} elements, cached in ${cacheFile}`);
  }
  const town = processOsm(raw.elements, cfg, { fetched });
  town.kind = 'real';
  if (cfg.rules) town.rules = cfg.rules;
  // The ground's heights come from a second source (tools/terrain.mjs); its tiles are cached too.
  town.terrain = await fetchTerrain(cfg, join(CACHE, 'tiles'));
  console.log(`  ground from ${town.terrain.min} to ${town.terrain.max} m above the sea (${town.terrain.tiles} tiles, a point every ${town.terrain.step} m)`);
  const text = JSON.stringify(town);
  const file = join(OUT, `${id}.json`);
  writeFileSync(file, text);
  const s = town.stats;
  console.log(`  ${s.roads} roads (${s.drivable} drivable), ${s.rails} rails, ${s.buildings} buildings, ${s.areas} areas → ${file} (${Math.round(text.length / 1024)} kB)`);
  console.log(`  spawn at (${town.spawn.x}, ${town.spawn.z}) on ${town.spawn.road || 'an unnamed street'}`);
  console.log(`  ${s.landmarks} landmarks: ${town.landmarks.slice(0, 10).map((m) => `${m.n} (${m.t})`).join(', ')}${s.landmarks > 10 ? ', …' : ''}`);
}

writeIndex();

// Overpass is a shared, free server: when it is busy it answers 429 or 502 to 504, and asks for a growing wait
// between tries. Six tries with waits of 15 s to 8 minutes cover a busy evening; a town is fetched once and cached.
async function fetchOverpass(query) {
  const waits = [15, 30, 60, 120, 240, 480];
  for (let attempt = 0; attempt < waits.length; attempt++) {
    const res = await fetch(OVERPASS, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'MrDriver town fetch (a small game; one request per town)' },
      body: 'data=' + encodeURIComponent(query),
      signal: AbortSignal.timeout(240_000),
    });
    if (res.ok) return await res.json();
    const body = await res.text();
    console.warn(`  Overpass answered ${res.status} (try ${attempt + 1} of ${waits.length}): ${body.slice(0, 160).replace(/\s+/g, ' ')}`);
    if (![429, 502, 503, 504].includes(res.status)) break;
    console.warn(`  waiting ${waits[attempt]} s …`);
    await new Promise((r) => setTimeout(r, waits[attempt] * 1000));
  }
  throw new Error('Overpass did not answer; try again later (npm run towns)');
}

/** public/towns/index.json: every town of the config that has a file, in the config's order. */
function writeIndex() {
  const towns = [];
  for (const cfg of TOWNS) {
    const file = join(OUT, `${cfg.id}.json`);
    if (!existsSync(file)) continue;
    const town = JSON.parse(readFileSync(file, 'utf8'));
    const entry = { id: cfg.id, name: cfg.name, country: cfg.country, file: `towns/${cfg.id}.json`, kind: town.kind || 'real', center: cfg.center, radius: cfg.radius || town.radius, stats: town.stats, kb: Math.round(statSync(file).size / 1024), fetched: town.fetched };
    if (cfg.start) entry.start = true;
    towns.push(entry);
  }
  const index = { v: 1, towns };
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  console.log(`index: ${towns.map((t) => t.name).join(', ') || '(no towns)'}`);
}

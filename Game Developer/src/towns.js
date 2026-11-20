// Loads the list of maps and a map's file. A map is a file in the form of docs/map-format.md; every one goes through
// `readMap` (sim/mapfile.js), which checks it and fills in what it leaves out. The files in public/towns are made by
// `npm run town <id>` (tools/fetch-town.mjs): real places from OpenStreetMap, made-up towns, files made another way.
import { readMap } from './sim/mapfile.js';

const base = new URL('towns/', document.baseURI);
const linked = new Map(); // maps opened by a link this visit: id → map

export async function loadIndex() {
  const res = await fetch(new URL('index.json', base), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`towns/index.json: ${res.status}`);
  const index = await res.json();
  if (index.v !== 1 || !Array.isArray(index.towns)) throw new Error('towns/index.json has an unknown form');
  return index;
}

function checked(raw, id, where) {
  const { map, problems } = readMap(raw, { id });
  if (!map) throw new Error(`${where}: ${problems[0]}${problems.length > 1 ? ` (och ${problems.length - 1} till)` : ''}`);
  return map;
}

export async function loadTown(id) {
  if (linked.has(id)) return linked.get(id);
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`bad town id ${id}`);
  const res = await fetch(new URL(`${id}.json`, base));
  if (!res.ok) throw new Error(`towns/${id}.json: ${res.status}`);
  return checked(await res.json(), id, `towns/${id}.json`);
}

/** A map file from anywhere, by its link; kept for this visit under its own id. */
export async function loadMapFrom(url) {
  const res = await fetch(new URL(url, document.baseURI));
  if (!res.ok) throw new Error(`${res.status}`);
  const name = String(url).split('/').pop().replace(/\.json$/i, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const map = checked(await res.json(), name, name);
  linked.set(map.id, map);
  return map;
}

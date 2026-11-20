// A map, apart from the game (Robin, 2026-11-20: "the system needs to be separated from the maps so that any maps
// can be used"). A map is one file in the form of docs/map-format.md; where it comes from is its own business (a
// real place from OpenStreetMap, a made-up town from a generator, a file drawn by hand or by another program). The
// game reads every map through `readMap`: it says in plain words what is wrong with a file that cannot be played,
// and fills in whatever a map may leave out (the ground's heights, the start, the bounds, the places). Nothing in
// the game names a map: what is special to one (a street with a house always for sale, an address never for sale)
// is in the map's own `rules`. Pure.

export const MAP_VERSION = 1;
const ROAD_KINDS = { major: { w: 10, d: 1 }, street: { w: 7, d: 1 }, service: { w: 4, d: 1 }, path: { w: 2.5, d: 0 } };
const AREA_KINDS = new Set(['park', 'wood', 'water', 'pitch', 'parking', 'plaza', 'farm']);

const isLine = (p, least) => Array.isArray(p) && p.length >= least && p.length % 2 === 0 && p.every((v) => Number.isFinite(v));

/**
 * Reads a map: `{ map, problems, notes }`. `problems` (plain words, for whoever made the map) is empty when the map
 * can be played; `notes` says what was filled in. The map given is not changed; `map` is a new object whose lists
 * are the file's own (only what was missing is added).
 */
export function readMap(raw, { id = null } = {}) {
  const problems = [];
  const notes = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { map: null, problems: ['The file is not a map: it must be one object { v, name, roads, … }.'], notes };
  if (raw.v !== MAP_VERSION) problems.push(`The map says version ${raw.v}; this game reads version ${MAP_VERSION}.`);
  const map = { ...raw };
  map.id = String(raw.id || id || '').toLowerCase();
  if (!/^[a-z0-9-]+$/.test(map.id)) problems.push('The map needs an id of small letters, digits and dashes (its file name), like "my-town".');
  map.name = String(raw.name || map.id || 'A map');
  map.country = raw.country || '';

  // The roads: the one thing a map must have.
  if (!Array.isArray(raw.roads) || !raw.roads.length) {
    problems.push('The map has no roads. A map needs "roads": [{ k, p }] with at least one street a car can drive.');
    return { map: null, problems, notes };
  }
  let filledRoads = 0;
  map.roads = raw.roads.map((r, i) => {
    if (!r || !ROAD_KINDS[r.k]) {
      problems.push(`Road ${i} has the kind "${r && r.k}"; a road is major, street, service or path.`);
      return r;
    }
    if (!isLine(r.p, 4)) {
      problems.push(`Road ${i} needs "p": [x0, z0, x1, z1, …], at least two points, all numbers.`);
      return r;
    }
    if (Number.isFinite(r.w) && r.d !== undefined) return r;
    filledRoads++;
    return { ...r, w: Number.isFinite(r.w) ? r.w : ROAD_KINDS[r.k].w, d: r.d !== undefined ? r.d : ROAD_KINDS[r.k].d };
  });
  if (filledRoads) notes.push(`${filledRoads} roads got the usual width for their kind.`);
  if (!map.roads.some((r) => r && r.d && (r.k === 'street' || r.k === 'major'))) problems.push('No road can be driven: at least one street or major road needs "d": 1.');

  // Everything else may be left out.
  for (const key of ['buildings', 'areas', 'rails', 'barriers', 'spots', 'landmarks']) {
    if (raw[key] === undefined) map[key] = [];
    else if (!Array.isArray(raw[key])) problems.push(`"${key}" must be a list.`);
  }
  if (problems.length) return { map: null, problems, notes };
  let filledHouses = 0;
  map.buildings = map.buildings.map((b, i) => {
    if (!b || !isLine(b.p, 6)) {
      problems.push(`Building ${i} needs "p": a ring of at least three points.`);
      return b;
    }
    if (Number.isFinite(b.h) && Number.isFinite(b.c)) return b;
    filledHouses++;
    return { ...b, h: Number.isFinite(b.h) ? b.h : 6, c: Number.isFinite(b.c) ? b.c : i % 4 };
  });
  if (filledHouses) notes.push(`${filledHouses} buildings got a height of 6 m or a colour.`);
  map.areas.forEach((a, i) => {
    if (!a || !AREA_KINDS.has(a.k) || !isLine(a.p, 6)) problems.push(`Area ${i} needs a kind (${[...AREA_KINDS].join(', ')}) and a ring "p".`);
  });
  for (const key of ['rails', 'barriers']) map[key].forEach((l, i) => !(l && isLine(l.p, 4)) && problems.push(`${key} ${i} needs a line "p".`));
  for (const key of ['spots', 'landmarks']) map[key].forEach((s, i) => !(s && Number.isFinite(s.x) && Number.isFinite(s.z)) && problems.push(`${key} ${i} needs a place: x and z.`));
  if (problems.length) return { map: null, problems, notes };

  // The bounds: given, or a square round everything with 40 m to spare.
  const b = raw.bounds;
  if (b && [b.minX, b.maxX, b.minZ, b.maxZ].every(Number.isFinite) && b.maxX > b.minX && b.maxZ > b.minZ) map.bounds = b;
  else {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const list of [map.roads, map.buildings]) {
      for (const item of list) {
        for (let i = 0; i < item.p.length; i += 2) {
          minX = Math.min(minX, item.p[i]);
          maxX = Math.max(maxX, item.p[i]);
          minZ = Math.min(minZ, item.p[i + 1]);
          maxZ = Math.max(maxZ, item.p[i + 1]);
        }
      }
    }
    map.bounds = { minX: Math.floor(minX - 40), maxX: Math.ceil(maxX + 40), minZ: Math.floor(minZ - 40), maxZ: Math.ceil(maxZ + 40) };
    notes.push('The bounds were set round the roads and the buildings.');
  }
  if (!Number.isFinite(raw.radius)) map.radius = Math.round(Math.max(map.bounds.maxX - map.bounds.minX, map.bounds.maxZ - map.bounds.minZ) / 2);

  // The start: given and inside the bounds, or the middle of the street nearest the map's middle.
  const s = raw.spawn;
  const inside = (x, z) => x > map.bounds.minX && x < map.bounds.maxX && z > map.bounds.minZ && z < map.bounds.maxZ;
  if (s && Number.isFinite(s.x) && Number.isFinite(s.z) && inside(s.x, s.z)) map.spawn = { heading: 0, road: null, ...s };
  else {
    map.spawn = startOf(map);
    notes.push(`The start was put on ${map.spawn.road || 'the street nearest the middle'}.`);
  }

  // The ground: a grid of heights, or flat.
  const t = raw.terrain;
  if (t && t.h) {
    const bytes = Math.floor((String(t.h).replace(/=+$/, '').length * 3) / 4);
    if (!Number.isFinite(t.cols) || !Number.isFinite(t.rows) || !Number.isFinite(t.step) || bytes !== t.cols * t.rows * 2) problems.push(`The ground has ${bytes >> 1} heights for a grid of ${t.cols} by ${t.rows}.`);
  } else {
    map.terrain = null;
    notes.push('The map has no heights: the ground is flat.');
  }

  // The places of the map (shops, the station): the signed ones, when no longer list is given.
  if (!Array.isArray(raw.places)) map.places = map.landmarks.map((m) => ({ n: m.n, t: m.t, x: m.x, z: m.z }));
  map.rules = { neverForSale: [], featuredStreets: [], ...(raw.rules || {}) };
  map.kind = raw.kind || 'real';
  if (!raw.stats) {
    map.stats = { roads: map.roads.length, drivable: map.roads.filter((r) => r.d).length, oneway: map.roads.filter((r) => r.o).length, rails: map.rails.length, buildings: map.buildings.length, addresses: map.buildings.filter((x) => x.a).length, areas: map.areas.length, barriers: map.barriers.length, spots: map.spots.length, landmarks: map.landmarks.length, places: map.places.length };
  }
  return { map: problems.length ? null : map, problems, notes };
}

/** The start for a map that gives none: the middle of the drivable street nearest the middle of its bounds. */
export function startOf(map) {
  const cx = (map.bounds.minX + map.bounds.maxX) / 2;
  const cz = (map.bounds.minZ + map.bounds.maxZ) / 2;
  let best = null;
  for (const r of map.roads) {
    if (!r.d || (r.k !== 'street' && r.k !== 'major')) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const x = (r.p[i] + r.p[i + 2]) / 2;
      const z = (r.p[i + 1] + r.p[i + 3]) / 2;
      const d = Math.hypot(x - cx, z - cz);
      if (!best || d < best.d) best = { d, x, z, heading: Math.atan2(r.p[i + 2] - r.p[i], -(r.p[i + 3] - r.p[i + 1])), road: r.n || null };
    }
  }
  return { x: Math.round(best.x * 10) / 10, z: Math.round(best.z * 10) / 10, heading: best.heading, road: best.road };
}

/** The map the game starts in when the save names none (or one that is gone): the one marked `start`, else the first. */
export function startMap(index) {
  const list = (index && index.towns) || [];
  return (list.find((t) => t.start) || list[0] || { id: null }).id;
}

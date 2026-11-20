// The places with a purpose (step 7 of the plan): the town's real places that sell something or start a job, each
// with a drive-in spot on the road at its entrance (a ring the view draws; stop in it and the place opens). A town
// that lacks a place the game needs (a car wash, a dealer) gets one at a fitting real building, marked as made up.
// Pure: the same town gives the same places on every phone.

import { snapToRoad } from './roads.js';
import { signedArea, bbox } from './geom.js';
import { unit } from './rand.js';

// What each kind of place does: its services, in the order the panel lists them.
export const SERVICES = {
  fuel: ['refuel', 'wash', 'snack'],
  carwash: ['wash'],
  garage: ['repair', 'shop', 'respray'],
  dealer: ['dealer', 'cardelivery'],
  estate: ['houses'],
  station: ['train', 'taxi'],
  hotel: ['hotel'],
  supermarket: ['groceries', 'snack'],
  food: ['food', 'snack'],
  pharmacy: ['pharmacy'],
  scrap: ['orders', 'sellStolen', 'keepStolen'],
};
// The kinds whose ring is always out; the rest show theirs when a job starts or ends there.
export const ALWAYS = new Set(['fuel', 'carwash', 'garage', 'dealer', 'estate', 'station', 'hotel', 'supermarket', 'pharmacy', 'scrap']);
// The kinds a town must have, and the made-up place's name when it has none.
const MADE_UP = { fuel: 'Tanka & Fika', carwash: 'Glans Biltvätt', garage: 'Kalles Bilverkstad', dealer: 'Bilhallen', estate: 'Hem & Hus Mäklare', scrap: 'Skroten' };

function centroidOf(p) {
  let x = 0;
  let z = 0;
  const n = p.length / 2;
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    z += p[i + 1];
  }
  return [x / n, z / n];
}

/** The drive-in spot for a place at (x, z): on the nearest drivable road, toward the place's side, or null. */
export function spotFor(graph, x, z, reach = 90) {
  // On the town's main network where it is within reach: a ring every car can drive to.
  const s = snapToRoad(graph, x, z, reach, { mainOnly: true }) || snapToRoad(graph, x, z, reach);
  if (!s) return null;
  const e = graph.edges[s.e];
  const p = e.pts;
  const j = s.i * 2;
  let dx = p[j + 2] - p[j];
  let dz = p[j + 3] - p[j + 1];
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  const nx = -dz;
  const nz = dx;
  const side = (x - s.x) * nx + (z - s.z) * nz >= 0 ? 1 : -1;
  const off = Math.max(0, e.road.w / 2 - 1.8);
  // heading: the car's nose along (sin h, -cos h) (sim/car.js), facing along the road.
  return { x: s.x + nx * side * off, z: s.z + nz * side * off, heading: Math.atan2(dx, -dz), road: e.road, d: s.d };
}

/**
 * The game's places: { id, kind, name, x, z (the place), sx, sz, heading (its drive-in spot), road, services,
 * always, madeUp, b (the building's index, for a made-up one) }. `graph` is the town's road graph; `free(x, z)`
 * says whether a car fits there (a petrol station's canopy is a building to the world: its ring moves out from under).
 */
export function placesOf(town, graph, free = () => true) {
  const out = [];
  const source = town.places || town.landmarks || [];
  for (const p of source) {
    if (!SERVICES[p.t]) continue;
    // One place per kind within 30 m (a shop drawn as a point and as a building).
    if (out.some((o) => o.kind === p.t && Math.hypot(o.x - p.x, o.z - p.z) < 30)) continue;
    const spot = spotFor(graph, p.x, p.z);
    if (!spot) continue;
    out.push(place(out.length, p.t, p.n || null, p.x, p.z, spot, false, -1));
  }
  // The made-up places, at a fitting building: 250 to 4 000 m², not a church or a school, not a landmark, by a
  // street, well inside the town, 70 m or more from any other place that is always out.
  const r = Math.max(200, (town.radius || 700) * 0.75);
  for (const kind of Object.keys(MADE_UP)) {
    if (out.some((o) => o.kind === kind)) continue;
    const candidates = [];
    town.buildings.forEach((b, i) => {
      if (b.n || b.c === 7 || b.o) return;
      const area = Math.abs(signedArea(b.p));
      if (area < 250 || area > 4000) return;
      const [x, z] = centroidOf(b.p);
      const d = Math.hypot(x, z);
      if (d < 120 || d > r) return;
      candidates.push({ i, x, z, key: unit(`${town.id}:${kind}:${i}`) });
    });
    candidates.sort((a, b) => a.key - b.key);
    for (const c of candidates) {
      if (out.some((o) => o.always && Math.hypot(o.x - c.x, o.z - c.z) < 70)) continue;
      const box = bbox(town.buildings[c.i].p);
      const reach = Math.max(box.maxX - box.minX, box.maxZ - box.minZ) / 2 + 25;
      const spot = spotFor(graph, c.x, c.z, reach);
      if (!spot || spot.road.k === 'service') continue;
      out.push(place(out.length, kind, MADE_UP[kind], c.x, c.z, spot, true, c.i));
      break;
    }
    if (out.some((o) => o.kind === kind)) continue;
    // No house fits (a map with few buildings, or none: any map can be played): the place stands by a street on
    // its own, a quarter, a half or three quarters of the way along one, 45 m or more from the others.
    const along = [];
    for (const e of graph.edges) {
      if (e.len < 30 || (e.road.k !== 'street' && e.road.k !== 'major')) continue;
      for (const f of [0.5, 0.25, 0.75]) along.push({ e, f, key: unit(`${town.id}:${kind}:${e.id}:${f}`) });
    }
    along.sort((a, b) => a.key - b.key);
    for (const { e, f } of along) {
      // The point a share f along the stretch, and 12 m to its side.
      const want = e.len * f;
      let i = 0;
      while (i + 2 < e.cum.length && e.cum[i + 1] < want) i++;
      const t = (want - e.cum[i]) / Math.max(1e-6, e.cum[i + 1] - e.cum[i]);
      const ax = e.pts[i * 2];
      const az = e.pts[i * 2 + 1];
      const bx = e.pts[i * 2 + 2];
      const bz = e.pts[i * 2 + 3];
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const x = ax + (bx - ax) * t - ((bz - az) / len) * (e.road.w / 2 + 12);
      const z = az + (bz - az) * t + ((bx - ax) / len) * (e.road.w / 2 + 12);
      if (!free(x, z) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 45)) continue;
      const spot = spotFor(graph, x, z, 40);
      if (!spot) continue;
      out.push(place(out.length, kind, MADE_UP[kind], x, z, spot, true, -1));
      break;
    }
  }
  // Two spots on top of each other (a café in the petrol station), or a spot a car does not fit in: it moves along
  // its road, a little further each try, never off the road's end.
  for (let i = 0; i < out.length; i++) {
    const p = out[i];
    const fx = Math.sin(p.heading);
    const fz = -Math.cos(p.heading);
    const x0 = p.sx;
    const z0 = p.sz;
    p.stuck = true;
    for (const k of [0, 9, -9, 16, -16, 24, -24, 32, -32, 42, -42]) {
      const x = x0 + fx * k;
      const z = z0 + fz * k;
      if (out.slice(0, i).some((o) => Math.hypot(o.sx - x, o.sz - z) < 7)) continue;
      if (!free(x, z)) continue;
      const s = k === 0 ? true : snapToRoad(graph, x, z, 3);
      if (!s || (s !== true && graph.edges[s.e].road !== p.road)) continue;
      p.sx = x;
      p.sz = z;
      p.stuck = false;
      break;
    }
  }
  // A place with no room for a car anywhere along its street is left out: a ring nobody can reach is worse than none.
  return out.filter((p) => !p.stuck).map((p) => {
    delete p.stuck;
    return p;
  });
}

function place(i, kind, name, x, z, spot, madeUp, b) {
  return {
    id: `${kind}:${i}`,
    kind,
    name,
    x,
    z,
    sx: spot.x,
    sz: spot.z,
    heading: spot.heading,
    road: spot.road,
    services: SERVICES[kind],
    always: ALWAYS.has(kind),
    madeUp,
    b,
  };
}

/** The place whose drive-in spot is within r metres of (x, z), the nearest; `only` limits it to a set of ids. */
export function placeAt(places, x, z, r = 4, only = null) {
  let best = null;
  let bestD = r;
  for (const p of places) {
    if (!p.always && !(only && only.has(p.id))) continue;
    const d = Math.hypot(p.sx - x, p.sz - z);
    if (d <= bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

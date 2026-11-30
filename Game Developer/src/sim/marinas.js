// The boat stations (Robin, 2026-11-30: "There will need to be stations around the beaches where you can rent (or
// buy permanent vehicle) those to go in the water"): places at the water's edge with a jetty, a hut and boats to
// hire or buy. Found on the town's own shores: where the land is free, the water in front is open far enough to
// set out on, and a street is near enough for the station's ring. The beaches and the map's own marinas first,
// then spread along the shore so there is always one near. Pure: the same town gives the same stations.
import { spotFor } from './places.js';
import { pointInRing, bbox, signedArea, walkLine } from './geom.js';
import { unit } from './rand.js';

export const MARINA = { gap: 650, cap: 16, reach: 330, jetty: 16, ashore: 34 };

/**
 * The stations of a town: places of kind 'boats' ({ id, kind, name, x, z (the hut), sx, sz, heading (its ring on the
 * street), road, services: ['boats'], always, madeUp, b: -1 }) with `shore` { x, z, nx, nz (toward the land) },
 * `launch` { x, z, heading } (where a boat sets out, out on the water) and `jetty` [x0, z0, x1, z1].
 * `world` is the town's (sim/world.js: waterAt, free, bounds); `graph` its roads.
 */
export function marinasOf(town, world, graph, { gap = MARINA.gap, cap = MARINA.cap } = {}) {
  // Only by the sea for now: a river town's water lies under steep banks, at several heights, under low bridges
  // (Norrköping's stream was tried on 2026-11-30: the hut stood seven metres over its own jetty).
  if (!world.hasSea) return [];
  // A swamp has a few, far apart: where the airboats go out from (the map's own airboat parks first).
  const swamp = !!town.swamp;
  if (swamp) {
    gap = Math.max(gap, 1400);
    cap = Math.min(cap, 5);
  }
  const b = world.bounds;
  const inTown = (x, z, m) => x > b.minX + m && x < b.maxX - m && z > b.minZ + m && z < b.maxZ - m;
  const wet = (x, z) => world.waterAt(x, z) !== null;
  const sands = (town.areas || []).filter((a) => a.k === 'sand').map((a) => ({ a, box: bbox(a.p) }));
  const onSand = (x, z) => sands.some(({ a, box }) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ && pointInRing(x, z, a.p));
  const real = (town.places || []).filter((p) => p.t === 'marina');
  const found = [];
  for (const a of town.areas || []) {
    if (a.k !== 'water') continue;
    if (!a.sea && Math.abs(signedArea(a.p)) < 40000) continue; // a pond is no place for a boat
    for (const ring of [a.p, ...(a.i || [])]) {
      walkLine(ring.concat(ring[0], ring[1]), 40, 20, (x, z, dx, dz, s) => {
        if (!inTown(x, z, 90)) return;
        // Which side is the land: the one that is not water four metres off.
        const left = wet(x + dz * 4, z - dx * 4);
        const right = wet(x - dz * 4, z + dx * 4);
        if (left === right) return;
        const nx = left ? -dz : dz;
        const nz = left ? dx : -dx;
        // Open water in front (and to both sides of where a boat sets out), dry free land behind.
        for (const d of [5, 12, 20, 30, 45, 70]) if (!wet(x - nx * d, z - nz * d)) return;
        for (const side of [-14, 14]) if (!wet(x - nx * 22 - nz * side, z - nz * 22 + nx * side)) return;
        for (const d of [2.5, 6, 10]) if (wet(x + nx * d, z + nz * d) || !world.free(x + nx * d, z + nz * d, 0.5, true)) return;
        const spot = spotFor(graph, x + nx * 8, z + nz * 8, MARINA.reach);
        if (!spot || spot.road.b || wet(spot.x, spot.z)) return;
        const beach = onSand(x + nx * 6, z + nz * 6);
        const near = real.find((p) => Math.hypot(p.x - x, p.z - z) < 160);
        // The best first: a beach, a marina of the map, a street close by; then by a number of the place's own.
        const score = (beach ? 2 : 0) + (near ? (swamp ? 6 : 1.5) : 0) - spot.d / 260 + unit(`ma${Math.round(x)},${Math.round(z)}`) * 0.6;
        found.push({ x, z, nx, nz, spot, beach, near, score, s });
      });
    }
  }
  found.sort((p, q) => q.score - p.score);
  // A station is called after the nearest street with a name.
  const named = (town.roads || []).filter((r) => r.n && r.d);
  const streetNear = (x, z) => {
    let best = null;
    let bestD = 600;
    for (const r of named) {
      for (let i = 0; i < r.p.length; i += 4) {
        const d = Math.hypot(r.p[i] - x, r.p[i + 1] - z);
        if (d < bestD) {
          bestD = d;
          best = r.n;
        }
      }
    }
    return best;
  };
  const out = [];
  for (const c of found) {
    if (out.length >= cap) break;
    if (out.some((o) => Math.hypot(o.shore.x - c.x, o.shore.z - c.z) < gap)) continue;
    if (out.some((o) => Math.hypot(o.sx - c.spot.x, o.sz - c.spot.z) < 30)) continue;
    const J = MARINA.jetty;
    const street = c.spot.road.n || streetNear(c.x, c.z);
    const base = c.near ? c.near.n : swamp ? 'Sumpbåtar' : `${c.beach ? 'Strandbåtar' : 'Båtstation'}${street ? ` ${street}` : ''}`;
    let name = base;
    for (let n = 2; out.some((o) => o.name === name); n++) name = `${base} ${n}`;
    out.push({
      id: `boats:${town.id}:${out.length}`,
      kind: 'boats',
      name,
      x: Math.round((c.x + c.nx * 6) * 10) / 10,
      z: Math.round((c.z + c.nz * 6) * 10) / 10,
      sx: c.spot.x,
      sz: c.spot.z,
      heading: c.spot.heading,
      road: c.spot.road,
      services: ['boats'],
      always: true,
      madeUp: true,
      b: -1,
      beach: c.beach,
      ...(swamp ? { swamp: true } : {}),
      shore: { x: c.x, z: c.z, nx: c.nx, nz: c.nz },
      // Out past the jetty's end, the bow to the open water.
      launch: { x: c.x - c.nx * (J + 9), z: c.z - c.nz * (J + 9), heading: Math.atan2(-c.nx, c.nz) },
      jetty: [c.x + c.nx * 1.5, c.z + c.nz * 1.5, c.x - c.nx * J, c.z - c.nz * J],
    });
  }
  return out;
}

/** The station whose jetty a boat at (x, z) is near enough to come ashore at, or null. */
export function marinaNear(marinas, x, z, r = MARINA.ashore) {
  let best = null;
  let bestD = r;
  for (const m of marinas || []) {
    const jx = m.jetty[2];
    const jz = m.jetty[3];
    const d = Math.min(Math.hypot(jx - x, jz - z), Math.hypot(m.shore.x - x, m.shore.z - z));
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
}

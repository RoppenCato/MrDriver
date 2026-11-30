// The mangrove thickets of a swamp (Robin, 2026-11-30: "Everglades borde ha mangroves som man åker emellan,
// alltså som tunnlar osv överallt. Nu är det bara ett öppet träsk."). All over the marsh's water winding channels
// run between walls of mangroves whose crowns lean in over them: he boats through tunnels of green. The channels
// are where two fields of smooth numbers pass through nothing (each field's are loops, the two fields' cross each
// other, so they join into one web); the trees stand along both their sides. The water by every shore (the
// road's banks, the tree islands), the map's own pools and the water before a boat station are left open, so
// every bank is reached. Nothing is kept: a tree is found from its square's number, the same on every phone,
// and only the squares asked for are ever looked at. Pure.
import { mixed } from './rand.js';
import { bbox, pointInRing } from './geom.js';

// The squares the trees stand in (m), the fields' grain (m), how near nothing a channel is and how far from it
// its walls reach, the open water kept by a shore and round a station (m), the round of a tree that a boat does not enter (its roots and the thick of its leaves, m). Mine.
export const THICKET = { cell: 8, grain: 60, channel: 0.058, wall: 0.165, shore: 12, station: 48, trunk: 1.5 };

/** A smooth field of numbers -1..1 over the plane, its own for each `seed`, with knots `grain` metres apart. */
function field(seed, grain) {
  const knots = new Map();
  const knot = (i, j) => {
    const key = i * 100003 + j;
    let v = knots.get(key);
    if (v === undefined) {
      v = mixed(`${seed}:${i},${j}`) * 2 - 1;
      knots.set(key, v);
    }
    return v;
  };
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, z) => {
    const fx = x / grain;
    const fz = z / grain;
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const tx = ease(fx - i);
    const tz = ease(fz - j);
    return (knot(i, j) * (1 - tx) + knot(i + 1, j) * tx) * (1 - tz) + (knot(i, j + 1) * (1 - tx) + knot(i + 1, j + 1) * tx) * tz;
  };
}

/**
 * The thickets of a swamp town, or null for any other: { cell, at(i, j), around(x, z, r, out), pushOut(x, z, r),
 * channel(x, z) }. `at(i, j)` is the tree of square (i, j): { x, z, s, rot } or null. `world` is the town's
 * (openSea), `marinas` its boat stations.
 */
export function thicketOf(town, world, marinas = []) {
  if (!town || !town.swamp || !world || !world.openSea) return null;
  const T = THICKET;
  const b = world.bounds || town.bounds;
  const f1 = field(`thicket-a:${town.id}`, T.grain);
  const f2 = field(`thicket-b:${town.id}`, T.grain * 1.37);
  const pools = (town.areas || []).filter((a) => a.k === 'pool').map((a) => ({ a, box: bbox(a.p) }));
  const inPool = (x, z) => pools.some(({ a, box }) => x >= box.minX - 6 && x <= box.maxX + 6 && z >= box.minZ - 6 && z <= box.maxZ + 6 && pointInRing(x, z, a.p));
  const byStation = (x, z) => marinas.some((m) => Math.hypot(m.launch.x - x, m.launch.z - z) < T.station || Math.hypot(m.shore.x - x, m.shore.z - z) < T.station);
  /** How near a channel's middle (x, z) is: 0 in it, growing away from it. */
  const off = (x, z) => Math.min(Math.abs(f1(x, z)), Math.abs(f2(x, z)));
  const trees = new Map();
  function at(i, j) {
    const key = i * 100003 + j;
    let t = trees.get(key);
    if (t !== undefined) return t;
    t = null;
    const k = `${i},${j}`;
    const x = (i + 0.2 + mixed(`tx${k}`) * 0.6) * T.cell;
    const z = (j + 0.2 + mixed(`tz${k}`) * 0.6) * T.cell;
    const v = off(x, z);
    if (v >= T.channel * 1.25 && v <= T.wall && x > b.minX + 20 && x < b.maxX - 20 && z > b.minZ + 20 && z < b.maxZ - 20 && world.openSea(x, z, T.shore) && !inPool(x, z) && !byStation(x, z)) {
      t = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, s: Math.round((0.85 + mixed(`ts${k}`) * 0.45) * 100) / 100, rot: Math.round(mixed(`tr${k}`) * 628) / 100 };
    }
    trees.set(key, t);
    return t;
  }
  /** The trees within r metres of (x, z). */
  function around(x, z, r, out = []) {
    out.length = 0;
    for (let j = Math.floor((z - r) / T.cell); j <= Math.floor((z + r) / T.cell); j++) {
      for (let i = Math.floor((x - r) / T.cell); i <= Math.floor((x + r) / T.cell); i++) {
        const t = at(i, j);
        if (t && Math.hypot(t.x - x, t.z - z) <= r) out.push(t);
      }
    }
    return out;
  }
  const scratch = [];
  return {
    cell: T.cell,
    at,
    around,
    /** True in a channel's open water (between its walls). */
    channel: (x, z) => off(x, z) < T.channel,
    /** True among a channel's walls: under the trees' crowns. */
    wall: (x, z) => {
      const v = off(x, z);
      return v >= T.channel && v <= T.wall;
    },
    /** (x, z) moved out of any trunk within r of it: { x, z, hit, nx, nz }. A boat does not go through a tree. */
    pushOut(x, z, r) {
      let res = { x, z, hit: false, nx: 0, nz: 0 };
      for (const t of around(x, z, r + T.trunk * 1.4, scratch)) {
        const dx = res.x - t.x;
        const dz = res.z - t.z;
        const d = Math.hypot(dx, dz);
        const min = r + T.trunk * t.s;
        if (d >= min) continue;
        const nx = d > 1e-6 ? dx / d : 1;
        const nz = d > 1e-6 ? dz / d : 0;
        res = { x: t.x + nx * min, z: t.z + nz * min, hit: true, nx, nz };
      }
      return res;
    },
  };
}

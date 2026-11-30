// Florida's own life (Robin, 2026-11-30: "add lots of Miami/Florida vibes to the nature around and the cities.
// Like cubans smoking cigars, flamingos, aligators, lots of plantation"): where the flamingos stand in the
// shallows, the alligators lie on the banks, the mangroves grow along the wild shores, and the old men sit at a
// domino table outside a café with a cigar. Found on the town's own map, the same on every phone. A town is warm
// by its look (`look` in tools/towns.config.mjs). Pure.
import { walkLine, signedArea, bbox, pointInRing } from './geom.js';
import { mixed as unit } from './rand.js';
import { spotFor } from './places.js';

/** The looks of a warm town: palms for trees, and all of this. */
export const WARM = new Set(['miami', 'everglades']);
export const isWarm = (town) => WARM.has(town.look);

// How many of each a town may have, and how near a gator must be to be spotted. Mine.
export const WILD = { flocks: 46, flockGap: 210, gators: 70, swampGators: 110, mangroves: 6000, tables: 36, tableGap: 140, spot: 16 };
// A chain's counter is no place for a domino table.
const CHAINS = /burger|mcdonald|wendy|subway|kfc|taco bell|pizza hut|starbucks|dunkin|domino|chipotle|five guys|popeyes|shake shack|chick-fil|denny|ihop|papa john|little caesars|checkers|sonic|arby|panda express/i;

// The seats round a domino table: [the angle round it, has a hat, smokes]. The view draws them (view/town/props.js).
export const DOMINO_SEATS = [[0, 1, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, 1], [-Math.PI / 2, 1, 0]];
/** Where the smoke of a table's cigars rises from: [[x, y, z], …] in the town's metres. */
export function cigarsOf(t) {
  const out = [];
  for (const [a, , smokes] of DOMINO_SEATS) {
    if (!smokes) continue;
    const r = 0.8 - 0.3; // the seat is 0.8 m out; the cigar's tip 0.3 m nearer the table
    out.push([t.x + Math.sin(a + t.rot) * r, 1.14, t.z + Math.cos(a + t.rot) * r]);
  }
  return out;
}

/**
 * The living things of a warm town: [{ k, x, z, rot, s, … }] with k one of
 *   'flamingo' (pose 0 standing on one leg, 1 feeding), 'gator' (id: its number among the town's, for the finds),
 *   'mangrove', 'domino' (a table with four men; `rot`).
 * `world` is the town's (sim/world.js), `graph` its roads, `marinas` its boat stations (kept clear).
 */
export function wildOf(town, world, graph, marinas = []) {
  if (!isWarm(town)) return [];
  const out = [];
  const b = world.bounds || town.bounds;
  const inTown = (x, z, m = 25) => x > b.minX + m && x < b.maxX - m && z > b.minZ + m && z < b.maxZ - m;
  const wet = (x, z) => world.waterAt(x, z) !== null;
  // Open land: no street, no house, no wall within r.
  const clear = (x, z, r) => world.free(x, z, r) && !world.collide(x, z, r).hit;
  const sands = (town.areas || []).filter((a) => a.k === 'sand').map((a) => ({ a, box: bbox(a.p) }));
  const onSand = (x, z) => sands.some(({ a, box }) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ && pointInRing(x, z, a.p));
  const byJetty = (x, z) => marinas.some((m) => Math.hypot(m.shore.x - x, m.shore.z - z) < 45);
  const r1 = (v) => Math.round(v * 10) / 10;
  const flocks = [];
  let gators = 0;
  let mangroves = 0;

  /** A flock of flamingos round a point at the water's edge: most in the shallows, a few on the bank. */
  const flock = (x, z, nx, nz, key) => {
    if (flocks.length >= WILD.flocks || flocks.some((f) => Math.hypot(f[0] - x, f[1] - z) < WILD.flockGap)) return;
    const n = 4 + Math.floor(unit(`fn${key}`) * 6);
    let put = 0;
    for (let i = 0; i < n; i++) {
      const along = (unit(`fa${key},${i}`) - 0.5) * 14;
      const out1 = 0.8 + unit(`fo${key},${i}`) * 5.5; // into the water
      const side = unit(`fs${key},${i}`) < 0.22 ? 1.6 : -out1; // (a few stay on the bank)
      const fx = x + nx * side - nz * along;
      const fz = z + nz * side + nx * along;
      if (side < 0 ? !wet(fx, fz) : wet(fx, fz) || !world.free(fx, fz, 0.6)) continue;
      out.push({ k: 'flamingo', x: r1(fx), z: r1(fz), rot: r1(unit(`fr${key},${i}`) * 6.283), s: r1(1.25 + unit(`fz${key},${i}`) * 0.4), pose: unit(`fp${key},${i}`) < 0.36 ? 1 : 0, inWater: side < 0 });
      put++;
    }
    if (put) flocks.push([x, z]);
  };

  for (const a of town.areas || []) {
    if (a.k !== 'water') continue;
    const size = Math.abs(signedArea(a.p));
    if (!a.sea && size < 250) continue;
    const rings = [a.p, ...(a.i || [])];
    // A pond or a canal has an alligator or a few; a bay of the map's own is too salt and too big.
    let here = a.sea || size > 80000 ? 0 : Math.max(1, Math.min(4, Math.round(size / 1500)));
    rings.forEach((ring, ri) => {
      walkLine(ring.concat(ring[0], ring[1]), 8, 4, (x, z, dx, dz, s) => {
        if (!inTown(x, z)) return;
        const left = wet(x + dz * 3, z - dx * 3);
        const right = wet(x - dz * 3, z + dx * 3);
        if (left === right) return;
        const nx = left ? -dz : dz; // toward the land
        const nz = left ? dx : -dx;
        const key = `${Math.round(x)},${Math.round(z)}`;
        const step = Math.round(s / 8);
        // The land behind: open (a wild shore) or not (a quay, a street, a garden wall).
        // (The shore itself is a wall to the world: the land is looked at from eight metres in.)
        const wild = clear(x + nx * 8, z + nz * 8, 6.5) && clear(x + nx * 20, z + nz * 20, 8);
        const sand = onSand(x + nx * 4, z + nz * 4);
        // In a swamp the alligators are everywhere: on the banks of the road and the levee and round the tree
        // islands, and swimming just off them with only the back and the eyes over the water. One in twelve is a
        // crocodile, paler and rarer.
        if (a.swamp && step % 7 === 3 && gators < WILD.swampGators && unit(`sg${key}`) < 0.125) {
          const swims = unit(`sw${key}`) < 0.3;
          const d = swims ? -(2.5 + unit(`sd${key}`) * 4) : 1.4;
          const gx = x + nx * d;
          const gz = z + nz * d;
          if (swims ? wet(gx, gz) : !wet(gx, gz) && world.free(gx, gz, 1.2)) {
            const rot = swims || unit(`gt${key}`) < 0.45 ? Math.atan2(-nx, nz) + (unit(`gw${key}`) - 0.5) * 1.6 : Math.atan2(dx, -dz) + (unit(`gb${key}`) < 0.5 ? 0 : Math.PI);
            const g = { k: 'gator', id: gators, x: r1(gx), z: r1(gz), rot: r1(rot), s: r1(0.6 + unit(`gs${key}`) * 0.45) };
            if (swims) g.low = 1;
            // (`to`: the water it slides into, five metres off its bank.)
            else if (wet(x - nx * 5, z - nz * 5)) g.to = [r1(x - nx * 5), r1(z - nz * 5)];
            if (unit(`gc${key}`) < 0.085) g.croc = 1;
            out.push(g);
            gators++;
          }
        }
        if (a.sea) {
          // Mangroves along a wild shore that is no beach: standing in the water at its edge.
          if (wild && !sand && !byJetty(x, z) && mangroves < WILD.mangroves && unit(`mg${key}`) < 0.6 && wet(x - nx * 1.6, z - nz * 1.6)) {
            const j = (unit(`mj${key}`) - 0.5) * 3;
            const mx = r1(x - nx * 1.4 - nz * j);
            const mz = r1(z - nz * 1.4 + nx * j);
            if (world.inSea(mx, mz)) {
              out.push({ k: 'mangrove', x: mx, z: mz, rot: r1(unit(`mr${key}`) * 6.283), s: r1(0.8 + unit(`ms${key}`) * 0.7) });
              mangroves++;
            }
          }
          // Flamingos where the sea is shallow and nobody is near: off a beach or a wild shore.
          if (step % 9 === 0 && (wild || sand) && !byJetty(x, z) && unit(`fl${key}`) < (sand ? 0.3 : 0.2) && wet(x - nx * 7, z - nz * 7)) flock(x, z, nx, nz, key);
          return;
        }
        // A pond, a lake, a canal: flamingos in the bigger ones, alligators on the banks.
        if (step % 6 === 0 && size > 500 && unit(`fl${key}`) < 0.3 && world.free(x + nx * 2, z + nz * 2, 1.5)) flock(x, z, nx, nz, key);
        if (step % 5 === 2 && here > 0 && gators < WILD.gators && unit(`ga${key}`) < 0.3 && world.free(x + nx * 1.6, z + nz * 1.6, 2.2) && !wet(x + nx * 1.6, z + nz * 1.6)) {
          // On the bank, along the water or nose to it.
          const along = Math.atan2(dx, -dz) + (unit(`gb${key}`) < 0.5 ? 0 : Math.PI);
          const rot = unit(`gt${key}`) < 0.4 ? Math.atan2(-nx, nz) : along + (unit(`gw${key}`) - 0.5) * 0.7;
          const g = { k: 'gator', id: gators, x: r1(x + nx * 1.5), z: r1(z + nz * 1.5), rot: r1(rot), s: r1(0.6 + unit(`gs${key}`) * 0.4) };
          if (wet(x - nx * 4, z - nz * 4)) g.to = [r1(x - nx * 4), r1(z - nz * 4)];
          out.push(g);
          gators++;
          here--;
        }
      });
      void ri;
    });
  }

  // Along a swamp's road the alligators lie on the verge, warming themselves (Robin, 2026-11-30: "gators around
  // the roads outside the city"): seen, and found, from the car.
  if (town.swamp) {
    (town.roads || []).forEach((r, ri) => {
      if (r.k !== 'major' || r.b) return;
      walkLine(r.p, 110, 40, (x, z, dx, dz, s) => {
        const key = `${ri},${Math.round(s)}`;
        if (!inTown(x, z, 40) || unit(`rg${key}`) > 0.55) return;
        const side = unit(`rs${key}`) < 0.5 ? 1 : -1;
        const d = r.w / 2 + 2.6 + unit(`rd${key}`) * 2.2;
        const gx = x + dz * side * d;
        const gz = z - dx * side * d;
        if (wet(gx, gz) || !world.free(gx, gz, 1.2)) return;
        const rot = Math.atan2(dx, -dz) + (unit(`rb${key}`) < 0.5 ? 0 : Math.PI) + (unit(`rw${key}`) - 0.5) * 0.9;
        const g = { k: 'gator', id: gators, x: r1(gx), z: r1(gz), rot: r1(rot), s: r1(0.55 + unit(`rz${key}`) * 0.4), verge: 1 };
        // (`cross`: the same place on the other verge, where it goes when it crosses the road.)
        const ox = x - dz * side * d;
        const oz = z + dx * side * d;
        if (!wet(ox, oz) && world.free(ox, oz, 1.2)) g.cross = [r1(ox), r1(oz)];
        out.push(g);
        gators++;
      });
    });
  }

  // The domino tables: on the pavement outside a café or a restaurant, here and there.
  const tables = [];
  for (const p of town.places || []) {
    if (p.t !== 'food' || tables.length >= WILD.tables || CHAINS.test(p.n || '')) continue;
    if (unit(`dom${Math.round(p.x)},${Math.round(p.z)}`) > 0.34) continue;
    const spot = graph ? spotFor(graph, p.x, p.z, 60) : null;
    if (!spot || spot.road.k === 'service' || spot.road.b) continue;
    // Out from the kerb, on the place's side of its street.
    let nx = Math.cos(spot.heading);
    let nz = Math.sin(spot.heading);
    if ((p.x - spot.x) * nx + (p.z - spot.z) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    const x = spot.x + nx * 4.6;
    const z = spot.z + nz * 4.6;
    if (wet(x, z) || !clear(x, z, 1.6) || tables.some((t) => Math.hypot(t.x - x, t.z - z) < WILD.tableGap)) continue;
    const t = { k: 'domino', x: r1(x), z: r1(z), rot: r1(spot.heading + (unit(`dr${tables.length}`) - 0.5) * 0.6), place: p.n || null };
    t.cigars = cigarsOf(t);
    tables.push(t);
    out.push(t);
  }
  return out;
}

/** The alligator within `r` metres of (x, z) that is not in `seen` (a set of ids), the nearest; or null. */
export function gatorNear(wild, x, z, seen, r = WILD.spot) {
  let best = null;
  let bestD = r;
  for (const w of wild || []) {
    if (w.k !== 'gator' || (seen && seen.has(w.id))) continue;
    const d = Math.hypot(w.x - x, w.z - z);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

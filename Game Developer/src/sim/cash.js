// Hidden cash (Robin, 2026-11-20: "Finding hidden cash at random areas when walking"): bundles of notes lying
// where a walker goes and a car does not: on footpaths, in parks, on squares and pitches. A few lie within a walk
// of the player at any time; one is seen only from near (it is hidden), taken by walking onto it, and when it is
// taken another turns up somewhere else after a while. Pure and seeded: this file says where they lie and when one
// is found; the money is the rules' (`foundCash`), the look is view/cash.js. The numbers are mine (Arthur, GD).

import { mulberry32 } from './rand.js';
import { pointInRing, bbox } from './geom.js';

export const CASH = {
  near: 8, // how many lie within `reach` of the player
  reach: 260, // metres
  apart: 45, // metres between two of them, at least
  far: 420, // one further off than this is forgotten
  away: 35, // none turns up nearer the player than this (nor in front of his eyes)
  see: 30, // metres from which one shows
  take: 1.4, // metres: walked onto
  again: 25, // seconds after one is taken before another turns up
  // What lies there: mostly small, now and then a fat one.
  amounts: [[100, 6], [200, 5], [300, 3], [500, 2], [1000, 1]],
  max: 1000,
};

/** The places in a town where a bundle may lie: [{ x, z }], the same on every phone. */
export function cashSpots(town, world, seed = 11) {
  const rng = mulberry32(seed);
  const out = [];
  const ok = (x, z) => !world.collide(x, z, 0.6).hit && !world.onRoad(x, z);
  // Along the footpaths, every 30 m or so, a step to the side.
  for (const r of town.roads || []) {
    if (r.k !== 'path' || r.b) continue;
    const p = r.p;
    let carried = 12 + rng() * 20;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const len = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
      while (carried < len) {
        const t = carried / len;
        const x = p[i] + (p[i + 2] - p[i]) * t + (rng() - 0.5) * 2;
        const z = p[i + 1] + (p[i + 3] - p[i + 1]) * t + (rng() - 0.5) * 2;
        if (ok(x, z)) out.push({ x, z });
        carried += 26 + rng() * 14;
      }
      carried -= len;
    }
  }
  // In the parks, on the squares and the pitches: a few each, by their size.
  for (const a of town.areas || []) {
    if (a.k !== 'park' && a.k !== 'plaza' && a.k !== 'pitch' && a.k !== 'wood') continue;
    const b = bbox(a.p);
    const n = Math.max(1, Math.min(6, Math.round(((b.maxX - b.minX) * (b.maxZ - b.minZ)) / 2500)));
    for (let k = 0, tries = 0; k < n && tries < n * 8; tries++) {
      const x = b.minX + rng() * (b.maxX - b.minX);
      const z = b.minZ + rng() * (b.maxZ - b.minZ);
      if (!pointInRing(x, z, a.p) || !ok(x, z)) continue;
      out.push({ x, z });
      k++;
    }
  }
  // A town with neither paths nor parks: beside its streets, well off the road.
  if (out.length < 12) {
    for (const r of town.roads || []) {
      if (!r.d || r.p.length < 4) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const dx = r.p[i + 2] - r.p[i];
        const dz = r.p[i + 3] - r.p[i + 1];
        const len = Math.hypot(dx, dz) || 1;
        for (const side of [-1, 1]) {
          const x = (r.p[i] + r.p[i + 2]) / 2 - (dz / len) * side * ((r.w || 7) / 2 + 4 + rng() * 6);
          const z = (r.p[i + 1] + r.p[i + 3]) / 2 + (dx / len) * side * ((r.w || 7) / 2 + 4 + rng() * 6);
          if (ok(x, z)) out.push({ x, z });
        }
      }
    }
  }
  return out;
}

export function createCash(town, world, { seed = 11 } = {}) {
  const rng = mulberry32(seed + 1);
  const spots = cashSpots(town, world, seed);
  const lying = []; // { id, i (its spot), x, z, amount }
  const used = new Set(); // spots that have had one lately
  let wait = 0;
  let nextId = 1;
  let first = true;

  function amount() {
    let r = rng() * CASH.amounts.reduce((t, [, w]) => t + w, 0);
    for (const [kr, w] of CASH.amounts) {
      r -= w;
      if (r < 0) return kr;
    }
    return CASH.amounts[0][0];
  }

  /** One more near the player, at a spot that has not had one lately and is clear of the others. */
  function lay(player, least) {
    if (used.size > spots.length * 0.7) used.clear();
    const start = Math.floor(rng() * spots.length);
    for (let k = 0; k < spots.length; k++) {
      const i = (start + k) % spots.length;
      const s = spots[i];
      if (used.has(i)) continue;
      const d = Math.hypot(s.x - player.x, s.z - player.z);
      if (d < least || d > CASH.reach) continue;
      if (lying.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < CASH.apart)) continue;
      used.add(i);
      lying.push({ id: nextId++, i, x: s.x, z: s.z, amount: amount() });
      return true;
    }
    return false;
  }

  return {
    spots,
    /** The bundles lying now: [{ id, x, z, amount }]. */
    lying,
    /**
     * One step. `player`: { x, z, onFoot }. Returns what was found: [{ t: 'found', amount, x, z }] (only on foot).
     */
    step(dt, player) {
      const events = [];
      // Far behind him they are forgotten; near him there are always some to find.
      for (let k = lying.length - 1; k >= 0; k--) if (Math.hypot(lying[k].x - player.x, lying[k].z - player.z) > CASH.far) lying.splice(k, 1);
      wait = Math.max(0, wait - dt);
      const near = lying.filter((c) => Math.hypot(c.x - player.x, c.z - player.z) <= CASH.reach).length;
      if (first) {
        // At a start the street is laid at once (from a little way off).
        for (let k = near; k < CASH.near; k++) if (!lay(player, 18)) break;
        first = false;
      } else if (near < CASH.near && wait <= 0) {
        lay(player, CASH.away);
        wait = CASH.again;
      }
      if (player.onFoot) {
        for (let k = lying.length - 1; k >= 0; k--) {
          const c = lying[k];
          if (Math.hypot(c.x - player.x, c.z - player.z) > CASH.take) continue;
          lying.splice(k, 1);
          wait = Math.max(wait, CASH.again);
          events.push({ t: 'found', amount: c.amount, x: c.x, z: c.z });
        }
      }
      return events;
    },
    /** The metres to the nearest one (Infinity when none lies). */
    nearest(x, z) {
      let d = Infinity;
      for (const c of lying) d = Math.min(d, Math.hypot(c.x - x, c.z - z));
      return d;
    },
  };
}

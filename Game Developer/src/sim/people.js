// The people (step 13 of the plan): walking the pavements of the streets near the player, on either side, turning at
// the corners, crossing at the zebra crossings now and then (the traffic stops for them). Never run over: a person the
// player's car comes at hops aside onto the pavement. They live near the player: one far away comes back on a street
// nearer, out of sight. Pure and seeded.

import { mulberry32 } from './rand.js';
import { pointOn } from './traffic.js';
import { distPointSeg } from './geom.js';

const NEAR = 220;
const FAR = 300;

export function createPeople(graph, spots = [], { seed = 2, count = 30 } = {}) {
  const rng = mulberry32(seed);
  const streets = graph.edges.filter((e) => e.len > 20 && (e.road.k === 'street' || e.road.k === 'major'));
  // Every stretch a person may walk on next from a node, either way (people walk one-way streets both ways).
  const touching = new Map();
  for (const e of streets) {
    for (const [n, fwd] of [[e.a, true], [e.b, false]]) {
      if (!touching.has(n)) touching.set(n, []);
      touching.get(n).push({ e: e.id, fwd });
    }
  }
  // The zebra crossings on the streets: the stretch and how far along it.
  const crossings = new Map();
  for (const sp of spots) {
    if (sp.k !== 'crossing') continue;
    let best = null;
    for (const e of streets) {
      const p = e.pts;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const c = distPointSeg(sp.x, sp.z, p[i], p[i + 1], p[i + 2], p[i + 3]);
        if (c.d < 4 && (!best || c.d < best.d)) best = { d: c.d, e: e.id, at: e.cum[i / 2] + c.t * (e.cum[i / 2 + 1] - e.cum[i / 2]) };
      }
    }
    if (best) {
      if (!crossings.has(best.e)) crossings.set(best.e, []);
      crossings.get(best.e).push(best.at);
    }
  }
  const people = [];

  function pose(p) {
    const e = graph.edges[p.e];
    const [x, z, dx, dz] = pointOn(e, Math.max(0, Math.min(e.len, p.s)), p.fwd);
    const off = (e.road.w / 2 + 1.5) * p.side + (p.cross || 0);
    p.x = x - dz * off + (p.ax || 0);
    p.z = z + dx * off + (p.az || 0);
    p.dx = dx;
    p.dz = dz;
    p.heading = p.crossing ? Math.atan2(-dz * -p.side, -(dx * -p.side)) : Math.atan2(dx, -dz);
  }

  // The streets near the player (found again when he has moved a block): see sim/traffic.js.
  let nearBy = { x: Infinity, z: Infinity, list: streets };
  function nearStreets(player) {
    if (Math.hypot(player.x - nearBy.x, player.z - nearBy.z) > 80) {
      const list = streets.filter((e) => Math.hypot((e.pts[0] + e.pts[e.pts.length - 2]) / 2 - player.x, (e.pts[1] + e.pts[e.pts.length - 1]) / 2 - player.z) < NEAR + e.len / 2);
      nearBy = { x: player.x, z: player.z, list: list.length ? list : streets };
    }
    return nearBy.list;
  }

  function spawn(p, player, first) {
    const from = nearStreets(player);
    for (let tries = 0; tries < 120; tries++) {
      const e = from[Math.floor(rng() * from.length)];
      const s = rng() * e.len;
      const fwd = rng() < 0.5;
      const [x, z] = pointOn(e, s, fwd);
      const d = Math.hypot(x - player.x, z - player.z);
      if (first ? d < NEAR && d > 15 : d < NEAR && d > 90) {
        Object.assign(p, { e: e.id, s, fwd, side: rng() < 0.5 ? 1 : -1, crossing: false, cross: 0, ax: 0, az: 0, hop: 0 });
        pose(p);
        return true;
      }
    }
    return false;
  }

  function init(player) {
    people.length = 0;
    for (let i = 0; i < count; i++) {
      const p = { id: i, v: 1.1 + rng() * 0.6, shirt: Math.floor(rng() * 10), phase: rng() * 6, walking: true };
      if (spawn(p, player, true)) people.push(p);
    }
  }

  function step(dt, player) {
    if (!people.length && count > 0) init(player);
    const fast = Math.abs(player.speed) > 2;
    for (const p of people) {
      if (Math.hypot(p.x - player.x, p.z - player.z) > FAR) {
        spawn(p, player, false);
        continue;
      }
      const e = graph.edges[p.e];
      if (p.crossing) {
        // Across the street, at a walk, then on along the other side.
        p.cross += p.v * dt * -p.side;
        const width = e.road.w + 3;
        if (Math.abs(p.cross) >= width) {
          p.side = -p.side;
          p.cross = 0;
          p.crossing = false;
        }
      } else {
        const before = p.s;
        p.s += p.v * dt;
        // A zebra crossing passed: across it now and then.
        const list = crossings.get(p.e);
        if (list) {
          for (const at0 of list) {
            const at = p.fwd ? at0 : e.len - at0;
            if (before < at && p.s >= at && rng() < 0.45) {
              p.s = at;
              p.crossing = true;
            }
          }
        }
        if (p.s >= e.len) {
          const node = p.fwd ? e.b : e.a;
          const next = (touching.get(node) || []).filter((o) => o.e !== p.e);
          const o = next.length ? next[Math.floor(rng() * next.length)] : { e: p.e, fwd: !p.fwd };
          p.s -= e.len;
          // Turning a corner keeps the person on the same hand of the walk.
          p.e = o.e;
          p.fwd = o.fwd;
        }
      }
      // The player's car coming: a hop aside, onto the pavement.
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (fast && d < 5) {
        const ux = (p.x - player.x) / (d || 1);
        const uz = (p.z - player.z) / (d || 1);
        p.ax = (p.ax || 0) + ux * 1.6;
        p.az = (p.az || 0) + uz * 1.6;
        p.hop = 0.45;
        if (p.crossing) {
          p.crossing = false;
          p.cross = 0;
        }
      }
      p.hop = Math.max(0, (p.hop || 0) - dt * 1.5);
      // The step aside fades back into the walk.
      p.ax = (p.ax || 0) * Math.max(0, 1 - dt * 0.6);
      p.az = (p.az || 0) * Math.max(0, 1 - dt * 0.6);
      pose(p);
    }
    return people;
  }

  return {
    people,
    step,
    /** A horn at (x, z): everyone within 30 m jumps. */
    honk(x, z) {
      for (const p of people) if (Math.hypot(p.x - x, p.z - z) < 30) p.hop = 0.35;
    },
    /** The people on the road (crossing), for the traffic to stop for. */
    onRoad: () => people.filter((p) => p.crossing),
    get crossings() {
      return crossings.size;
    },
    setCount(n) {
      count = n;
      if (n < people.length) people.length = n;
      else people.length = 0;
    },
  };
}

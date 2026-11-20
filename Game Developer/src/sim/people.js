// The people (step 13 of the plan): walking the pavements of the streets near the player, on either side, turning at
// the corners, crossing at the zebra crossings now and then (the traffic stops for them). Never run over: a person the
// player's car comes at hops aside onto the pavement. They live near the player: one far away comes back on a street
// nearer, out of sight. Pure and seeded.
//
// "På gatan": each has a look (data/looks.js); one may be scared and run (`scare`), stand a while (`stand`), or
// leave the pavement and go its own way (`free`: an alien that has shown itself, moved by sim/invasion.js) and come
// back to it (`rejoin`). `gen` counts how many people this one has been: a new one each time it comes back nearer.

import { mulberry32 } from './rand.js';
import { pointOn } from './traffic.js';
import { distPointSeg } from './geom.js';
import { lookOf } from '../data/looks.js';

const FLEE = 4.6; // m/s a scared person runs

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
  let born = 0;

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

  function spawn(p, player, first) {
    for (let tries = 0; tries < 120; tries++) {
      const e = streets[Math.floor(rng() * streets.length)];
      const s = rng() * e.len;
      const fwd = rng() < 0.5;
      const [x, z] = pointOn(e, s, fwd);
      const d = Math.hypot(x - player.x, z - player.z);
      if (first ? d < NEAR && d > 15 : d < NEAR && d > 90) {
        born++;
        Object.assign(p, { e: e.id, s, fwd, side: rng() < 0.5 ? 1 : -1, crossing: false, cross: 0, ax: 0, az: 0, hop: 0, gen: born, look: lookOf(Math.floor(rng() * 1e9)), speed: p.v, flee: 0, stand: 0, free: false, headTo: null, calm: false });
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
    // A car coming makes them hop aside; a man running by does not.
    const fast = !player.onFoot && Math.abs(player.speed) > 2;
    for (const p of people) {
      // One that goes its own way is somebody else's to move; far off it is forgotten like anybody.
      if (p.free) {
        if (Math.hypot(p.x - player.x, p.z - player.z) > FAR * 1.4) spawn(p, player, false);
        continue;
      }
      if (Math.hypot(p.x - player.x, p.z - player.z) > FAR) {
        spawn(p, player, false);
        continue;
      }
      const e = graph.edges[p.e];
      p.flee = Math.max(0, (p.flee || 0) - dt);
      if (p.stand > 0) {
        // Standing still (watching somebody).
        p.stand -= dt;
        p.speed = 0;
        p.hop = Math.max(0, (p.hop || 0) - dt * 1.5);
        continue;
      }
      const pace = p.flee > 0 ? FLEE : p.v;
      p.speed = pace;
      if (p.crossing) {
        // Across the street, at a walk, then on along the other side.
        p.cross += pace * dt * -p.side;
        const width = e.road.w + 3;
        if (Math.abs(p.cross) >= width) {
          p.side = -p.side;
          p.cross = 0;
          p.crossing = false;
        }
      } else {
        const before = p.s;
        p.s += pace * dt;
        // A zebra crossing passed: across it now and then.
        const list = crossings.get(p.e);
        if (list) {
          for (const at0 of list) {
            const at = p.fwd ? at0 : e.len - at0;
            if (before < at && p.s >= at && !p.flee && rng() < 0.45) {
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
      for (const p of people) {
        if (Math.hypot(p.x - x, p.z - z) >= 30) continue;
        // People jump at a horn. One that only stands and looks (`calm`: a hidden alien) gives itself away.
        if (p.calm && !p.free) {
          p.stand = 1.4;
          p.headTo = Math.atan2(x - p.x, -(z - p.z));
        } else p.hop = 0.35;
      }
    },
    /** The people on the road (crossing), for the traffic to stop for. */
    onRoad: () => people.filter((p) => p.crossing && !p.free),
    /** A person scared by something at (x, z): runs away from it along the street for `secs`. */
    scare(p, x, z, secs = 5) {
      if (p.free) return;
      // Walking towards it: about turn, on the same pavement.
      if (!p.crossing && p.dx * (p.x - x) + p.dz * (p.z - z) < 0) {
        p.fwd = !p.fwd;
        p.s = graph.edges[p.e].len - p.s;
        p.side = -p.side;
      }
      p.flee = secs;
      p.stand = 0;
      p.hop = 0.25;
      pose(p);
    },
    /** One that went its own way is back on the pavement nearest to where it stands, walking on as anybody. */
    rejoin(p) {
      let best = null;
      for (const e of streets) {
        const q = e.pts;
        for (let i = 0; i + 3 < q.length; i += 2) {
          const c = distPointSeg(p.x, p.z, q[i], q[i + 1], q[i + 2], q[i + 3]);
          if (!best || c.d < best.d) best = { d: c.d, e, at: e.cum[i / 2] + c.t * (e.cum[i / 2 + 1] - e.cum[i / 2]), side: (q[i + 2] - q[i]) * (p.z - q[i + 1]) - (q[i + 3] - q[i + 1]) * (p.x - q[i]) >= 0 ? 1 : -1 };
        }
      }
      if (!best) return;
      Object.assign(p, { e: best.e.id, s: best.at, fwd: true, side: best.side, crossing: false, cross: 0, ax: 0, az: 0, free: false, stand: 0, flee: 0, headTo: null, speed: p.v });
      pose(p);
    },
    /** Somebody new in this one's place, on a street out of sight. */
    respawn(p, player) {
      p.free = false;
      spawn(p, player, false);
    },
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

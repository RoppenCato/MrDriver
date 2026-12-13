// The people (step 13 of the plan): walking the pavements of the streets near the player, on either side, crossing
// at the zebra crossings now and then (the traffic stops for them), and nowhere else (Robin, 2026-11-20:
// "Pedestrians should mostly only be on sidewalks, and cross on övergångsställen"): at a corner a person keeps to
// the pavement he is on and follows it round the corner into the next street, so he walks round the blocks and
// never over a junction; at a street's dead end he turns back along the same pavement. A person the player's car
// comes at jumps aside; one it reaches all the same is thrown, lies a moment and gets up (`react`). They live near the player: one far away comes back on a street
// nearer, out of sight. Pure and seeded.

import { mulberry32 } from './rand.js';
import { pointOn, smoothOn } from './traffic.js';
import { distPointSeg } from './geom.js';

const NEAR = 220;
const REACT = 6; // metres ahead of the car a person sees it coming
const JUMP = 3.6; // m/s aside
const JUMP_TIME = 0.42;
const RUN = 3.4; // m/s back to his pavement
const HIT_SPEED = 2.5; // m/s: slower, the car only nudges him out of its way
const FAR = 300;

export function createPeople(graph, spots = [], { seed = 2, count = 30 } = {}) {
  const rng = mulberry32(seed);
  const walkable = graph.edges.filter((e) => e.road.k === 'street' || e.road.k === 'major');
  const streets = walkable.filter((e) => e.len > 20);
  // Every stretch a person may walk on next from a node, either way (people walk one-way streets both ways).
  const touching = new Map();
  for (const e of walkable) {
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
  const hits = [];
  const size = { W: 1.8, L: 4.2 }; // the player's vehicle
  const offOf = (e) => e.road.w / 2 + 1.5; // the middle of the pavement from the middle of the street

  /**
   * Where the pavement leads at the end of this stretch: the next stretch round the corner on the person's own
   * side, with how much of the corner is cut on each (`trim`, `lead`: the two pavements meet before the junction's
   * middle on the inside of a turn). Null at a dead end.
   */
  function round(p) {
    const e = graph.edges[p.e];
    const node = p.fwd ? e.b : e.a;
    const [, , dx, dz] = pointOn(e, e.len, p.fwd);
    let best = null;
    for (const o of touching.get(node) || []) {
      if (o.e === p.e) continue;
      const e2 = graph.edges[o.e];
      const [, , ex, ez] = pointOn(e2, 0, o.fwd);
      // The turn to the right, in radians; the person takes the street furthest round to his own side.
      const turn = Math.atan2(dx * ez - dz * ex, dx * ex + dz * ez) * p.side;
      if (!best || turn > best.turn) best = { e: o.e, fwd: o.fwd, turn };
    }
    if (!best) return null;
    const e2 = graph.edges[best.e];
    let trim = 0;
    let lead = 0;
    const sin = Math.sin(best.turn);
    if (best.turn > 0.2 && best.turn < 2.9) {
      // The two pavements' lines meet here: this far before the junction on this street, this far into the next.
      const o1 = offOf(e);
      const o2 = offOf(e2);
      lead = (o1 - o2 * Math.cos(best.turn)) / sin;
      trim = o2 * sin - lead * Math.cos(best.turn);
      trim = Math.max(0, Math.min(e.len * 0.45, trim));
      lead = Math.max(0, Math.min(e2.len * 0.45, lead));
    }
    return { ...best, trim, lead };
  }

  function pose(p) {
    const e = graph.edges[p.e];
    const [x, z, dx, dz] = smoothOn(e, Math.max(0, Math.min(e.len, p.s)), p.fwd, 2);
    const off = offOf(e) * p.side + (p.cross || 0);
    p.x = x - dz * off + (p.ax || 0);
    p.z = z + dx * off + (p.az || 0);
    p.dx = dx;
    p.dz = dz;
    p.ends = Math.min(p.s, e.len - p.s); // how far to the nearer end of his street (the screen lowers the kerb there)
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
        Object.assign(p, { e: e.id, s, fwd, side: rng() < 0.5 ? 1 : -1, crossing: false, cross: 0, ax: 0, az: 0, hop: 0, next: undefined, mode: undefined, tumble: 0, lie: 0, panic: false, walking: true, cool: 0 });
        pose(p);
        return true;
      }
    }
    return false;
  }

  /** Leaves a zebra crossing where he stands: what he had crossed becomes his step aside, so he does not jump. */
  function leaveCrossing(p) {
    if (!p.crossing) return;
    const ox = p.x;
    const oz = p.z;
    p.crossing = false;
    p.cross = 0;
    pose(p);
    p.ax = (p.ax || 0) + ox - p.x;
    p.az = (p.az || 0) + oz - p.z;
  }

  /**
   * What the player's car does to a person (Robin, 2026-12-13: "make walking people react to you, so they dont
   * just visually bounce weirdly when you hit them. They should jump to the side or be flown away if hit"; the
   * measures are mine). A car coming at him within REACT metres: one jump aside, across the car's way, with a
   * fright afterwards. A car that reaches him all the same (it was too fast, about 60 km/h dead on): he is thrown
   * the way the car goes, turns over in the air, lands, lies a moment, gets up and walks back to his pavement.
   * Toy figures: nobody is hurt. A car passing close by makes him start. `p.mode`: undefined walking, 'dodge',
   * 'fright', 'fly', 'down', 'up'. For the view: `hop` (metres up), `tumble` (radians head over heels), `lie`
   * (0..1 on his back), `panic`.
   */
  function react(p, dt, player) {
    const v = Math.abs(player.speed);
    const dirn = player.speed < 0 ? -1 : 1;
    const fx = Math.sin(player.heading) * dirn;
    const fz = -Math.cos(player.heading) * dirn;
    const rx = -fz;
    const rz = fx;
    const along = (p.x - player.x) * fx + (p.z - player.z) * fz;
    const side = (p.x - player.x) * rx + (p.z - player.z) * rz;
    const hw = size.W / 2;
    const hl = size.L / 2;
    const free = !p.mode || p.mode === 'dodge' || p.mode === 'fright';
    p.cool = Math.max(0, (p.cool || 0) - dt);
    if (free && !size.soft && v > HIT_SPEED && along > -hl && along < hl + 0.35 && Math.abs(side) < hw + 0.25) {
      // Hit: thrown ahead and a little aside, turning over.
      leaveCrossing(p);
      const s = side >= 0 ? 1 : -1;
      const out = 1 + rng() * 2.5;
      p.mode = 'fly';
      p.t = 0;
      p.vx = fx * v * 0.8 + rx * s * out;
      p.vz = fz * v * 0.8 + rz * s * out;
      p.vy = 3.2 + Math.min(6, v * 0.24);
      p.hop = Math.max(p.hop || 0, 0.25);
      p.spin = (5 + Math.min(9, v * 0.3)) * (rng() < 0.5 ? -1 : 1);
      p.tumble = 0;
      p.lie = 0;
      p.walking = false;
      p.panic = true;
      hits.push({ x: p.x, z: p.z, v });
    } else if (!p.mode && v > 2 && along > 0 && along < Math.min(REACT, 2.5 + v * 0.5) && Math.abs(side) < hw + 0.9) {
      // In the car's way: one jump across it, to the side he is already on.
      leaveCrossing(p);
      const s = Math.abs(side) > 0.08 ? Math.sign(side) : rng() < 0.5 ? -1 : 1;
      p.mode = 'dodge';
      p.t = 0;
      p.vx = rx * s * JUMP;
      p.vz = rz * s * JUMP;
      p.walking = false;
      p.panic = true;
    } else if (!p.mode && !p.cool && v > 6 && Math.hypot(p.x - player.x, p.z - player.z) < 3.2) {
      // A car close by at speed: a start, on the spot.
      p.mode = 'fright';
      p.t = 0.35;
      p.start = 0.3;
      p.walking = false;
      p.panic = true;
    }
    if (p.mode === 'dodge') {
      p.t += dt;
      p.ax = (p.ax || 0) + p.vx * dt;
      p.az = (p.az || 0) + p.vz * dt;
      p.hop = Math.sin(Math.min(1, p.t / JUMP_TIME) * Math.PI) * 0.55;
      if (p.t >= JUMP_TIME) {
        p.mode = 'fright';
        p.t = 0;
        p.hop = 0;
      }
    } else if (p.mode === 'fright') {
      p.t += dt;
      if (p.start) {
        p.start = Math.max(0, p.start - dt);
        p.hop = Math.sin((1 - p.start / 0.3) * Math.PI) * 0.22;
      }
      if (p.t >= 0.8) {
        p.mode = undefined;
        p.walking = true;
        p.panic = false;
        p.hop = 0;
        p.cool = 1.5;
      }
    } else if (p.mode === 'fly') {
      p.vy -= 9.81 * 1.3 * dt;
      p.hop += p.vy * dt;
      p.ax += p.vx * dt;
      p.az += p.vz * dt;
      p.tumble += p.spin * dt;
      if (p.hop <= 0) {
        p.hop = 0;
        if (p.vy < -4.5) {
          // One bounce.
          p.vy = -p.vy * 0.28;
          p.vx *= 0.55;
          p.vz *= 0.55;
          p.spin *= 0.5;
        } else {
          p.mode = 'down';
          p.t = 0;
          p.tumble = 0;
          p.lie = 1;
        }
      }
    } else if (p.mode === 'down') {
      p.t += dt;
      const k = Math.exp(-dt * 5);
      p.vx *= k;
      p.vz *= k;
      p.ax += p.vx * dt;
      p.az += p.vz * dt;
      if (p.t >= 1.3) {
        p.mode = 'up';
        p.t = 0;
      }
    } else if (p.mode === 'up') {
      p.t += dt;
      p.lie = Math.max(0, 1 - p.t / 0.5);
      if (p.t >= 0.5) {
        p.mode = undefined;
        p.lie = 0;
        p.walking = true;
        p.panic = false;
        p.cool = 2;
      }
    } else if ((p.hop || 0) > 0) {
      // (A horn's jump dies away.)
      p.hop = Math.max(0, p.hop - dt * 1.5);
    }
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
      if (p.mode) {
        // Jumping aside, in the air, down or getting up: no steps along the pavement meanwhile.
      } else if (p.crossing) {
        // Across the street, at a walk, then on along the other side.
        p.cross += p.v * dt * -p.side;
        const width = e.road.w + 3;
        if (Math.abs(p.cross) >= width) {
          p.side = -p.side;
          p.cross = 0;
          p.crossing = false;
          p.next = undefined; // the other pavement leads another way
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
        if (p.next === undefined) p.next = round(p);
        const nx = p.next;
        if (p.s >= e.len - (nx ? nx.trim : 0) && !p.crossing) {
          const ox = p.x;
          const oz = p.z;
          if (!nx) {
            // A dead end: back along the same pavement.
            p.s = Math.max(0, e.len - p.s);
            p.fwd = !p.fwd;
            p.side = -p.side;
          } else {
            p.s = nx.lead + Math.max(0, p.s - (e.len - nx.trim));
            p.e = nx.e;
            p.fwd = nx.fwd;
          }
          p.next = undefined;
          // What is left of the step between the two pavements (a bend's outside, streets of two widths) is walked,
          // not jumped: it fades out of the pose.
          p.ax = 0;
          p.az = 0;
          pose(p);
          p.ax = ox - p.x;
          p.az = oz - p.z;
          p.turned = 1;
        }
      }
      react(p, dt, player);
      // The step aside fades back into the walk.
      // (a corner's leftover is walked off at walking pace, a hop aside more slowly)
      const al = Math.hypot(p.ax || 0, p.az || 0);
      // (And from where he was thrown he runs back, at a run's pace at most.)
      const keep = p.mode ? 1 : al > 1e-6 ? Math.max(0, al - (p.turned ? p.v * dt : Math.min(al * 0.6, RUN) * dt)) / al : 0;
      p.ax = (p.ax || 0) * keep;
      p.az = (p.az || 0) * keep;
      if (al < 0.02) p.turned = 0;
      pose(p);
      p.back = !p.mode && !p.turned && al > 0.8;
      if (p.back) p.heading = Math.atan2(-p.ax, p.az);
    }
    return people;
  }

  return {
    people,
    step,
    /** A horn at (x, z): everyone within 30 m jumps. */
    honk(x, z) {
      for (const p of people) if (!p.mode && Math.hypot(p.x - x, p.z - z) < 30) p.hop = 0.35;
    },
    /** The people on the road (crossing), for the traffic to stop for. */
    onRoad: () => people.filter((p) => p.crossing),
    /** The people the player's car threw since the last call ({ x, z, v }), for a thump and a shake. */
    takeHits: () => hits.splice(0),
    /** The player's vehicle's width and length, metres; `soft`: a small one that throws nobody. */
    setVehicle(W, L, soft = false) {
      size.W = W;
      size.L = L;
      size.soft = soft;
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

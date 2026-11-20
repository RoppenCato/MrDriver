// The tram (Robin, 2026-11-20: "the tram, its route and its traditional colours"): the map's tram rails joined
// into one long way through town, and a few trams that run along it, stop now and then as at a stop, wait for the
// player's car on the rails ahead, and turn back where the rails end. A tram is solid: the player's car is pushed
// out of it. Pure and seeded.
import { mulberry32 } from './rand.js';

const SPEED = 9.5; // m/s, about 34 km/h
export const TRAM = { length: 15, width: 2.4 };
const STOP_EVERY = 420; // metres between its stops (the map's own stops are not in the file); mine
const STOP_FOR = 7; // seconds

/**
 * The longest way along the tram rails that can be found from the piece nearest the centre: { pts, cum, L }, or
 * null in a town with no tram. At each end of a piece it goes on along the piece that turns least; a piece is used
 * once.
 */
export function tramLine(town, maxLength = 9000) {
  const rails = (town.rails || []).filter((r) => r.k === 'tram' && r.p.length >= 4);
  if (!rails.length) return null;
  // The rails as points joined to their neighbours (a piece often meets another in its middle, at a switch).
  const key = (x, z) => `${Math.round(x * 2)},${Math.round(z * 2)}`;
  const nodes = new Map();
  const node = (x, z) => {
    const k = key(x, z);
    if (!nodes.has(k)) nodes.set(k, { k, x, z, to: [] });
    return nodes.get(k);
  };
  for (const r of rails) {
    for (let i = 2; i < r.p.length; i += 2) {
      const a = node(r.p[i - 2], r.p[i - 1]);
      const b = node(r.p[i], r.p[i + 1]);
      if (a === b) continue;
      if (!a.to.includes(b)) a.to.push(b);
      if (!b.to.includes(a)) b.to.push(a);
    }
  }
  // Start at the point nearest the town's middle.
  let start = null;
  for (const n of nodes.values()) if (n.to.length && (!start || Math.hypot(n.x, n.z) < Math.hypot(start.x, start.z))) start = n;
  if (!start) return null;
  const used = new Set();
  const edge = (a, b) => (a.k < b.k ? `${a.k}|${b.k}` : `${b.k}|${a.k}`);
  /** Walks from `a` to `b` and on, along the neighbour that turns least, a stretch of rail used once. */
  function walk(a, b, budget) {
    const out = [a.x, a.z];
    let L = 0;
    while (b && L < budget) {
      used.add(edge(a, b));
      L += Math.hypot(b.x - a.x, b.z - a.z);
      out.push(b.x, b.z);
      const hx = b.x - a.x;
      const hz = b.z - a.z;
      const hl = Math.hypot(hx, hz) || 1;
      let next = null;
      let bestDot = 0.3; // no sharper than about 70°: a tram does not turn on the spot
      for (const c of b.to) {
        if (c === a || used.has(edge(b, c))) continue;
        const dot = ((c.x - b.x) * hx + (c.z - b.z) * hz) / (hl * (Math.hypot(c.x - b.x, c.z - b.z) || 1));
        if (dot > bestDot) {
          bestDot = dot;
          next = c;
        }
      }
      a = b;
      b = next;
    }
    return out;
  }
  const forward = walk(start, start.to[0], maxLength / 2);
  // The other way from the start: the neighbour most nearly opposite the first.
  let other = null;
  let least = 0;
  for (const c of start.to) {
    if (c === start.to[0]) continue;
    const dot = (c.x - start.x) * (start.to[0].x - start.x) + (c.z - start.z) * (start.to[0].z - start.z);
    if (!other || dot < least) {
      other = c;
      least = dot;
    }
  }
  const back = other ? walk(start, other, maxLength / 2) : [start.x, start.z];
  const pts = [];
  for (let k = back.length / 2 - 1; k >= 1; k--) pts.push(back[k * 2], back[k * 2 + 1]);
  for (let k = 0; k < forward.length; k += 2) pts.push(forward[k], forward[k + 1]);
  const cum = [0];
  for (let k = 2; k < pts.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]));
  const L = cum[cum.length - 1];
  return L > 200 ? { pts, cum, L } : null;
}

/** The trams of a town on its line: { trams, line, step(dt, player), pushOut(x, z, r) }. `count` trams. */
export function createTrams(town, { seed = 5, count = 3 } = {}) {
  const line = tramLine(town);
  const rng = mulberry32(seed);
  const trams = [];
  if (!line) return { trams, line: null, step: () => trams, pushOut: (x, z) => ({ x, z, hit: false, nx: 0, nz: 0 }) };
  let hint = 0;
  const at = (s) => {
    s = Math.max(0, Math.min(line.L, s));
    if (line.cum[hint] > s) hint = 0;
    while (hint < line.cum.length - 2 && line.cum[hint + 1] < s) hint++;
    const l = line.cum[hint + 1] - line.cum[hint] || 1;
    const t = (s - line.cum[hint]) / l;
    const p = line.pts;
    return [p[hint * 2] + (p[hint * 2 + 2] - p[hint * 2]) * t, p[hint * 2 + 1] + (p[hint * 2 + 3] - p[hint * 2 + 1]) * t];
  };
  function pose(t) {
    // Its two bogies on the rails: the body between them, so it swings through a bend as a tram does.
    const a = at(t.s - (TRAM.length / 2 - 2) * t.dir);
    const b = at(t.s + (TRAM.length / 2 - 2) * t.dir);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    t.x = (a[0] + b[0]) / 2;
    t.z = (a[1] + b[1]) / 2;
    t.dx = (b[0] - a[0]) / l;
    t.dz = (b[1] - a[1]) / l;
    t.heading = Math.atan2(t.dx, -t.dz);
  }
  for (let i = 0; i < count; i++) {
    const t = { id: i, s: ((i + 0.3 + rng() * 0.4) / count) * line.L, dir: i % 2 ? -1 : 1, v: 0, wait: 0, nextStop: 0, x: 0, z: 0, dx: 0, dz: -1, heading: 0 };
    t.nextStop = t.s + t.dir * STOP_EVERY * (0.5 + rng());
    pose(t);
    trams.push(t);
  }

  function step(dt, player) {
    for (const t of trams) {
      let want = SPEED;
      // The end of the rails, or a stop: slowing to it.
      const toEnd = t.dir > 0 ? line.L - 8 - t.s : t.s - 8;
      const toStop = (t.nextStop - t.s) * t.dir;
      const brakeTo = Math.max(0, Math.min(toEnd, toStop > 0 ? toStop : Infinity));
      want = Math.min(want, Math.sqrt(2 * 1.2 * brakeTo) + 0.2);
      // The player's car on the rails ahead: it waits (and rings its bell, the view's to do).
      if (player) {
        const rx = player.x - t.x;
        const rz = player.z - t.z;
        const ahead = rx * t.dx + rz * t.dz;
        const side = Math.abs(rx * -t.dz + rz * t.dx);
        t.blocked = ahead > 0 && ahead < TRAM.length / 2 + 40 && side < 2.4;
        // To a stop five metres short of him, by what its brakes can still lose.
        if (t.blocked) want = Math.min(want, Math.sqrt(2 * 2.2 * Math.max(0, ahead - TRAM.length / 2 - 5)));
      }
      if (t.wait > 0) {
        t.wait -= dt;
        want = 0;
      }
      t.v = want > t.v ? Math.min(want, t.v + 1.1 * dt) : Math.max(want, t.v - 3 * dt);
      t.s += t.v * dt * t.dir;
      if (toEnd <= 0.5 && t.v < 0.3 && t.wait <= 0) {
        // The end of the line: a pause, and back.
        t.dir = -t.dir;
        t.wait = STOP_FOR * 1.5;
        t.nextStop = t.s + t.dir * STOP_EVERY;
      } else if (toStop <= 0.5 && toStop > -5 && t.v < 0.3 && t.wait <= 0) {
        t.wait = STOP_FOR;
        t.nextStop = t.s + t.dir * STOP_EVERY;
      } else if (toStop < -5) t.nextStop = t.s + t.dir * STOP_EVERY;
      pose(t);
    }
    return trams;
  }

  /** Pushes a circle (an end of the player's car) out of the trams: { x, z, hit, nx, nz }. */
  function pushOut(x, z, r) {
    let px = x;
    let pz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    const half = TRAM.length / 2 - TRAM.width / 2;
    for (const t of trams) {
      const rx = px - t.x;
      const rz = pz - t.z;
      if (Math.abs(rx) > 12 || Math.abs(rz) > 12) continue;
      const a = Math.max(-half, Math.min(half, rx * t.dx + rz * t.dz));
      const qx = rx - t.dx * a;
      const qz = rz - t.dz * a;
      const d = Math.hypot(qx, qz);
      const want = TRAM.width / 2 + r;
      if (d >= want) continue;
      const ux = d > 1e-4 ? qx / d : -t.dz;
      const uz = d > 1e-4 ? qz / d : t.dx;
      px += ux * (want - d);
      pz += uz * (want - d);
      nx += ux;
      nz += uz;
      hit = true;
    }
    const l = Math.hypot(nx, nz) || 1;
    return { x: px, z: pz, hit, nx: nx / l, nz: nz / l };
  }

  return { trams, line, step, pushOut };
}

/** The world with the trams in it: solid, like a wall that moves. */
export function withTrams(world, trams) {
  if (!trams || !trams.line) return world;
  return {
    ...world,
    collide(x, z, r) {
      const a = world.collide(x, z, r);
      const b = trams.pushOut(a.x, a.z, r);
      if (!b.hit) return a;
      return { x: b.x, z: b.z, hit: true, nx: b.nx, nz: b.nz };
    },
  };
}

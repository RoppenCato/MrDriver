// Ramps to jump from and a skatepark (Robin, 2026-11-21: asked what to do next and offered "A skatepark and ramps.
// Somewhere to use the jump: ramps, rails and a bowl in one of the big parks", he said "Do 4, 5 and 8"). A ramp is a
// wedge on the ground: `rampHeight` adds its height to the ground under the wheels, and what drives up it and off
// its high end is in the air, a board or a car alike (the view's own jump: view/playerCar.js). Nothing here is a
// wall. They stand on the town's squares and car parks, which are paved, clear of trees and count as road. One of
// them, the nearest big one to the start, is the skatepark: two quarter pipes, a box to ride over, two kickers and
// a rail. Where they stand, their sizes and how many are mine (Arthur, GD). Pure: the same for every player.
import { pointInRing, signedArea } from './geom.js';

/** A ramp's height over its foot at `t` (0 its foot .. 1 its high end), as a share of its height. */
export function profileAt(profile, t) {
  if (t < 0 || t > 1) return 0;
  if (profile === 'quarter') return t * t; // a quarter pipe: flat at the foot, steep at the lip
  if (profile === 'box') return t < 1 / 3 ? t * 3 : t > 2 / 3 ? (1 - t) * 3 : 1; // up, across, down
  return t; // a kicker
}

/** The height a ramp adds at (x, z), metres: the highest of those that cover the point, 0 beside them all. */
export function rampHeight(ramps, x, z) {
  let best = 0;
  for (const r of ramps) {
    const dx = x - r.x;
    const dz = z - r.z;
    if (Math.abs(dx) > r.reach || Math.abs(dz) > r.reach) continue;
    const along = dx * r.fx + dz * r.fz;
    if (along < 0 || along > r.len) continue;
    const across = dx * -r.fz + dz * r.fx;
    if (Math.abs(across) > r.w / 2) continue;
    const h = r.h * profileAt(r.profile, along / r.len);
    if (h > best) best = h;
  }
  return best;
}

// How a ramp is ridden (Robin, 2026-12-22, of the skate park: "the character just jumps automatically when touching
// a ramp. It should be from the velocity, angles etc", and of the quarter pipes: "more like in a skategame where
// you swing up in the air and can do a trick, then land back down in the ramp"). Three rules, all pure:
// a ramp's back and sides are a ledge that stops what rolls into them; a slope takes speed from a rider going up
// and gives it back going down; and a rider who reaches a quarter pipe's lip goes straight up from it with the
// speed he came with, turns in the air and comes down into the same ramp. The numbers are mine.

/** How much of a rider's speed up a quarter pipe sends him up off its lip, and the most it can be (m/s). */
export const LIP_SHARE = 0.62;
export const LIP_MAX = 5.5;

/** A step up higher than this, steeper than a wall's lean, is a ledge: nothing rolls up it. */
export const LEDGE = 0.3;

/** True when going from (x0, z0) to (x1, z1) on the ground would climb a ledge of a ramp. */
export function rampLedge(ramps, x0, z0, x1, z1) {
  const rise = rampHeight(ramps, x1, z1) - rampHeight(ramps, x0, z0);
  if (rise <= LEDGE) return false;
  const d = Math.hypot(x1 - x0, z1 - z0);
  return rise > d * 3;
}

/** How steeply the ramps rise along `heading` at (x, z): metres up a metre forward, 0 on the flat, at most 1.2. */
export function rampSlope(ramps, x, z, heading, d = 0.2) {
  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);
  const s = (rampHeight(ramps, x + fx * d, z + fz * d) - rampHeight(ramps, x - fx * d, z - fz * d)) / (2 * d);
  return Math.max(-1.2, Math.min(1.2, s));
}

/** What a slope does to a rider's speed along his heading in a second, m/s²: gravity's share down the slope. */
export function slopePull(slope, g = 9.81) {
  return (-g * slope) / Math.hypot(1, slope);
}

/**
 * The quarter pipe whose lip a rider at (x, z) moving along `way` (the heading he moves in) has reached: on it,
 * within `near` metres of its top, and going up it. `{ ramp, along, across }` or null.
 */
export function lipOf(ramps, x, z, way, near = 0.5) {
  for (const r of ramps) {
    if (r.profile !== 'quarter') continue;
    const dx = x - r.x;
    const dz = z - r.z;
    const along = dx * r.fx + dz * r.fz;
    if (along < r.len - near || along > r.len) continue;
    const across = dx * -r.fz + dz * r.fx;
    if (Math.abs(across) > r.w / 2) continue;
    if (Math.sin(way) * r.fx + -Math.cos(way) * r.fz < 0.3) continue; // along the lip or down it: no
    return { ramp: r, along, across };
  }
  return null;
}

/**
 * A rider's flight off a quarter pipe's lip, from the speed and the way he came with: `up` m/s straight up,
 * `side` m/s along the lip (he drifts that way in the air), `out` the heading he comes down with (his way turned
 * back in the ramp, as a ball off a wall), `seconds` in the air under gravity `g`.
 */
export function lipFlight(ramp, way, speed, g = 9.81 * 1.25) {
  const dx = Math.sin(way);
  const dz = -Math.cos(way);
  const f = dx * ramp.fx + dz * ramp.fz;
  // (Robin, 2026-12-22: "The quarter pipes throw you too high": 0.62 of the speed, was 0.95, and never more than
  // 5.5 m/s, which is 1.2 m over the lip.)
  const up = Math.min(LIP_MAX, Math.max(1.6, Math.abs(speed) * f * LIP_SHARE));
  const side = Math.abs(speed) * (dx * -ramp.fz + dz * ramp.fx);
  const ox = dx - 2 * f * ramp.fx;
  const oz = dz - 2 * f * ramp.fz;
  return { up, side, out: Math.atan2(ox, -oz), seconds: (2 * up) / g };
}

/** A rail's bar over the ground, metres, when it says nothing itself. */
export const RAIL_H = 0.44;

/**
 * The rail a board over (x, z) can grind (Robin, 2026-11-21: "there should be rails to grind on with the
 * skateboard"): within `reach` of its bar and along it, going more or less its way. `{ rail, u, dir }`: `u` metres
 * from the rail's middle along its heading, `dir` +1 with its heading or -1 against it. Null when there is none.
 */
export function railCatch(rails, x, z, heading, reach = 0.6, maxAngle = 0.8) {
  for (const rail of rails) {
    const dx = x - rail.x;
    const dz = z - rail.z;
    if (Math.abs(dx) > rail.len || Math.abs(dz) > rail.len) continue;
    const fx = Math.sin(rail.heading);
    const fz = -Math.cos(rail.heading);
    const u = dx * fx + dz * fz;
    if (Math.abs(u) > rail.len / 2) continue;
    if (Math.abs(dx * -fz + dz * fx) > reach) continue;
    const cos = Math.sin(heading) * fx + -Math.cos(heading) * fz;
    if (Math.abs(cos) < Math.cos(maxAngle)) continue; // across it: no grind
    return { rail, u, dir: cos >= 0 ? 1 : -1 };
  }
  return null;
}

/**
 * A grind, one step on: the board slides along the bar, losing a little speed. `g` is `{ rail, u, dir, v }`;
 * gives `{ u, v, x, z, heading, on }`, `on` false when it has run off the end or all but stopped.
 */
export function railStep(g, dt) {
  const v = g.v * (1 - 0.12 * dt);
  const u = g.u + g.dir * v * dt;
  const fx = Math.sin(g.rail.heading);
  const fz = -Math.cos(g.rail.heading);
  return { u, v, x: g.rail.x + fx * u, z: g.rail.z + fz * u, heading: g.rail.heading + (g.dir < 0 ? Math.PI : 0), on: Math.abs(u) <= g.rail.len / 2 && v > 1.2 };
}

/** True when (x, z) is over a rail's bar (for the height the board stands at while it grinds). */
export function overRail(rail, x, z, reach = 0.6) {
  const dx = x - rail.x;
  const dz = z - rail.z;
  const fx = Math.sin(rail.heading);
  const fz = -Math.cos(rail.heading);
  return Math.abs(dx * fx + dz * fz) <= rail.len / 2 && Math.abs(dx * -fz + dz * fx) <= reach;
}

/** A ramp: its foot's middle at (x, z), going up along `heading` for `len` metres, `w` wide, `h` high. */
export function makeRamp(x, z, heading, len, w, h, profile = 'kicker', park = false) {
  return { x, z, heading, fx: Math.sin(heading), fz: -Math.cos(heading), len, w, h, profile, park, reach: len + w };
}

const centroid = (p) => {
  let x = 0;
  let z = 0;
  for (let k = 0; k < p.length; k += 2) {
    x += p[k];
    z += p[k + 1];
  }
  return [x / (p.length / 2), z / (p.length / 2)];
};

/** The direction of a ring's longest side, as a heading. */
function longSide(p) {
  let best = 0;
  let h = 0;
  for (let k = 0; k < p.length; k += 2) {
    const j = (k + 2) % p.length;
    const dx = p[j] - p[k];
    const dz = p[j + 1] - p[k + 1];
    const l = Math.hypot(dx, dz);
    if (l > best) {
      best = l;
      h = Math.atan2(dx, -dz);
    }
  }
  return h;
}

/**
 * The town's ramps: { park: { x, z, heading, len, w, name } | null, ramps: [...], rails: [{ x, z, heading, len }] }.
 * `clear(x, z)` says nothing stands there (the world's collide).
 */
export function rampsOf(town, clear = () => true) {
  const c = town.spawn || { x: 0, z: 0 };
  const lots = (town.areas || [])
    .filter((a) => (a.k === 'plaza' || a.k === 'parking') && a.p && a.p.length >= 6)
    .map((a) => ({ a, c: centroid(a.p), size: Math.abs(signedArea(a.p)), heading: longSide(a.p) }))
    .map((l) => ({ ...l, d: Math.hypot(l.c[0] - c.x, l.c[1] - c.z) }));
  /** True when a rectangle (len along the heading, w across) round (x, z) lies inside the lot and is clear. */
  const fits = (lot, x, z, heading, len, w) => {
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        const px = x + fx * (len / 2) * (i / 2) - fz * (w / 2) * (j / 2);
        const pz = z + fz * (len / 2) * (i / 2) + fx * (w / 2) * (j / 2);
        if (!pointInRing(px, pz, lot.a.p) || !clear(px, pz)) return false;
      }
    }
    return true;
  };
  const ramps = [];
  const rails = [];
  let park = null;
  // The skatepark: the nearest lot to the start that holds 36 by 20 metres, a little way off (not on his doorstep).
  const L = 36;
  const W = 20;
  for (const lot of lots.filter((l) => l.size >= 1100 && l.d > 150).sort((a, b) => a.d - b.d)) {
    const [x, z] = lot.c;
    if (!fits(lot, x, z, lot.heading, L + 6, W + 4)) continue;
    const h = lot.heading;
    const fx = Math.sin(h);
    const fz = -Math.cos(h);
    const at = (u, v) => [x + fx * u - fz * v, z + fz * u + fx * v];
    park = { x, z, heading: h, len: L, w: W, name: 'Skateparken', lot: lot.a };
    // A quarter pipe at each end, rising outward; a box down one side; two kickers facing each other; a rail.
    ramps.push(makeRamp(...at(L / 2 - 3.2, 0), h, 3.2, W - 4, 1.5, 'quarter', true));
    ramps.push(makeRamp(...at(-(L / 2 - 3.2), 0), h + Math.PI, 3.2, W - 4, 1.5, 'quarter', true));
    ramps.push(makeRamp(...at(-4.5, -5), h, 9, 4.5, 0.75, 'box', true));
    ramps.push(makeRamp(...at(-7, 5.5), h, 2.6, 3.2, 0.75, 'kicker', true));
    ramps.push(makeRamp(...at(7, 5.5), h + Math.PI, 2.6, 3.2, 0.75, 'kicker', true));
    // Three rails (Robin, 2026-11-21: "rails to grind"): one in the middle, a long low one beside it, and a high
    // one between the two kickers, to land on from a kicker.
    for (const [u, v, len, rh] of [[0, 0.6, 7, RAIL_H], [0, 2.6, 11, 0.3], [0, 5.5, 5, 0.6]]) {
      const [rx, rz] = at(u, v);
      rails.push({ x: rx, z: rz, heading: h, len, h: rh, park: true });
    }
    break;
  }
  // A ramp on other squares and car parks, a quarter of a kilometre apart at least: every third a big one, for cars.
  let n = 0;
  for (const lot of lots.filter((l) => l.size >= 500 && l.a !== (park && park.lot)).sort((a, b) => a.d - b.d)) {
    if (n >= 36) break;
    const [x, z] = lot.c;
    if (park && Math.hypot(x - park.x, z - park.z) < 120) continue;
    if (ramps.some((r) => !r.park && Math.hypot(r.x - x, r.z - z) < 250)) continue;
    const big = n % 3 === 2 && lot.size >= 1200;
    const len = big ? 6 : 2.8;
    const w = big ? 5 : 3.4;
    if (!fits(lot, x, z, lot.heading, len + (big ? 26 : 10), w + 2)) continue;
    ramps.push(makeRamp(x - Math.sin(lot.heading) * (len / 2), z + Math.cos(lot.heading) * (len / 2), lot.heading, len, w, big ? 1.5 : 0.8));
    // A rail beside a small ramp, where the lot has the room for it and a run-up.
    if (!big) {
      const rx = x + Math.cos(lot.heading) * 4;
      const rz = z + Math.sin(lot.heading) * 4;
      if (fits(lot, rx, rz, lot.heading, 16, 1.6)) rails.push({ x: rx, z: rz, heading: lot.heading, len: 6, h: RAIL_H });
    }
    n++;
  }
  return { park, ramps, rails };
}

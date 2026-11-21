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
    const [rx, rz] = at(0, 0.6);
    rails.push({ x: rx, z: rz, heading: h, len: 7 });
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
    n++;
  }
  return { park, ramps, rails };
}

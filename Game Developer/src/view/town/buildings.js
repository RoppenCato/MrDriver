// The buildings into the tiles (step 3 of the plan: "roundness and ambience"): walls with windows in white frames (a
// mask the wall material reads; lit here and there at night), a darker foot; roofs that overhang the walls (a gable
// with a chimney on a rectangular house, a hip on another small one, flat behind a parapet on the big ones); white
// corner boards on the wooden houses; a front door on the side facing the street; shop fronts with big windows and a
// striped awning on shops; balconies on apartment blocks; soft shade on the ground round each building. A landmark
// shop or the station wears its sign's colour on the roof. Also the fences, hedges and walls of the map.
import * as THREE from 'three';
import { signedArea, ribbon } from '../../sim/geom.js';
import { unit } from '../../sim/rand.js';
import { UP, scaled, jitter, addPolygon, subdivide } from './kit.js';
import { signColors, BRAND_ROOF } from './signs.js';

export const WINDOW_TILE = 3; // metres of wall per window, sideways and up
const FOOT = 0.4; // the plinth under the lowest floor
const SILL = 0.195; // where a window's sill sits in its row, as a share of the row (the mask)

/**
 * The floors of a house (Robin, 2026-11-21: "check that houses look correct with heights, roofs etc. Check that
 * windows arent clipping in the ground"): whole rows of windows between the plinth and the eaves, each row as tall
 * as it must be to fill the wall, so no window is cut by the roof. { floors, rowH } in metres.
 */
export function floorsOf(h) {
  const floors = Math.max(1, Math.round((h - FOOT) / WINDOW_TILE));
  return { floors, rowH: Math.max(2.2, (h - FOOT) / floors) };
}

/** How many rows of a wall the ground hides: the first row whose sill is 0.3 m clear of the highest ground. */
export function buriedRows(lift, rowH) {
  return Math.max(0, Math.ceil((lift + 0.3 - FOOT) / rowH - SILL - 1e-9));
}

/**
 * The box round a small house that is not a plain rectangle (an L, a house with a porch): its four corners, the
 * long sides first, when the house fills most of it; a gable roof then lies over the box. Null for anything else.
 */
export function roofBox(b, area) {
  if (b.i || b.h >= 14 || area >= 400 || area < 12 || b.t) return null;
  if (!(b.c <= 3 || (b.c === 6 && area < 150))) return null;
  const p = b.p;
  const n = p.length / 2;
  let best = null;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ex = p[2 * j] - p[2 * i];
    const ez = p[2 * j + 1] - p[2 * i + 1];
    const l = Math.hypot(ex, ez);
    if (l < 1) continue;
    const ux = ex / l;
    const uz = ez / l;
    let a0 = Infinity;
    let a1 = -Infinity;
    let c0 = Infinity;
    let c1 = -Infinity;
    for (let k = 0; k < n; k++) {
      const a = p[2 * k] * ux + p[2 * k + 1] * uz;
      const c = -p[2 * k] * uz + p[2 * k + 1] * ux;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      c0 = Math.min(c0, c);
      c1 = Math.max(c1, c);
    }
    const boxArea = (a1 - a0) * (c1 - c0);
    if (!best || boxArea < best.boxArea) best = { boxArea, ux, uz, a0, a1, c0, c1 };
  }
  if (!best || area / best.boxArea < 0.62) return null;
  const { ux, uz, a0, a1, c0, c1 } = best;
  const P = (a, c) => [a * ux - c * uz, a * uz + c * ux];
  const C = [P(a0, c0), P(a1, c0), P(a1, c1), P(a0, c1)];
  return a1 - a0 >= c1 - c0 ? C : [C[1], C[2], C[3], C[0]];
}
const BARRIER_HEIGHT = { fence: 1.2, wall: 1.4, hedge: 1.5 };
const SHOP_TYPES = new Set(['shop', 'supermarket', 'food', 'pharmacy', 'dealer', 'garage', 'carwash', 'fuel', 'hotel', 'culture']);
const EAVE = 0.45; // how far a roof overhangs its walls

/** True when the ring turns the same way at every corner. */
export function isConvex(p) {
  const n = p.length / 2;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const ax = p[2 * i];
    const az = p[2 * i + 1];
    const bx = p[(2 * i + 2) % (2 * n)];
    const bz = p[(2 * i + 3) % (2 * n)];
    const cx = p[(2 * i + 4) % (2 * n)];
    const cz = p[(2 * i + 5) % (2 * n)];
    const cross = (bx - ax) * (cz - bz) - (bz - az) * (cx - bx);
    if (Math.abs(cross) < 1e-6) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** The lowest ground under a ring's corners: a building stands on it, dug into the slope behind. */
export function baseOf(p, hAt) {
  let base = Infinity;
  for (let i = 0; i < p.length; i += 2) base = Math.min(base, hAt(p[i], p[i + 1]));
  return Number.isFinite(base) ? base - 0.1 : 0;
}

export function centroid(p) {
  let x = 0;
  let z = 0;
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    x += p[2 * i];
    z += p[2 * i + 1];
  }
  return [x / n, z / n];
}

/** What roof a footprint gets. */
export function roofKind(b) {
  const n = b.p.length / 2;
  const area = Math.abs(signedArea(b.p));
  const convex = !b.i && n <= 6 && isConvex(b.p);
  if (convex && n === 4 && area < 400 && b.h < 14) return 'gable';
  if (convex && area < 260 && b.h < 14) return 'hip';
  return 'flat';
}

/** The edge of a ring whose middle is nearest a drivable road: { i, mx, mz, nx, nz (outward), len, d }, or null. */
function streetEdge(p, sign, index, maxD = 30) {
  const n = p.length / 2;
  let best = null;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = p[2 * i];
    const az = p[2 * i + 1];
    const bx = p[2 * j];
    const bz = p[2 * j + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 2.5) continue;
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    const near = index.nearest(mx, mz, maxD);
    if (!near) continue;
    const nx = (sign * (bz - az)) / len;
    const nz = (-sign * (bx - ax)) / len;
    // The edge must face the road, not turn its back on it.
    if ((near.cx - mx) * nx + (near.cz - mz) * nz < 0) continue;
    if (!best || near.d < best.d) best = { i, ax, az, bx, bz, mx, mz, nx, nz, len, d: near.d };
  }
  return best;
}

/** One building's walls, roof and details into the builders. Returns the wall top. */
/**
 * An open roof (a petrol station's canopy, a carport, a bus shelter's roof; `b.o` the underside's height): a slab
 * on slim posts at its corners, which a car drives under (the world gives it no wall). Returns the slab's top.
 */
function addOpenRoof(B, b, index, hAt, look) {
  const { roofs } = B;
  const base = baseOf(b.p, hAt);
  const bottom = base + b.o;
  const top = Math.max(bottom + 0.35, base + b.h);
  const color = b.t && BRAND_ROOF.has(b.t) ? new THREE.Color(signColors(b.n, b.t)[0]) : jitter(look.roofs[b.c] || look.roofs[0], 0.07, `r${index}`);
  const under = scaled(new THREE.Color(0xf2efe8), 0.92); // the underside: pale, lit by the lamps at night in life
  const edge = scaled(color, 0.9);
  const p = b.p;
  const m = p.length / 2;
  const sign = signedArea(p) > 0 ? 1 : -1;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    const want = [sign * (p[2 * j + 1] - p[2 * i + 1]), 0, -sign * (p[2 * j] - p[2 * i])];
    roofs.wall([p[2 * i], bottom, p[2 * i + 1]], [p[2 * j], bottom, p[2 * j + 1]], top - bottom, want, edge);
  }
  addPolygon(roofs, p, b.i, top, color);
  addPolygon(roofs, p, b.i, bottom, under, [0, -1, 0]);
  // The posts: at the corners, a little in, up to eight (the sharpest corners first).
  const corners = [];
  for (let i = 0; i < m; i++) {
    const h = (i + m - 1) % m;
    const j = (i + 1) % m;
    const ax = p[2 * i] - p[2 * h];
    const az = p[2 * i + 1] - p[2 * h + 1];
    const bx = p[2 * j] - p[2 * i];
    const bz = p[2 * j + 1] - p[2 * i + 1];
    const turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    corners.push([turn, i]);
  }
  corners.sort((a, c) => c[0] - a[0]);
  const [cx, cz] = centroid(p);
  for (const [turn, i] of corners.slice(0, 8)) {
    if (turn < 0.4) continue;
    // Half a metre in from the corner, toward the middle.
    const f = Math.min(0.3, 0.5 / Math.max(0.5, Math.hypot(cx - p[2 * i], cz - p[2 * i + 1])));
    const x = p[2 * i] + (cx - p[2 * i]) * f;
    const z = p[2 * i + 1] + (cz - p[2 * i + 1]) * f;
    const g = hAt(x, z);
    roofs.box(x, g - 0.2, z, 0.3, bottom - g + 0.2, 0.3, scaled(new THREE.Color(0xd9d9d9), 0.9));
  }
  return top;
}

export function addBuilding(B, b, index, hAt, look, roadIdx, opts) {
  if (b.o) return addOpenRoof(B, b, index, hAt, look);
  const { walls, roofs, ao, spot } = B;
  // A tower (over 45 m) in a town whose look has glass for them (Miami): pale blue, sea green, white, silver.
  const tower = look.glass && b.h > 45;
  const wallColor = tower ? jitter(look.glass[Math.floor(unit(`gl${index}`) * look.glass.length)], 0.04, `w${index}`) : jitter(look.walls[b.c] || look.walls[0], 0.07, `w${index}`);
  const darkWall = scaled(wallColor, 0.72);
  const stoneBase = !tower && !b.t && unit(`st${index}`) < 0.6;
  const stoneColor = jitter(new THREE.Color(0xc9c2b2), 0.05, `sb${index}`);
  const roof = b.t && BRAND_ROOF.has(b.t) ? new THREE.Color(signColors(b.n, b.t)[0]) : jitter(look.roofs[b.c] || look.roofs[0], 0.07, `r${index}`);
  const base = baseOf(b.p, hAt);
  const floor = base - 1.5;
  const top = base + b.h;
  const area = Math.abs(signedArea(b.p));
  const kind = roofKind(b);
  const { floors: floorCount, rowH } = floorsOf(b.h);
  const parapet = kind === 'flat' && b.h >= 7 && area >= 150 ? 0.3 : 0;
  const wallTop = top + parapet;
  walls.currentSeed = index;

  const rings = [{ p: b.p, hole: false }];
  for (const hole of b.i || []) rings.push({ p: hole, hole: true });
  const outward = (p, i, sign) => {
    const j = (i + 1) % (p.length / 2);
    return [sign * (p[2 * j + 1] - p[2 * i + 1]), 0, -sign * (p[2 * j] - p[2 * i])];
  };
  for (const { p, hole } of rings) {
    const m = p.length / 2;
    if (m < 3) continue;
    const sign = (signedArea(p) > 0 ? 1 : -1) * (hole ? -1 : 1);
    let u = 0; // the windows run on round the corners: each wall starts where the last ended
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      const ax = p[2 * i];
      const az = p[2 * i + 1];
      const bx = p[2 * j];
      const bz = p[2 * j + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const want = outward(p, i, sign);
      const u0 = Math.round(u) + 0.0; // a whole window at each wall's start
      const u1 = u0 + len / WINDOW_TILE;
      u = u1;
      const v = (y) => (y - base - FOOT) / rowH;
      // The ground along this wall: a house stands on its lowest corner, so up a slope the ground climbs the wall.
      // The rows it reaches are left plain: no window is cut by the ground.
      let lift = 0;
      const steps = Math.max(1, Math.ceil(len / 3));
      for (let s = 0; s <= steps; s++) lift = Math.max(lift, hAt(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps) - base);
      const skip = buriedRows(lift, rowH);
      const band = skip >= floorCount ? top : Math.min(base + FOOT + (skip + 0.08) * rowH, top);
      const foot = Math.min(band, base + Math.max(1.0, lift + 0.3));
      // The foot: no windows (uv in the mask's plain corner), darker toward the ground.
      const plain = [[-0.98, -0.98], [-0.98, -0.98], [-0.98, -0.98]];
      walls.tri([ax, floor, az], [bx, floor, bz], [bx, foot, bz], want, [darkWall, darkWall, wallColor], plain);
      walls.tri([ax, floor, az], [bx, foot, bz], [ax, foot, az], want, [darkWall, wallColor, wallColor], plain);
      if (band > foot) {
        walls.tri([ax, foot, az], [bx, foot, bz], [bx, band, bz], want, wallColor, plain);
        walls.tri([ax, foot, az], [bx, band, bz], [ax, band, az], want, wallColor, plain);
      }
      // A house of three floors or more stands on a ground floor of pale stone, with a ledge over it (my idea 2 of
      // the eight, Robin, 2026-12-13: "work through 1-8").
      const yG = base + FOOT + rowH;
      const stone = stoneBase && floorCount >= 3 && skip === 0 && top > yG + 1 && !hole;
      if (top > band) {
        const split = stone ? yG : band;
        if (stone) {
          walls.tri([ax, band, az], [bx, band, bz], [bx, yG, bz], want, stoneColor, [[u0, v(band)], [u1, v(band)], [u1, v(yG)]]);
          walls.tri([ax, band, az], [bx, yG, bz], [ax, yG, az], want, stoneColor, [[u0, v(band)], [u1, v(yG)], [u0, v(yG)]]);
          if (len >= 3) roofs.box((ax + bx) / 2, yG - 0.08, (az + bz) / 2, len + 0.24, 0.16, 0.3, look.trim, Math.atan2(bz - az, bx - ax) * -1);
        }
        walls.tri([ax, split, az], [bx, split, bz], [bx, top, bz], want, wallColor, [[u0, v(split)], [u1, v(split)], [u1, v(top)]]);
        walls.tri([ax, split, az], [bx, top, bz], [ax, top, az], want, wallColor, [[u0, v(split)], [u1, v(top)], [u0, v(top)]]);
      }
      if (wallTop > top) {
        // The parapet over the roof's level: plain.
        walls.tri([ax, top, az], [bx, top, bz], [bx, wallTop, bz], want, wallColor, plain);
        walls.tri([ax, top, az], [bx, wallTop, bz], [ax, wallTop, az], want, wallColor, plain);
      }
      if (parapet > 0) {
        const inward = [-want[0], 0, -want[2]];
        roofs.tri([ax, top, az], [bx, top, bz], [bx, wallTop, bz], inward, scaled(wallColor, 0.85));
        roofs.tri([ax, top, az], [bx, wallTop, bz], [ax, wallTop, az], inward, scaled(wallColor, 0.85));
        // A light coping along the parapet's top.
        roofs.box((ax + bx) / 2, wallTop, (az + bz) / 2, len + 0.3, 0.12, 0.42, look.trim, Math.atan2(bz - az, bx - ax) * -1);
      }
      // Soft shade on the ground along the outer walls: 1.8 m wide, from 35% dark at the wall to nothing.
      if (!hole && ao) {
        const s = 1.8;
        const nl = Math.hypot(want[0], want[2]) || 1;
        const ox = (want[0] / nl) * s;
        const oz = (want[2] / nl) * s;
        const g = (x, z) => [x, hAt(x, z) + 0.06, z];
        const dark = { r: 0, g: 0, b: 0, a: 0.32 };
        const clear = { r: 0, g: 0, b: 0, a: 0 };
        ao.tri(g(ax, az), g(bx, bz), g(bx + ox, bz + oz), UP, [dark, dark, clear]);
        ao.tri(g(ax, az), g(bx + ox, bz + oz), g(ax + ox, az + oz), UP, [dark, clear, clear]);
      }
    }
  }

  const p = b.p;
  const sign = signedArea(p) > 0 ? 1 : -1;
  const n = p.length / 2;
  const [cx0, cz0] = centroid(p);
  // A small house that is not a plain rectangle had a flat lid: it gets a gable over the box round it.
  const boxed = kind === 'flat' ? roofBox(b, area) : null;
  if (kind === 'gable' || boxed) {
    let C;
    if (boxed) C = boxed;
    else {
      // The corners in order so that 0-1 and 2-3 are the long sides (the eaves) and the ridge runs along them.
      const order = Math.hypot(p[2] - p[0], p[3] - p[1]) >= Math.hypot(p[4] - p[2], p[5] - p[3]) ? [0, 1, 2, 3] : [1, 2, 3, 0];
      C = order.map((i) => [p[2 * i], p[2 * i + 1]]);
    }
    const e0 = Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]);
    const e1 = Math.hypot(C[2][0] - C[1][0], C[2][1] - C[1][1]);
    const rise = Math.min(4.5, Math.max(1.6, 0.35 * Math.min(e0, e1)));
    const ridgeA = [(C[3][0] + C[0][0]) / 2, (C[3][1] + C[0][1]) / 2];
    const ridgeB = [(C[1][0] + C[2][0]) / 2, (C[1][1] + C[2][1]) / 2];
    const rl = Math.hypot(ridgeB[0] - ridgeA[0], ridgeB[1] - ridgeA[1]) || 1;
    const rx = (ridgeB[0] - ridgeA[0]) / rl;
    const rz = (ridgeB[1] - ridgeA[1]) / rl;
    // Each corner pushed out from the ridge (the eave) and along it (the gable's overhang).
    const out = (c, along) => {
      const fromRidge = [c[0] - (along < 0 ? ridgeA[0] : ridgeB[0]), c[1] - (along < 0 ? ridgeA[1] : ridgeB[1])];
      const fl = Math.hypot(fromRidge[0], fromRidge[1]) || 1;
      const eaveDrop = EAVE * (rise / (fl || 1)); // the roof plane carries on down past the wall
      return [c[0] + (fromRidge[0] / fl) * EAVE + rx * along * EAVE * 0.8, top - Math.min(0.6, eaveDrop), c[1] + (fromRidge[1] / fl) * EAVE + rz * along * EAVE * 0.8];
    };
    const E = [out(C[0], -1), out(C[1], 1), out(C[2], 1), out(C[3], -1)];
    const RA = [ridgeA[0] - rx * EAVE * 0.8, top + rise, ridgeA[1] - rz * EAVE * 0.8];
    const RB = [ridgeB[0] + rx * EAVE * 0.8, top + rise, ridgeB[1] + rz * EAVE * 0.8];
    roofs.quad(E[0], E[1], RB, RA, roof);
    roofs.quad(E[2], E[3], RA, RB, roof);
    // The gable ends: wall triangles up to the ridge, plain (no windows).
    const plain = [[-0.98, -0.98], [-0.98, -0.98], [-0.98, -0.98]];
    const g0 = [C[3][0], top, C[3][1]];
    const g1 = [C[0][0], top, C[0][1]];
    const g2 = [C[1][0], top, C[1][1]];
    const g3 = [C[2][0], top, C[2][1]];
    walls.tri(g0, g1, [ridgeA[0], top + rise, ridgeA[1]], [-rx, 0, -rz], wallColor, plain);
    walls.tri(g2, g3, [ridgeB[0], top + rise, ridgeB[1]], [rx, 0, rz], wallColor, plain);
    // A chimney a third along the ridge.
    const chx = ridgeA[0] + (ridgeB[0] - ridgeA[0]) * 0.3;
    const chz = ridgeA[1] + (ridgeB[1] - ridgeA[1]) * 0.3;
    if (!look.palms) roofs.box(chx, top + rise * 0.45, chz, 0.55, rise * 0.55 + 0.7, 0.55, look.chimney, -Math.atan2(rz, rx));
  } else if (kind === 'hip') {
    const rise = Math.min(4, Math.max(1.8, 0.28 * Math.sqrt(area)));
    const E = [];
    for (let i = 0; i < n; i++) {
      const dx = p[2 * i] - cx0;
      const dz = p[2 * i + 1] - cz0;
      const l = Math.hypot(dx, dz) || 1;
      E.push([p[2 * i] + (dx / l) * EAVE, top - 0.25, p[2 * i + 1] + (dz / l) * EAVE]);
    }
    for (let i = 0; i < n; i++) roofs.tri(E[i], E[(i + 1) % n], [cx0, top + rise, cz0], UP, roof);
  } else {
    addPolygon(roofs, b.p, b.i, top, roof);
  }

  // White corner boards on the wooden houses (falu red, and the small cream and yellow ones).
  const wooden = b.h < 10 && (b.c === 2 || ((b.c === 0 || b.c === 1) && area < 250));
  // (Two thin faces a corner, on the two walls that meet there, and only where the wall really turns: a whole post
  // at every point of a house with a dozen points was a third of what Key West's old town weighed. 2026-11-30.)
  if (wooden) {
    const [mx, mz] = centroid(p);
    const y0 = base;
    const y1 = base + b.h + 0.02;
    let boards = 0;
    for (let i = 0; i < n && boards < 8; i++) {
      const j = (i + 1) % n;
      const k = (i + n - 1) % n;
      const x = p[2 * i];
      const z = p[2 * i + 1];
      let ax = x - p[2 * k];
      let az = z - p[2 * k + 1];
      const al = Math.hypot(ax, az) || 1;
      ax /= al;
      az /= al;
      let bx = p[2 * j] - x;
      let bz = p[2 * j + 1] - z;
      const bl = Math.hypot(bx, bz) || 1;
      bx /= bl;
      bz /= bl;
      if (Math.abs(ax * bz - az * bx) < 0.35) continue;
      const out = (dx, dz) => (dz * (x - mx) - dx * (z - mz) < 0 ? [-dz, dx] : [dz, -dx]);
      const [n1x, n1z] = out(ax, az);
      const [n2x, n2z] = out(bx, bz);
      const w1 = Math.min(0.24, al * 0.4);
      const w2 = Math.min(0.24, bl * 0.4);
      const O = 0.03;
      roofs.quad([x - ax * w1 + n1x * O, y0, z - az * w1 + n1z * O], [x + n1x * O, y0, z + n1z * O], [x + n1x * O, y1, z + n1z * O], [x - ax * w1 + n1x * O, y1, z - az * w1 + n1z * O], look.trim, [n1x, 0, n1z]);
      roofs.quad([x + n2x * O, y0, z + n2z * O], [x + bx * w2 + n2x * O, y0, z + bz * w2 + n2z * O], [x + bx * w2 + n2x * O, y1, z + bz * w2 + n2z * O], [x + n2x * O, y1, z + n2z * O], look.trim, [n2x, 0, n2z]);
      boards++;
    }
  }

  // The front door, on the wall facing the street; a shop front instead on a shop.
  const edge = roadIdx ? streetEdge(p, sign, roadIdx) : null;
  if (edge) {
    const rot = -Math.atan2(edge.bz - edge.az, edge.bx - edge.ax);
    const isShop = (b.t && SHOP_TYPES.has(b.t)) || ((b.c === 4 || b.c === 5) && b.h >= 5 && edge.d < 18);
    const gy = Math.max(base + 0.1, hAt(edge.mx, edge.mz));
    if (isShop && edge.len >= 6) {
      const w = Math.min(edge.len - 1.5, 24);
      const fx = edge.mx + edge.nx * 0.12;
      const fz = edge.mz + edge.nz * 0.12;
      roofs.box(fx, gy + 0.25, fz, w + 0.3, 2.85, 0.2, scaled(look.trim, 0.95), rot); // the frame
      roofs.box(fx + edge.nx * 0.06, gy + 0.4, fz + edge.nz * 0.06, w, 2.55, 0.12, new THREE.Color(0x24384f), rot); // the glass
      // The awning: a sloped striped roof over the front, 1.6 m deep.
      const awn = look.awnings[Math.floor(unit(`awn${index}`) * look.awnings.length)];
      const stripes = Math.max(2, Math.round(w / 1.2));
      const tx = (edge.bx - edge.ax) / edge.len;
      const tz = (edge.bz - edge.az) / edge.len;
      for (let s = 0; s < stripes; s++) {
        const a0 = -w / 2 + (w * s) / stripes;
        const a1 = -w / 2 + (w * (s + 1)) / stripes;
        const col = s % 2 ? look.trim : awn;
        const P = (along, outD, y) => [edge.mx + tx * along + edge.nx * outD, y, edge.mz + tz * along + edge.nz * outD];
        roofs.quad(P(a0, 0.1, gy + 3.35), P(a1, 0.1, gy + 3.35), P(a1, 1.7, gy + 2.85), P(a0, 1.7, gy + 2.85), col);
      }
      // Beside the front, on six shops in ten: a rack of four hoops for bicycles, and a flower box under the window.
      if (w >= 7 && unit(`rack${index}`) < 0.6) {
        const steel = new THREE.Color(0x8d939b);
        for (let k = 0; k < 4; k++) {
          const along = w / 2 - 0.6 - k * 0.55;
          const x = edge.mx + tx * along + edge.nx * 2.3;
          const z = edge.mz + tz * along + edge.nz * 2.3;
          const gyk = hAt(x, z) + 0.2;
          roofs.box(x - edge.nx * 0.3, gyk, z - edge.nz * 0.3, 0.05, 0.75, 0.05, steel, rot);
          roofs.box(x + edge.nx * 0.3, gyk, z + edge.nz * 0.3, 0.05, 0.75, 0.05, steel, rot);
          roofs.box(x, gyk + 0.72, z, 0.05, 0.05, 0.65, steel, rot);
        }
        const bx0 = edge.mx - tx * (w / 2 - 1.4) + edge.nx * 0.42;
        const bz0 = edge.mz - tz * (w / 2 - 1.4) + edge.nz * 0.42;
        roofs.box(bx0, gy + 0.02, bz0, 2.0, 0.42, 0.42, new THREE.Color(0x6a4a34), rot);
        roofs.box(bx0, gy + 0.44, bz0, 1.8, 0.24, 0.34, new THREE.Color(0x4f9a4a), rot, new THREE.Color(unit(`fb${index}`) < 0.5 ? 0xd9486b : 0xe8b530));
      }
    } else if (b.h >= 3 && edge.len >= 3) {
      // The door and its frame: two flat faces on the wall, the door a finger in front of the frame. (They were two
      // boxes, twenty triangles a house where four do; a town of small houses has thousands of doors. 2026-11-30.)
      const doorColor = b.c === 2 ? new THREE.Color(0x2f4a6b) : b.c === 3 ? new THREE.Color(0x6b2f2f) : new THREE.Color(0x4a3a2a);
      const tx = (edge.bx - edge.ax) / edge.len;
      const tz = (edge.bz - edge.az) / edge.len;
      const face = (w, y0, y1, out, col) => {
        const cx = edge.mx + edge.nx * out;
        const cz = edge.mz + edge.nz * out;
        roofs.quad([cx - tx * w, y0, cz - tz * w], [cx + tx * w, y0, cz + tz * w], [cx + tx * w, y1, cz + tz * w], [cx - tx * w, y1, cz - tz * w], col, [edge.nx, 0, edge.nz]);
      };
      face(0.675, gy, gy + 2.35, 0.15, look.trim);
      face(0.525, gy + 0.05, gy + 2.2, 0.17, doorColor);
      face(0.3, gy + 1.45, gy + 1.95, 0.19, new THREE.Color(0x9fb4c4)); // a pane in the door
      // A small roof over the door: its top and its front edge.
      {
        const Q = (along, outD, y) => [edge.mx + tx * along + edge.nx * outD, y, edge.mz + tz * along + edge.nz * outD];
        const canopy = scaled(look.trim, 0.8);
        roofs.quad(Q(-0.95, 0.1, gy + 2.62), Q(0.95, 0.1, gy + 2.62), Q(0.95, 0.95, gy + 2.5), Q(-0.95, 0.95, gy + 2.5), canopy);
        roofs.quad(Q(-0.95, 0.95, gy + 2.5), Q(0.95, 0.95, gy + 2.5), Q(0.95, 0.95, gy + 2.4), Q(-0.95, 0.95, gy + 2.4), scaled(canopy, 0.8), [edge.nx, 0, edge.nz]);
      }
      roofs.box(edge.mx + edge.nx * 0.45, gy - 0.12, edge.mz + edge.nz * 0.45, 1.8, 0.2, 0.9, look.concrete, rot); // the step
    }
  }

  // Balconies on apartment blocks: the two longest walls, every 6 m, from the second floor up, 30 at most.
  if (opts.balconies && kind === 'flat' && b.h >= 9 && area >= 180 && b.c < 4 && !b.t) {
    const floors = Math.min(5, floorCount - 1);
    const lens = [];
    for (let i = 0; i < n; i++) lens.push([Math.hypot(p[2 * ((i + 1) % n)] - p[2 * i], p[2 * ((i + 1) % n) + 1] - p[2 * i + 1]), i]);
    const longest = new Set(lens.sort((a, b2) => b2[0] - a[0]).slice(0, 2).map((e) => e[1]));
    let placed = 0;
    for (let i = 0; i < n; i++) {
      if (!longest.has(i)) continue;
      const j = (i + 1) % n;
      const ax = p[2 * i];
      const az = p[2 * i + 1];
      const bx = p[2 * j];
      const bz = p[2 * j + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 12) continue;
      const nx = (sign * (bz - az)) / len;
      const nz = (-sign * (bx - ax)) / len;
      const rot = -Math.atan2(bz - az, bx - ax);
      const count = Math.floor((len - 3) / 6);
      for (let k = 0; k < count; k++) {
        if (unit(`bal${index},${i},${k}`) > opts.balconies) continue;
        const t = (3 + 1.5 + k * 6) / len;
        const x = ax + (bx - ax) * t + nx * 0.5;
        const z = az + (bz - az) * t + nz * 0.5;
        for (let f = 1; f <= floors && placed < 30; f++, placed++) spot('balcony', x, z, [x, base + FOOT + f * rowH + 0.05, z, 1, rot]);
      }
    }
  }
  return wallTop;
}

/** Every building into the tile of its centroid. Returns the wall tops, by building. */
export function addBuildings(tiles, town, hAt, look, roadIdx, opts = {}) {
  const tops = [];
  town.buildings.forEach((b, i) => {
    const [cx, cz] = centroid(b.p);
    const B = {
      walls: tiles.mb('walls', cx, cz, { uv: true, seed: true }),
      roofs: tiles.mb('roofs', cx, cz),
      ao: opts.ao ? tiles.mb('ao', cx, cz, { alpha: true }) : null,
      spot: (kind, x, z, item) => tiles.spot(kind, cx, cz, item),
    };
    tops[i] = addBuilding(B, b, i, hAt, look, roadIdx, opts);
  });
  return tops;
}

/** A fence, hedge or wall along a line: a thin box with two faces and a top, piece by piece into the tiles. */
export function addBarriers(tiles, town, hAt, look) {
  let n = 0;
  for (const bar of town.barriers || []) {
    const color = look.barrier[bar.k] || look.barrier.fence;
    const height = BARRIER_HEIGHT[bar.k] || 1.2;
    const { L, R, n: m } = ribbon(subdivide(bar.p, 8), bar.k === 'hedge' ? 0.8 : 0.25);
    for (let i = 0; i < m - 1; i++) {
      const mb = tiles.mb('roofs', L[2 * i], L[2 * i + 1]);
      const l0 = [L[2 * i], hAt(L[2 * i], L[2 * i + 1]) - 0.2, L[2 * i + 1]];
      const l1 = [L[2 * i + 2], hAt(L[2 * i + 2], L[2 * i + 3]) - 0.2, L[2 * i + 3]];
      const r0 = [R[2 * i], hAt(R[2 * i], R[2 * i + 1]) - 0.2, R[2 * i + 1]];
      const r1 = [R[2 * i + 2], hAt(R[2 * i + 2], R[2 * i + 3]) - 0.2, R[2 * i + 3]];
      const dx = l1[0] - l0[0];
      const dz = l1[2] - l0[2];
      mb.wall(l0, l1, height + 0.2, [dz, 0, -dx], color);
      mb.wall(r0, r1, height + 0.2, [-dz, 0, dx], color);
      const top = (q) => [q[0], q[1] + height + 0.2, q[2]];
      mb.quad(top(l0), top(r0), top(r1), top(l1), color);
    }
    n++;
  }
  return n;
}

// The buildings into the tiles: walls (with the window texture and a darker foot), roofs (gable with chimney on a
// rectangular house, hip on another small one, flat behind a parapet on the big ones), and the fences, hedges and
// walls of the map. A landmark shop or the station wears its sign's colour on the roof.
import * as THREE from 'three';
import { signedArea } from '../../sim/geom.js';
import { UP, scaled, jitter, addPolygon, subdivide } from './kit.js';
import { ribbon } from '../../sim/geom.js';
import { signColors, BRAND_ROOF } from './signs.js';

export const WINDOW_TILE = 3; // metres of wall per window, sideways and up
const BARRIER_HEIGHT = { fence: 1.2, wall: 1.4, hedge: 1.5 };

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

/** One building's walls and roof into the builders `walls` (with uv and seed) and `roofs`. Returns the wall top. */
export function addBuilding(walls, roofs, b, index, hAt, look) {
  const wallColor = jitter(look.walls[b.c] || look.walls[0], 0.07, `w${index}`);
  const darkWall = scaled(wallColor, 0.7);
  const roof = b.t && BRAND_ROOF.has(b.t) ? new THREE.Color(signColors(b.n, b.t)[0]) : jitter(look.roofs[b.c] || look.roofs[0], 0.07, `r${index}`);
  const base = baseOf(b.p, hAt);
  const floor = base - 1.5;
  const top = base + b.h;
  const area = Math.abs(signedArea(b.p));
  const kind = roofKind(b);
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
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      const ax = p[2 * i];
      const az = p[2 * i + 1];
      const bx = p[2 * j];
      const bz = p[2 * j + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const want = outward(p, i, sign);
      const u1 = len / WINDOW_TILE;
      const v = (y) => (y - base) / WINDOW_TILE;
      const band = Math.min(base + 1.2, wallTop);
      walls.tri([ax, floor, az], [bx, floor, bz], [bx, band, bz], want, [darkWall, darkWall, wallColor], [[0, v(floor)], [u1, v(floor)], [u1, v(band)]]);
      walls.tri([ax, floor, az], [bx, band, bz], [ax, band, az], want, [darkWall, wallColor, wallColor], [[0, v(floor)], [u1, v(band)], [0, v(band)]]);
      if (wallTop > band) {
        walls.tri([ax, band, az], [bx, band, bz], [bx, wallTop, bz], want, wallColor, [[0, v(band)], [u1, v(band)], [u1, v(wallTop)]]);
        walls.tri([ax, band, az], [bx, wallTop, bz], [ax, wallTop, az], want, wallColor, [[0, v(band)], [u1, v(wallTop)], [0, v(wallTop)]]);
      }
      if (parapet > 0) {
        const inward = [-want[0], 0, -want[2]];
        roofs.tri([ax, top, az], [bx, top, bz], [bx, wallTop, bz], inward, scaled(wallColor, 0.85));
        roofs.tri([ax, top, az], [bx, wallTop, bz], [ax, wallTop, az], inward, scaled(wallColor, 0.85));
      }
    }
  }

  const p = b.p;
  const sign = signedArea(p) > 0 ? 1 : -1;
  const n = p.length / 2;
  if (kind === 'gable') {
    const e0 = Math.hypot(p[2] - p[0], p[3] - p[1]);
    const e1 = Math.hypot(p[4] - p[2], p[5] - p[3]);
    const rise = Math.min(4.5, Math.max(1.6, 0.35 * Math.min(e0, e1)));
    const pt = (i) => [p[2 * i], top, p[2 * i + 1]];
    const mid = (i, j) => [(p[2 * i] + p[2 * j]) / 2, top + rise, (p[2 * i + 1] + p[2 * j + 1]) / 2];
    let M;
    let N;
    if (e0 >= e1) {
      M = mid(3, 0);
      N = mid(1, 2);
      roofs.quad(pt(0), pt(1), N, M, roof);
      roofs.quad(pt(2), pt(3), M, N, roof);
      walls.tri(pt(1), pt(2), N, outward(p, 1, sign), wallColor);
      walls.tri(pt(3), pt(0), M, outward(p, 3, sign), wallColor);
    } else {
      M = mid(0, 1);
      N = mid(2, 3);
      roofs.quad(pt(1), pt(2), N, M, roof);
      roofs.quad(pt(3), pt(0), M, N, roof);
      walls.tri(pt(0), pt(1), M, outward(p, 0, sign), wallColor);
      walls.tri(pt(2), pt(3), N, outward(p, 2, sign), wallColor);
    }
    const cx = M[0] + (N[0] - M[0]) * 0.3;
    const cz = M[2] + (N[2] - M[2]) * 0.3;
    roofs.box(cx, top + rise * 0.45, cz, 0.55, rise * 0.55 + 0.7, 0.55, look.chimney, Math.atan2(N[0] - M[0], -(N[2] - M[2])));
  } else if (kind === 'hip') {
    const [cx, cz] = centroid(p);
    const rise = Math.min(4, Math.max(1.8, 0.28 * Math.sqrt(area)));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      roofs.tri([p[2 * i], top, p[2 * i + 1]], [p[2 * j], top, p[2 * j + 1]], [cx, top + rise, cz], UP, roof);
    }
  } else {
    addPolygon(roofs, b.p, b.i, top, roof);
  }
  return wallTop;
}

/** Every building into the tile of its centroid. Returns the wall tops, by building. */
export function addBuildings(tiles, town, hAt, look) {
  const tops = [];
  town.buildings.forEach((b, i) => {
    const [cx, cz] = centroid(b.p);
    tops[i] = addBuilding(tiles.mb('walls', cx, cz, { uv: true, seed: true }), tiles.mb('roofs', cx, cz), b, i, hAt, look);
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

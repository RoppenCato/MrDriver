// The roads into the tiles: every drivable road as strips side by side (a pavement, the road, a pavement), each
// piece a plain quad, the bends filled with round fans, so nothing ever lies over the road (Robin, 2026-11-04, round
// 4); paths and rails as ribbons; lane dashes; bridges on their decks with concrete walls, body and piers; zebra
// crossings, traffic lights and bus stops at the map's points.
import { ribbon, dedupe, walkLine, distPointSeg, bbox } from '../../sim/geom.js';
import { deckHeight } from '../../sim/world.js';
import * as THREE from 'three';
import { unit } from '../../sim/rand.js';
import { UP, scaled, subdivide } from './kit.js';

// Heights above the ground: every drivable road at one height; a pavement stands a kerb's height over it along a
// street and comes down to 2 cm under it towards a junction (a dropped kerb), so no pavement ever lies over a road
// that crosses (Robin, 2026-12-13: "Maybe the pavement would look better if its raised a little to give more
// depth?"; the 9 cm mine). Paths and rails lower.
export const KERB = 0.09;
export const Y = { parking: 0.08, plaza: 0.08, rail: 0.1, path: 0.12, service: 0.17, street: 0.17, major: 0.17 };

/** A ribbon (paths and rails), each piece into the tile of its middle. */
function addRibbon(tiles, kind, line, width, yOff, color, hAt, deck = null) {
  const p = subdivide(line, 8);
  const { L, R, n } = ribbon(p, width);
  let ys = null;
  if (deck) {
    const along = [0];
    for (let i = 2; i < p.length; i += 2) along.push(along[along.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    ys = along.map((s) => deckHeight(deck, s));
  }
  const y = (i, x, z) => (ys ? ys[i] : hAt(x, z)) + yOff;
  for (let i = 0; i < n - 1; i++) {
    const mb = tiles.mb(kind, (p[2 * i] + p[2 * i + 2]) / 2, (p[2 * i + 1] + p[2 * i + 3]) / 2);
    mb.quad(
      [L[2 * i], y(i, L[2 * i], L[2 * i + 1]), L[2 * i + 1]],
      [R[2 * i], y(i, R[2 * i], R[2 * i + 1]), R[2 * i + 1]],
      [R[2 * i + 2], y(i + 1, R[2 * i + 2], R[2 * i + 3]), R[2 * i + 3]],
      [L[2 * i + 2], y(i + 1, L[2 * i + 2], L[2 * i + 3]), L[2 * i + 3]],
      color,
    );
  }
}

/** A drivable road as strips side by side, the bends filled with fans; on a bridge, its walls, body and piers. */
function addRoadStrips(tiles, road, hAt, deck, yRoad, pave, look, index) {
  const p = subdivide(road.p, 8);
  const n = p.length / 2;
  if (n < 2) return;
  const half = road.w / 2;
  const outer = half + 1.6;
  const yPave = yRoad - 0.02;
  const up = [];
  for (let v = 0; v < n; v++) up.push(pave && !deck && !index.otherRoadNear(p[2 * v], p[2 * v + 1], road, half + 7) ? KERB : 0);
  let along = null;
  if (deck) {
    along = [0];
    for (let i = 2; i < p.length; i += 2) along.push(along[along.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  }
  const groundOrDeck = (i, x, z) => (deck ? deckHeight(deck, along[i]) : hAt(x, z));
  const pt = (i, x, z, yOff) => [x, groundOrDeck(i, x, z) + yOff, z];
  const dirs = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = p[2 * i + 2] - p[2 * i];
    const dz = p[2 * i + 3] - p[2 * i + 1];
    const l = Math.hypot(dx, dz) || 1;
    dirs.push([dx / l, dz / l]);
  }
  // Each bend: on the inside the pieces meet on the bisector; on the outside they end square and a fan fills the gap.
  const joins = new Array(n).fill(null);
  for (let i = 1; i < n - 1; i++) {
    const [ix, iz] = dirs[i - 1];
    const [ox, oz] = dirs[i];
    const cross = ix * oz - iz * ox;
    const turn = Math.acos(Math.max(-1, Math.min(1, ix * ox + iz * oz)));
    let bx = iz + oz;
    let bz = -ix - ox;
    const bl = Math.hypot(bx, bz);
    if (bl < 1e-6) {
      bx = iz;
      bz = -ix;
    } else {
      bx /= bl;
      bz /= bl;
    }
    joins[i] = { side: cross > 0 ? 1 : -1, fan: turn > 0.015, f: Math.min(2, 1 / Math.max(0.5, Math.cos(turn / 2))), bx, bz };
  }
  const corner = (v, o, d) => {
    const j = joins[v];
    const vx = p[2 * v];
    const vz = p[2 * v + 1];
    if (j && !(j.fan && Math.sign(o) === j.side)) return [vx + j.bx * o * j.f, vz + j.bz * o * j.f];
    const [dx, dz] = dirs[d];
    return [vx + dz * o, vz - dx * o];
  };
  const roadColor = look.road;
  const kerbFace = scaled(look.kerb, 0.72);
  const paveSide = scaled(look.pavement, 0.78);
  for (let i = 0; i < n - 1; i++) {
    const mx = (p[2 * i] + p[2 * i + 2]) / 2;
    const mz = (p[2 * i + 1] + p[2 * i + 3]) / 2;
    const roadMb = tiles.mb('roads', mx, mz);
    const paveMb = tiles.mb('paves', mx, mz);
    const strip = (o0, o1, y, color, target) => {
      const [a1x, a1z] = corner(i, o1, i);
      const [a0x, a0z] = corner(i, o0, i);
      const [b0x, b0z] = corner(i + 1, o0, i);
      const [b1x, b1z] = corner(i + 1, o1, i);
      const ya = Array.isArray(y) ? y[0] : y;
      const yb = Array.isArray(y) ? y[1] : y;
      target.quad(pt(i, a1x, a1z, ya), pt(i, a0x, a0z, ya), pt(i + 1, b0x, b0z, yb), pt(i + 1, b1x, b1z, yb), color);
    };
    // An upright face along the road at the offset `o`, from y0 up to ya and yb, facing the side `s` of the road.
    const face = (o, y0, ya, yb, color, target, s) => {
      const [ax, az] = corner(i, o, i);
      const [bx, bz] = corner(i + 1, o, i);
      const [dx, dz] = dirs[i];
      target.quad(pt(i, ax, az, y0), pt(i + 1, bx, bz, y0), pt(i + 1, bx, bz, yb), pt(i, ax, az, ya), color, [dz * s, 0, -dx * s]);
    };
    strip(-half, half, yRoad, roadColor, roadMb);
    if (pave) {
      const ua = up[i];
      const ub = up[i + 1];
      strip(half, outer, [yPave + ua, yPave + ub], look.pavement, paveMb);
      strip(-outer, -half, [yPave + ua, yPave + ub], look.pavement, paveMb);
      // The kerb along the road's edges, but not across a junction: a light stone on top, its face down to the
      // road in shade, and the pavement's outer edge down into the ground.
      if (ua || ub) {
        const top = [yRoad + 0.006 + ua, yRoad + 0.006 + ub];
        strip(half, half + 0.24, top, look.kerb, roadMb);
        strip(-half - 0.24, -half, top, look.kerb, roadMb);
        for (const s of [1, -1]) {
          face(s * half, yRoad - 0.02, top[0], top[1], kerbFace, roadMb, -s);
          face(s * outer, yPave - 0.3, yPave + ua, yPave + ub, paveSide, roadMb, s);
        }
      }
    }
    // A white line along each edge of a big road, none in a junction (Robin, 2026-12-13: "work through 1-8"; road
    // markings were my idea 1).
    if (road.k === 'major' && road.w >= 7 && !index.otherRoadNear(mx, mz, road, half + 7)) {
      strip(half - 0.42, half - 0.3, yRoad + 0.008, look.zebra, roadMb);
      strip(-half + 0.3, -half + 0.42, yRoad + 0.008, look.zebra, roadMb);
    }
    if (deck) addBridgePiece(roadMb, i, corner, half, pt, hAt, groundOrDeck, p, dirs, look, road, index);
  }
  for (let i = 1; i < n - 1; i++) {
    const j = joins[i];
    if (!j || !j.fan) continue;
    const [ix, iz] = dirs[i - 1];
    const [ox, oz] = dirs[i];
    const cx = p[2 * i];
    const cz = p[2 * i + 1];
    const a0 = Math.atan2(-ix * j.side, iz * j.side);
    const a1 = Math.atan2(-ox * j.side, oz * j.side);
    let sweep = a1 - a0;
    while (sweep > Math.PI) sweep -= 2 * Math.PI;
    while (sweep < -Math.PI) sweep += 2 * Math.PI;
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) / 0.35));
    const [mx, mz] = corner(i, -j.side * half, i);
    const roadMb = tiles.mb('roads', cx, cz);
    const paveMb = tiles.mb('paves', cx, cz);
    for (let k = 0; k < steps; k++) {
      const t0 = a0 + (sweep * k) / steps;
      const t1 = a0 + (sweep * (k + 1)) / steps;
      const q = (r, t) => [cx + Math.cos(t) * r, cz + Math.sin(t) * r];
      const [x0, z0] = q(half, t0);
      const [x1, z1] = q(half, t1);
      roadMb.tri(pt(i, mx, mz, yRoad), pt(i, x0, z0, yRoad), pt(i, x1, z1, yRoad), UP, roadColor);
      if (pave) {
        const [ox0, oz0] = q(outer, t0);
        const [ox1, oz1] = q(outer, t1);
        const yP = yPave + up[i];
        paveMb.quad(pt(i, x0, z0, yP), pt(i, ox0, oz0, yP), pt(i, ox1, oz1, yP), pt(i, x1, z1, yP), look.pavement);
        if (up[i]) {
          const mid = (t0 + t1) / 2;
          roadMb.wall(pt(i, x0, z0, yRoad - 0.02), pt(i, x1, z1, yRoad - 0.02), up[i] + 0.02, [-Math.cos(mid), 0, -Math.sin(mid)], kerbFace);
          roadMb.wall(pt(i, ox0, oz0, yPave - 0.3), pt(i, ox1, oz1, yPave - 0.3), up[i] + 0.3, [Math.cos(mid), 0, Math.sin(mid)], paveSide);
        }
      }
    }
  }
}

/** One piece of a bridge: concrete walls on both sides, the body under the deck, a pier to the ground now and then. */
function addBridgePiece(mb, i, corner, half, pt, hAt, groundOrDeck, p, dirs, look, road, index) {
  const wallH = 1.1;
  const thick = 0.35;
  const body = 0.9;
  const concrete = look.concrete;
  const [dx, dz] = dirs[i];
  const nx = dz;
  const nz = -dx;
  const at = (v, o) => {
    const [x, z] = corner(v, o, i);
    return pt(v, x, z, 0);
  };
  for (const s of [1, -1]) {
    const a0 = at(i, half * s);
    const b0 = at(i + 1, half * s);
    const a1 = at(i, (half + thick) * s);
    const b1 = at(i + 1, (half + thick) * s);
    // The wall in four lengths, each left out where another road is driven at the deck's own height there: a
    // street that joins on the bridge, the other carriageway, the next piece of the same bridge (Robin,
    // 2026-11-23: bridges "looking weird": a bridge's wall stood across the road that met it).
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const N = 4;
    for (let k = 0; k < N; k++) {
      const p0 = mix(a0, b0, k / N);
      const q0 = mix(a0, b0, (k + 1) / N);
      const p1 = mix(a1, b1, k / N);
      const q1 = mix(a1, b1, (k + 1) / N);
      const mid = mix(p1, q1, 0.5);
      const other = index && road ? index.otherCovering(mid[0], mid[2], road) : null;
      if (other) {
        const oy = other.road.b && other.road.deck ? deckHeight(other.road.deck, other.along) : hAt(mid[0], mid[2]);
        if (Math.abs(oy - mid[1]) < 1.6) continue;
      }
      mb.wall([p1[0], p1[1] - body, p1[2]], [q1[0], q1[1] - body, q1[2]], body + wallH, [nx * s, 0, nz * s], concrete);
      mb.wall(p0, q0, wallH, [-nx * s, 0, -nz * s], concrete);
      const top = (q) => [q[0], q[1] + wallH, q[2]];
      mb.quad(top(p0), top(p1), top(q1), top(q0), concrete);
    }
  }
  // An end wall under each end of the deck, down into the ground: nothing is seen through under the bridge's
  // first and last piece, where the ground falls away before the deck has left it.
  const last = dirs.length - 1;
  if (i === 0 || i === last) {
    const v = i === 0 ? i : i + 1;
    const l = at(v, half + thick);
    const r = at(v, -(half + thick));
    const base = Math.min(hAt(l[0], l[2]), hAt(r[0], r[2]), l[1] - body) - 0.6;
    const out = i === 0 ? -1 : 1;
    mb.wall([l[0], base, l[2]], [r[0], base, r[2]], Math.max(l[1], r[1]) - base - 0.02, [dx * out, 0, dz * out], scaled(concrete, 0.9));
  }
  const lo = (q) => [q[0], q[1] - body, q[2]];
  const aL = at(i, half + thick);
  const aR = at(i, -(half + thick));
  const bL = at(i + 1, half + thick);
  const bR = at(i + 1, -(half + thick));
  mb.tri(lo(aL), lo(aR), lo(bR), [0, -1, 0], scaled(concrete, 0.8));
  mb.tri(lo(aL), lo(bR), lo(bL), [0, -1, 0], scaled(concrete, 0.8));
  if (i % 2 === 0) {
    const mx = (p[2 * i] + p[2 * i + 2]) / 2;
    const mz = (p[2 * i + 1] + p[2 * i + 3]) / 2;
    const deckY = groundOrDeck(i, mx, mz);
    const ground = hAt(mx, mz);
    if (deckY - body - ground > 2.5) mb.box(mx, ground - 0.3, mz, 1.3, deckY - body - ground + 0.3, 1.3, look.pier, Math.atan2(nx, -nz));
  }
}

/** Short dashes down the middle of a road, 3 m long every 9 m, none in a junction. */
function addLaneDashes(tiles, road, yOff, color, hAt, index) {
  walkLine(road.p, 9, 4.5, (x, z, dx, dz) => {
    if (index.otherRoadNear(x, z, road, 8)) return;
    const hx = dx * 1.5;
    const hz = dz * 1.5;
    const nx = -dz * 0.09;
    const nz = dx * 0.09;
    const pt = (px, pz) => [px, hAt(px, pz) + yOff, pz];
    tiles.mb('roads', x, z).quad(pt(x - hx + nx, z - hz + nz), pt(x - hx - nx, z - hz - nz), pt(x + hx - nx, z + hz - nz), pt(x + hx + nx, z + hz + nz), color);
  });
}

/**
 * A stop line where a road ends at a road that goes on past it: across the lane that drives in (the right-hand one),
 * a metre before the other road's edge. Two roads that only meet end to end get none.
 */
function addStopLines(tiles, road, yOff, color, hAt, index) {
  const p = dedupe(road.p);
  const n = p.length / 2;
  if (n < 2) return;
  for (const end of [0, 1]) {
    // The road's points from this end back along it.
    const q = [];
    for (let i = 0; i < n; i++) {
      const k = end ? n - 1 - i : i;
      q.push(p[2 * k], p[2 * k + 1]);
    }
    const hit = index.otherCovering(q[0], q[1], road);
    if (!hit) continue;
    const op = hit.road.p;
    let oLen = 0;
    for (let i = 2; i < op.length; i += 2) oLen += Math.hypot(op[i] - op[i - 2], op[i + 1] - op[i - 1]);
    if (hit.along < 5 || hit.along > oLen - 5) continue; // end to end: a bend, not a junction
    // Back along the road until it is clear of the other road.
    let done = false;
    let walked = 0;
    for (let i = 2; i < q.length && !done && walked < 18; i += 2) {
      const len = Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]) || 1;
      const dx = (q[i] - q[i - 2]) / len;
      const dz = (q[i + 1] - q[i - 1]) / len;
      for (let t = 0.5; t <= len && walked + t < 18; t += 0.5) {
        const x = q[i - 2] + dx * t;
        const z = q[i - 1] + dz * t;
        if (index.otherCovering(x, z, road) || index.otherRoadNear(x, z, road, 1)) continue;
        if (t + 1.2 > len) break;
        // (dx, dz) points away from the junction; the lane driving in is on its left seen this way.
        const cx = x + dx * 1.0;
        const cz = z + dz * 1.0;
        const lx = dz;
        const lz = -dx;
        const w0 = 0.15;
        const w1 = road.w / 2 - 0.3;
        const pt = (a, b) => [a, hAt(a, b) + yOff, b];
        const c = (o, f) => pt(cx + lx * o + dx * f, cz + lz * o + dz * f);
        tiles.mb('roads', cx, cz).quad(c(w0, 0), c(w1, 0), c(w1, 0.4), c(w0, 0.4), color);
        done = true;
        break;
      }
      walked += len;
    }
  }
}

/**
 * The small iron of a street (my idea 6 of the eight, Robin, 2026-12-13): a round manhole cover in a lane every
 * fifty metres or so, and a drain's grate by the kerb every thirty, none in a junction. Flat on the road, dark.
 */
function addStreetIron(tiles, road, yOff, hAt, index, ri) {
  const half = road.w / 2;
  const iron = new THREE.Color(0x1d2024);
  const rim = new THREE.Color(0x8e939c);
  const pt = (x, z, lift = 0) => [x, hAt(x, z) + yOff + lift, z];
  walkLine(road.p, 48, 19, (x, z, dx, dz, s) => {
    if (unit(`mh${ri}-${Math.round(s)}`) > 0.7 || index.otherRoadNear(x, z, road, half + 8)) return;
    const side = unit(`mhs${ri}-${Math.round(s)}`) < 0.5 ? 1 : -1;
    const cx = x - dz * side * half * 0.45;
    const cz = z + dx * side * half * 0.45;
    const mb = tiles.mb('roads', cx, cz);
    for (const [r, col, lift] of [[0.44, rim, 0], [0.37, iron, 0.002]]) {
      for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2;
        const a1 = ((k + 1) / 8) * Math.PI * 2;
        mb.tri(pt(cx, cz, lift), pt(cx + Math.cos(a0) * r, cz + Math.sin(a0) * r, lift), pt(cx + Math.cos(a1) * r, cz + Math.sin(a1) * r, lift), UP, col);
      }
    }
  });
  walkLine(road.p, 31, 9, (x, z, dx, dz, s) => {
    if (index.otherRoadNear(x, z, road, half + 8)) return;
    const side = Math.round(s / 31) % 2 ? 1 : -1;
    const cx = x - dz * side * (half - 0.24);
    const cz = z + dx * side * (half - 0.24);
    const mb = tiles.mb('roads', cx, cz);
    const c = (a, o) => pt(cx + dx * a - dz * o, cz + dz * a + dx * o);
    mb.quad(c(-0.3, -0.19), c(0.3, -0.19), c(0.3, 0.19), c(-0.3, 0.19), rim);
    for (let k = 0; k < 3; k++) mb.quad(c(-0.24 + k * 0.18, -0.14), c(-0.14 + k * 0.18, -0.14), c(-0.14 + k * 0.18, 0.14), c(-0.24 + k * 0.18, 0.14), iron);
  });
}

/** A plain deck for a bridge when the view runs without the simulation's (a test page). */
function plainDeck(r, hAt) {
  const p = dedupe(r.p);
  let L = 0;
  for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return { h0: hAt(p[0], p[1]) + 0.3, h1: hAt(p[p.length - 2], p[p.length - 1]) + 0.3, L: Math.max(L, 0.01), R: 0 };
}

/** All the roads, paths, rails and dashes into the tiles. Returns how many roads. */
export function addRoads(tiles, town, hAt, look, index) {
  let n = 0;
  for (const r of town.roads) {
    const y = Y[r.k] ?? 0.17;
    const deck = r.b ? r.deck || plainDeck(r, hAt) : null;
    const pave = !deck && (r.k === 'street' || r.k === 'major');
    if (r.k === 'path' && !deck) addRibbon(tiles, 'roads', r.p, r.w, y, look.path, hAt);
    else addRoadStrips(tiles, r, hAt, deck, y, pave, look, index);
    if ((r.k === 'street' || r.k === 'major') && r.w >= 6 && !deck) addLaneDashes(tiles, r, y + 0.01, look.lane, hAt, index);
    if (pave && r.w >= 5) addStreetIron(tiles, r, y + 0.009, hAt, index, n);
    if ((r.k === 'street' || r.k === 'major') && r.w >= 5 && !deck) addStopLines(tiles, r, y + 0.011, look.zebra, hAt, index);
    n++;
  }
  for (const r of town.rails || []) addRibbon(tiles, 'roads', r.p, 1.6, Y.rail, look.rail, hAt, r.b ? r.deck || plainDeck(r, hAt) : null);
  return n;
}

/** The nearest drivable road to a point within maxD metres, with its direction there, or null. */
export function nearestRoad(roads, boxes, x, z, maxD) {
  let best = null;
  let bestD = maxD;
  roads.forEach((r, ri) => {
    if (!r.d) return;
    const box = boxes[ri];
    if (x < box.minX - maxD || x > box.maxX + maxD || z < box.minZ - maxD || z > box.maxZ + maxD) return;
    const p = r.p;
    for (let i = 2; i < p.length; i += 2) {
      const c = distPointSeg(x, z, p[i - 2], p[i - 1], p[i], p[i + 1]);
      if (c.d < bestD) {
        const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) || 1;
        bestD = c.d;
        best = { road: r, dx: (p[i] - p[i - 2]) / len, dz: (p[i + 1] - p[i - 1]) / len, cx: c.cx, cz: c.cz, d: c.d };
      }
    }
  });
  return best;
}

/** Zebra crossings on the roads; traffic lights and bus stops as spots for instancing. Returns how many. */
export function addSpots(tiles, town, hAt, look, signals = null) {
  const spots = town.spots || [];
  // The traffic lights' posts are the simulation's when it gives them (sim/signals.js): one at each stop line.
  for (const p of signals || []) tiles.spot('signal', p.x, p.z, [p.x, hAt(p.x, p.z), p.z, 1, p.rot]);
  if (!spots.length) return (signals || []).length;
  const boxes = town.roads.map((r) => bbox(r.p));
  let count = 0;
  for (const s of spots) {
    const near = nearestRoad(town.roads, boxes, s.x, s.z, 12);
    if (!near) continue;
    const { road, dx, dz, cx, cz } = near;
    const nx = -dz;
    const nz = dx;
    const y = (Y[road.k] ?? 0.17) + 0.012;
    if (s.k === 'crossing') {
      const stripes = Math.max(3, Math.floor(road.w / 1.0));
      const mb = tiles.mb('roads', cx, cz);
      for (let k = 0; k < stripes; k++) {
        const off = -road.w / 2 + 0.5 + k * 1.0;
        const mx = cx + nx * off;
        const mz = cz + nz * off;
        const pt = (ax, az) => [ax, hAt(ax, az) + y, az];
        mb.quad(pt(mx - dx * 1.2 + nx * 0.22, mz - dz * 1.2 + nz * 0.22), pt(mx - dx * 1.2 - nx * 0.22, mz - dz * 1.2 - nz * 0.22), pt(mx + dx * 1.2 - nx * 0.22, mz + dz * 1.2 - nz * 0.22), pt(mx + dx * 1.2 + nx * 0.22, mz + dz * 1.2 + nz * 0.22), look.zebra);
      }
      count++;
    } else if ((s.k === 'signal' && !signals) || s.k === 'bus') {
      // Beside the road, on the side and a little along it where no road is: at a junction the nearest road may
      // be the crossing one, and a pole must never stand in the street.
      const off = road.w / 2 + (s.k === 'bus' ? 1.7 : 0.7);
      const step = road.w / 2 + 2;
      let placed = null;
      for (const along of [0, step, -step, step * 2, -step * 2]) {
        for (const side of [1, -1]) {
          const px = cx + nx * off * side + dx * along;
          const pz = cz + nz * off * side + dz * along;
          const other = nearestRoad(town.roads, boxes, px, pz, 12);
          if (other && other.d < other.road.w / 2 + 0.35) continue;
          placed = [px, pz];
          break;
        }
        if (placed) break;
      }
      if (!placed) continue;
      const [px, pz] = placed;
      tiles.spot(s.k, px, pz, [px, hAt(px, pz), pz, 1, Math.atan2(dx, -dz)]);
      count++;
    }
  }
  return count;
}

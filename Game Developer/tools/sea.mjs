// The sea of a town by the coast (Miami, 2026-11-30: Robin, "driving on the water around the beach"). The map has
// no polygon for the sea: it has the coastline, a chain of ways with the land on their left. This turns the chains
// that cross a rectangle into the rectangle's sea: water areas whose outer ring follows the shore and the
// rectangle's edge, with the islands as holes. Pure: fetch-town.mjs does the network.
//
// Worked in north-up metres (x east, y north) so "left" and "clockwise" mean what they do on a map; the town's
// own z runs south, so y = -z.

const key = (p) => `${p[0]},${p[1]}`;

/** Chains ways head to tail (the end of one is the start of the next), keeping their direction: lists of points. */
export function chainDirected(ways) {
  const byStart = new Map();
  ways.forEach((w, i) => {
    const k = key(w[0]);
    if (!byStart.has(k)) byStart.set(k, []);
    byStart.get(k).push(i);
  });
  const endKeys = new Set(ways.map((w) => key(w[w.length - 1])));
  const used = new Array(ways.length).fill(false);
  const follow = (i) => {
    const pts = ways[i].slice();
    used[i] = true;
    for (let guard = 0; guard < 100000; guard++) {
      if (pts.length > 2 && key(pts[pts.length - 1]) === key(pts[0])) break; // closed
      const next = (byStart.get(key(pts[pts.length - 1])) || []).find((j) => !used[j]);
      if (next === undefined) break;
      used[next] = true;
      for (let q = 1; q < ways[next].length; q++) pts.push(ways[next][q]);
    }
    return pts;
  };
  const out = [];
  ways.forEach((w, i) => {
    if (!used[i] && !endKeys.has(key(w[0]))) out.push(follow(i)); // a chain's head: nothing leads into it
  });
  ways.forEach((w, i) => {
    if (!used[i]) out.push(follow(i)); // what is left are loops
  });
  return out;
}

/** The part of the segment a→b inside the rectangle as [t0, t1] along it, or null. */
function clipSeg(ax, ay, bx, by, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dy = by - ay;
  const edges = [
    [-dx, ax - r.minX],
    [dx, r.maxX - ax],
    [-dy, ay - r.minY],
    [dy, r.maxY - ay],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) return null;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return null;
      if (t < t1) t1 = t;
    }
  }
  return t0 <= t1 ? [t0, t1] : null;
}

/** Where a point of the rectangle's edge is on the way round it, clockwise from the north-west corner. */
function edgeParam(x, y, r) {
  const W = r.maxX - r.minX;
  const H = r.maxY - r.minY;
  const d = [Math.abs(y - r.maxY), Math.abs(x - r.maxX), Math.abs(y - r.minY), Math.abs(x - r.minX)];
  const side = d.indexOf(Math.min(...d));
  if (side === 0) return x - r.minX;
  if (side === 1) return W + (r.maxY - y);
  if (side === 2) return W + H + (r.maxX - x);
  return 2 * W + H + (y - r.minY);
}

function areaOf(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return a / 2;
}

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** A line with the points that stray less than `tol` from it left out (Douglas and Peucker); the ends stay. */
export function simplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-12;
    let worst = -1;
    let worstD = tol * tol;
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / l2));
      const ex = pts[i][0] - (ax + dx * t);
      const ey = pts[i][1] - (ay + dy * t);
      const d2 = ex * ex + ey * ey;
      if (d2 > worstD) {
        worstD = d2;
        worst = i;
      }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function simplifyRing(ring, tol) {
  if (ring.length < 8) return ring;
  // Cut at the point furthest from the first, simplify the two halves.
  let far = 0;
  let farD = -1;
  for (let i = 1; i < ring.length; i++) {
    const d = (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2;
    if (d > farD) {
      farD = d;
      far = i;
    }
  }
  const a = simplify(ring.slice(0, far + 1), tol);
  const b = simplify([...ring.slice(far), ring[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

/**
 * The sea inside `rect` ({ minX, maxX, minZ, maxZ }, the town's metres) from coastline ways, each a list of
 * [x, z] in the town's metres in the map's direction (land on the left of travel, seen on a north-up map).
 * Returns { areas: [{ k: 'water', sea: 1, p, i? }], dropped } with `p` and holes as flat [x, z, …] lists.
 */
export function seaAreas(ways, rect, { tolerance = 1.0, minIsland = 40 } = {}) {
  const r = { minX: rect.minX, maxX: rect.maxX, minY: -rect.maxZ, maxY: -rect.minZ };
  const W = r.maxX - r.minX;
  const H = r.maxY - r.minY;
  const P = 2 * (W + H);
  const chains = chainDirected(ways.filter((w) => w.length >= 2)).map((c) => c.map(([x, z]) => [x, -z]));
  const pieces = []; // lines inside the rectangle from edge to edge
  const loops = []; // closed rings wholly inside
  let dropped = 0;
  for (const c of chains) {
    const closed = c.length > 3 && c[0][0] === c[c.length - 1][0] && c[0][1] === c[c.length - 1][1];
    const made = [];
    let cur = null;
    for (let i = 1; i < c.length; i++) {
      const [ax, ay] = c[i - 1];
      const [bx, by] = c[i];
      const t = clipSeg(ax, ay, bx, by, r);
      if (!t) {
        cur = null;
        continue;
      }
      const a = [ax + (bx - ax) * t[0], ay + (by - ay) * t[0]];
      const b = [ax + (bx - ax) * t[1], ay + (by - ay) * t[1]];
      if (!cur) {
        cur = { pts: [a], startOn: t[0] > 0, endOn: false };
        made.push(cur);
      }
      cur.pts.push(b);
      if (t[1] < 1) {
        cur.endOn = true;
        cur = null;
      }
    }
    if (closed && made.length === 1 && !made[0].startOn && !made[0].endOn) {
      loops.push(made[0].pts.slice(0, -1));
      continue;
    }
    // A ring that leaves the rectangle: its last piece runs on into its first.
    if (closed && made.length > 1 && !made[0].startOn && !made[made.length - 1].endOn) {
      const last = made.pop();
      made[0] = { pts: [...last.pts, ...made[0].pts.slice(1)], startOn: last.startOn, endOn: made[0].endOn };
    }
    for (const m of made) {
      if (m.startOn && m.endOn && m.pts.length >= 2) pieces.push(m);
      else dropped++; // a coast that starts or ends in mid-air: a gap in the data
    }
  }

  // The sea's rings: along a piece, then clockwise round the edge to where the next piece comes in.
  const rings = [];
  const corners = [W, W + H, 2 * W + H, P];
  const cornerAt = (t) => (t === W ? [r.maxX, r.maxY] : t === W + H ? [r.maxX, r.minY] : t === 2 * W + H ? [r.minX, r.minY] : [r.minX, r.maxY]);
  for (const p of pieces) {
    p.ts = edgeParam(p.pts[0][0], p.pts[0][1], r);
    p.te = edgeParam(p.pts[p.pts.length - 1][0], p.pts[p.pts.length - 1][1], r);
    p.used = false;
  }
  for (const first of pieces) {
    if (first.used) continue;
    const ring = [];
    let cur = first;
    let ok = true;
    for (let guard = 0; guard <= pieces.length; guard++) {
      cur.used = true;
      for (const q of cur.pts) ring.push(q);
      let next = null;
      let gap = Infinity;
      for (const q of pieces) {
        const g = (((q.ts - cur.te) % P) + P) % P;
        if (g < gap) {
          gap = g;
          next = q;
        }
      }
      for (const c of corners) {
        const g = (((c - cur.te) % P) + P) % P;
        if (g > 0 && g < gap) ring.push({ c, g });
      }
      // (The corners between, in the order they are met.)
      const tail = [];
      while (ring.length && ring[ring.length - 1].c !== undefined) tail.push(ring.pop());
      tail.sort((a, b) => a.g - b.g);
      for (const t of tail) ring.push(cornerAt(t.c));
      if (next === first) break;
      if (!next || next.used) {
        ok = false;
        break;
      }
      cur = next;
    }
    if (ok && ring.length >= 3) rings.push(ring);
  }
  const islands = [];
  for (const loop of loops) {
    const a = areaOf(loop);
    if (a > 0) islands.push(loop); // counter-clockwise: land inside
    else if (a < 0) rings.push(loop); // clockwise: a sea shut in by land
  }
  // No coast reaches the edge but there are islands: the rectangle is all sea.
  if (!pieces.length && islands.length) rings.push([[r.minX, r.maxY], [r.maxX, r.maxY], [r.maxX, r.minY], [r.minX, r.minY]]);

  const flat = (ring) => {
    const out = [];
    for (const [x, y] of simplifyRing(ring, tolerance)) out.push(Math.round(x * 10) / 10 + 0, Math.round(-y * 10) / 10 + 0);
    return out;
  };
  const areas = rings.map((ring) => ({ k: 'water', sea: 1, p: flat(ring), ring, i: [] }));
  for (const isl of islands) {
    if (Math.abs(areaOf(isl)) < minIsland) continue;
    const home = areas.find((a) => inRing(isl[0][0], isl[0][1], a.ring));
    if (home) home.i.push(flat(isl));
  }
  for (const a of areas) {
    delete a.ring;
    a.i = a.i.filter((h) => h.length >= 6);
    if (!a.i.length) delete a.i;
  }
  return { areas: areas.filter((a) => a.p.length >= 6), dropped };
}

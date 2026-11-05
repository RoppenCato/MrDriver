// The road network as a graph (step 5 of the plan): the junctions are the nodes, the stretches of road between them
// the edges (each with its polyline and length), the one-way streets one way. `route` finds the way from any point
// to any point by A*, snapped to the nearest drivable road at both ends; the GPS draws it, the jobs price it, the
// traffic will follow it. Pure: no clock, no randomness, no screen.

import { Grid, distPointSeg } from './geom.js';

const key = (x, z) => `${x},${z}`;

/**
 * The graph of a town's drivable roads. Two roads meet where they share a point (the map's ways share their junction
 * nodes, so the points are equal to the decimetre); a bridge and the street under it share none, so never meet.
 */
export function buildRoadGraph(roads) {
  const use = new Map(); // point key → how many times a drivable road passes it
  const drivable = roads.filter((r) => r.d && r.p.length >= 4);
  for (const r of drivable) {
    const p = r.p;
    for (let i = 0; i < p.length; i += 2) {
      const k = key(p[i], p[i + 1]);
      use.set(k, (use.get(k) || 0) + 1);
    }
  }
  const nodes = []; // { id, x, z, out: [{ e, to, fwd }] }
  const nodeAt = new Map();
  const nodeFor = (x, z) => {
    const k = key(x, z);
    let n = nodeAt.get(k);
    if (n === undefined) {
      n = nodes.length;
      nodes.push({ id: n, x, z, out: [], degree: 0 });
      nodeAt.set(k, n);
    }
    return n;
  };
  const edges = []; // { id, a, b, pts, len, cum, road, oneway }
  for (const road of drivable) {
    const p = road.p;
    const last = p.length - 2;
    let start = 0;
    for (let i = 2; i <= last; i += 2) {
      const junction = i === last || use.get(key(p[i], p[i + 1])) > 1;
      if (!junction) continue;
      const pts = p.slice(start, i + 2);
      const cum = [0];
      for (let j = 2; j < pts.length; j += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[j] - pts[j - 2], pts[j + 1] - pts[j - 1]));
      const len = cum[cum.length - 1];
      if (len > 0.05) {
        const a = nodeFor(pts[0], pts[1]);
        const b = nodeFor(pts[pts.length - 2], pts[pts.length - 1]);
        const e = { id: edges.length, a, b, pts, len, cum, road, oneway: !!road.o };
        edges.push(e);
        nodes[a].out.push({ e: e.id, to: b, fwd: true });
        nodes[a].degree++;
        nodes[b].degree++;
        if (!e.oneway) nodes[b].out.push({ e: e.id, to: a, fwd: false });
        else nodes[b].in = (nodes[b].in || 0) + 1;
      }
      start = i;
    }
  }
  // The pieces of the network that connect to each other (one way or the other); the biggest is the town's main
  // network. A stub that joins it only by a footpath is left out of routes where the main network is near.
  const comp = new Int32Array(nodes.length).fill(-1);
  const adj = nodes.map(() => []);
  for (const e of edges) {
    adj[e.a].push(e.b);
    adj[e.b].push(e.a);
  }
  const sizes = [];
  for (let s = 0; s < nodes.length; s++) {
    if (comp[s] >= 0) continue;
    const id = sizes.length;
    let n = 0;
    const stack = [s];
    comp[s] = id;
    while (stack.length) {
      const v = stack.pop();
      n++;
      for (const w of adj[v]) {
        if (comp[w] < 0) {
          comp[w] = id;
          stack.push(w);
        }
      }
    }
    sizes.push(n);
  }
  const mainComp = sizes.indexOf(Math.max(...sizes, 0));
  for (const e of edges) e.main = comp[e.a] === mainComp;
  // The segments in a grid, for snapping a point to its road.
  const grid = new Grid(30);
  for (const e of edges) {
    const p = e.pts;
    for (let i = 2; i < p.length; i += 2) {
      grid.insertBox(Math.min(p[i - 2], p[i]), Math.min(p[i - 1], p[i + 1]), Math.max(p[i - 2], p[i]), Math.max(p[i - 1], p[i + 1]), { e: e.id, i: i / 2 - 1 });
    }
  }
  return { nodes, edges, grid };
}

/**
 * The nearest point on a drivable road to (x, z) within r metres: { e, i, t, x, z, d, along } with `along` the
 * distance from the edge's start; null when no road is that close.
 */
export function snapToRoad(g, x, z, r = 80, { mainOnly = false } = {}) {
  let best = null;
  const scratch = [];
  for (let reach = Math.min(r, 30); ; reach = Math.min(r, reach * 2)) {
    for (const s of g.grid.query(x, z, reach, scratch)) {
      const e = g.edges[s.e];
      if (mainOnly && !e.main) continue;
      const p = e.pts;
      const j = s.i * 2;
      const c = distPointSeg(x, z, p[j], p[j + 1], p[j + 2], p[j + 3]);
      if (c.d <= reach && (!best || c.d < best.d)) {
        const segLen = e.cum[s.i + 1] - e.cum[s.i];
        best = { e: s.e, i: s.i, t: c.t, x: c.cx, z: c.cz, d: c.d, along: e.cum[s.i] + c.t * segLen };
      }
    }
    if (best || reach >= r) return best;
  }
}

/**
 * Where the "Till vägen" button puts a car stuck at (x, z) facing `heading` (Robin, 2026-11-05: "a button to get
 * you back on the road, if you have hit a wall and feel stuck"): the nearest point of the main network (of any road
 * if none is near), facing along the road the way the car faced; moved along the road in 4 m steps, nearest first,
 * up to 40 m either way, until `free(x, z, heading)` (no wall, no parked or passing car there). { x, z, heading, e }
 * or null.
 */
export function liftSpot(g, x, z, heading, free = () => true) {
  const s = snapToRoad(g, x, z, 400, { mainOnly: true }) || snapToRoad(g, x, z, 400);
  if (!s) return null;
  const e = g.edges[s.e];
  const at = (along) => {
    const a = Math.max(0, Math.min(e.len, along));
    let i = 0;
    while (i < e.cum.length - 2 && e.cum[i + 1] < a) i++;
    const p = e.pts;
    const l = e.cum[i + 1] - e.cum[i] || 1;
    const t = (a - e.cum[i]) / l;
    const dx = p[i * 2 + 2] - p[i * 2];
    const dz = p[i * 2 + 3] - p[i * 2 + 1];
    let h = Math.atan2(dx, -dz);
    let d = h - heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) > Math.PI / 2) h += Math.PI;
    if (h > Math.PI) h -= Math.PI * 2;
    return { x: p[i * 2] + dx * t, z: p[i * 2 + 1] + dz * t, heading: h, e: s.e };
  };
  for (let k = 0; k <= 10; k++) {
    for (const sign of k ? [1, -1] : [1]) {
      const along = s.along + sign * k * 4;
      if (along < 0 || along > e.len) continue;
      const spot = at(along);
      if (free(spot.x, spot.z, spot.heading)) return spot;
    }
  }
  return at(s.along);
}

/** A small binary heap of [cost, value]. */
function heap() {
  const a = [];
  return {
    get size() {
      return a.length;
    },
    push(cost, value) {
      a.push([cost, value]);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p][0] <= a[i][0]) break;
        [a[p], a[i]] = [a[i], a[p]];
        i = p;
      }
    },
    pop() {
      const top = a[0];
      const end = a.pop();
      if (a.length) {
        a[0] = end;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < a.length && a[l][0] < a[m][0]) m = l;
          if (r < a.length && a[r][0] < a[m][0]) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]];
          i = m;
        }
      }
      return top;
    },
  };
}

/** The points of an edge from `from` to `to` metres along it (to < from walks it backwards), as a flat list. */
export function edgePart(e, from, to) {
  const out = [];
  const at = (s) => {
    s = Math.max(0, Math.min(e.len, s));
    let i = 0;
    while (i < e.cum.length - 2 && e.cum[i + 1] < s) i++;
    const segLen = e.cum[i + 1] - e.cum[i] || 1;
    const t = (s - e.cum[i]) / segLen;
    return [e.pts[i * 2] + (e.pts[i * 2 + 2] - e.pts[i * 2]) * t, e.pts[i * 2 + 1] + (e.pts[i * 2 + 3] - e.pts[i * 2 + 1]) * t];
  };
  out.push(...at(from));
  if (to >= from) {
    for (let i = 1; i < e.cum.length - 1; i++) if (e.cum[i] > from && e.cum[i] < to) out.push(e.pts[i * 2], e.pts[i * 2 + 1]);
  } else {
    for (let i = e.cum.length - 2; i >= 1; i--) if (e.cum[i] < from && e.cum[i] > to) out.push(e.pts[i * 2], e.pts[i * 2 + 1]);
  }
  out.push(...at(to));
  return out;
}

/**
 * The way from `from` { x, z, heading? } to `to` { x, z }: { points (flat), length, edges, wrongWay } or null when
 * either end is off the roads or nothing joins them. One-way streets are kept; when the target can only be reached
 * against one, the route takes it anyway (wrongWay true) rather than give up. A heading makes turning round cost
 * 40 m, so the route prefers the way the car is facing.
 */
export function route(g, from, to, { reach = 80 } = {}) {
  // The main network first (within reach), so a car on a stub or a target on one still gets a way.
  const s = snapToRoad(g, from.x, from.z, reach, { mainOnly: true }) || snapToRoad(g, from.x, from.z, reach);
  const t = snapToRoad(g, to.x, to.z, reach, { mainOnly: true }) || snapToRoad(g, to.x, to.z, reach);
  if (!s || !t) return null;
  return search(g, s, t, from.heading, 1) || search(g, s, t, from.heading, 3);
}

function search(g, s, t, heading, againstCost) {
  const { nodes, edges } = g;
  const es = edges[s.e];
  const et = edges[t.e];
  const turnCost = (dirX, dirZ) => {
    if (heading === undefined || heading === null) return 0;
    // The car's nose points along (sin h, -cos h) (sim/car.js).
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    return dirX * fx + dirZ * fz < -0.2 ? 40 : 0;
  };
  const segDir = (e, i, fwd) => {
    const p = e.pts;
    const dx = p[i * 2 + 2] - p[i * 2];
    const dz = p[i * 2 + 3] - p[i * 2 + 1];
    const l = Math.hypot(dx, dz) || 1;
    return fwd ? [dx / l, dz / l] : [-dx / l, -dz / l];
  };
  const allowed = (e, fwd) => (fwd || !e.oneway ? 1 : againstCost === 1 ? 0 : againstCost);
  const H = (n) => Math.hypot(nodes[n].x - t.x, nodes[n].z - t.z);

  let best = null; // { cost, direct } or the end node path
  // Both ends on the same edge, the target ahead in an allowed direction: straight there.
  if (s.e === t.e) {
    const fwd = t.along >= s.along;
    const m = allowed(es, fwd);
    if (m) {
      const [dx, dz] = segDir(es, s.i, fwd);
      best = { cost: Math.abs(t.along - s.along) * m + turnCost(dx, dz), direct: true, wrong: m > 1 };
    }
  }

  const cost = new Float64Array(nodes.length).fill(Infinity);
  const prev = new Int32Array(nodes.length).fill(-2); // -1: reached from the start point; else the edge index * 2 + fwd
  const done = new Uint8Array(nodes.length);
  const q = heap();
  const startDir = new Map(); // the way the start edge was left, for the nodes reached straight from the start
  const startTo = (n, d, fwd) => {
    if (d < cost[n]) {
      cost[n] = d;
      prev[n] = -1;
      startDir.set(n, fwd);
      q.push(d + H(n), n);
    }
  };
  const mf = allowed(es, true);
  if (mf) startTo(es.b, (es.len - s.along) * mf + turnCost(...segDir(es, s.i, true)), true);
  const mb = allowed(es, false);
  if (mb) startTo(es.a, s.along * mb + turnCost(...segDir(es, s.i, false)), false);

  // The target edge's ends: arriving at a, the target is `t.along` in (forward); at b, `len - along` back.
  const finishFrom = (n) => {
    let c = Infinity;
    let fwd = null;
    if (n === et.a) {
      const m = allowed(et, true);
      if (m && cost[n] + t.along * m < c) {
        c = cost[n] + t.along * m;
        fwd = true;
      }
    }
    if (n === et.b) {
      const m = allowed(et, false);
      if (m && cost[n] + (et.len - t.along) * m < c) {
        c = cost[n] + (et.len - t.along) * m;
        fwd = false;
      }
    }
    return { c, fwd };
  };

  let end = null;
  while (q.size) {
    const [, n] = q.pop();
    if (done[n]) continue;
    done[n] = 1;
    if (best && cost[n] >= best.cost) break;
    const f = finishFrom(n);
    if (f.fwd !== null && (!best || f.c < best.cost)) {
      best = { cost: f.c, node: n, fwd: f.fwd };
      end = n;
    }
    for (const o of nodes[n].out) {
      const e = edges[o.e];
      const m = allowed(e, o.fwd);
      if (!m) continue;
      const c = cost[n] + e.len * m;
      if (c < cost[o.to]) {
        cost[o.to] = c;
        prev[o.to] = o.e * 2 + (o.fwd ? 1 : 0);
        q.push(c + H(o.to), o.to);
      }
    }
    // A one-way edge seen from its end, walked against its traffic (only when allowed at a cost).
    if (againstCost > 1) {
      for (const e of edgesInto(g, n)) {
        const c = cost[n] + e.len * againstCost;
        if (c < cost[e.a]) {
          cost[e.a] = c;
          prev[e.a] = e.id * 2;
          q.push(c + H(e.a), e.a);
        }
      }
    }
  }
  if (!best) return null;

  // The polyline: from the start point, along the edges, to the target point; with each point the road it leads on.
  const points = [];
  const pointRoads = [];
  const add = (list, road, skipFirst) => {
    for (let i = skipFirst ? 2 : 0; i < list.length; i += 2) {
      points.push(list[i], list[i + 1]);
      pointRoads.push(road);
    }
  };
  const used = [];
  let wrong = !!best.wrong;
  if (best.direct) {
    add(edgePart(es, s.along, t.along), es.road, false);
    used.push(es.id);
  } else {
    const chain = [];
    let n = end;
    while (prev[n] >= 0) {
      const e = edges[prev[n] >> 1];
      const fwd = (prev[n] & 1) === 1;
      chain.push({ e, fwd });
      if (!fwd && e.oneway) wrong = true;
      n = fwd ? e.a : e.b;
    }
    chain.reverse();
    const firstFwd = startDir.get(n);
    if (!firstFwd && es.oneway) wrong = true;
    add(edgePart(es, s.along, firstFwd ? es.len : 0), es.road, false);
    used.push(es.id);
    for (const { e, fwd } of chain) {
      // The junction point belongs to the road it leads onto.
      pointRoads[pointRoads.length - 1] = e.road;
      add(fwd ? e.pts : reverse(e.pts), e.road, true);
      used.push(e.id);
    }
    if (!best.fwd && et.oneway) wrong = true;
    pointRoads[pointRoads.length - 1] = et.road;
    add(edgePart(et, best.fwd ? 0 : et.len, t.along), et.road, true);
    used.push(et.id);
  }
  const clean = [];
  const roads = [];
  for (let i = 0; i < points.length; i += 2) {
    const n = clean.length;
    if (n && Math.abs(clean[n - 2] - points[i]) < 0.05 && Math.abs(clean[n - 1] - points[i + 1]) < 0.05) {
      roads[roads.length - 1] = pointRoads[i / 2];
      continue;
    }
    clean.push(points[i], points[i + 1]);
    roads.push(pointRoads[i / 2]);
  }
  let length = 0;
  for (let i = 2; i < clean.length; i += 2) length += Math.hypot(clean[i] - clean[i - 2], clean[i + 1] - clean[i - 1]);
  return { points: clean, roads, length, edges: used, wrongWay: wrong, from: { x: s.x, z: s.z }, to: { x: t.x, z: t.z } };
}

function edgesInto(g, n) {
  if (!g.into) {
    g.into = new Map();
    for (const e of g.edges) {
      if (!e.oneway) continue;
      if (!g.into.has(e.b)) g.into.set(e.b, []);
      g.into.get(e.b).push(e);
    }
  }
  return g.into.get(n) || [];
}

function reverse(p) {
  const out = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i], p[i + 1]);
  return out;
}

/**
 * Where the car is on a route: { along, left, off, i } — the metres driven along it, the metres left, how far the
 * car is from it, and the segment it is on. `hint` is the last segment, to search near it first.
 */
export function routeProgress(r, x, z, hint = 0) {
  const p = r.points;
  if (!r.cum) {
    r.cum = [0];
    for (let i = 2; i < p.length; i += 2) r.cum.push(r.cum[r.cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  }
  const n = p.length / 2 - 1;
  let best = null;
  const look = (i) => {
    const c = distPointSeg(x, z, p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3]);
    if (!best || c.d < best.d - 1e-9) best = { d: c.d, i, t: c.t };
  };
  // Near the hint first, the whole route only when the car is far from it.
  for (let i = Math.max(0, hint - 3); i < Math.min(n, hint + 25); i++) look(i);
  if (!best || best.d > 20) for (let i = 0; i < n; i++) look(i);
  if (!best) return { along: 0, left: r.length, off: Infinity, i: 0 };
  const along = r.cum[best.i] + best.t * (r.cum[best.i + 1] - r.cum[best.i]);
  return { along, left: Math.max(0, r.length - along), off: best.d, i: best.i };
}

/**
 * The turns along a route: { at (metres along), dir: 'left' | 'right' | 'sharpLeft' | 'sharpRight', angle } for every
 * bend of more than 35° within 12 m (a corner, not a gentle curve).
 */
export function routeTurns(r) {
  const p = r.points;
  if (!r.cum) routeProgress(r, p[0], p[1]);
  const turns = [];
  const pointAt = (s) => {
    s = Math.max(0, Math.min(r.length, s));
    let i = 0;
    while (i < r.cum.length - 2 && r.cum[i + 1] < s) i++;
    const l = r.cum[i + 1] - r.cum[i] || 1;
    const t = (s - r.cum[i]) / l;
    return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t];
  };
  let lastAt = -Infinity;
  for (let i = 1; i < r.cum.length - 1; i++) {
    const at = r.cum[i];
    if (at - lastAt < 15) continue;
    const [ax, az] = pointAt(at - 12);
    const [bx, bz] = [p[i * 2], p[i * 2 + 1]];
    const [cx, cz] = pointAt(at + 12);
    const h1 = Math.atan2(bx - ax, bz - az);
    const h2 = Math.atan2(cx - bx, cz - bz);
    let d = h2 - h1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const deg = (d * 180) / Math.PI;
    if (Math.abs(deg) < 35) continue;
    // Seen from above with x to the right and z down the screen, a positive change of atan2(dx, dz) turns left.
    const left = deg > 0;
    const onto = r.roads ? r.roads[i] : null;
    turns.push({ at, angle: Math.round(deg), dir: Math.abs(deg) > 120 ? (left ? 'sharpLeft' : 'sharpRight') : left ? 'left' : 'right', street: onto && onto.n ? onto.n : null });
    lastAt = at;
  }
  return turns;
}

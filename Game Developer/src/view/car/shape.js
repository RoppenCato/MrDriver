// The car's shape from a few numbers (src/data/cars.js): the side lines (the body's top and bottom, the glasshouse),
// the plan's taper at the ends, where the wheels stand, and a loft that sweeps a rounded cross-section (a
// superellipse, squarer for a classic) along the car. The wheel arches are cut into the body's lower edge. Pure
// geometry numbers; `build.js` turns them into meshes. The car's nose points to -z; x is to the right, y up.

export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The height of a line of [u, y] points at u (straight between the points, flat beyond the ends). */
export function lineAt(points, u) {
  if (u <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (u <= points[i][0]) {
      const [u0, y0] = points[i - 1];
      const [u1, y1] = points[i];
      return y0 + ((y1 - y0) * (u - u0)) / (u1 - u0 || 1);
    }
  }
  return points[points.length - 1][1];
}

/**
 * A line of [u, y] points drawn smooth through them (a curve that passes each point, its slope at a point the
 * slope between its neighbours), as `n` points: for a car whose lines flow (`smooth` in its shape).
 */
export function smoothLine(points, n = 40) {
  if (points.length < 3) return points;
  const m = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0] || 1);
  });
  const out = [];
  const u0 = points[0][0];
  const u1 = points[points.length - 1][0];
  let k = 0;
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    while (k < points.length - 2 && u > points[k + 1][0]) k++;
    const [ua, ya] = points[k];
    const [ub, yb] = points[k + 1];
    const h = ub - ua || 1;
    const t = Math.min(1, Math.max(0, (u - ua) / h));
    const t2 = t * t;
    const t3 = t2 * t;
    out.push([u, (2 * t3 - 3 * t2 + 1) * ya + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * yb + (t3 - t2) * h * m[k + 1]]);
  }
  return out;
}

const lineCache = new WeakMap();
/**
 * The side lines: the body's top and bottom, and the glasshouse's top, each as [u, y] from the rear (u = 0). A car
 * with its own lines (`top`, `roof`: Miami's sports cars, data/cars.js) keeps them; else they come from the few
 * numbers every car has.
 */
export function sideLines(sh) {
  if (lineCache.has(sh)) return lineCache.get(sh);
  const { H, sill, belt, hood, nose, tail, rg, rr, rf, wb0, style } = sh;
  const notch = style === 'sedan' || style === 'fastback' || style === 'sports';
  let top = sh.top || (notch
    ? [[0, tail], [Math.max(0.03, rg * 0.55), tail + (belt - tail) * 0.6], [rg, belt], [wb0, hood], [0.93, (hood + nose) / 2 + 0.03], [1, nose]]
    : [[0, tail], [Math.max(0.01, rg), belt], [wb0, hood], [0.94, (hood + nose) / 2 + 0.03], [1, nose]]);
  const bottom = sh.bot || [[0, sill + 0.14], [0.05, sill + 0.02], [0.08, sill], [0.92, sill], [0.95, sill + 0.03], [1, sill + 0.16]];
  let glass = sh.roof || [[rg, belt], [rr, H], [rf, H], [wb0, hood]];
  if (sh.smooth) {
    top = smoothLine(top, 48);
    if (!sh.open) glass = smoothLine(glass, 32);
  }
  const lines = { top, bottom, glass };
  lineCache.set(sh, lines);
  return lines;
}

const planCache = new WeakMap();
/** The plan's taper: the car narrows a little at the rear and more at the front; or the car's own `plan`. */
export function taper(u, sh) {
  if (sh.plan) {
    let plan = planCache.get(sh);
    if (!plan) {
      plan = smoothLine(sh.plan, 40);
      planCache.set(sh, plan);
    }
    return lineAt(plan, u);
  }
  const front = sh.style === 'sports' ? 0.26 : sh.style === 'van' ? 0.1 : 0.18;
  const rear = sh.style === 'van' ? 0.06 : 0.12;
  return (1 - rear * (1 - smoothstep(0, 0.1, u))) * (1 - front * (1 - smoothstep(0, 0.14, 1 - u)));
}

/** Where along the car (z) the front and rear axles stand, and the arch's radius. */
export function wheelPlaces(sh) {
  const frontShare = sh.fo ?? (sh.style === 'sports' ? 0.42 : sh.style === 'van' ? 0.38 : 0.56); // of the overhangs, in front
  const zf = -sh.L / 2 + (sh.L - sh.wb) * frontShare;
  return { zf, zr: zf + sh.wb, ra: sh.wr * 1.24, track: sh.W / 2 - 0.12 };
}

export const zOf = (u, L) => L / 2 - u * L;
export const uOf = (z, L) => (L / 2 - z) / L;

/**
 * A loft: `us` (sections along the car), `ring(u)` → { yb, yt, hwB, hwT } at each, M points round a superellipse
 * of squareness p. `bend(x, y, z, nx, ny)` may move a point (the arches). Returns positions, the ring parameters of
 * each vertex (nx, ny), the section of each vertex, and the quads' indices, with caps at both ends.
 */
export function loft(us, ring, { L, M, p, bend = null }) {
  const pos = [];
  const par = [];
  const sec = [];
  const quads = [];
  const e = 2 / p;
  const N = us.length;
  for (let i = 0; i < N; i++) {
    const u = us[i];
    const { yb, yt, hwB, hwT } = ring(u);
    const z = zOf(u, L);
    for (let k = 0; k < M; k++) {
      const t = (2 * Math.PI * (k + 0.5)) / M;
      const c = Math.cos(t);
      const s = Math.sin(t);
      const nx = Math.sign(c) * Math.abs(c) ** e;
      const ny = Math.sign(s) * Math.abs(s) ** e;
      const f = (ny + 1) / 2;
      let y = yb + f * (yt - yb);
      const x = nx * (hwB + (hwT - hwB) * f);
      if (bend) y = bend(x, y, z, nx, ny);
      pos.push(x, y, z);
      par.push(nx, ny);
      sec.push(i);
    }
  }
  for (let i = 0; i < N - 1; i++) {
    for (let k = 0; k < M; k++) {
      const a = i * M + k;
      const b = i * M + ((k + 1) % M);
      const c = (i + 1) * M + ((k + 1) % M);
      const d = (i + 1) * M + k;
      quads.push([a, b, c, d]); // as triangles (a, d, c) and (a, c, b): facing out
    }
  }
  // The caps: a centre point at each end, fanned.
  const caps = [];
  for (const i of [0, N - 1]) {
    let cy = 0;
    for (let k = 0; k < M; k++) cy += pos[(i * M + k) * 3 + 1];
    cy /= M;
    const ci = pos.length / 3;
    pos.push(0, cy, zOf(us[i], L));
    par.push(0, 0);
    sec.push(i);
    // The rear cap faces +z, the front cap -z (the ring runs counter-clockwise seen from the rear).
    for (let k = 0; k < M; k++) caps.push(i === 0 ? [ci, i * M + k, i * M + ((k + 1) % M)] : [ci, i * M + ((k + 1) % M), i * M + k]);
  }
  return { pos, par, sec, quads, caps, us };
}

/** The body's sections: evenly along the car, denser at the ends and round each wheel's arch. */
export function bodySections(sh, n, arches = true) {
  const us = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    us.push(t < 0.5 ? 0.5 * (2 * t) ** 1.15 : 1 - 0.5 * (2 * (1 - t)) ** 1.15);
  }
  if (arches) {
    const { zf, zr, ra } = wheelPlaces(sh);
    for (const zw of [zf, zr]) for (let k = 0; k <= 10; k++) us.push(uOf(zw + ra * Math.cos((k / 10) * Math.PI), sh.L));
  }
  us.sort((a, b) => a - b);
  const out = [];
  for (const u of us) if (u >= 0 && u <= 1 && (!out.length || u - out[out.length - 1] > 0.004)) out.push(u);
  return out;
}

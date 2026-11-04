// Flat geometry on the ground plane. Points are (x, z): x east, z south, in metres from the town's centre.
// A ring or a line is a flat array [x0, z0, x1, z1, ...]. Pure: no screen, no clock.

/** The closest point on the segment a-b to p, and how far it is. */
export function distPointSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return { d: Math.hypot(px - cx, pz - cz), cx, cz, t };
}

/** True when p is inside the ring (even-odd rule). */
export function pointInRing(px, pz, p) {
  let inside = false;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[2 * i];
    const zi = p[2 * i + 1];
    const xj = p[2 * j];
    const zj = p[2 * j + 1];
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** The shoelace area of a ring; the sign says which way round it goes. */
export function signedArea(p) {
  let a = 0;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) a += p[2 * j] * p[2 * i + 1] - p[2 * i] * p[2 * j + 1];
  return a / 2;
}

/** The bounding box of a flat point list. */
export function bbox(p) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    if (p[i] < minX) minX = p[i];
    if (p[i] > maxX) maxX = p[i];
    if (p[i + 1] < minZ) minZ = p[i + 1];
    if (p[i + 1] > maxZ) maxZ = p[i + 1];
  }
  return { minX, minZ, maxX, maxZ };
}

/** Drops points that repeat the one before them (within 1 cm). */
export function dedupe(p) {
  const out = [];
  for (let i = 0; i < p.length; i += 2) {
    const n = out.length;
    if (n >= 2 && Math.abs(out[n - 2] - p[i]) < 0.01 && Math.abs(out[n - 1] - p[i + 1]) < 0.01) continue;
    out.push(p[i], p[i + 1]);
  }
  return out;
}

/**
 * The two edges of a road of the given width along a polyline: L and R are flat point lists, one point each per
 * input point, offset half the width to each side with a mitre at every corner (clamped so a sharp corner does
 * not spike). A line of n points gives n left and n right points; the mesh makes a quad per segment.
 */
export function ribbon(line, width) {
  const p = dedupe(line);
  const n = p.length / 2;
  const half = width / 2;
  const L = new Array(n * 2);
  const R = new Array(n * 2);
  if (n === 1) {
    L[0] = p[0] - half;
    L[1] = p[1];
    R[0] = p[0] + half;
    R[1] = p[1];
    return { L, R, n };
  }
  for (let i = 0; i < n; i++) {
    const x = p[2 * i];
    const z = p[2 * i + 1];
    let inx = 0;
    let inz = 0;
    let outx = 0;
    let outz = 0;
    if (i > 0) {
      inx = x - p[2 * i - 2];
      inz = z - p[2 * i - 1];
      const l = Math.hypot(inx, inz) || 1;
      inx /= l;
      inz /= l;
    }
    if (i < n - 1) {
      outx = p[2 * i + 2] - x;
      outz = p[2 * i + 3] - z;
      const l = Math.hypot(outx, outz) || 1;
      outx /= l;
      outz /= l;
    }
    if (i === 0) {
      inx = outx;
      inz = outz;
    }
    if (i === n - 1) {
      outx = inx;
      outz = inz;
    }
    // The left normals of the two directions (z points south, so left of east is -z), and the mitre between them.
    const n1x = inz;
    const n1z = -inx;
    const n2x = outz;
    const n2z = -outx;
    let mx = n1x + n2x;
    let mz = n1z + n2z;
    const ml = Math.hypot(mx, mz);
    let len = half;
    if (ml < 1e-6) {
      mx = n1x;
      mz = n1z;
    } else {
      mx /= ml;
      mz /= ml;
      const cos = mx * n1x + mz * n1z;
      len = half / Math.max(cos, 0.4);
    }
    L[2 * i] = x + mx * len;
    L[2 * i + 1] = z + mz * len;
    R[2 * i] = x - mx * len;
    R[2 * i + 1] = z - mz * len;
  }
  return { L, R, n };
}

/** The length of a polyline in metres. */
export function lineLength(p) {
  let l = 0;
  for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return l;
}

/** Calls fn(x, z, dx, dz, s) every `spacing` metres along the line, starting `offset` metres in; s is the distance. */
export function walkLine(line, spacing, offset, fn) {
  const p = dedupe(line);
  let next = offset;
  let travelled = 0;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2];
    const az = p[i - 1];
    const len = Math.hypot(p[i] - ax, p[i + 1] - az);
    if (len < 1e-6) continue;
    const dx = (p[i] - ax) / len;
    const dz = (p[i + 1] - az) / len;
    while (next <= travelled + len) {
      const s = next - travelled;
      fn(ax + dx * s, az + dz * s, dx, dz, next);
      next += spacing;
    }
    travelled += len;
  }
}

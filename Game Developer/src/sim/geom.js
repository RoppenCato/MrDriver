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

/** Where the segments a-b and c-d cross: t along a-b (0..1) and u along c-d, or null when they do not. */
export function segIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const r1x = bx - ax;
  const r1z = bz - az;
  const r2x = dx - cx;
  const r2z = dz - cz;
  const den = r1x * r2z - r1z * r2x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * r2z - (cz - az) * r2x) / den;
  const u = ((cx - ax) * r1z - (cz - az) * r1x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, x: ax + r1x * t, z: az + r1z * t };
}

/** A grid of square cells holding items by their bounding box, so a query looks at a few cells. */
export class Grid {
  constructor(cell = 24) {
    this.cell = cell;
    this.cells = new Map();
  }
  key(cx, cz) {
    return cx * 100003 + cz;
  }
  insertBox(minX, minZ, maxX, maxZ, item) {
    const c = this.cell;
    const x0 = Math.floor(minX / c);
    const x1 = Math.floor(maxX / c);
    const z0 = Math.floor(minZ / c);
    const z1 = Math.floor(maxZ / c);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = this.key(cx, cz);
        let list = this.cells.get(k);
        if (!list) {
          list = [];
          this.cells.set(k, list);
        }
        list.push(item);
      }
    }
  }
  /** Every item whose box touches the square of half-size r round (x, z); an item in two cells comes twice. */
  query(x, z, r, out = []) {
    out.length = 0;
    const c = this.cell;
    const x0 = Math.floor((x - r) / c);
    const x1 = Math.floor((x + r) / c);
    const z0 = Math.floor((z - r) / c);
    const z1 = Math.floor((z + r) / c);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.cells.get(this.key(cx, cz));
        if (list) for (const it of list) out.push(it);
      }
    }
    return out;
  }
}

/**
 * The drivable roads' segments in a grid, with `otherRoadNear(x, z, road, r)`: true when a drivable road other
 * than `road` passes within r metres, which is what a junction is to the things that keep out of one.
 */
export function roadIndex(town) {
  const grid = new Grid(24);
  for (const road of town.roads || []) {
    if (!road.d) continue;
    const p = road.p;
    for (let i = 2; i < p.length; i += 2) {
      const seg = { ax: p[i - 2], az: p[i - 1], bx: p[i], bz: p[i + 1], road };
      grid.insertBox(Math.min(seg.ax, seg.bx), Math.min(seg.az, seg.bz), Math.max(seg.ax, seg.bx), Math.max(seg.az, seg.bz), seg);
    }
  }
  const scratch = [];
  return {
    grid,
    otherRoadNear(x, z, road, r) {
      for (const s of grid.query(x, z, r, scratch)) {
        if (s.road === road) continue;
        if (distPointSeg(x, z, s.ax, s.az, s.bx, s.bz).d <= r) return true;
      }
      return false;
    },
    /** Another drivable road whose surface (x, z) is on, with how far along that road the point is: { road, along }, or null. */
    otherCovering(x, z, road) {
      for (const s of grid.query(x, z, 14, scratch)) {
        if (s.road === road) continue;
        const c = distPointSeg(x, z, s.ax, s.az, s.bx, s.bz);
        if (c.d >= s.road.w / 2) continue;
        const p = s.road.p;
        let along = 0;
        for (let i = 2; i < p.length; i += 2) {
          if (p[i - 2] === s.ax && p[i - 1] === s.az && p[i] === s.bx && p[i + 1] === s.bz) break;
          along += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        }
        return { road: s.road, along: along + Math.hypot(c.cx - s.ax, c.cz - s.az) };
      }
      return null;
    },
    /** True when (x, z) is on a drivable road's surface, or within `margin` metres of its edge. */
    covers(x, z, margin = 0) {
      for (const s of grid.query(x, z, 14 + margin, scratch)) {
        if (distPointSeg(x, z, s.ax, s.az, s.bx, s.bz).d < s.road.w / 2 + margin) return true;
      }
      return false;
    },
    /** The nearest drivable road within r metres: { d, cx, cz, dx, dz, road }, or null. */
    nearest(x, z, r) {
      let best = null;
      for (const s of grid.query(x, z, r, scratch)) {
        const c = distPointSeg(x, z, s.ax, s.az, s.bx, s.bz);
        if (c.d <= r && (!best || c.d < best.d)) {
          const len = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
          best = { d: c.d, cx: c.cx, cz: c.cz, dx: (s.bx - s.ax) / len, dz: (s.bz - s.az) / len, road: s.road };
        }
      }
      return best;
    },
  };
}

/**
 * Where nothing grows: `clear(x, z)` is false on any road or path of the town (with `margin` metres to spare) and
 * inside any building. For what is scattered on the grass.
 */
export function openGround(town, margin = 1.2) {
  const roads = new Grid(24);
  for (const road of town.roads || []) {
    const p = road.p;
    for (let i = 2; i < p.length; i += 2) {
      const seg = { ax: p[i - 2], az: p[i - 1], bx: p[i], bz: p[i + 1], half: (road.w || 3) / 2 + (road.d ? margin + 2.2 : margin) };
      roads.insertBox(Math.min(seg.ax, seg.bx) - seg.half, Math.min(seg.az, seg.bz) - seg.half, Math.max(seg.ax, seg.bx) + seg.half, Math.max(seg.az, seg.bz) + seg.half, seg);
    }
  }
  const houses = new Grid(24);
  for (const b of town.buildings || []) {
    const box = bbox(b.p);
    houses.insertBox(box.minX - 0.6, box.minZ - 0.6, box.maxX + 0.6, box.maxZ + 0.6, { b, box });
  }
  const scratch = [];
  return {
    clear(x, z) {
      for (const s of roads.query(x, z, 0.1, scratch)) if (distPointSeg(x, z, s.ax, s.az, s.bx, s.bz).d < s.half) return false;
      for (const h of houses.query(x, z, 0.1, scratch)) {
        if (x < h.box.minX - 0.6 || x > h.box.maxX + 0.6 || z < h.box.minZ - 0.6 || z > h.box.maxZ + 0.6) continue;
        if (pointInRing(x, z, h.b.p)) return false;
      }
      return true;
    },
  };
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

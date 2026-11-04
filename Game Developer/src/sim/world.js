// The town as the car feels it: which ground is road, where the walls are, where the edge is. Built once from a
// town file (docs/state/towns.md gives its form) into grids of 24 m cells, so each query looks at a few cells.
// Pure: no screen, no clock.
import { distPointSeg, pointInRing, signedArea, bbox } from './geom.js';

const CELL = 24;

class Grid {
  constructor() {
    this.cells = new Map();
  }
  key(cx, cz) {
    return cx * 100003 + cz;
  }
  insertBox(minX, minZ, maxX, maxZ, item) {
    const x0 = Math.floor(minX / CELL);
    const x1 = Math.floor(maxX / CELL);
    const z0 = Math.floor(minZ / CELL);
    const z1 = Math.floor(maxZ / CELL);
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
  query(x, z, r, out) {
    out.length = 0;
    const x0 = Math.floor((x - r) / CELL);
    const x1 = Math.floor((x + r) / CELL);
    const z0 = Math.floor((z - r) / CELL);
    const z1 = Math.floor((z + r) / CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.cells.get(this.key(cx, cz));
        if (list) for (const it of list) out.push(it);
      }
    }
    return out;
  }
}

/** The world of a town: onRoad, roadAt, collide, and the bounds. */
export function buildWorld(town) {
  const roads = new Grid();
  const walls = new Grid();
  const lots = new Grid();
  const blocks = new Grid();
  const bounds = town.bounds;

  for (const road of town.roads) {
    if (!road.d) continue;
    const p = road.p;
    const half = road.w / 2 + 0.6;
    for (let i = 2; i < p.length; i += 2) {
      const seg = { ax: p[i - 2], az: p[i - 1], bx: p[i], bz: p[i + 1], half, road };
      roads.insertBox(Math.min(seg.ax, seg.bx) - half, Math.min(seg.az, seg.bz) - half, Math.max(seg.ax, seg.bx) + half, Math.max(seg.az, seg.bz) + half, seg);
    }
  }

  town.buildings.forEach((b, bi) => {
    const box = bbox(b.p);
    const block = { p: b.p, i: b.i || [], walls: [] };
    blocks.insertBox(box.minX, box.minZ, box.maxX, box.maxZ, block);
    const rings = [{ p: b.p, hole: false }];
    for (const h of b.i || []) rings.push({ p: h, hole: true });
    for (const { p, hole } of rings) {
      const n = p.length / 2;
      if (n < 3) continue;
      // The outward normal of each wall, from the ring's turning direction: a hole's walls face into the hole.
      const sign = (signedArea(p) > 0 ? 1 : -1) * (hole ? -1 : 1);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ax = p[2 * i];
        const az = p[2 * i + 1];
        const bx = p[2 * j];
        const bz = p[2 * j + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const l = Math.hypot(dx, dz);
        if (l < 0.01) continue;
        const wall = { ax, az, bx, bz, nx: (sign * dz) / l, nz: (-sign * dx) / l, bi };
        walls.insertBox(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), wall);
        block.walls.push(wall);
      }
    }
  });

  for (const a of town.areas) {
    if (a.k !== 'parking' && a.k !== 'plaza') continue;
    const box = bbox(a.p);
    lots.insertBox(box.minX, box.minZ, box.maxX, box.maxZ, a);
  }

  const scratch = [];

  /** The road under (x, z), or null. The nearest one wins when two overlap. */
  function roadAt(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const s of roads.query(x, z, 0.5, scratch)) {
      const { d } = distPointSeg(x, z, s.ax, s.az, s.bx, s.bz);
      if (d <= s.half && d < bestD) {
        bestD = d;
        best = s.road;
      }
    }
    return best;
  }

  function inLot(x, z) {
    for (const a of lots.query(x, z, 0.5, scratch)) {
      if (!pointInRing(x, z, a.p)) continue;
      let inHole = false;
      for (const h of a.i || []) if (pointInRing(x, z, h)) inHole = true;
      if (!inHole) return true;
    }
    return false;
  }

  function onRoad(x, z) {
    return roadAt(x, z) !== null || inLot(x, z);
  }

  /** Pushes a circle out of every wall and the edge of the town. Returns where it ends up and the push's direction. */
  function collide(x, z, r) {
    let px = x;
    let pz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    // Deep inside a building (further than r from every wall): out through the nearest wall first.
    for (const blk of blocks.query(px, pz, 0, scratch)) {
      if (!pointInRing(px, pz, blk.p)) continue;
      let inHole = false;
      for (const h of blk.i) if (pointInRing(px, pz, h)) inHole = true;
      if (inHole) continue;
      let best = null;
      let bestD = Infinity;
      for (const w of blk.walls) {
        const c = distPointSeg(px, pz, w.ax, w.az, w.bx, w.bz);
        if (c.d < bestD) {
          bestD = c.d;
          best = w;
        }
      }
      if (!best) continue;
      px += best.nx * (bestD + r);
      pz += best.nz * (bestD + r);
      nx += best.nx;
      nz += best.nz;
      hit = true;
      break;
    }
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const w of walls.query(px, pz, r, scratch)) {
        const c = distPointSeg(px, pz, w.ax, w.az, w.bx, w.bz);
        if (c.d >= r) continue;
        let dx;
        let dz;
        let push;
        const side = (px - c.cx) * w.nx + (pz - c.cz) * w.nz;
        if (c.d < 1e-4 || side < 0) {
          // On the wall or behind it (inside the building): out along the wall's own normal.
          dx = w.nx;
          dz = w.nz;
          push = r + c.d;
        } else {
          dx = (px - c.cx) / c.d;
          dz = (pz - c.cz) / c.d;
          push = r - c.d;
        }
        px += dx * push;
        pz += dz * push;
        nx += dx * push;
        nz += dz * push;
        hit = true;
        moved = true;
      }
      if (!moved) break;
    }
    if (px < bounds.minX + r) {
      nx += bounds.minX + r - px;
      px = bounds.minX + r;
      hit = true;
    }
    if (px > bounds.maxX - r) {
      nx -= px - (bounds.maxX - r);
      px = bounds.maxX - r;
      hit = true;
    }
    if (pz < bounds.minZ + r) {
      nz += bounds.minZ + r - pz;
      pz = bounds.minZ + r;
      hit = true;
    }
    if (pz > bounds.maxZ - r) {
      nz -= pz - (bounds.maxZ - r);
      pz = bounds.maxZ - r;
      hit = true;
    }
    const l = Math.hypot(nx, nz);
    if (l > 0) {
      nx /= l;
      nz /= l;
    }
    return { x: px, z: pz, hit, nx, nz };
  }

  const landmarks = town.landmarks || [];

  /** The nearest landmark within r metres of (x, z), or null: the HUD names it as the car passes. */
  function landmarkNear(x, z, r = 45) {
    let best = null;
    let bestD = r;
    for (const m of landmarks) {
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  return { bounds, roadAt, onRoad, collide, landmarkNear, counts: { roadCells: roads.cells.size, wallCells: walls.cells.size } };
}

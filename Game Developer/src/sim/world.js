// The town as the car feels it: which ground is road, where the walls are, how high the ground is, where the edge
// is. Built once from a town file (docs/state/towns.md) into grids of 24 m cells, so each query looks at a few
// cells. Walls (Robin, 2026-11-04: "invisible walls at places you shouldn't drive"): every building's and every
// water's edge, the rails except at the crossings, the fences, hedges and walls of the map, and the trees. Pure.
import { distPointSeg, pointInRing, signedArea, bbox, dedupe } from './geom.js';
import { decodeTerrain, heightAt as terrainHeight } from './terrain.js';
import { scatterTrees } from './trees.js';
import { scatterParked } from './parked.js';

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

/** The world of a town: onRoad, roadAt, heightAt, collide, landmarkNear, and the bounds. */
export function buildWorld(town, { terrainScale } = {}) {
  const roads = new Grid();
  const bridges = new Grid();
  const walls = new Grid();
  const lots = new Grid();
  const blocks = new Grid();
  const trunks = new Grid();
  const bounds = town.bounds;
  const terrain = terrainScale === undefined ? decodeTerrain(town.terrain) : decodeTerrain(town.terrain, terrainScale);
  const groundAt = (x, z) => terrainHeight(terrain, x, z);

  for (const road of town.roads) {
    const p = road.p;
    const half = road.w / 2 + 0.6;
    // A bridge is flat between its two ends, 0.3 m over the ground there (a kerb's step where the road meets it);
    // its segments know where along it they are.
    let L = 0;
    for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    const bridge = road.b ? { h0: groundAt(p[0], p[1]) + 0.3, h1: groundAt(p[p.length - 2], p[p.length - 1]) + 0.3, L: Math.max(L, 0.01) } : null;
    let s0 = 0;
    for (let i = 2; i < p.length; i += 2) {
      const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      const seg = { ax: p[i - 2], az: p[i - 1], bx: p[i], bz: p[i + 1], half, road, bridge, s0, len };
      if (road.d) roads.insertBox(Math.min(seg.ax, seg.bx) - half, Math.min(seg.az, seg.bz) - half, Math.max(seg.ax, seg.bx) + half, Math.max(seg.az, seg.bz) + half, seg);
      if (bridge) bridges.insertBox(Math.min(seg.ax, seg.bx) - half - 3, Math.min(seg.az, seg.bz) - half - 3, Math.max(seg.ax, seg.bx) + half + 3, Math.max(seg.az, seg.bz) + half + 3, seg);
      s0 += len;
    }
  }

  const scratch = [];

  /** The bridge segment under (x, z) within `extra` metres of its edge, with the distance along it, or null. */
  function bridgeAt(x, z, extra = 0) {
    let best = null;
    let bestD = Infinity;
    for (const s of bridges.query(x, z, 3 + extra, scratch)) {
      const c = distPointSeg(x, z, s.ax, s.az, s.bx, s.bz);
      if (c.d <= s.half + extra && c.d < bestD) {
        bestD = c.d;
        best = { seg: s, along: s.s0 + c.t * s.len };
      }
    }
    return best;
  }

  /** The height of the ground, or of the bridge deck where a bridge crosses. */
  function heightAt(x, z) {
    const br = bridgeAt(x, z);
    if (!br) return groundAt(x, z);
    const { h0, h1, L } = br.seg.bridge;
    return h0 + ((h1 - h0) * br.along) / L;
  }

  /**
   * A closed ring's edges as walls facing out of the solid; the ring itself as a block for the deep-inside case.
   * With `gaps`, each edge comes in 8 m pieces and a piece under a bridge is left out (the water under a bridge).
   */
  function addSolid(outer, holes, tag, gaps = false) {
    const box = bbox(outer);
    const block = { p: outer, i: holes || [], walls: [], tag };
    blocks.insertBox(box.minX, box.minZ, box.maxX, box.maxZ, block);
    const rings = [{ p: outer, hole: false }];
    for (const h of holes || []) rings.push({ p: h, hole: true });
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
        const nx = (sign * dz) / l;
        const nz = (-sign * dx) / l;
        const pieces = gaps ? Math.max(1, Math.ceil(l / 8)) : 1;
        for (let k = 0; k < pieces; k++) {
          const t0 = k / pieces;
          const t1 = (k + 1) / pieces;
          if (gaps && bridgeAt(ax + dx * (t0 + t1) * 0.5, az + dz * (t0 + t1) * 0.5, 3)) continue;
          const wall = { ax: ax + dx * t0, az: az + dz * t0, bx: ax + dx * t1, bz: az + dz * t1, nx, nz, open: false, tag };
          walls.insertBox(Math.min(wall.ax, wall.bx), Math.min(wall.az, wall.bz), Math.max(wall.ax, wall.bx), Math.max(wall.az, wall.bz), wall);
          block.walls.push(wall);
        }
      }
    }
  }

  /** An open line (a rail, a fence) as walls that push the car away whichever side it comes from. */
  function addFence(line, tag) {
    const p = dedupe(line);
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2];
      const az = p[i - 1];
      const bx = p[i];
      const bz = p[i + 1];
      if (Math.hypot(bx - ax, bz - az) < 0.01) continue;
      walls.insertBox(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), { ax, az, bx, bz, nx: 0, nz: 0, open: true, tag });
    }
  }

  town.buildings.forEach((b, bi) => addSolid(b.p, b.i, `building ${bi}`));

  for (const a of town.areas) {
    if (a.k === 'parking' || a.k === 'plaza') {
      const box = bbox(a.p);
      lots.insertBox(box.minX, box.minZ, box.maxX, box.maxZ, a);
    }
    if (a.k === 'water') addSolid(a.p, a.i, 'water', true);
  }

  /** True when a drivable road passes within `r` metres of (x, z): a level crossing, a gate in a fence. */
  function roadWithin(x, z, r) {
    for (const s of roads.query(x, z, r, scratch)) if (distPointSeg(x, z, s.ax, s.az, s.bx, s.bz).d <= r) return true;
    return false;
  }

  // The rails, in 10 m pieces, leaving out the pieces a road crosses.
  for (const rail of town.rails || []) {
    const p = dedupe(rail.p);
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2];
      const az = p[i - 1];
      const bx = p[i];
      const bz = p[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const pieces = Math.max(1, Math.ceil(len / 10));
      for (let k = 0; k < pieces; k++) {
        const t0 = k / pieces;
        const t1 = (k + 1) / pieces;
        const mx = ax + (bx - ax) * (t0 + t1) * 0.5;
        const mz = az + (bz - az) * (t0 + t1) * 0.5;
        if (roadWithin(mx, mz, 9)) continue;
        addFence([ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * t1, az + (bz - az) * t1], 'rail');
      }
    }
  }
  // The fences, hedges and walls of the map; a gap where a road goes through.
  for (const bar of town.barriers || []) {
    const p = dedupe(bar.p);
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2];
      const az = p[i - 1];
      const bx = p[i];
      const bz = p[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const pieces = Math.max(1, Math.ceil(len / 8));
      for (let k = 0; k < pieces; k++) {
        const t0 = k / pieces;
        const t1 = (k + 1) / pieces;
        const mx = ax + (bx - ax) * (t0 + t1) * 0.5;
        const mz = az + (bz - az) * (t0 + t1) * 0.5;
        if (roadWithin(mx, mz, 4)) continue;
        addFence([ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * t1, az + (bz - az) * t1], bar.k);
      }
    }
  }

  const trees = scatterTrees(town);
  for (const t of trees) trunks.insertBox(t.x - 1, t.z - 1, t.x + 1, t.z + 1, { x: t.x, z: t.z, r: 0.35 + 0.3 * t.s });
  // A parked car is two circles, front and back, in the same grid as the trunks.
  const parked = scatterParked(town);
  for (const c of parked) {
    const fx = Math.sin(c.heading);
    const fz = -Math.cos(c.heading);
    for (const d of [-0.9, 0.9]) {
      const x = c.x + fx * d;
      const z = c.z + fz * d;
      trunks.insertBox(x - 1, z - 1, x + 1, z + 1, { x, z, r: 0.85 });
    }
  }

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

  /** Pushes a circle out of every wall, tree and the edge of the town. Returns where it ends up and the push's direction. */
  function collide(x, z, r) {
    let px = x;
    let pz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    // Deep inside a building or a lake (further than r from every wall): out through the nearest wall first.
    // On a bridge the water below does not count.
    const onBridge = bridgeAt(px, pz, 1) !== null;
    for (const blk of blocks.query(px, pz, 0, scratch)) {
      if (blk.tag === 'water' && onBridge) continue;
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
        if (w.open) {
          // A fence or a rail: away from the line, whichever side the car is on.
          if (c.d < 1e-4) {
            const l = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1;
            dx = (w.bz - w.az) / l;
            dz = -(w.bx - w.ax) / l;
          } else {
            dx = (px - c.cx) / c.d;
            dz = (pz - c.cz) / c.d;
          }
          push = r - c.d;
        } else {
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
        }
        px += dx * push;
        pz += dz * push;
        nx += dx * push;
        nz += dz * push;
        hit = true;
        moved = true;
      }
      for (const t of trunks.query(px, pz, r, scratch)) {
        const dx0 = px - t.x;
        const dz0 = pz - t.z;
        const d = Math.hypot(dx0, dz0);
        const want = r + t.r;
        if (d >= want) continue;
        const dx = d > 1e-4 ? dx0 / d : 1;
        const dz = d > 1e-4 ? dz0 / d : 0;
        const push = want - d;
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

  return {
    bounds,
    terrain,
    trees,
    parked,
    roadAt,
    onRoad,
    heightAt,
    groundAt,
    bridgeAt,
    collide,
    landmarkNear,
    counts: { roadCells: roads.cells.size, wallCells: walls.cells.size, trees: trees.length, parked: parked.length, bridges: town.roads.filter((r) => r.b).length },
  };
}

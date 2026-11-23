// The town as the car feels it: which ground is road, where the walls are, how high the ground is, where the
// bridges are, where the edge is. Built once from a town file (docs/state/towns.md) into grids of 24 m cells, so
// each query looks at a few cells. Walls (Robin, 2026-11-04: "invisible walls at places you shouldn't drive"):
// every building's and every water's edge, the rails except at the crossings, the fences, hedges and walls of
// the map, the trees and the parked cars. Pure.
import { distPointSeg, pointInRing, signedArea, bbox, dedupe, segIntersect, Grid } from './geom.js';
import { decodeTerrain, heightAt as terrainHeight } from './terrain.js';
import { scatterTrees } from './trees.js';
import { scatterParked } from './parked.js';
import { scatterFurniture } from './furniture.js';

const CLEARANCE = 4.6; // metres under a bridge that crosses a road
const DECK_OVER = 0.15; // and over the ground anywhere between them, at least
const DECK_LIFT = 0.3; // a bridge's deck over the ground at its ends (a kerb's step)

/** The height of a bridge's deck `along` metres from its start: a line between its ends plus a hump if it needs clearance. */
export function deckHeight(deck, along) {
  const t = Math.max(0, Math.min(1, along / deck.L));
  return deck.h0 + (deck.h1 - deck.h0) * t + deck.R * Math.sin(Math.PI * t);
}

/** The world of a town: onRoad, roadAt, heightAt, collide, landmarkNear, and the bounds. */
export function buildWorld(town, { terrainScale } = {}) {
  const roads = new Grid(24);
  const bridges = new Grid(24);
  const walls = new Grid(24);
  const lots = new Grid(24);
  const blocks = new Grid(24);
  const trunks = new Grid(24);
  const bounds = town.bounds;
  const terrain = terrainScale === undefined ? decodeTerrain(town.terrain) : decodeTerrain(town.terrain, terrainScale);
  const groundAt = (x, z) => terrainHeight(terrain, x, z);
  const scratch = [];

  // Every drivable road's segments, each knowing where along its road it is.
  for (const road of town.roads) {
    const p = road.p;
    const half = road.w / 2 + 0.6;
    let s0 = 0;
    for (let i = 2; i < p.length; i += 2) {
      const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      const seg = { ax: p[i - 2], az: p[i - 1], bx: p[i], bz: p[i + 1], half, road, s0, len };
      if (road.d) roads.insertBox(Math.min(seg.ax, seg.bx) - half, Math.min(seg.az, seg.bz) - half, Math.max(seg.ax, seg.bx) + half, Math.max(seg.az, seg.bz) + half, seg);
      s0 += len;
    }
  }

  /**
   * A bridge's deck (a road or a rail with `b`): flat between its ends, DECK_LIFT over the ground there, humped up
   * where a drivable road passes under it so that road has CLEARANCE. Written on the road as `deck`, which the
   * view reads too, so the car and the drawing agree.
   */
  function makeDeck(line) {
    const p = dedupe(line.p);
    let L = 0;
    for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    L = Math.max(L, 0.01);
    const h0 = groundAt(p[0], p[1]) + DECK_LIFT;
    const h1 = groundAt(p[p.length - 2], p[p.length - 1]) + DECK_LIFT;
    let R = 0;
    let s0 = 0;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2];
      const az = p[i - 1];
      const bx = p[i];
      const bz = p[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const box = { minX: Math.min(ax, bx), minZ: Math.min(az, bz), maxX: Math.max(ax, bx), maxZ: Math.max(az, bz) };
      for (const s of roads.query((box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2, Math.max(box.maxX - box.minX, box.maxZ - box.minZ) / 2 + 1, scratch)) {
        if (s.road === line || s.road.b) continue;
        const hit = segIntersect(ax, az, bx, bz, s.ax, s.az, s.bx, s.bz);
        if (!hit) continue;
        const along = s0 + hit.t * len;
        if (along < 8 || along > L - 8) continue; // the road meets the bridge at its end: a junction, not an underpass
        const t = along / L;
        const flat = h0 + (h1 - h0) * t;
        const need = groundAt(hit.x, hit.z) + CLEARANCE - flat;
        if (need > 0) R = Math.max(R, need / Math.max(0.25, Math.sin(Math.PI * t)));
      }
      s0 += len;
    }
    // Never under the ground (Robin, 2026-11-23: "Look especially at bridges for graphical errors. I saw a lot of
    // them looking weird"): where the ground between a bridge's ends stands higher than the straight line between
    // them (a bridge the map draws over a rise), the deck humps over it; else the grass lay over the road. Read
    // at the middle and at both edges, every 3 m.
    const half = (line.w || 1.6) / 2 + 0.4;
    s0 = 0;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2];
      const az = p[i - 1];
      const len = Math.hypot(p[i] - ax, p[i + 1] - az);
      if (len < 1e-6) continue;
      const ux = (p[i] - ax) / len;
      const uz = (p[i + 1] - az) / len;
      for (let d = 0; d < len; d += 3) {
        const t = (s0 + d) / L;
        if (t < 0.08 || t > 0.92) continue;
        const flat = h0 + (h1 - h0) * t;
        let g = -Infinity;
        for (const o of [-half, 0, half]) g = Math.max(g, groundAt(ax + ux * d - uz * o, az + uz * d + ux * o));
        const need = g + DECK_OVER - flat;
        // (Near an end the hump is low whatever its size: a rise there is left a little under-covered rather
        // than answered with a hill in the middle.)
        if (need > 0) R = Math.max(R, need / Math.max(0.5, Math.sin(Math.PI * t)));
      }
      s0 += len;
    }
    return { h0, h1, L, R: Math.min(R, 9) };
  }
  for (const road of town.roads) {
    if (!road.b) continue;
    road.deck = makeDeck(road);
    const p = road.p;
    const half = road.w / 2 + 0.6;
    let s0 = 0;
    for (let i = 2; i < p.length; i += 2) {
      const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      const seg = { ax: p[i - 2], az: p[i - 1], bx: p[i], bz: p[i + 1], half, road, s0, len };
      bridges.insertBox(Math.min(seg.ax, seg.bx) - half - 3, Math.min(seg.az, seg.bz) - half - 3, Math.max(seg.ax, seg.bx) + half + 3, Math.max(seg.az, seg.bz) + half + 3, seg);
      s0 += len;
    }
  }
  for (const rail of town.rails || []) if (rail.b) rail.deck = makeDeck(rail);

  /** The bridge segment under (x, z) within `extra` metres of its edge, with the distance along it, or null. */
  function bridgeAt(x, z, extra = 0) {
    let best = null;
    let bestD = Infinity;
    for (const s of bridges.query(x, z, 3 + extra, scratch)) {
      const c = distPointSeg(x, z, s.ax, s.az, s.bx, s.bz);
      if (c.d <= s.half + extra && c.d < bestD) {
        bestD = c.d;
        best = { seg: s, along: s.s0 + c.t * s.len, dx: (s.bx - s.ax) / (s.len || 1), dz: (s.bz - s.az) / (s.len || 1) };
      }
    }
    return best;
  }

  /**
   * The height under (x, z): the ground, or a bridge's deck. Which bridge is `onDeck`, the road the car drove onto
   * (`car.deck`); with none the ground. Left out (undefined), any bridge within its width counts, for things that
   * stand on bridges.
   */
  function heightAt(x, z, onDeck) {
    if (onDeck === null) return groundAt(x, z);
    // A car that says it is on a deck is read generously (2.5 m past the deck's edge): a wheel near the edge of a
    // curve must not fall to the ground eight metres down.
    const br = bridgeAt(x, z, onDeck ? 2.5 : 0);
    if (!br) return groundAt(x, z);
    if (onDeck !== undefined && br.seg.road !== onDeck) return groundAt(x, z);
    return deckHeight(br.seg.road.deck, br.along);
  }

  /**
   * The ground's rise over 8 m round (x, z) along the heading (fx, fz), in metres: on a deck the deck's own
   * profile 4 m back and forth along the bridge, else the ground 4 m back and forth (never a bridge's deck).
   */
  function riseAt(x, z, fx, fz, onDeck) {
    if (onDeck) {
      const br = bridgeAt(x, z, 2.5);
      if (br && br.seg.road === onDeck) {
        const forward = fx * br.dx + fz * br.dz >= 0 ? 1 : -1;
        return deckHeight(onDeck.deck, br.along + 4 * forward) - deckHeight(onDeck.deck, br.along - 4 * forward);
      }
    }
    return groundAt(x + fx * 4, z + fz * 4) - groundAt(x - fx * 4, z - fz * 4);
  }

  /**
   * A closed ring's edges as walls facing out of the solid; the ring itself as a block for the deep-inside case.
   * With `gaps`, each edge comes in 8 m pieces and a piece under a bridge is left out (the water under a bridge).
   */
  function addSolid(outer, holes, tag, gaps = false) {
    const box = bbox(outer);
    const block = { p: outer, i: holes || [], walls: [], tag, top: null };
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
    return block;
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

  // An open roof (a canopy, a carport: `o`, its underside) is no wall: a car drives under it, and the camera keeps
  // below it (`ceilingAt`).
  const roofs = new Grid(24);
  town.buildings.forEach((b, bi) => {
    if (!b.o) {
      const blk = addSolid(b.p, b.i, `building ${bi}`);
      // Its roof's height, for the camera to keep out of it (`solidAt`).
      let base = Infinity;
      for (let i = 0; i < b.p.length; i += 2) base = Math.min(base, groundAt(b.p[i], b.p[i + 1]));
      blk.top = base + b.h + 1;
      return;
    }
    const box = bbox(b.p);
    let base = Infinity;
    for (let i = 0; i < b.p.length; i += 2) base = Math.min(base, groundAt(b.p[i], b.p[i + 1]));
    roofs.insertBox(box.minX, box.minZ, box.maxX, box.maxZ, { p: b.p, box, under: base + b.o, top: base + b.h });
  });
  const roofScratch = [];
  const solidScratch = [];
  /** The top of the building at (x, z) (its roof and a little), or null where there is none. */
  function solidAt(x, z) {
    for (const blk of blocks.query(x, z, 0, solidScratch)) {
      if (blk.top === null || blk.top === undefined) continue;
      if (!pointInRing(x, z, blk.p)) continue;
      let inHole = false;
      for (const h of blk.i) if (pointInRing(x, z, h)) inHole = true;
      if (!inHole) return blk.top;
    }
    return null;
  }
  /** The open roof over (x, z): { under, top } heights, or null. */
  function ceilingAt(x, z) {
    for (const r of roofs.query(x, z, 0, roofScratch)) {
      if (x < r.box.minX || x > r.box.maxX || z < r.box.minZ || z > r.box.maxZ) continue;
      if (pointInRing(x, z, r.p)) return r;
    }
    return null;
  }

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

  // The rails, in 10 m pieces, leaving out the pieces a road crosses (or passes under: a rail bridge is in the air).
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

  // A big town has room for more of both: the caps grow with its area (they were set for 5 km²).
  const bb = town.bounds;
  const roomy = bb ? Math.max(1, ((bb.maxX - bb.minX) * (bb.maxZ - bb.minZ)) / 5e6) : 1;
  // Where a thing may stand (Robin, 2026-11-20: "there are lampposts in the streets", things that clip): not on a
  // road's surface (with `margin` metres to its edge), not in or against a house, a fence or the water. `onRoad`
  // true lets it stand on the road (a cone, a parked car) but still never in a wall.
  const inBlock = (x, z) => {
    for (const blk of blocks.query(x, z, 0, scratch)) {
      if (!pointInRing(x, z, blk.p)) continue;
      let inHole = false;
      for (const h of blk.i) if (pointInRing(x, z, h)) inHole = true;
      if (!inHole) return true;
    }
    return false;
  };
  const nearWall = (x, z, r) => {
    for (const w of walls.query(x, z, r, scratch)) if (distPointSeg(x, z, w.ax, w.az, w.bx, w.bz).d < r) return true;
    return false;
  };
  const free = (x, z, margin = 0.5, onRoad = false) => {
    if (!onRoad) for (const s of roads.query(x, z, margin, scratch)) if (distPointSeg(x, z, s.ax, s.az, s.bx, s.bz).d < s.half - 0.6 + margin) return false;
    return !inBlock(x, z) && !nearWall(x, z, 0.45);
  };
  const trees = scatterTrees(town, Math.round(4000 * roomy), free);
  const trunkNear = (x, z, r) => {
    for (const t of trunks.query(x, z, r + 1, scratch)) if (Math.hypot(t.x - x, t.z - z) < r + t.r) return true;
    return false;
  };
  for (const t of trees) trunks.insertBox(t.x - 1, t.z - 1, t.x + 1, t.z + 1, { x: t.x, z: t.z, r: 0.35 + 0.3 * t.s });
  // A parked car is two circles, front and back, in the same grid as the trunks.
  const parked = scatterParked(town, Math.round(1200 * roomy), (x, z) => !inBlock(x, z) && !nearWall(x, z, 0.9) && !trunkNear(x, z, 1.5));
  for (const c of parked) {
    const fx = Math.sin(c.heading);
    const fz = -Math.cos(c.heading);
    for (const d of [-0.9, 0.9]) {
      const x = c.x + fx * d;
      const z = c.z + fz * d;
      trunks.insertBox(x - 1, z - 1, x + 1, z + 1, { x, z, r: 0.85 });
    }
  }

  // The street's furniture (lamp posts, signs, bins, cones): clear of the roads, the walls, the trees and the
  // parked cars. Not in the grid of solid things: a car knocks them over (sim/things.js).
  const props = scatterFurniture(town, (x, z, margin, onRoad) => free(x, z, margin, onRoad) && !trunkNear(x, z, 0.5), Math.round(9000 * roomy));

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
    // On or under a bridge the water does not count.
    const nearBridge = bridgeAt(px, pz, 1) !== null;
    for (const blk of blocks.query(px, pz, 0, scratch)) {
      if (blk.tag === 'water' && nearBridge) continue;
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
    props,
    free,
    roadAt,
    onRoad,
    heightAt,
    riseAt,
    groundAt,
    bridgeAt,
    collide,
    ceilingAt,
    solidAt,
    landmarkNear,
    counts: { roadCells: roads.cells.size, wallCells: walls.cells.size, trees: trees.length, parked: parked.length, props: props.length, bridges: town.roads.filter((r) => r.b).length },
  };
}

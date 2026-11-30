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
// Over the sea a bridge stands high enough for a boat to pass under (Miami, 2026-11-30): so high at most, and it
// climbs to that no steeper than this from where it leaves the land. Mine.
const BOAT_CLEAR = 4.4;
const BRIDGE_RAMP = 0.065;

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
  // The water's edges, whole (no gap under a bridge): what keeps a boat on the water (`collideBoat`).
  const shores = new Grid(24);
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
    const h0 = groundAt(p[0], p[1]) + DECK_LIFT + (lifts.get(`${line.p[0]},${line.p[1]}`) || 0);
    const h1 = groundAt(p[p.length - 2], p[p.length - 1]) + DECK_LIFT + (lifts.get(`${line.p[line.p.length - 2]},${line.p[line.p.length - 1]}`) || 0);
    let R = 0;
    // A bridge of one piece over the sea: it arches, as high as its length lets it, so that a boat passes under
    // its middle. (An end already lifted, where it meets another bridge, counts toward that height. What lies
    // outside the town is not looked at: the sea is only known inside it. 2026-11-30: the Seven Mile Bridge, one
    // piece of ten kilometres, and the Everglades' bridge that leaves the map.)
    if (seaMask && line.w && L >= 45) {
      let wet = 0;
      let n = 0;
      let s = 0;
      for (let i = 2; i < p.length; i += 2) {
        const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        for (let d = 0; d < len; d += 6) {
          const t = (s + d) / L;
          if (t < 0.25 || t > 0.75) continue;
          const x = p[i - 2] + ((p[i] - p[i - 2]) * d) / len;
          const z = p[i - 1] + ((p[i + 1] - p[i - 1]) * d) / len;
          if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) continue;
          n++;
          if (seaCell(x, z)) wet++;
        }
        s += len;
      }
      const lifted = (h0 - groundAt(p[0], p[1]) + h1 - groundAt(p[p.length - 2], p[p.length - 1])) / 2 - DECK_LIFT;
      if (n && wet / n > 0.6) R = Math.max(0, Math.min(BOAT_CLEAR, L * 0.05) - lifted);
    }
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
  function addSolid(outer, holes, tag, gaps = false, sea = false) {
    const box = bbox(outer);
    const block = { p: outer, i: holes || [], walls: [], tag, top: null };
    // (The sea is too big to be asked ring by ring: it has its own grid of cells, `seaMask`.)
    if (!sea) blocks.insertBox(box.minX, box.minZ, box.maxX, box.maxZ, block);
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
        // A water's edge, whole, for the boats; far outside the town nothing comes near it.
        if (tag === 'water' && Math.max(ax, bx) > bounds.minX - 80 && Math.min(ax, bx) < bounds.maxX + 80 && Math.max(az, bz) > bounds.minZ - 80 && Math.min(az, bz) < bounds.maxZ + 80) {
          const shore = { ax, az, bx, bz, nx, nz, sea, block };
          shores.insertBox(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), shore);
        }
        for (let k = 0; k < pieces; k++) {
          const t0 = k / pieces;
          const t1 = (k + 1) / pieces;
          const mx = ax + dx * (t0 + t1) * 0.5;
          const mz = az + dz * (t0 + t1) * 0.5;
          if (gaps && bridgeAt(mx, mz, 3)) continue;
          // The sea's edge is the map's coastline, drawn by hand: where it runs into a street (a causeway on a
          // narrow bank) the street wins, and there is no wall across its lanes.
          if (sea && (roadCovers(mx, mz) || mx < bounds.minX - 30 || mx > bounds.maxX + 30 || mz < bounds.minZ - 30 || mz > bounds.maxZ + 30)) continue;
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

  /** True when (x, z) is on a drivable road's surface. */
  function roadCovers(x, z) {
    for (const s of roads.query(x, z, 0.5, scratch)) if (distPointSeg(x, z, s.ax, s.az, s.bx, s.bz).d <= s.half - 0.6) return true;
    return false;
  }

  // The sea (a water area with `sea`, made from the coastline: tools/sea.mjs) in cells of 5 m, a bit each: set
  // where the cell's middle is in the sea. Filled a row at a time from where the rings cross the row's line
  // (islands are holes: the crossings take them out by themselves).
  const SEA_CELL = 5;
  let seaMask = null;
  function fillSea(list) {
    const x0 = bounds.minX - 60;
    const z0 = bounds.minZ - 60;
    const cols = Math.ceil((bounds.maxX - bounds.minX + 120) / SEA_CELL);
    const rows = Math.ceil((bounds.maxZ - bounds.minZ + 120) / SEA_CELL);
    const bits = new Uint8Array(Math.ceil((cols * rows) / 8));
    for (const a of list) {
      const crossings = Array.from({ length: rows }, () => []);
      for (const p of [a.p, ...(a.i || [])]) {
        const n = p.length / 2;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const ax = p[2 * i];
          const az = p[2 * i + 1];
          const bx = p[2 * j];
          const bz = p[2 * j + 1];
          if (az === bz) continue;
          const lo = Math.min(az, bz);
          const hi = Math.max(az, bz);
          const r0 = Math.max(0, Math.ceil((lo - z0) / SEA_CELL - 0.5));
          const r1 = Math.min(rows - 1, Math.ceil((hi - z0) / SEA_CELL - 0.5) - 1);
          for (let r = r0; r <= r1; r++) {
            const zc = z0 + (r + 0.5) * SEA_CELL;
            crossings[r].push(ax + ((zc - az) / (bz - az)) * (bx - ax));
          }
        }
      }
      for (let r = 0; r < rows; r++) {
        const xs = crossings[r].sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const c0 = Math.max(0, Math.ceil((xs[k] - x0) / SEA_CELL - 0.5));
          const c1 = Math.min(cols - 1, Math.ceil((xs[k + 1] - x0) / SEA_CELL - 0.5) - 1);
          for (let c = c0; c <= c1; c++) bits[(r * cols + c) >> 3] |= 1 << ((r * cols + c) & 7);
        }
      }
    }
    return { x0, z0, cols, rows, bits };
  }
  const seaCell = (x, z) => {
    if (!seaMask) return false;
    const c = Math.floor((x - seaMask.x0) / SEA_CELL);
    const r = Math.floor((z - seaMask.z0) / SEA_CELL);
    if (c < 0 || r < 0 || c >= seaMask.cols || r >= seaMask.rows) return false;
    const k = r * seaMask.cols + c;
    return (seaMask.bits[k >> 3] & (1 << (k & 7))) !== 0;
  };
  const shoreScratch = [];
  /** The nearest edge of the sea (or of any water with `any`) within `reach` metres: { s, c } or null. */
  function shoreNear(x, z, reach, any = false) {
    let best = null;
    let bestD = reach;
    for (const s of shores.query(x, z, reach, shoreScratch)) {
      if (!any && !s.sea) continue;
      const c = distPointSeg(x, z, s.ax, s.az, s.bx, s.bz);
      if (c.d < bestD) {
        bestD = c.d;
        best = { s, c };
      }
    }
    return best;
  }
  /** True in the sea: by its cells, and within 7 m of the shore by which side of the nearest edge the point is on. */
  function inSea(x, z) {
    if (!seaMask) return false;
    const near = shoreNear(x, z, 7);
    if (near) return (x - near.c.cx) * near.s.nx + (z - near.c.cz) * near.s.nz < 0;
    return seaCell(x, z);
  }

  /** True out in the sea with no shore within r metres: nothing of the land is there to draw. */
  const openSea = (x, z, r = 12) => seaCell(x, z) && !shoreNear(x, z, r);

  const seas = [];
  let seaLevel = 0;
  for (const a of town.areas) {
    if (a.k === 'parking' || a.k === 'plaza') {
      const box = bbox(a.p);
      lots.insertBox(box.minX, box.minZ, box.maxX, box.maxZ, a);
    }
    if (a.k === 'water') {
      const blk = addSolid(a.p, a.i, 'water', true, !!a.sea);
      // Where its surface lies: at its lowest shore, as the view draws it (view/town/ground.js).
      let base = Infinity;
      for (let i = 0; i < a.p.length; i += 2) base = Math.min(base, groundAt(a.p[i], a.p[i + 1]));
      blk.level = (Number.isFinite(base) ? base : 0) + 0.05;
      if (a.sea) {
        seas.push(a);
        seaLevel = blk.level;
      }
    }
  }
  if (seas.length) seaMask = fillSea(seas);

  // The bridges' decks, now that the sea is known. A bridge the map draws in several pieces over the sea is
  // lifted at the joints between them: the further from the land along the bridge, the higher, up to BOAT_CLEAR
  // (so a causeway's bridge rises from each shore and runs level between, and a boat passes under it). A joint
  // where an ordinary road comes in is the land.
  const lifts = new Map(); // "x,z" of a joint between bridge pieces → metres over the ground there
  if (seaMask) {
    const key = (x, z) => `${x},${z}`;
    const land = new Set();
    for (const r of town.roads) if (!r.b) for (let i = 0; i < r.p.length; i += 2) land.add(key(r.p[i], r.p[i + 1]));
    const adj = new Map();
    const link = (a, b, len) => {
      if (!adj.has(a)) adj.set(a, []);
      adj.get(a).push({ to: b, len });
    };
    for (const r of town.roads) {
      if (!r.b) continue;
      const p = r.p;
      let len = 0;
      for (let i = 2; i < p.length; i += 2) len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      const a = key(p[0], p[1]);
      const b = key(p[p.length - 2], p[p.length - 1]);
      link(a, b, len);
      link(b, a, len);
    }
    // How far each joint is from the land along the bridge (the shortest way over its pieces).
    const dist = new Map();
    const open = [];
    for (const k of adj.keys()) {
      const [x, z] = k.split(',').map(Number);
      if (land.has(k) || adj.get(k).length < 2 || !seaCell(x, z)) {
        dist.set(k, 0);
        open.push(k);
      }
    }
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[bi])) bi = i;
      const k = open.splice(bi, 1)[0];
      for (const e of adj.get(k) || []) {
        const d = dist.get(k) + e.len;
        if (d < (dist.get(e.to) ?? Infinity)) {
          dist.set(e.to, d);
          open.push(e.to);
        }
      }
    }
    for (const [k, d] of dist) if (d > 0 && Number.isFinite(d)) lifts.set(k, Math.min(BOAT_CLEAR, d * BRIDGE_RAMP));
  }
  for (const road of town.roads) if (road.b) road.deck = makeDeck(road);
  for (const rail of town.rails || []) if (rail.b) rail.deck = makeDeck(rail);

  /** The height of the water's surface at (x, z), or null on land. */
  function waterAt(x, z) {
    if (inSea(x, z)) return seaLevel;
    for (const blk of blocks.query(x, z, 0, shoreScratch)) {
      if (blk.tag !== 'water' || !pointInRing(x, z, blk.p)) continue;
      let inHole = false;
      for (const h of blk.i) if (pointInRing(x, z, h)) inHole = true;
      if (!inHole) return blk.level;
    }
    return null;
  }

  /** True when a drivable road passes within `r` metres of (x, z): a level crossing, a gate in a fence. */
  function roadWithin(x, z, r) {
    for (const s of roads.query(x, z, r, scratch)) if (distPointSeg(x, z, s.ax, s.az, s.bx, s.bz).d <= r) return true;
    return false;
  }

  // The rails, in 10 m pieces, leaving out the pieces a road crosses (or passes under: a rail bridge is in the air).
  for (const rail of town.rails || []) {
    if (rail.b && seaMask) continue; // (a town by the sea: a rail's bridge is a viaduct over the streets, no fence)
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
    if (seaMask && inSea(x, z)) return true;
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
  // The sand (a beach): where a road car bogs down and a buggy does not (sim/car.js).
  const sands = new Grid(24);
  for (const a of town.areas || []) {
    if (a.k !== 'sand') continue;
    const bx = bbox(a.p);
    sands.insertBox(bx.minX, bx.minZ, bx.maxX, bx.maxZ, a);
  }
  const sandScratch = [];
  const sandAt = (x, z) => {
    for (const a of sands.query(x, z, 0.5, sandScratch)) if (pointInRing(x, z, a.p)) return true;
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
    // Out in the sea (further than r from its edge): ashore at the nearest shore.
    if (seaMask && !nearBridge && seaCell(px, pz) && !roadCovers(px, pz)) {
      const near = shoreNear(px, pz, 60);
      if (near && (px - near.c.cx) * near.s.nx + (pz - near.c.cz) * near.s.nz < 0) {
        px = near.c.cx + near.s.nx * r;
        pz = near.c.cz + near.s.nz * r;
        nx += near.s.nx;
        nz += near.s.nz;
        hit = true;
      }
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

  /**
   * A boat's circle kept on the water: pushed off every shore (of the sea, a lake, a river), and put back at the
   * nearest shore if it is on land all the same. It passes under the bridges. The town's edge holds it as it
   * holds a car.
   */
  function collideBoat(x, z, r) {
    let px = x;
    let pz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const s of shores.query(px, pz, r, scratch)) {
        const c = distPointSeg(px, pz, s.ax, s.az, s.bx, s.bz);
        if (c.d >= r) continue;
        // Where one water runs into another (a canal or a river into the sea) its edge is no shore: there is water
        // on both sides of it, and a boat goes through. (2026-11-30: Miami's canals were shut off by it.)
        if (waterAt(c.cx + s.nx * 2.5, c.cz + s.nz * 2.5) !== null) continue;
        const side = (px - c.cx) * s.nx + (pz - c.cz) * s.nz; // over 0 on the land
        let dx;
        let dz;
        let push;
        if (side > 0 || c.d < 1e-4) {
          dx = -s.nx;
          dz = -s.nz;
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
    if (waterAt(px, pz) === null) {
      const near = shoreNear(px, pz, 80, true);
      if (near) {
        px = near.c.cx - near.s.nx * (r + 0.3);
        pz = near.c.cz - near.s.nz * (r + 0.3);
        nx -= near.s.nx;
        nz -= near.s.nz;
        hit = true;
      }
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

  /** Every edge of water near (x, z), for what stands at the shore (the boat stations): [{ ax, az, bx, bz, nx, nz, sea }]. */
  function shoresNear(x, z, r, out = []) {
    return shores.query(x, z, r, out);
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
    sandAt,
    roadAt,
    onRoad,
    heightAt,
    riseAt,
    groundAt,
    bridgeAt,
    collide,
    collideBoat,
    waterAt,
    inSea,
    seaCell,
    openSea,
    shoresNear,
    hasSea: !!seaMask,
    seaLevel,
    ceilingAt,
    solidAt,
    landmarkNear,
    counts: { roadCells: roads.cells.size, wallCells: walls.cells.size, trees: trees.length, parked: parked.length, props: props.length, bridges: town.roads.filter((r) => r.b).length },
  };
}

// The ground: the height grid as a mesh, each cell two flat triangles, cut into tiles, painted with the areas (parks,
// woods, pitches, lots, water) at the grid's resolution and a soft patchwork in the plain grass; a wide flat plane
// under it all for the far distance. Water itself lies flat at its lowest shore (`addWater`).
import * as THREE from 'three';
import { pointInRing, bbox } from '../../sim/geom.js';
import { UP, jitter, addPolygon } from './kit.js';
import { groundMaterial } from './materials.js';
import { unit } from '../../sim/rand.js';

const PAINTED = ['farm', 'park', 'wood', 'pitch', 'sand', 'parking', 'plaza', 'water']; // painted in this order
const TUFTED = new Set(['park', 'wood']); // and the plain grass: where tufts of longer grass stand
const TUFTS_A_CELL = 0.8; // groups of tufts in a cell of plain grass at full density, on average

/** The far plane (one mesh, not tiled) and the ground's cells into the tiles. Returns the triangle count. */
export function addGround(tiles, group, town, terrain, look, { far: withFar = true, rect = null, tufts = null, openSea = null } = {}) {
  const b = town.bounds;
  if (withFar) {
    const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 2400;
    const far = new THREE.Mesh(new THREE.PlaneGeometry(size, size), groundMaterial({ color: look.ground }));
    far.rotation.x = -Math.PI / 2;
    far.position.set((b.minX + b.maxX) / 2, terrain ? terrain.min - 0.6 : 0, (b.minZ + b.maxZ) / 2);
    far.receiveShadow = true;
    far.name = 'far-ground';
    group.add(far);
  }
  if (!terrain) {
    // A flat town: the areas as flat polygons over the plane.
    let n = 0;
    for (const a of town.areas) {
      const color = look.area[a.k];
      if (!color || a.k === 'water') continue;
      const [x, z] = [a.p[0], a.p[1]];
      n += addPolygon(tiles.mb('areas', x, z), a.p, a.i, 0.03, color);
    }
    return n;
  }

  const { x0, z0, step, cols, rows, y: hy } = terrain;
  // `rect` (a chunk of a big town): only the ground's cells that reach into it, with a cell to spare.
  const I0 = rect ? Math.max(0, Math.floor((rect.minX - x0) / step) - 1) : 0;
  const I1 = rect ? Math.min(cols - 1, Math.ceil((rect.maxX - x0) / step) + 1) : cols - 1;
  const J0 = rect ? Math.max(0, Math.floor((rect.minZ - z0) / step) - 1) : 0;
  const J1 = rect ? Math.min(rows - 1, Math.ceil((rect.maxZ - z0) / step) + 1) : rows - 1;
  const paint = rect ? new Map() : new Array(cols * rows).fill(null);
  const setPaint = (k, c) => (rect ? paint.set(k, c) : (paint[k] = c));
  const getPaint = (k) => (rect ? paint.get(k) || null : paint[k]);
  // (On level ground a water is drawn exactly, as its own flat shape: painting the ground's ten-metre cells
  // blue under it would only smear its banks, and an alligator on the bank would lie in "water".)
  const level = town.terrain && town.terrain.flat !== undefined;
  for (const kind of PAINTED) {
    if (level && kind === 'water') continue;
    const color = look.area[kind];
    for (const a of town.areas) {
      if (a.k !== kind || a.sea) continue;
      const box = bbox(a.p);
      const i0 = Math.max(I0, Math.floor((box.minX - x0) / step));
      const i1 = Math.min(I1, Math.ceil((box.maxX - x0) / step));
      const j0 = Math.max(J0, Math.floor((box.minZ - z0) / step));
      const j1 = Math.min(J1, Math.ceil((box.maxZ - z0) / step));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const x = x0 + i * step;
          const z = z0 + j * step;
          if (!pointInRing(x, z, a.p)) continue;
          let inHole = false;
          for (const hole of a.i || []) if (pointInRing(x, z, hole)) inHole = true;
          if (!inHole) setPaint(j * cols + i, TUFTED.has(kind) ? { c: color, tuft: true } : { c: color });
        }
      }
    }
  }
  const at = (i, j) => [x0 + i * step, hy[j * cols + i], z0 + j * step];
  let n = 0;
  for (let j = J0; j < Math.min(rows - 1, J1 + 1); j++) {
    for (let i = I0; i < Math.min(cols - 1, I1 + 1); i++) {
      // Out in the open sea there is no ground to draw: the water lies over it.
      if (openSea && openSea(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step, step * 1.5)) continue;
      const painted = getPaint(j * cols + i);
      const color = painted ? jitter(painted.c, 0.04, `a${i},${j}`) : jitter(look.ground, 0.07, `g${i},${j}`);
      // Tufts of longer grass, in small groups, on the plain grass, in the parks and the woods; never on a road, a
      // path or in a house (`tufts.clear`). Placed by the cell, so the same town has the same tufts.
      if (tufts && (!painted || painted.tuft)) {
        const groups = TUFTS_A_CELL * tufts.density * (step * step) / 100;
        const count = Math.floor(groups + unit(`tn${i},${j}`));
        for (let g = 0; g < count; g++) {
          const gx = x0 + (i + unit(`tx${i},${j},${g}`)) * step;
          const gz = z0 + (j + unit(`tz${i},${j},${g}`)) * step;
          if (rect && (gx < rect.minX || gx >= rect.maxX || gz < rect.minZ || gz >= rect.maxZ)) continue;
          const m = 3 + Math.floor(unit(`tm${i},${j},${g}`) * 4.5);
          const tone = Math.floor(unit(`tc${i},${j},${g}`) * 4);
          for (let k = 0; k < m; k++) {
            const a = unit(`ta${i},${j},${g},${k}`) * 6.283;
            const r = k === 0 ? 0 : 0.35 + unit(`tr${i},${j},${g},${k}`) * 1.1;
            const x = gx + Math.cos(a) * r;
            const z = gz + Math.sin(a) * r;
            if (!tufts.clear(x, z)) continue;
            tiles.spot('tuft', x, z, [x, tufts.hAt(x, z) - 0.03, z, 0.75 + unit(`ts${i},${j},${g},${k}`) * 0.8, a * 3, (tone + (k % 2)) % 4]);
          }
        }
      }
      const mb = tiles.mb('ground', x0 + (i + 0.5) * step, z0 + (j + 0.5) * step);
      mb.tri(at(i, j), at(i + 1, j), at(i, j + 1), UP, color);
      mb.tri(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), UP, color);
      n += 2;
    }
  }
  return n;
}

/** Each water area as a flat polygon at its lowest shore, in the tile of its first point. */
export function addWater(tiles, town, hAt, look) {
  let n = 0;
  for (const a of town.areas) {
    if (a.k !== 'water') continue;
    let base = Infinity;
    for (let i = 0; i < a.p.length; i += 2) base = Math.min(base, hAt(a.p[i], a.p[i + 1]));
    if (!Number.isFinite(base)) base = 0;
    n += addPolygon(tiles.mb('water', a.p[0], a.p[1]), a.p, a.i, base + 0.05, look.area.water);
  }
  return n;
}

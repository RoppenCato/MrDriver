// The ground: the height grid as a mesh, each cell two flat triangles, cut into tiles, painted with the areas (parks,
// woods, pitches, lots, water) at the grid's resolution and a soft patchwork in the plain grass; a wide flat plane
// under it all for the far distance. Water itself lies flat at its lowest shore (`addWater`).
import * as THREE from 'three';
import { pointInRing, bbox } from '../../sim/geom.js';
import { UP, jitter, addPolygon } from './kit.js';

const PAINTED = ['farm', 'park', 'wood', 'pitch', 'parking', 'plaza', 'water']; // painted in this order

/** The far plane (one mesh, not tiled) and the ground's cells into the tiles. Returns the triangle count. */
export function addGround(tiles, group, town, terrain, look) {
  const b = town.bounds;
  const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 2400;
  const far = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ color: look.ground }));
  far.rotation.x = -Math.PI / 2;
  far.position.set((b.minX + b.maxX) / 2, terrain ? terrain.min - 0.6 : 0, (b.minZ + b.maxZ) / 2);
  far.receiveShadow = true;
  far.name = 'far-ground';
  group.add(far);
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
  const paint = new Array(cols * rows).fill(null);
  for (const kind of PAINTED) {
    const color = look.area[kind];
    for (const a of town.areas) {
      if (a.k !== kind) continue;
      const box = bbox(a.p);
      const i0 = Math.max(0, Math.floor((box.minX - x0) / step));
      const i1 = Math.min(cols - 1, Math.ceil((box.maxX - x0) / step));
      const j0 = Math.max(0, Math.floor((box.minZ - z0) / step));
      const j1 = Math.min(rows - 1, Math.ceil((box.maxZ - z0) / step));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const x = x0 + i * step;
          const z = z0 + j * step;
          if (!pointInRing(x, z, a.p)) continue;
          let inHole = false;
          for (const hole of a.i || []) if (pointInRing(x, z, hole)) inHole = true;
          if (!inHole) paint[j * cols + i] = color;
        }
      }
    }
  }
  const at = (i, j) => [x0 + i * step, hy[j * cols + i], z0 + j * step];
  let n = 0;
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const painted = paint[j * cols + i];
      const color = painted ? jitter(painted, 0.04, `a${i},${j}`) : jitter(look.ground, 0.07, `g${i},${j}`);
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

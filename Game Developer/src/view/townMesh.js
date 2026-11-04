// A town file (docs/state/towns.md) into meshes: the ground, the parks and water, the roads, the rails, the
// buildings as blocks pulled up from their footprints, and the trees. Everything of a kind is one mesh with vertex
// colours, so a town of thousands of buildings is a handful of draw calls. The look is low-poly: flat faces, no
// textures, a pastel palette (mine until the Art Director's direction replaces it).
import * as THREE from 'three';
import { ribbon, pointInRing, signedArea, bbox } from '../sim/geom.js';
import { mulberry32, hash, unit } from '../sim/rand.js';

const C = (hex) => new THREE.Color(hex);
export const PALETTE = {
  ground: C(0x9fc86a),
  area: {
    park: C(0x86bf5e),
    wood: C(0x5fa052),
    pitch: C(0x7fc46e),
    water: C(0x5fb3e6),
    parking: C(0x8b8f99),
    plaza: C(0xd9cfb8),
    farm: C(0xd6c27a),
  },
  road: C(0x4b505c),
  path: C(0xcbbf9f),
  rail: C(0x7a6a5a),
  // Walls and roofs by the building's colour index (tools/osm.mjs picks it from the building's kind).
  walls: [0xf2e6d0, 0xf6d6b0, 0xe8b89a, 0xd98c73, 0xcfe0ee, 0xb7cfd9, 0xb9b5ad, 0xe0e0e0].map(C),
  roofs: [0xc9705b, 0xc9705b, 0xb85f4d, 0xa8503f, 0x7f98ad, 0x6f8899, 0x857f78, 0x9a9a9a].map(C),
  trunk: C(0x7a5a3a),
  canopy: [0x4f9a48, 0x5fae52, 0x3f8a40, 0x6fb35c].map(C),
};
// Heights above the ground, so flat things draw in a fixed order and never fight: water under grass under lots under
// paths under streets under main roads.
const Y = { water: 0.02, park: 0.03, wood: 0.03, pitch: 0.035, farm: 0.03, parking: 0.045, plaza: 0.045, rail: 0.055, path: 0.06, service: 0.07, street: 0.08, major: 0.09 };
const UP = [0, 1, 0];

/** Collects triangles with a colour each into one flat-shaded geometry. */
class MeshBuilder {
  constructor() {
    this.pos = [];
    this.col = [];
  }
  /** A triangle a, b, c that should face the way `want` points; the order is flipped if it does not. */
  tri(a, b, c, want, color) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) {
      const t = b;
      b = c;
      c = t;
    }
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) this.col.push(color.r, color.g, color.b);
  }
  get count() {
    return this.pos.length / 9;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

function toV2(p) {
  const out = [];
  for (let i = 0; i < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1]));
  return out;
}

/** A flat polygon with holes at height y. A ring the triangulator cannot handle is skipped. */
function addPolygon(mb, outer, holes, y, color) {
  const contour = toV2(outer);
  const hs = (holes || []).map(toV2);
  let faces;
  try {
    faces = THREE.ShapeUtils.triangulateShape(contour, hs);
  } catch {
    return 0;
  }
  const verts = contour.concat(...hs);
  for (const [i, j, k] of faces) {
    mb.tri([verts[i].x, y, verts[i].y], [verts[j].x, y, verts[j].y], [verts[k].x, y, verts[k].y], UP, color);
  }
  return faces.length;
}

/** A road of the given width along a line, at height y. */
function addRibbon(mb, line, width, y, color) {
  const { L, R, n } = ribbon(line, width);
  for (let i = 0; i < n - 1; i++) {
    const a = [L[2 * i], y, L[2 * i + 1]];
    const b = [R[2 * i], y, R[2 * i + 1]];
    const c = [R[2 * i + 2], y, R[2 * i + 3]];
    const d = [L[2 * i + 2], y, L[2 * i + 3]];
    mb.tri(a, b, c, UP, color);
    mb.tri(a, c, d, UP, color);
  }
}

function jitter(color, amount, key) {
  const f = 1 + (unit(key) - 0.5) * 2 * amount;
  return new THREE.Color(color.r * f, color.g * f, color.b * f);
}

/** The walls and the roof of one building. */
function addBuilding(mb, b, index) {
  const wall = jitter(PALETTE.walls[b.c] || PALETTE.walls[0], 0.07, `w${index}`);
  const roof = jitter(PALETTE.roofs[b.c] || PALETTE.roofs[0], 0.07, `r${index}`);
  const h = b.h;
  const rings = [{ p: b.p, hole: false }];
  for (const hole of b.i || []) rings.push({ p: hole, hole: true });
  for (const { p, hole } of rings) {
    const n = p.length / 2;
    if (n < 3) continue;
    const sign = (signedArea(p) > 0 ? 1 : -1) * (hole ? -1 : 1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = p[2 * i];
      const az = p[2 * i + 1];
      const bx = p[2 * j];
      const bz = p[2 * j + 1];
      const want = [sign * (bz - az), 0, -sign * (bx - ax)];
      mb.tri([ax, 0, az], [bx, 0, bz], [bx, h, bz], want, wall);
      mb.tri([ax, 0, az], [bx, h, bz], [ax, h, az], want, wall);
    }
  }
  addPolygon(mb, b.p, b.i, h, roof);
}

/** Trees scattered in the woods and parks, two instanced meshes (trunks, canopies), seeded by the town's id. */
function addTrees(group, town, lite) {
  const rand = mulberry32(hash(town.id));
  const spots = [];
  for (const a of town.areas) {
    if (a.k !== 'wood' && a.k !== 'park') continue;
    const box = bbox(a.p);
    const area = Math.abs(signedArea(a.p));
    const want = Math.min(400, Math.round(area * (a.k === 'wood' ? 1 / 140 : 1 / 700)));
    let placed = 0;
    let tries = want * 8;
    while (placed < want && tries-- > 0) {
      const x = box.minX + rand() * (box.maxX - box.minX);
      const z = box.minZ + rand() * (box.maxZ - box.minZ);
      if (!pointInRing(x, z, a.p)) continue;
      let inHole = false;
      for (const h of a.i || []) if (pointInRing(x, z, h)) inHole = true;
      if (inHole) continue;
      spots.push([x, z, 0.75 + rand() * 0.6, rand() * 6.283]);
      placed++;
    }
    if (spots.length > 3500) break;
  }
  if (!spots.length) return 0;
  const trunkG = new THREE.CylinderGeometry(0.16, 0.24, 1.4, 5).toNonIndexed();
  trunkG.translate(0, 0.7, 0);
  trunkG.computeVertexNormals();
  const canopyG = new THREE.ConeGeometry(1.7, 4.2, 6).toNonIndexed();
  canopyG.translate(0, 3.3, 0);
  canopyG.computeVertexNormals();
  const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshLambertMaterial({ color: PALETTE.trunk }), spots.length);
  const canopies = new THREE.InstancedMesh(canopyG, new THREE.MeshLambertMaterial({ color: 0xffffff }), spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const axisY = new THREE.Vector3(0, 1, 0);
  spots.forEach(([x, z, sc, rot], i) => {
    p.set(x, 0, z);
    q.setFromAxisAngle(axisY, rot);
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    trunks.setMatrixAt(i, m);
    canopies.setMatrixAt(i, m);
    canopies.setColorAt(i, PALETTE.canopy[i % PALETTE.canopy.length]);
  });
  canopies.castShadow = !lite;
  group.add(trunks, canopies);
  return spots.length;
}

/** The whole town as a group; `stats` says what was built. */
export function buildTownGroup(town, { lite = false } = {}) {
  const group = new THREE.Group();
  const stats = { buildings: 0, roads: 0, areas: 0, trees: 0, triangles: 0 };
  const b = town.bounds;

  // The ground: a plane well past the edge of the data, so the horizon is grass under the fog.
  const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 1600;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ color: PALETTE.ground }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
  ground.receiveShadow = true;
  group.add(ground);

  const areas = new MeshBuilder();
  for (const a of town.areas) {
    const color = PALETTE.area[a.k];
    if (!color) continue;
    if (addPolygon(areas, a.p, a.i, Y[a.k] ?? 0.03, color)) stats.areas++;
  }
  if (areas.count) {
    const mesh = new THREE.Mesh(areas.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const roads = new MeshBuilder();
  for (const r of town.roads) {
    addRibbon(roads, r.p, r.w, Y[r.k] ?? 0.07, r.k === 'path' ? PALETTE.path : PALETTE.road);
    stats.roads++;
  }
  for (const r of town.rails || []) addRibbon(roads, r.p, 1.6, Y.rail, PALETTE.rail);
  if (roads.count) {
    const mesh = new THREE.Mesh(roads.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const buildings = new MeshBuilder();
  town.buildings.forEach((bd, i) => {
    addBuilding(buildings, bd, i);
    stats.buildings++;
  });
  if (buildings.count) {
    const mesh = new THREE.Mesh(buildings.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = !lite;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  stats.trees = addTrees(group, town, lite);
  stats.triangles = areas.count + roads.count + buildings.count;
  group.userData.stats = stats;
  return group;
}

/** Frees the GPU memory of a town group. */
export function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}

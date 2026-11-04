// A town file (docs/state/towns.md) into meshes: the ground, the parks and water, the roads with pavements and
// lane lines, the rails, the buildings as blocks pulled up from their footprints (small houses get a hipped roof),
// the trees and the lamp posts. Everything of a kind is one mesh with vertex colours, so a town of thousands of
// buildings is a handful of draw calls. The look is low-poly: flat faces, no textures, a palette (mine, 2026-11-04,
// until the Art Director's direction replaces it: PALETTE is the drop-in point).
import * as THREE from 'three';
import { ribbon, pointInRing, signedArea, bbox, dedupe } from '../sim/geom.js';
import { mulberry32, hash, unit } from '../sim/rand.js';

const C = (hex) => new THREE.Color(hex);
export const PALETTE = {
  ground: C(0x9ecb6f),
  area: {
    park: C(0x8cc462),
    wood: C(0x62a358),
    pitch: C(0x86c66c),
    water: C(0x62b4e8),
    parking: C(0x9a9ea6),
    plaza: C(0xdccfb6),
    farm: C(0xd8c67e),
  },
  road: C(0x474c57),
  pavement: C(0xbcb8ae),
  lane: C(0xf2e7b8),
  path: C(0xcdbf9b),
  rail: C(0x7a6a5a),
  // Walls and roofs by the building's colour index (tools/osm.mjs picks it from the building's kind):
  // 0..3 homes (cream, pale yellow, falu red, white), 4..5 shops (pale blue, sand), 6 work (grey), 7 civic (light).
  walls: [0xf4ead4, 0xf3dc9c, 0x9e3a2d, 0xeef0ec, 0xcfe0ee, 0xe5d3b3, 0xb0aca5, 0xe6e6e2].map(C),
  roofs: [0xa5473a, 0xa5473a, 0x4c4f55, 0x8c4a3f, 0x7f8ea0, 0x8a7f72, 0x6f6b66, 0x8f8f8f].map(C),
  trunk: C(0x7a5a3a),
  canopy: [0x4f9a48, 0x5fae52, 0x3f8a40, 0x6fb35c].map(C),
  pole: C(0x4a4f58),
  lamp: C(0xfff1c0),
  post: C(0x3a3f48),
};
// The landmarks' signs (Robin, 2026-11-04: "obvious landmarks like trainstation, Ica, Willys etc."): the brand's
// colours when the name says the brand, else the kind's. Background, text.
const BRANDS = [
  ['ica', 0xe2001a, 0xffffff], ['willys', 0xd71920, 0xffffff], ['coop', 0x00a651, 0xffffff], ['lidl', 0x0050aa, 0xffd800],
  ['hemköp', 0xd1121c, 0xffffff], ['systembolaget', 0x00703c, 0xffffff], ['pressbyrån', 0x007a33, 0xffffff], ['7-eleven', 0x008061, 0xffffff],
  ['circle k', 0xe31837, 0xffffff], ['okq8', 0x0b3b8c, 0xffffff], ['preem', 0x009b3a, 0xffffff], ['st1', 0xd52b1e, 0xffffff], ['ingo', 0xe30613, 0xffffff],
  ['apotek hjärtat', 0xd81e2a, 0xffffff], ['apoteket', 0x00843d, 0xffffff], ['kronans', 0x6a1b9a, 0xffffff],
  ['mcdonald', 0xda291c, 0xffc72c], ['max', 0x1b2a49, 0xffffff], ['burger king', 0xf5821f, 0xffffff], ['subway', 0x028940, 0xffd000],
  ['espresso house', 0x3a2416, 0xf2e6d0], ['biltema', 0x0a4ea0, 0xffffff], ['jula', 0xe3001b, 0xffffff], ['clas ohlson', 0x1f3f8f, 0xffffff],
  ['elgiganten', 0x1c6fe8, 0xffffff], ['rusta', 0xf9c80e, 0x1a1a1a], ['dollarstore', 0xffd400, 0x1a1a1a], ['scandic', 0x3f2a56, 0xffffff],
];
const SIGN_BY_TYPE = {
  station: [0x1f3b73, 0xffffff], supermarket: [0xc8102e, 0xffffff], shop: [0x2f4f8f, 0xffffff], fuel: [0xe8731a, 0xffffff],
  pharmacy: [0x00843d, 0xffffff], hospital: [0xffffff, 0xd32f2f], church: [0x5b4a7a, 0xffffff], school: [0xf2b705, 0x1a1a1a],
  civic: [0x2f5aa6, 0xffffff], hotel: [0x0f766e, 0xffffff], food: [0xf2a007, 0x1a1a1a], culture: [0x7b3fa0, 0xffffff], sport: [0x2e8b57, 0xffffff],
};
const BRAND_ROOF = new Set(['supermarket', 'shop', 'fuel', 'food', 'station']);

/** The sign's colours [background, text] for a landmark's name and kind. */
export function signColors(name, type) {
  const n = String(name).toLowerCase();
  for (const [key, bg, fg] of BRANDS) if (n.includes(key)) return [bg, fg];
  return SIGN_BY_TYPE[type] || [0x333333, 0xffffff];
}

const hex = (c) => '#' + c.toString(16).padStart(6, '0');

/** A sign board drawn on a canvas: the name in the text colour on a rounded background. */
function signTexture(text, bg, fg) {
  const W = 384;
  const H = 120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 22);
  ctx.fillStyle = hex(bg);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.stroke();
  ctx.fillStyle = hex(fg);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 66;
  ctx.font = `bold ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
  while (ctx.measureText(text).width > W - 44 && size > 26) {
    size -= 4;
    ctx.font = `bold ${size}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
  }
  ctx.fillText(text, W / 2, H / 2 + 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
// Heights above the ground, so flat things draw in a fixed order and never fight: water under grass under lots under
// paths under pavements under streets under main roads, the lane lines on top.
const Y = { water: 0.02, park: 0.03, wood: 0.03, pitch: 0.035, farm: 0.03, parking: 0.045, plaza: 0.045, rail: 0.055, path: 0.06, service: 0.075, street: 0.09, major: 0.105 };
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
  /** A flat quad a, b, c, d (in order round it) facing up. */
  quad(a, b, c, d, color) {
    this.tri(a, b, c, UP, color);
    this.tri(a, c, d, UP, color);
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
    mb.quad([L[2 * i], y, L[2 * i + 1]], [R[2 * i], y, R[2 * i + 1]], [R[2 * i + 2], y, R[2 * i + 3]], [L[2 * i + 2], y, L[2 * i + 3]], color);
  }
}

/** Calls fn(x, z, dx, dz) every `spacing` metres along the line, starting `offset` metres in. */
function walkLine(line, spacing, offset, fn) {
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
      fn(ax + dx * s, az + dz * s, dx, dz);
      next += spacing;
    }
    travelled += len;
  }
}

/** Short dashes down the middle of a road, 3 m long every 9 m. */
function addLaneDashes(mb, line, y, color) {
  walkLine(line, 9, 4.5, (x, z, dx, dz) => {
    const hx = dx * 1.5;
    const hz = dz * 1.5;
    const nx = -dz * 0.09;
    const nz = dx * 0.09;
    mb.quad([x - hx + nx, y, z - hz + nz], [x - hx - nx, y, z - hz - nz], [x + hx - nx, y, z + hz - nz], [x + hx + nx, y, z + hz + nz], color);
  });
}

function jitter(color, amount, key) {
  const f = 1 + (unit(key) - 0.5) * 2 * amount;
  return new THREE.Color(color.r * f, color.g * f, color.b * f);
}

/** True when the ring turns the same way at every corner. */
function isConvex(p) {
  const n = p.length / 2;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const ax = p[2 * i];
    const az = p[2 * i + 1];
    const bx = p[(2 * i + 2) % (2 * n)];
    const bz = p[(2 * i + 3) % (2 * n)];
    const cx = p[(2 * i + 4) % (2 * n)];
    const cz = p[(2 * i + 5) % (2 * n)];
    const cross = (bx - ax) * (cz - bz) - (bz - az) * (cx - bx);
    if (Math.abs(cross) < 1e-6) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** The walls and the roof of one building: a hipped roof on a small convex one, a flat roof on the rest. */
function addBuilding(mb, b, index) {
  const wall = jitter(PALETTE.walls[b.c] || PALETTE.walls[0], 0.07, `w${index}`);
  // A landmark shop or the station wears its sign's colour on the roof, so it is known from afar.
  const roof = b.t && BRAND_ROOF.has(b.t) ? new THREE.Color(signColors(b.n, b.t)[0]) : jitter(PALETTE.roofs[b.c] || PALETTE.roofs[0], 0.07, `r${index}`);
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
  const n = b.p.length / 2;
  const area = Math.abs(signedArea(b.p));
  if (!b.i && n <= 6 && area < 260 && h < 14 && isConvex(b.p)) {
    // A hipped roof: every edge up to one peak over the middle.
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < n; i++) {
      cx += b.p[2 * i];
      cz += b.p[2 * i + 1];
    }
    cx /= n;
    cz /= n;
    const rise = Math.min(4, Math.max(1.8, 0.28 * Math.sqrt(area)));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      mb.tri([b.p[2 * i], h, b.p[2 * i + 1]], [b.p[2 * j], h, b.p[2 * j + 1]], [cx, h + rise, cz], UP, roof);
    }
  } else {
    addPolygon(mb, b.p, b.i, h, roof);
  }
}

/** Points inside a polygon (not in its holes), from a seeded stream: for trees. */
function scatter(a, want, rand, out) {
  const box = bbox(a.p);
  let placed = 0;
  let tries = want * 8;
  while (placed < want && tries-- > 0) {
    const x = box.minX + rand() * (box.maxX - box.minX);
    const z = box.minZ + rand() * (box.maxZ - box.minZ);
    if (!pointInRing(x, z, a.p)) continue;
    let inHole = false;
    for (const h of a.i || []) if (pointInRing(x, z, h)) inHole = true;
    if (inHole) continue;
    out.push([x, z, 0.75 + rand() * 0.6, rand() * 6.283]);
    placed++;
  }
}

/** An instanced mesh of `geom` at the spots [x, z, scale, turn], one colour per spot from `colors`. */
function instances(geom, material, spots, colors, shadow) {
  const mesh = new THREE.InstancedMesh(geom, material, spots.length);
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
    mesh.setMatrixAt(i, m);
    if (colors) mesh.setColorAt(i, colors[i % colors.length]);
  });
  mesh.castShadow = shadow;
  return mesh;
}

/** Trees in the woods (pointed) and the parks (round), seeded by the town's id. */
function addTrees(group, town, lite) {
  const rand = mulberry32(hash(town.id));
  const pointed = [];
  const round = [];
  for (const a of town.areas) {
    if (a.k === 'wood') scatter(a, Math.min(400, Math.round(Math.abs(signedArea(a.p)) / 140)), rand, pointed);
    else if (a.k === 'park') scatter(a, Math.min(120, Math.round(Math.abs(signedArea(a.p)) / 600)), rand, round);
    if (pointed.length + round.length > 3500) break;
  }
  const all = pointed.concat(round);
  if (!all.length) return 0;
  const trunkG = new THREE.CylinderGeometry(0.16, 0.24, 1.6, 5).toNonIndexed();
  trunkG.translate(0, 0.8, 0);
  trunkG.computeVertexNormals();
  group.add(instances(trunkG, new THREE.MeshLambertMaterial({ color: PALETTE.trunk }), all, null, false));
  if (pointed.length) {
    const coneG = new THREE.ConeGeometry(1.7, 4.4, 6).toNonIndexed();
    coneG.translate(0, 3.4, 0);
    coneG.computeVertexNormals();
    group.add(instances(coneG, new THREE.MeshLambertMaterial({ color: 0xffffff }), pointed, PALETTE.canopy, !lite));
  }
  if (round.length) {
    const ballG = new THREE.IcosahedronGeometry(2.0, 0).toNonIndexed();
    ballG.translate(0, 3.2, 0);
    ballG.computeVertexNormals();
    group.add(instances(ballG, new THREE.MeshLambertMaterial({ color: 0xffffff }), round, PALETTE.canopy, !lite));
  }
  return all.length;
}

/** Lamp posts along the streets, every 35 m on one side. */
function addLamps(group, town) {
  const spots = [];
  for (const r of town.roads) {
    if (r.k !== 'street' && r.k !== 'major') continue;
    const off = r.w / 2 + 1.2;
    walkLine(r.p, 35, 12, (x, z, dx, dz) => {
      if (spots.length < 2500) spots.push([x - dz * off, z + dx * off, 1, 0]);
    });
  }
  if (!spots.length) return 0;
  const poleG = new THREE.CylinderGeometry(0.07, 0.1, 5, 5).toNonIndexed();
  poleG.translate(0, 2.5, 0);
  poleG.computeVertexNormals();
  group.add(instances(poleG, new THREE.MeshLambertMaterial({ color: PALETTE.pole }), spots, null, false));
  const headG = new THREE.BoxGeometry(0.55, 0.22, 0.32);
  headG.translate(0, 5.05, 0);
  group.add(instances(headG, new THREE.MeshLambertMaterial({ color: PALETTE.lamp, emissive: PALETTE.lamp, emissiveIntensity: 0.5 }), spots, null, false));
  return spots.length;
}

/** A square post from the ground (or a roof) up to a sign. */
function addPost(mb, x, z, y0, y1, color) {
  const r = 0.14;
  const corners = [
    [x - r, z - r],
    [x + r, z - r],
    [x + r, z + r],
    [x - r, z + r],
  ];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i];
    const [bx, bz] = corners[(i + 1) % 4];
    const want = [bz - az, 0, -(bx - ax)];
    mb.tri([ax, y0, az], [bx, y0, bz], [bx, y1, bz], want, color);
    mb.tri([ax, y0, az], [bx, y1, bz], [ax, y1, az], want, color);
  }
}

/** The landmarks' signs: a board that always faces the camera, over the building or on a post of its own. */
function addLandmarks(group, town) {
  const posts = new MeshBuilder();
  let count = 0;
  for (const m of town.landmarks || []) {
    const [bg, fg] = signColors(m.n, m.t);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture(m.n, bg, fg), transparent: true }));
    const b = m.b >= 0 ? town.buildings[m.b] : null;
    if (b) {
      sprite.scale.set(12, 3.75, 1);
      sprite.position.set(m.x, b.h + 2.6, m.z);
      addPost(posts, m.x, m.z, b.h, b.h + 1.2, PALETTE.post);
    } else {
      sprite.scale.set(9, 2.8, 1);
      sprite.position.set(m.x, 5.4, m.z);
      addPost(posts, m.x, m.z, 0, 4.2, PALETTE.post);
    }
    group.add(sprite);
    count++;
  }
  if (posts.count) group.add(new THREE.Mesh(posts.build(), new THREE.MeshLambertMaterial({ vertexColors: true })));
  return count;
}

/** The whole town as a group; `stats` says what was built. */
export function buildTownGroup(town, { lite = false } = {}) {
  const group = new THREE.Group();
  const stats = { buildings: 0, roads: 0, areas: 0, trees: 0, lamps: 0, landmarks: 0, triangles: 0 };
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

  // The roads: a pavement under each street, the road on it, lane dashes on the wider ones.
  const roads = new MeshBuilder();
  for (const r of town.roads) {
    const y = Y[r.k] ?? 0.075;
    if (r.k === 'street' || r.k === 'major') addRibbon(roads, r.p, r.w + 3.2, y - 0.012, PALETTE.pavement);
    addRibbon(roads, r.p, r.w, y, r.k === 'path' ? PALETTE.path : PALETTE.road);
    if ((r.k === 'street' || r.k === 'major') && r.w >= 6) addLaneDashes(roads, r.p, y + 0.006, PALETTE.lane);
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
  stats.lamps = addLamps(group, town);
  stats.landmarks = addLandmarks(group, town);
  stats.triangles = areas.count + roads.count + buildings.count;
  group.userData.stats = stats;
  return group;
}

/** Frees the GPU memory of a town group. */
export function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (o.material.map) o.material.map.dispose();
      o.material.dispose();
    }
  });
}

// The building blocks of the town's meshes: a triangle collector, flat polygons, tiles. Everything of a kind in a
// tile is one mesh, so the phone draws a few dozen meshes and only the tiles in view (step 2 of the plan).
import * as THREE from 'three';
import { dedupe } from '../../sim/geom.js';
import { unit } from '../../sim/rand.js';

export const UP = [0, 1, 0];
export const HAS_DOM = typeof document !== 'undefined';

export function scaled(color, f) {
  return new THREE.Color(color.r * f, color.g * f, color.b * f);
}

export function jitter(color, amount, key) {
  return scaled(color, 1 + (unit(key) - 0.5) * 2 * amount);
}

/** Collects triangles with a colour per vertex (and a uv and a seed per vertex when asked) into one geometry. */
export class MeshBuilder {
  constructor({ uv = false, seed = false, alpha = false } = {}) {
    this.pos = [];
    this.col = [];
    this.alpha = alpha; // colours carry an alpha (a plain object { r, g, b, a })
    this.uv = uv ? [] : null;
    this.seed = seed ? [] : null;
    this.currentSeed = 0;
  }
  /**
   * A triangle a, b, c that should face the way `want` points; the order is flipped if it does not. `color` is one
   * colour or [ca, cb, cc]; `uvs` is [ua, ub, uc] when the builder has uvs.
   */
  tri(a, b, c, want, color, uvs = null) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    let cols = Array.isArray(color) ? color : [color, color, color];
    let uv = uvs;
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) {
      const t = b;
      b = c;
      c = t;
      cols = [cols[0], cols[2], cols[1]];
      if (uv) uv = [uv[0], uv[2], uv[1]];
    }
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (const k of cols) {
      this.col.push(k.r, k.g, k.b);
      if (this.alpha) this.col.push(k.a ?? 1);
    }
    if (this.uv) {
      if (uv) this.uv.push(uv[0][0], uv[0][1], uv[1][0], uv[1][1], uv[2][0], uv[2][1]);
      else this.uv.push(-1, -1, -1, -1, -1, -1); // no uv: a shader reads this as "no texture here"
    }
    if (this.seed) this.seed.push(this.currentSeed, this.currentSeed, this.currentSeed);
  }
  /** A quad a, b, c, d (in order round it) facing `want` (up by default). */
  quad(a, b, c, d, color, want = UP) {
    this.tri(a, b, c, want, color);
    this.tri(a, c, d, want, color);
  }
  /** A wall from the line a-b up by `height`, facing `want`. */
  wall(a, b, height, want, color) {
    this.tri(a, b, [b[0], b[1] + height, b[2]], want, color);
    this.tri(a, [b[0], b[1] + height, b[2]], [a[0], a[1] + height, a[2]], want, color);
  }
  /** A box with its bottom at y0, centred on (cx, cz), turned by `rot` (radians, round y). */
  box(cx, y0, cz, w, h, d, color, rot = 0, top = color) {
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const P = (lx, ly, lz) => [cx + lx * cs + lz * sn, y0 + ly, cz - lx * sn + lz * cs];
    const hw = w / 2;
    const hd = d / 2;
    const c = [P(-hw, 0, -hd), P(hw, 0, -hd), P(hw, 0, hd), P(-hw, 0, hd), P(-hw, h, -hd), P(hw, h, -hd), P(hw, h, hd), P(-hw, h, hd)];
    const face = (i, j, k, l, want, col) => {
      this.tri(c[i], c[j], c[k], want, col);
      this.tri(c[i], c[k], c[l], want, col);
    };
    face(4, 5, 6, 7, UP, top);
    face(0, 1, 5, 4, [-sn, 0, -cs], color);
    face(1, 2, 6, 5, [cs, 0, -sn], color);
    face(2, 3, 7, 6, [sn, 0, cs], color);
    face(3, 0, 4, 7, [-cs, 0, sn], color);
  }
  get count() {
    return this.pos.length / 9;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, this.alpha ? 4 : 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.seed) g.setAttribute('seed', new THREE.Float32BufferAttribute(this.seed, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

export function toV2(p) {
  const out = [];
  for (let i = 0; i < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1]));
  return out;
}

/** Extra points along a line so no piece is longer than maxLen: a road then follows the ground. */
export function subdivide(line, maxLen) {
  const p = dedupe(line);
  const out = [p[0], p[1]];
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2];
    const az = p[i - 1];
    const bx = p[i];
    const bz = p[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / maxLen));
    for (let k = 1; k <= n; k++) out.push(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
  }
  return out;
}

/**
 * A flat polygon with holes at height y (or at the height `yAt(x, z)` gives), facing up (or `want`). Skipped when
 * it cannot be cut.
 */
export function addPolygon(mb, outer, holes, y, color, want = UP) {
  const contour = toV2(outer);
  const hs = (holes || []).map(toV2);
  let faces;
  try {
    faces = THREE.ShapeUtils.triangulateShape(contour, hs);
  } catch {
    return 0;
  }
  const verts = contour.concat(...hs);
  const Y = typeof y === 'function' ? y : () => y;
  for (const [i, j, k] of faces) {
    const a = verts[i];
    const b = verts[j];
    const c = verts[k];
    mb.tri([a.x, Y(a.x, a.y), a.y], [b.x, Y(b.x, b.y), b.y], [c.x, Y(c.x, c.y), c.y], want, color);
  }
  return faces.length;
}

/**
 * The town cut into square tiles. `mb(kind, x, z, opts)` gives the builder of a kind for the tile holding (x, z);
 * `spot(kind, x, z, item)` collects instances the same way. `size` is the tile's side in metres.
 */
export class Tiles {
  /** `accept(tx, tz)`: only these tiles are kept (a chunk of a big town); what falls in another is thrown away. */
  constructor(size = 200, accept = null) {
    this.size = size;
    this.tiles = new Map();
    this.accept = accept;
    this.away = null;
  }
  tile(x, z) {
    const tx = Math.floor(x / this.size);
    const tz = Math.floor(z / this.size);
    if (this.accept && !this.accept(tx, tz)) {
      if (!this.away) this.away = { key: 'away', tx: 0, tz: 0, cx: 0, cz: 0, builders: new Map(), spots: new Map() };
      return this.away;
    }
    const key = `${tx},${tz}`;
    let t = this.tiles.get(key);
    if (!t) {
      t = { key, tx, tz, cx: (tx + 0.5) * this.size, cz: (tz + 0.5) * this.size, builders: new Map(), spots: new Map() };
      this.tiles.set(key, t);
    }
    return t;
  }
  mb(kind, x, z, opts) {
    const t = this.tile(x, z);
    let b = t.builders.get(kind);
    if (!b) {
      b = new MeshBuilder(opts);
      t.builders.set(kind, b);
    }
    return b;
  }
  spot(kind, x, z, item) {
    const t = this.tile(x, z);
    let list = t.spots.get(kind);
    if (!list) {
      list = [];
      t.spots.set(kind, list);
    }
    list.push(item);
  }
}

/** An instanced mesh of `geom` at the spots [x, y, z, scale, turn], one colour per spot from `colors` (or per spot). */
export function instanced(geom, material, spots, colors = null, castShadow = false) {
  const mesh = new THREE.InstancedMesh(geom, material, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const axisY = new THREE.Vector3(0, 1, 0);
  spots.forEach((sp, i) => {
    const [x, y, z, sc, rot] = sp;
    p.set(x, y, z);
    q.setFromAxisAngle(axisY, rot || 0);
    if (Array.isArray(sc)) s.set(sc[0], sc[1], sc[2]);
    else s.set(sc, sc, sc);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    if (colors) mesh.setColorAt(i, typeof colors === 'function' ? colors(sp, i) : colors[i % colors.length]);
  });
  mesh.castShadow = castShadow;
  mesh.computeBoundingSphere();
  return mesh;
}

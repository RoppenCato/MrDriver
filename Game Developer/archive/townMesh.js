// A town file (docs/state/towns.md) into meshes: the ground with its heights, the parks and water painted on it,
// the roads with pavements, lane lines and zebra crossings draped over it, the rails, the buildings as blocks
// pulled up from their footprints with windows, gabled or hipped roofs on the houses and parapets on the rest,
// the fences and hedges, the trees, the lamp posts, the traffic lights and bus stops, the parked cars, and the
// landmarks' signs. Everything of a kind is one mesh (or one instanced mesh) with vertex colours, so a town of
// thousands of buildings is a dozen draw calls. The look is low-poly: flat faces, one generated window texture, a
// palette (mine, 2026-11-04, until the Art Director's direction replaces it: PALETTE is the drop-in point).
import * as THREE from 'three';
import { ribbon, pointInRing, signedArea, bbox, dedupe, walkLine, distPointSeg, roadIndex } from '../sim/geom.js';
import { unit } from '../sim/rand.js';
import { decodeTerrain, heightAt } from '../sim/terrain.js';
import { scatterTrees } from '../sim/trees.js';
import { scatterParked } from '../sim/parked.js';
import { deckHeight } from '../sim/world.js';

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
  zebra: C(0xe9e6dc),
  path: C(0xcdbf9b),
  rail: C(0x7a6a5a),
  // Walls and roofs by the building's colour index (tools/osm.mjs picks it from the building's kind):
  // 0..3 homes (cream, pale yellow, falu red, white), 4..5 shops (pale blue, sand), 6 work (grey), 7 civic (light).
  walls: [0xf4ead4, 0xf3dc9c, 0x9e3a2d, 0xeef0ec, 0xcfe0ee, 0xe5d3b3, 0xb0aca5, 0xe6e6e2].map(C),
  roofs: [0xa5473a, 0xa5473a, 0x4c4f55, 0x8c4a3f, 0x7f8ea0, 0x8a7f72, 0x6f6b66, 0x8f8f8f].map(C),
  chimney: C(0x8a4a3a),
  trunk: C(0x7a5a3a),
  canopy: [0x4f9a48, 0x5fae52, 0x3f8a40, 0x6fb35c].map(C),
  pole: C(0x4a4f58),
  lamp: C(0xfff1c0),
  post: C(0x3a3f48),
  concrete: C(0xb8b5ad),
  pier: C(0xa3a098),
  barrier: { fence: C(0x9a9289), wall: C(0x8f8a84), hedge: C(0x4f8f3f) },
  cars: [0xf2f3f0, 0x2b2f36, 0x8d9299, 0x1f4e9c, 0xb8322a, 0xd9d2b4, 0x3a6b3a, 0x6b4a8a].map(C),
  carGlass: C(0x20262e),
  signal: { head: C(0x2a2d31), red: C(0xff3b30), amber: C(0xffb300), green: C(0x33d17a) },
  bus: { sign: C(0x1f5fbf), band: C(0xf6d64a) },
};
const BARRIER_HEIGHT = { fence: 1.2, wall: 1.4, hedge: 1.5 };
// Heights above the ground, so flat things draw in a fixed order and never fight: water under lots under rails
// under paths under pavements under the roads, the lane lines on top. Every drivable road shares one height and
// every pavement lies 2 cm under it, so at a junction no road's pavement crosses the other road (Robin, 2026-11-04,
// round 3: "the roads still look messy"). High enough (12 to 17 cm) that a road laid over the ground's triangles
// never lets the ground through on a slope.
const Y = { water: 0.15, parking: 0.08, plaza: 0.08, rail: 0.1, path: 0.12, service: 0.17, street: 0.17, major: 0.17 };
const PAINTED = ['farm', 'park', 'wood', 'pitch', 'parking', 'plaza', 'water']; // painted on the ground, in this order
const UP = [0, 1, 0];
const WINDOW_TILE = 3; // metres of wall per window, sideways and up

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

/**
 * The one window texture every wall wears: a tile of WINDOW_TILE metres with a dark window in it, white round it,
 * multiplied by the wall's colour. Repeated along the wall and up it (Robin, 2026-11-04: "very blocky and plain").
 */
let windowTex = null;
function windowTexture() {
  if (windowTex) return windowTex;
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#d8dbde'; // the frame
  ctx.fillRect(34, 24, 60, 72);
  ctx.fillStyle = '#2a3644'; // the glass
  ctx.fillRect(38, 28, 52, 64);
  ctx.fillStyle = '#c3c8cd'; // a mullion and a transom
  ctx.fillRect(62, 28, 4, 64);
  ctx.fillRect(38, 56, 52, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; // a glint
  ctx.fillRect(40, 30, 20, 24);
  windowTex = new THREE.CanvasTexture(canvas);
  windowTex.wrapS = THREE.RepeatWrapping;
  windowTex.wrapT = THREE.RepeatWrapping;
  windowTex.colorSpace = THREE.SRGBColorSpace;
  windowTex.anisotropy = 8;
  return windowTex;
}

/** Collects triangles with a colour per vertex (and a uv per vertex when asked) into one flat-shaded geometry. */
class MeshBuilder {
  constructor(withUV = false) {
    this.pos = [];
    this.col = [];
    this.uv = withUV ? [] : null;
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
    for (const k of cols) this.col.push(k.r, k.g, k.b);
    if (this.uv) {
      if (uv) this.uv.push(uv[0][0], uv[0][1], uv[1][0], uv[1][1], uv[2][0], uv[2][1]);
      else this.uv.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5);
    }
  }
  /** A quad a, b, c, d (in order round it) facing up. */
  quad(a, b, c, d, color) {
    this.tri(a, b, c, UP, color);
    this.tri(a, c, d, UP, color);
  }
  /** A wall from the ground line a-b up by `height`, facing `want`. */
  wall(a, b, height, want, color) {
    this.tri(a, b, [b[0], b[1] + height, b[2]], want, color);
    this.tri(a, [b[0], b[1] + height, b[2]], [a[0], a[1] + height, a[2]], want, color);
  }
  /** A box with its bottom at y0, centred on (cx, cz), turned by `rot` round the centre. */
  box(cx, y0, cz, w, h, d, color, rot = 0) {
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const P = (lx, ly, lz) => [cx + lx * cs + lz * sn, y0 + ly, cz - lx * sn + lz * cs];
    const hw = w / 2;
    const hd = d / 2;
    const c = [P(-hw, 0, -hd), P(hw, 0, -hd), P(hw, 0, hd), P(-hw, 0, hd), P(-hw, h, -hd), P(hw, h, -hd), P(hw, h, hd), P(-hw, h, hd)];
    const face = (i, j, k, l, want) => {
      this.tri(c[i], c[j], c[k], want, color);
      this.tri(c[i], c[k], c[l], want, color);
    };
    face(4, 5, 6, 7, UP);
    face(0, 1, 5, 4, [-sn, 0, -cs]);
    face(1, 2, 6, 5, [cs, 0, -sn]);
    face(2, 3, 7, 6, [sn, 0, cs]);
    face(3, 0, 4, 7, [-cs, 0, sn]);
  }
  get count() {
    return this.pos.length / 9;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}

function toV2(p) {
  const out = [];
  for (let i = 0; i < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1]));
  return out;
}

/** Extra points along a line so no piece is longer than maxLen: a road then follows the ground. */
function subdivide(line, maxLen) {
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

/**
 * A road of the given width along a line, draped on the ground, `yOff` above it. With a `deck` (a bridge's, from
 * the simulation: `sim\world.js` writes it on the road) the road rides the deck instead, and gets a body 0.9 m
 * thick with sides and an underside, and railings, so it is a bridge seen from below too.
 */
function addRibbon(mb, line, width, yOff, color, hAt, deck = null) {
  const p = subdivide(line, 8);
  const { L, R, n } = ribbon(p, width);
  let ys = null;
  if (deck) {
    const along = [0];
    for (let i = 2; i < p.length; i += 2) along.push(along[along.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    ys = along.map((s) => deckHeight(deck, s));
  }
  const y = (i, x, z) => (ys ? ys[i] : hAt(x, z)) + yOff;
  for (let i = 0; i < n - 1; i++) {
    const a = [L[2 * i], y(i, L[2 * i], L[2 * i + 1]), L[2 * i + 1]];
    const b = [R[2 * i], y(i, R[2 * i], R[2 * i + 1]), R[2 * i + 1]];
    const c = [R[2 * i + 2], y(i + 1, R[2 * i + 2], R[2 * i + 3]), R[2 * i + 3]];
    const d = [L[2 * i + 2], y(i + 1, L[2 * i + 2], L[2 * i + 3]), L[2 * i + 3]];
    mb.quad(a, b, c, d, color);
    if (deck) {
      const dx = d[0] - a[0];
      const dz = d[2] - a[2];
      const down = (q) => [q[0], q[1] - 0.9, q[2]];
      const side = scaled(color, 0.8);
      mb.wall(down(a), down(d), 0.9, [-dz, 0, dx], side);
      mb.wall(down(b), down(c), 0.9, [dz, 0, -dx], side);
      mb.tri(down(a), down(b), down(c), [0, -1, 0], side);
      mb.tri(down(a), down(c), down(d), [0, -1, 0], side);
      // Railings: a thin wall along each edge, both faces.
      const rail = PALETTE.pole;
      mb.wall(a, d, 1.0, [-dz, 0, dx], rail);
      mb.wall(a, d, 1.0, [dz, 0, -dx], rail);
      mb.wall(b, c, 1.0, [dz, 0, -dx], rail);
      mb.wall(b, c, 1.0, [-dz, 0, dx], rail);
    }
  }
}

/**
 * A drivable road as strips side by side: the road between two pavements (none on a bridge), each segment a plain
 * quad with square ends, and at every bend a round fan on the outside of the turn, so no strip ever lies over
 * another and no corner point reaches away from the road (Robin, 2026-11-04, round 4: "Road still isnt cleaned
 * up"). On a bridge the road rides its deck and gets concrete side walls, a body and piers to the ground.
 */
function addRoadStrips(mb, road, hAt, deck, yRoad, pave, paveMb = mb) {
  const p = subdivide(road.p, 8);
  const n = p.length / 2;
  if (n < 2) return;
  const half = road.w / 2;
  const outer = half + 1.6;
  const roadColor = road.k === 'path' ? PALETTE.path : PALETTE.road;
  const yPave = yRoad - 0.02;
  // The deck's height along the road, when it is a bridge.
  let along = null;
  if (deck) {
    along = [0];
    for (let i = 2; i < p.length; i += 2) along.push(along[along.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  }
  const groundOrDeck = (i, x, z) => (deck ? deckHeight(deck, along[i]) : hAt(x, z));
  const pt = (i, x, z, yOff) => [x, groundOrDeck(i, x, z) + yOff, z];
  const dirs = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = p[2 * i + 2] - p[2 * i];
    const dz = p[2 * i + 3] - p[2 * i + 1];
    const l = Math.hypot(dx, dz) || 1;
    dirs.push([dx / l, dz / l]);
  }
  // Each bend: on the inside the two pieces meet on the bisector (a short mitre, never a spike); on the outside
  // they end square and a round fan fills the gap. Nothing overlaps, so no seam shades differently.
  const joins = new Array(n).fill(null);
  for (let i = 1; i < n - 1; i++) {
    const [ix, iz] = dirs[i - 1];
    const [ox, oz] = dirs[i];
    const cross = ix * oz - iz * ox;
    const dot = Math.max(-1, Math.min(1, ix * ox + iz * oz));
    const turn = Math.acos(dot);
    let bx = iz + oz; // the bisector of the two left normals (iz, -ix) and (oz, -ox)
    let bz = -ix - ox;
    const bl = Math.hypot(bx, bz);
    if (bl < 1e-6) {
      bx = iz;
      bz = -ix;
    } else {
      bx /= bl;
      bz /= bl;
    }
    joins[i] = { side: cross > 0 ? 1 : -1, fan: turn > 0.015, f: Math.min(2, 1 / Math.max(0.5, Math.cos(turn / 2))), bx, bz };
  }
  /** The corner of vertex v at the signed offset o (left positive), as the piece with direction dirs[d] sees it. */
  const corner = (v, o, d) => {
    const j = joins[v];
    const vx = p[2 * v];
    const vz = p[2 * v + 1];
    if (j && !(j.fan && Math.sign(o) === j.side)) return [vx + j.bx * o * j.f, vz + j.bz * o * j.f];
    const [dx, dz] = dirs[d];
    return [vx + dz * o, vz - dx * o];
  };
  for (let i = 0; i < n - 1; i++) {
    const strip = (o0, o1, y, color, target) => {
      const [a1x, a1z] = corner(i, o1, i);
      const [a0x, a0z] = corner(i, o0, i);
      const [b0x, b0z] = corner(i + 1, o0, i);
      const [b1x, b1z] = corner(i + 1, o1, i);
      target.quad(pt(i, a1x, a1z, y), pt(i, a0x, a0z, y), pt(i + 1, b0x, b0z, y), pt(i + 1, b1x, b1z, y), color);
    };
    strip(-half, half, yRoad, roadColor, mb);
    if (pave) {
      strip(half, outer, yPave, PALETTE.pavement, paveMb);
      strip(-outer, -half, yPave, PALETTE.pavement, paveMb);
    }
    if (deck) addBridgePiece(mb, i, corner, half, pt, hAt, groundOrDeck, p, dirs);
  }
  for (let i = 1; i < n - 1; i++) {
    const j = joins[i];
    if (!j || !j.fan) continue;
    const [ix, iz] = dirs[i - 1];
    const [ox, oz] = dirs[i];
    const cx = p[2 * i];
    const cz = p[2 * i + 1];
    // The outer perpendiculars of the incoming and outgoing pieces (the left normal of (dx, dz) is (dz, -dx)).
    const a0 = Math.atan2(-ix * j.side, iz * j.side);
    const a1 = Math.atan2(-ox * j.side, oz * j.side);
    let sweep = a1 - a0;
    while (sweep > Math.PI) sweep -= 2 * Math.PI;
    while (sweep < -Math.PI) sweep += 2 * Math.PI;
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) / 0.35));
    // The fan spreads from the inner corner (where the two pieces meet), so no sliver is left between it and them.
    const [mx, mz] = corner(i, -j.side * half, i);
    for (let k = 0; k < steps; k++) {
      const t0 = a0 + (sweep * k) / steps;
      const t1 = a0 + (sweep * (k + 1)) / steps;
      const q = (r, t) => [cx + Math.cos(t) * r, cz + Math.sin(t) * r];
      const [x0, z0] = q(half, t0);
      const [x1, z1] = q(half, t1);
      mb.tri(pt(i, mx, mz, yRoad), pt(i, x0, z0, yRoad), pt(i, x1, z1, yRoad), UP, roadColor);
      if (pave) {
        const [ox0, oz0] = q(outer, t0);
        const [ox1, oz1] = q(outer, t1);
        paveMb.quad(pt(i, x0, z0, yPave), pt(i, ox0, oz0, yPave), pt(i, ox1, oz1, yPave), pt(i, x1, z1, yPave), PALETTE.pavement);
      }
    }
  }
}

/** One piece of a bridge: concrete walls on both sides, the body under the deck, a pier to the ground now and then. */
function addBridgePiece(mb, i, corner, half, pt, hAt, groundOrDeck, p, dirs) {
  const wallH = 1.1;
  const thick = 0.35;
  const body = 0.9;
  const concrete = PALETTE.concrete;
  const [dx, dz] = dirs[i];
  const nx = dz;
  const nz = -dx;
  const at = (v, o) => {
    const [x, z] = corner(v, o, i);
    return pt(v, x, z, 0);
  };
  for (const s of [1, -1]) {
    const a0 = at(i, half * s);
    const b0 = at(i + 1, half * s);
    const a1 = at(i, (half + thick) * s);
    const b1 = at(i + 1, (half + thick) * s);
    const out = [nx * s, 0, nz * s];
    const inn = [-nx * s, 0, -nz * s];
    // The wall: its outer face from the body's bottom up to the top, its inner face from the deck, its top.
    mb.wall([a1[0], a1[1] - body, a1[2]], [b1[0], b1[1] - body, b1[2]], body + wallH, out, concrete);
    mb.wall(a0, b0, wallH, inn, concrete);
    const top = (q) => [q[0], q[1] + wallH, q[2]];
    mb.quad(top(a0), top(a1), top(b1), top(b0), concrete);
  }
  // The body's underside.
  const lo = (q) => [q[0], q[1] - body, q[2]];
  const aL = at(i, half + thick);
  const aR = at(i, -(half + thick));
  const bL = at(i + 1, half + thick);
  const bR = at(i + 1, -(half + thick));
  mb.tri(lo(aL), lo(aR), lo(bR), [0, -1, 0], scaled(concrete, 0.8));
  mb.tri(lo(aL), lo(bR), lo(bL), [0, -1, 0], scaled(concrete, 0.8));
  // A pier where the deck stands more than 2.5 m over the ground, on every other piece (about every 16 m).
  if (i % 2 === 0) {
    const mx = (p[2 * i] + p[2 * i + 2]) / 2;
    const mz = (p[2 * i + 1] + p[2 * i + 3]) / 2;
    const deckY = groundOrDeck(i, mx, mz);
    const ground = hAt(mx, mz);
    if (deckY - body - ground > 2.5) mb.box(mx, ground - 0.3, mz, 1.3, deckY - body - ground + 0.3, 1.3, PALETTE.pier, Math.atan2(nx, -nz));
  }
}

/** Short dashes down the middle of a road, 3 m long every 9 m, none in a junction. */
function addLaneDashes(mb, road, yOff, color, hAt, index) {
  walkLine(road.p, 9, 4.5, (x, z, dx, dz) => {
    if (index.otherRoadNear(x, z, road, 8)) return;
    const hx = dx * 1.5;
    const hz = dz * 1.5;
    const nx = -dz * 0.09;
    const nz = dx * 0.09;
    const pt = (px, pz) => [px, hAt(px, pz) + yOff, pz];
    mb.quad(pt(x - hx + nx, z - hz + nz), pt(x - hx - nx, z - hz - nz), pt(x + hx - nx, z + hz - nz), pt(x + hx + nx, z + hz + nz), color);
  });
}

/** A fence, hedge or wall along a line: a thin box with two faces and a top. */
function addBarrier(mb, bar, hAt) {
  const color = PALETTE.barrier[bar.k] || PALETTE.barrier.fence;
  const height = BARRIER_HEIGHT[bar.k] || 1.2;
  const { L, R, n } = ribbon(subdivide(bar.p, 8), bar.k === 'hedge' ? 0.8 : 0.25);
  for (let i = 0; i < n - 1; i++) {
    const l0 = [L[2 * i], hAt(L[2 * i], L[2 * i + 1]) - 0.2, L[2 * i + 1]];
    const l1 = [L[2 * i + 2], hAt(L[2 * i + 2], L[2 * i + 3]) - 0.2, L[2 * i + 3]];
    const r0 = [R[2 * i], hAt(R[2 * i], R[2 * i + 1]) - 0.2, R[2 * i + 1]];
    const r1 = [R[2 * i + 2], hAt(R[2 * i + 2], R[2 * i + 3]) - 0.2, R[2 * i + 3]];
    const dx = l1[0] - l0[0];
    const dz = l1[2] - l0[2];
    mb.wall(l0, l1, height + 0.2, [dz, 0, -dx], color);
    mb.wall(r0, r1, height + 0.2, [-dz, 0, dx], color);
    const top = (p) => [p[0], p[1] + height + 0.2, p[2]];
    mb.quad(top(l0), top(r0), top(r1), top(l1), color);
  }
}

function jitter(color, amount, key) {
  const f = 1 + (unit(key) - 0.5) * 2 * amount;
  return new THREE.Color(color.r * f, color.g * f, color.b * f);
}

function scaled(color, f) {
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

/** The lowest ground under a ring's corners: a building stands on it, dug into the slope behind. */
function baseOf(p, hAt) {
  let base = Infinity;
  for (let i = 0; i < p.length; i += 2) base = Math.min(base, hAt(p[i], p[i + 1]));
  return Number.isFinite(base) ? base - 0.1 : 0;
}

/**
 * The walls and the roof of one building. The walls wear the window texture (uv: metres / WINDOW_TILE along and
 * up from the base) and darken toward the ground. The roof: a gable with a chimney on a rectangular house, a hip
 * on another small convex one, a flat roof behind a parapet on the rest. Returns the roof's edge height.
 */
function addBuilding(walls, roofs, b, index, hAt) {
  const wallColor = jitter(PALETTE.walls[b.c] || PALETTE.walls[0], 0.07, `w${index}`);
  const darkWall = scaled(wallColor, 0.7);
  // A landmark shop or the station wears its sign's colour on the roof, so it is known from afar.
  const roof = b.t && BRAND_ROOF.has(b.t) ? new THREE.Color(signColors(b.n, b.t)[0]) : jitter(PALETTE.roofs[b.c] || PALETTE.roofs[0], 0.07, `r${index}`);
  const base = baseOf(b.p, hAt);
  const floor = base - 1.5; // the walls go down into the slope so no building floats
  const top = base + b.h;
  const n = b.p.length / 2;
  const area = Math.abs(signedArea(b.p));
  const convex = !b.i && n <= 6 && isConvex(b.p);
  const kind = convex && n === 4 && area < 400 && b.h < 14 ? 'gable' : convex && area < 260 && b.h < 14 ? 'hip' : 'flat';
  // A parapet round a flat roof, but only on a building big enough to read as a block; a shed's roof is flush,
  // or it looks like an open box (Robin, 2026-11-04, round 4: "without roof").
  const parapet = kind === 'flat' && b.h >= 7 && area >= 150 ? 0.3 : 0;
  const wallTop = top + parapet;

  const rings = [{ p: b.p, hole: false }];
  for (const hole of b.i || []) rings.push({ p: hole, hole: true });
  const outward = (p, i, sign) => {
    const j = (i + 1) % (p.length / 2);
    return [sign * (p[2 * j + 1] - p[2 * i + 1]), 0, -sign * (p[2 * j] - p[2 * i])];
  };
  for (const { p, hole } of rings) {
    const m = p.length / 2;
    if (m < 3) continue;
    const sign = (signedArea(p) > 0 ? 1 : -1) * (hole ? -1 : 1);
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      const ax = p[2 * i];
      const az = p[2 * i + 1];
      const bx = p[2 * j];
      const bz = p[2 * j + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const want = outward(p, i, sign);
      const u0 = 0;
      const u1 = len / WINDOW_TILE;
      const v = (y) => (y - base) / WINDOW_TILE;
      // The dark band at the foot, up to 1.2 m over the base, then the wall to its top.
      const band = Math.min(base + 1.2, wallTop);
      walls.tri([ax, floor, az], [bx, floor, bz], [bx, band, bz], want, [darkWall, darkWall, wallColor], [[u0, v(floor)], [u1, v(floor)], [u1, v(band)]]);
      walls.tri([ax, floor, az], [bx, band, bz], [ax, band, az], want, [darkWall, wallColor, wallColor], [[u0, v(floor)], [u1, v(band)], [u0, v(band)]]);
      if (wallTop > band) {
        walls.tri([ax, band, az], [bx, band, bz], [bx, wallTop, bz], want, wallColor, [[u0, v(band)], [u1, v(band)], [u1, v(wallTop)]]);
        walls.tri([ax, band, az], [bx, wallTop, bz], [ax, wallTop, az], want, wallColor, [[u0, v(band)], [u1, v(wallTop)], [u0, v(wallTop)]]);
      }
      if (parapet > 0) {
        // The parapet's inner face, so the roof's far edge is not a hole.
        const inward = [-want[0], 0, -want[2]];
        roofs.tri([ax, top, az], [bx, top, bz], [bx, wallTop, bz], inward, scaled(wallColor, 0.85));
        roofs.tri([ax, top, az], [bx, wallTop, bz], [ax, wallTop, az], inward, scaled(wallColor, 0.85));
      }
    }
  }

  const p = b.p;
  const sign = signedArea(p) > 0 ? 1 : -1;
  if (kind === 'gable') {
    // The ridge runs along the longer side; the two end walls rise to it as gables.
    const e0 = Math.hypot(p[2] - p[0], p[3] - p[1]);
    const e1 = Math.hypot(p[4] - p[2], p[5] - p[3]);
    const rise = Math.min(4.5, Math.max(1.6, 0.35 * Math.min(e0, e1)));
    const pt = (i) => [p[2 * i], top, p[2 * i + 1]];
    const mid = (i, j) => [(p[2 * i] + p[2 * j]) / 2, top + rise, (p[2 * i + 1] + p[2 * j + 1]) / 2];
    // The gable ends are walls without windows: their uv sits in the texture's plain corner.
    const plain = [[0.02, 0.02], [0.02, 0.02], [0.02, 0.02]];
    let M;
    let N;
    if (e0 >= e1) {
      M = mid(3, 0);
      N = mid(1, 2);
      roofs.quad(pt(0), pt(1), N, M, roof);
      roofs.quad(pt(2), pt(3), M, N, roof);
      walls.tri(pt(1), pt(2), N, outward(p, 1, sign), wallColor, plain);
      walls.tri(pt(3), pt(0), M, outward(p, 3, sign), wallColor, plain);
    } else {
      M = mid(0, 1);
      N = mid(2, 3);
      roofs.quad(pt(1), pt(2), N, M, roof);
      roofs.quad(pt(3), pt(0), M, N, roof);
      walls.tri(pt(0), pt(1), M, outward(p, 0, sign), wallColor, plain);
      walls.tri(pt(2), pt(3), N, outward(p, 2, sign), wallColor, plain);
    }
    const cx = M[0] + (N[0] - M[0]) * 0.3;
    const cz = M[2] + (N[2] - M[2]) * 0.3;
    roofs.box(cx, top + rise * 0.45, cz, 0.55, rise * 0.55 + 0.7, 0.55, PALETTE.chimney, Math.atan2(N[0] - M[0], -(N[2] - M[2])));
  } else if (kind === 'hip') {
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < n; i++) {
      cx += p[2 * i];
      cz += p[2 * i + 1];
    }
    cx /= n;
    cz /= n;
    const rise = Math.min(4, Math.max(1.8, 0.28 * Math.sqrt(area)));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      roofs.tri([p[2 * i], top, p[2 * i + 1]], [p[2 * j], top, p[2 * j + 1]], [cx, top + rise, cz], UP, roof);
    }
  } else {
    addPolygon(roofs, b.p, b.i, top, roof);
  }
  return wallTop;
}

/** An instanced mesh of `geom` at the spots [x, y, z, scale, turn], one colour per spot from `colors`. */
function instances(geom, material, spots, colors, shadow) {
  const mesh = new THREE.InstancedMesh(geom, material, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const axisY = new THREE.Vector3(0, 1, 0);
  spots.forEach(([x, y, z, sc, rot], i) => {
    p.set(x, y, z);
    q.setFromAxisAngle(axisY, rot);
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    if (colors) mesh.setColorAt(i, colors[i % colors.length]);
  });
  mesh.castShadow = shadow;
  return mesh;
}

/** Trees: pointed in the woods, round in the parks and along the streets, where the simulation put them. */
function addTrees(group, town, hAt, lite) {
  const trees = scatterTrees(town);
  const pointed = [];
  const round = [];
  for (const t of trees) (t.kind === 'wood' ? pointed : round).push([t.x, hAt(t.x, t.z) - 0.15, t.z, t.s, t.rot]);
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
function addLamps(group, town, hAt) {
  const spots = [];
  for (const r of town.roads) {
    if (r.k !== 'street' && r.k !== 'major') continue;
    const off = r.w / 2 + 1.2;
    walkLine(r.p, 35, 12, (x, z, dx, dz) => {
      const lx = x - dz * off;
      const lz = z + dx * off;
      if (spots.length < 2500) spots.push([lx, hAt(lx, lz), lz, 1, 0]);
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

/** The parked cars: one small hatchback shape, instanced, in eight colours, where the simulation put them. */
function addParked(group, town, hAt, lite) {
  const cars = scatterParked(town);
  if (!cars.length) return 0;
  const mb = new MeshBuilder();
  const white = C(0xffffff); // tinted by the instance's colour
  mb.box(0, 0.3, 0, 1.6, 0.55, 3.6, white);
  mb.box(0, 0.85, 0.15, 1.42, 0.5, 1.9, PALETTE.carGlass);
  mb.box(0, 0.05, 0, 1.5, 0.27, 3.3, C(0x15171a));
  const mesh = instances(
    mb.build(),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    cars.map((c) => [c.x, hAt(c.x, c.z), c.z, 1, -c.heading]),
    cars.map((c) => PALETTE.cars[c.c]),
    !lite,
  );
  group.add(mesh);
  return cars.length;
}

/** The nearest drivable road to a point within maxD metres, with its direction there, or null. */
function nearestRoad(roads, boxes, x, z, maxD) {
  let best = null;
  let bestD = maxD;
  roads.forEach((r, ri) => {
    if (!r.d) return;
    const box = boxes[ri];
    if (x < box.minX - maxD || x > box.maxX + maxD || z < box.minZ - maxD || z > box.maxZ + maxD) return;
    const p = r.p;
    for (let i = 2; i < p.length; i += 2) {
      const c = distPointSeg(x, z, p[i - 2], p[i - 1], p[i], p[i + 1]);
      if (c.d < bestD) {
        const len = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) || 1;
        bestD = c.d;
        best = { road: r, dx: (p[i] - p[i - 2]) / len, dz: (p[i + 1] - p[i - 1]) / len, cx: c.cx, cz: c.cz };
      }
    }
  });
  return best;
}

/** Zebra crossings on the roads, traffic lights and bus stops beside them, at the map's points. */
function addSpots(group, roadsMb, town, hAt) {
  const spots = town.spots || [];
  if (!spots.length) return 0;
  const boxes = town.roads.map((r) => bbox(r.p));
  const signals = [];
  const buses = [];
  let count = 0;
  for (const s of spots) {
    const near = nearestRoad(town.roads, boxes, s.x, s.z, 12);
    if (!near) continue;
    const { road, dx, dz, cx, cz } = near;
    const nx = -dz;
    const nz = dx;
    const y = (Y[road.k] ?? 0.14) + 0.012;
    if (s.k === 'crossing') {
      const stripes = Math.max(3, Math.floor(road.w / 1.0));
      for (let k = 0; k < stripes; k++) {
        const off = -road.w / 2 + 0.5 + k * 1.0;
        const mx = cx + nx * off;
        const mz = cz + nz * off;
        const pt = (ax, az) => [ax, hAt(ax, az) + y, az];
        roadsMb.quad(pt(mx - dx * 1.2 + nx * 0.22, mz - dz * 1.2 + nz * 0.22), pt(mx - dx * 1.2 - nx * 0.22, mz - dz * 1.2 - nz * 0.22), pt(mx + dx * 1.2 - nx * 0.22, mz + dz * 1.2 - nz * 0.22), pt(mx + dx * 1.2 + nx * 0.22, mz + dz * 1.2 + nz * 0.22), PALETTE.zebra);
      }
      count++;
    } else if (s.k === 'signal') {
      const off = road.w / 2 + 0.7;
      const px = cx + nx * off;
      const pz = cz + nz * off;
      signals.push([px, hAt(px, pz), pz, 1, Math.atan2(dx, -dz)]);
      count++;
    } else if (s.k === 'bus') {
      const off = road.w / 2 + 1.7;
      const px = cx + nx * off;
      const pz = cz + nz * off;
      buses.push([px, hAt(px, pz), pz, 1, Math.atan2(dx, -dz)]);
      count++;
    }
  }
  if (signals.length) {
    const mb = new MeshBuilder();
    mb.box(0, -0.2, 0, 0.14, 3.9, 0.14, PALETTE.pole);
    mb.box(0, 3.0, 0, 0.3, 0.95, 0.3, PALETTE.signal.head);
    mb.box(0, 3.65, 0.16, 0.18, 0.18, 0.06, PALETTE.signal.red);
    mb.box(0, 3.39, 0.16, 0.18, 0.18, 0.06, PALETTE.signal.amber);
    mb.box(0, 3.13, 0.16, 0.18, 0.18, 0.06, PALETTE.signal.green);
    group.add(instances(mb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }), signals, null, false));
  }
  if (buses.length) {
    const mb = new MeshBuilder();
    mb.box(0, -0.2, 0, 0.1, 3.0, 0.1, PALETTE.pole);
    mb.box(0, 2.25, 0, 0.6, 0.6, 0.06, PALETTE.bus.sign);
    mb.box(0, 2.45, 0.02, 0.6, 0.14, 0.06, PALETTE.bus.band);
    group.add(instances(mb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }), buses, null, false));
  }
  return count;
}

/** A square post from y0 up to y1. */
function addPost(mb, x, z, y0, y1, color) {
  mb.box(x, y0, z, 0.28, y1 - y0, 0.28, color);
}

/** The landmarks' signs: a board that always faces the camera, over the building or on a post of its own. */
function addLandmarks(group, town, tops, hAt) {
  const posts = new MeshBuilder();
  let count = 0;
  for (const m of town.landmarks || []) {
    const [bg, fg] = signColors(m.n, m.t);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture(m.n, bg, fg), transparent: true }));
    if (m.b >= 0 && tops[m.b] !== undefined) {
      const top = tops[m.b];
      sprite.scale.set(12, 3.75, 1);
      sprite.position.set(m.x, top + 2.6, m.z);
      addPost(posts, m.x, m.z, top - 0.5, top + 1.2, PALETTE.post);
    } else {
      const y = hAt(m.x, m.z);
      sprite.scale.set(9, 2.8, 1);
      sprite.position.set(m.x, y + 5.4, m.z);
      addPost(posts, m.x, m.z, y - 0.2, y + 4.2, PALETTE.post);
    }
    group.add(sprite);
    count++;
  }
  if (posts.count) group.add(new THREE.Mesh(posts.build(), new THREE.MeshLambertMaterial({ vertexColors: true })));
  return count;
}

/**
 * The ground: the height grid as a mesh, each cell two flat triangles, painted with the areas (parks, woods,
 * pitches, lots, water) at the grid's resolution and a little patchwork in the plain grass; a wide flat plane
 * under it for the far distance.
 */
function addGround(group, town, terrain) {
  const b = town.bounds;
  const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 2400;
  const far = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ color: PALETTE.ground }));
  far.rotation.x = -Math.PI / 2;
  far.position.set((b.minX + b.maxX) / 2, terrain ? terrain.min - 0.6 : 0, (b.minZ + b.maxZ) / 2);
  far.receiveShadow = true;
  group.add(far);
  if (!terrain) return 0;

  const { x0, z0, step, cols, rows, y: hy } = terrain;
  // The paint: one colour per grid point, the ground's unless an area covers it.
  const paint = new Array(cols * rows).fill(null);
  for (const kind of PAINTED) {
    const color = PALETTE.area[kind];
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
  const mb = new MeshBuilder();
  const at = (i, j) => [x0 + i * step, hy[j * cols + i], z0 + j * step];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const painted = paint[j * cols + i];
      const color = painted ? jitter(painted, 0.04, `a${i},${j}`) : jitter(PALETTE.ground, 0.07, `g${i},${j}`);
      mb.tri(at(i, j), at(i + 1, j), at(i, j + 1), UP, color);
      mb.tri(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), UP, color);
    }
  }
  const mesh = new THREE.Mesh(mb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  group.add(mesh);
  return mb.count;
}

/** The whole town as a group; `stats` says what was built. */
export function buildTownGroup(town, { lite = false, heightAt: hAtOverride = null } = {}) {
  const group = new THREE.Group();
  const stats = { buildings: 0, roads: 0, areas: 0, barriers: 0, trees: 0, lamps: 0, parked: 0, spots: 0, landmarks: 0, triangles: 0 };
  const terrain = decodeTerrain(town.terrain);
  // The ground's height; the world's own function when given (it knows the bridges), else the terrain's.
  const hAt = hAtOverride || ((x, z) => heightAt(terrain, x, z));

  stats.triangles += addGround(group, town, terrain);

  // Water lies flat at its lowest shore; the other areas are paint on the ground (or flat polygons on a flat town).
  const areas = new MeshBuilder();
  for (const a of town.areas) {
    const color = PALETTE.area[a.k];
    if (!color) continue;
    if (a.k === 'water') {
      if (addPolygon(areas, a.p, a.i, baseOf(a.p, hAt) + Y.water, color)) stats.areas++;
    } else if (!terrain) {
      if (addPolygon(areas, a.p, a.i, 0.03, color)) stats.areas++;
    } else stats.areas++;
  }
  if (areas.count) {
    const mesh = new THREE.Mesh(areas.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // The roads: a pavement under each street, the road on it, lane dashes on the wider ones, all draped; the
  // crossings on top. A bridge rides its deck (the simulation's, or a plain one when the view runs alone).
  const roads = new MeshBuilder();
  // The pavements in their own mesh, pushed back a little in depth, so where a pavement and a road overlap on a
  // slope (a junction, the inside of a bend) the road always wins.
  const paves = new MeshBuilder();
  const index = roadIndex(town);
  const deckOf = (r) => {
    if (!r.b) return null;
    if (r.deck) return r.deck;
    const p = dedupe(r.p);
    let L = 0;
    for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    return { h0: hAt(p[0], p[1]) + 0.3, h1: hAt(p[p.length - 2], p[p.length - 1]) + 0.3, L: Math.max(L, 0.01), R: 0 };
  };
  for (const r of town.roads) {
    const y = Y[r.k] ?? 0.17;
    const deck = deckOf(r);
    const pave = !deck && (r.k === 'street' || r.k === 'major');
    if (r.k === 'path' && !deck) addRibbon(roads, r.p, r.w, y, PALETTE.path, hAt);
    else addRoadStrips(roads, r, hAt, deck, y, pave, paves);
    if ((r.k === 'street' || r.k === 'major') && r.w >= 6 && !deck) addLaneDashes(roads, r, y + 0.01, PALETTE.lane, hAt, index);
    stats.roads++;
  }
  for (const r of town.rails || []) addRibbon(roads, r.p, 1.6, Y.rail, PALETTE.rail, hAt, deckOf(r));
  stats.spots = addSpots(group, roads, town, hAt);
  if (paves.count) {
    const mesh = new THREE.Mesh(paves.build(), new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (roads.count) {
    const mesh = new THREE.Mesh(roads.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const walls = new MeshBuilder(true);
  const roofs = new MeshBuilder();
  const tops = [];
  town.buildings.forEach((bd, i) => {
    tops[i] = addBuilding(walls, roofs, bd, i, hAt);
    stats.buildings++;
  });
  for (const bar of town.barriers || []) {
    addBarrier(roofs, bar, hAt);
    stats.barriers++;
  }
  if (walls.count) {
    const mesh = new THREE.Mesh(walls.build(), new THREE.MeshLambertMaterial({ vertexColors: true, map: windowTexture() }));
    mesh.castShadow = !lite;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (roofs.count) {
    const mesh = new THREE.Mesh(roofs.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = !lite;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  stats.trees = addTrees(group, town, hAt, lite);
  stats.lamps = addLamps(group, town, hAt);
  stats.parked = addParked(group, town, hAt, lite);
  stats.landmarks = addLandmarks(group, town, tops, hAt);
  stats.triangles += areas.count + roads.count + walls.count + roofs.count;
  group.userData.stats = stats;
  return group;
}

/** Frees the GPU memory of a town group. */
export function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (o.material.map && o.material.map !== windowTex) o.material.map.dispose();
      o.material.dispose();
    }
  });
}

// The wheels: a round tyre (a lathe of a rounded profile) and a rim in one of six designs (step 4 of the plan): steel
// with a hubcap, five spokes, a fine mesh, a Saab-like turbine, split spokes, a flat aero disc. A wheel faces +x;
// the builder mirrors it for the left side. Geometries are made once per design and size, and shared.
import * as THREE from 'three';

const cache = new Map();

/** True for a geometry shared by many wheels (never disposed with one car). */
export function isShared(geom) {
  for (const g of cache.values()) if (g === geom) return true;
  return false;
}

function tyreGeometry(r, w, seg) {
  const key = `tyre${r},${w},${seg}`;
  if (cache.has(key)) return cache.get(key);
  // The tyre's cross-section, from the rim's edge round the shoulder and back: a rounded rectangle.
  const ri = r * 0.68;
  const pts = [];
  const shoulder = Math.min(w * 0.3, r * 0.18);
  pts.push(new THREE.Vector2(ri, -w / 2 + 0.01));
  pts.push(new THREE.Vector2(r - shoulder, -w / 2));
  for (let k = 0; k <= 4; k++) {
    const a = -Math.PI / 2 + (k / 4) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - shoulder + Math.cos(a) * shoulder, -w / 2 + shoulder + Math.sin(a) * shoulder));
  }
  for (let k = 0; k <= 4; k++) {
    const a = (k / 4) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r - shoulder + Math.cos(a) * shoulder, w / 2 - shoulder + Math.sin(a) * shoulder));
  }
  pts.push(new THREE.Vector2(ri, w / 2 - 0.01));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateZ(-Math.PI / 2); // the lathe's axis (y) becomes x
  g.computeVertexNormals();
  cache.set(key, g);
  return g;
}

/** The rim's parts for a design, all in one geometry facing +x, inside the tyre's inner radius. */
function rimGeometry(design, r, w, seg) {
  const key = `rim${design},${r},${w},${seg}`;
  if (cache.has(key)) return cache.get(key);
  const ri = r * 0.68;
  const parts = [];
  const face = w / 2 - 0.035; // the rim's outer face, a little inside the tyre's sidewall
  const disc = (radius, depth, x, segs = seg) => {
    const g = new THREE.CylinderGeometry(radius, radius, depth, segs);
    g.rotateZ(Math.PI / 2);
    g.translate(x, 0, 0);
    parts.push(g);
  };
  const spoke = (angle, len, width, depth, x, r0 = 0.06) => {
    const g = new THREE.BoxGeometry(depth, len, width);
    g.translate(x, r0 + len / 2, 0);
    g.rotateX(angle);
    parts.push(g);
  };
  // The barrel (the rim's ring) and the hub.
  const ring = new THREE.TorusGeometry(ri * 0.97, 0.025, 6, seg);
  ring.rotateY(Math.PI / 2);
  ring.translate(face, 0, 0);
  parts.push(ring);
  disc(0.07, 0.06, face, 10);
  const span = ri * 0.9 - 0.06;
  if (design === 'steel') {
    disc(ri * 0.92, 0.04, face - 0.02);
    disc(ri * 0.45, 0.05, face + 0.005); // the hubcap
  } else if (design === 'five') {
    for (let k = 0; k < 5; k++) spoke((k / 5) * Math.PI * 2, span, 0.07, 0.05, face);
  } else if (design === 'mesh') {
    for (let k = 0; k < 10; k++) spoke((k / 10) * Math.PI * 2, span, 0.025, 0.04, face);
    for (let k = 0; k < 10; k++) spoke((k / 10) * Math.PI * 2 + 0.31, span, 0.025, 0.04, face - 0.015);
  } else if (design === 'turbine') {
    disc(ri * 0.9, 0.03, face - 0.025);
    for (let k = 0; k < 9; k++) {
      const g = new THREE.BoxGeometry(0.03, span * 0.95, 0.06);
      g.translate(face, 0.08 + span / 2, 0);
      g.rotateY(0.0);
      g.rotateX((k / 9) * Math.PI * 2);
      g.rotateZ(0);
      parts.push(g);
    }
  } else if (design === 'split') {
    for (let k = 0; k < 5; k++) {
      spoke((k / 5) * Math.PI * 2 - 0.09, span, 0.035, 0.05, face);
      spoke((k / 5) * Math.PI * 2 + 0.09, span, 0.035, 0.05, face);
    }
  } else {
    // aero: a flat disc with four slots
    disc(ri * 0.94, 0.04, face - 0.01);
  }
  const merged = mergeSimple(parts);
  cache.set(key, merged);
  return merged;
}

/** Merges geometries (positions and normals, non-indexed) into one. */
export function mergeSimple(geoms) {
  const list = geoms.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.computeBoundingSphere();
  return out;
}

function discGeometry(r, w) {
  const key = `disc${r},${w}`;
  if (cache.has(key)) return cache.get(key);
  const g = new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.02, 16).rotateZ(Math.PI / 2).translate(w * 0.3 + 0.012, 0, 0);
  cache.set(key, g);
  return g;
}

/** A wheel facing +x (the right side); `left` mirrors it. Returns a group to spin round x. */
export function makeWheel({ r, w, design, materials, left = false, seg = 18 }) {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(tyreGeometry(r, w, seg), materials.tyre);
  const rim = new THREE.Mesh(rimGeometry(design, r, w, seg), materials.rim);
  // The brake disc and the dark inside of the rim, seen between the spokes.
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 0.6, 12).rotateZ(Math.PI / 2), materials.trim);
  g.add(tyre, rim, inner);
  // The brake disc, bright behind the spokes.
  if (materials.chrome) g.add(new THREE.Mesh(discGeometry(r, w), materials.chrome));
  if (left) g.scale.x = -1;
  for (const m of [tyre, rim]) m.castShadow = true;
  return g;
}

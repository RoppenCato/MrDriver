// The animals as they are seen (Robin, 2026-11-30: "Nothing moves", "All the shapes are simple ones of mine"): the
// flamingos and alligators near the camera, drawn each frame from the simulation's own (sim/animals.js), so a
// flamingo's legs step as it walks and an alligator's tail swings as it crawls and sinks as it swims. One
// instanced mesh per part for the whole town (a body standing, a body feeding, a leg, an alligator, its tail); only
// those within `RANGE` of the camera are in them. And the beach's and the sea's own (Robin, 2026-11-30: "people
// tanning, chilling, bathing", "life in the water like dolphins and sharks"): the bathers in the shallows, whose
// arms paddle and wave; the dolphins, that roll and leap; the sharks, a fin and a tail's tip over the water. The
// shapes are rounded ones of mine, stand-ins until Walter, AD has drawn them.
import * as THREE from 'three';

const RANGE = 300; // how far off an animal is drawn
const FLAMINGOS = 110;
const GATORS = 44;
const BATHERS = 90;
const BATHER_RANGE = 230;
const DOLPHINS = 40;
const SHARKS = 10;
const HIP = [0.05, 0.68, 0.03]; // where a flamingo's leg hangs from, a side
const TAIL_Z = 0.8; // where an alligator's tail joins its body
const SHOULDER_B = [0.26, 1.42, 0]; // a bather's shoulder
const NECK = 1.14; // how deep a bather stands at the deepest: to the shoulders
// A bather's skin, as a tint over the whole figure: six from pale to dark.
const TONES = [[1, 1, 1], [0.94, 0.86, 0.8], [0.84, 0.72, 0.62], [0.72, 0.58, 0.48], [0.6, 0.46, 0.38], [1, 0.93, 0.9]];

const C = (h) => new THREE.Color(h);

/** A geometry with every vertex painted (`color`: one colour, or by the vertex's place), not indexed. */
function painted(geom, color) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i)) : color;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Painted geometries as one (positions, normals, colours). */
function merge(parts) {
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/**
 * A smooth body through rings along z: [{ z, w, h, y }] (`y` its underside there), each ring `n` points round;
 * `e` how square its section is (2 round). Its two ends should be small: they are left open.
 */
export function loft(rings, n = 8, e = 2.6) {
  const pos = [];
  for (const r of rings) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const cx = Math.cos(a);
      const sy = Math.sin(a);
      pos.push((Math.sign(cx) * Math.abs(cx) ** (2 / e) * r.w) / 2, r.y + r.h / 2 + (Math.sign(sy) * Math.abs(sy) ** (2 / e) * r.h) / 2, r.z);
    }
  }
  const idx = [];
  for (let s = 0; s + 1 < rings.length; s++) {
    for (let k = 0; k < n; k++) {
      const a = s * n + k;
      const b = s * n + ((k + 1) % n);
      const c = (s + 1) * n + ((k + 1) % n);
      const d = (s + 1) * n + k;
      idx.push(a, c, b, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // (Its skin faces out: a ring's first point is on its +x side.)
  const mid = Math.floor(rings.length / 2) * n;
  if (g.attributes.normal.getX(mid) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

const at = (g, x, y, z) => g.translate(x, y, z);

/** The animals' shapes: { flamingoStand, flamingoFeed, leg, gator, gatorTail }, each a painted geometry. */
export function animalShapes() {
  // ---- A flamingo, its head to -z: an oval body with folded wings, a long neck in an S, a bent beak with a
  // black tip. Standing, or feeding with its head down at its feet. Its legs are their own shape (they step).
  const pink = C(0xffa9c5);
  const deep = C(0xff7ea9);
  const pale = C(0xffe0ea);
  const black = C(0x1c1c1c);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const trunk = () => [
    painted(at(new THREE.SphereGeometry(1, 8, 6).scale(0.15, 0.14, 0.28), 0, 0.76, 0.02), pink),
    painted(at(new THREE.SphereGeometry(1, 6, 4).scale(0.035, 0.1, 0.22), -0.135, 0.78, 0.06), deep),
    painted(at(new THREE.SphereGeometry(1, 6, 4).scale(0.035, 0.1, 0.22), 0.135, 0.78, 0.06), deep),
    painted(at(new THREE.ConeGeometry(0.075, 0.22, 5).rotateX(Math.PI / 2), 0, 0.78, 0.36), deep),
  ];
  const neck = (pts) => painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 8, 0.034, 5, false), pink);
  const head = (x, y, z, tilt) => [
    painted(at(new THREE.SphereGeometry(0.064, 6, 5), x, y, z), pink),
    painted(at(new THREE.ConeGeometry(0.038, 0.1, 5).rotateX(tilt), x, y + Math.cos(tilt) * 0.075, z + Math.sin(tilt) * 0.075), pale),
    painted(at(new THREE.ConeGeometry(0.03, 0.08, 5).rotateX(tilt - 0.45), x, y + Math.cos(tilt) * 0.12 + Math.cos(tilt - 0.45) * 0.03, z + Math.sin(tilt) * 0.12 + Math.sin(tilt - 0.45) * 0.03), black),
  ];
  const flamingoStand = merge([...trunk(), neck([[0, 0.84, -0.2], [0, 1.0, -0.33], [0, 1.18, -0.26], [0, 1.34, -0.3], [0, 1.4, -0.36]]), ...head(0, 1.41, -0.39, -(Math.PI / 2 + 0.5))]);
  // In the air: the neck out straight ahead (the legs trail behind, the wings are their own shape and beat).
  const flamingoFly = merge([...trunk(), neck([[0, 0.82, -0.22], [0, 0.85, -0.5], [0, 0.87, -0.8], [0, 0.88, -1.0]]), ...head(0, 0.88, -1.04, -(Math.PI / 2 + 0.25))]);
  // A wing, out to +x from the shoulder: pink, with the black flight feathers a flamingo shows only in the air.
  // (Both of its faces, since it is seen from above and below.)
  const wing = (() => {
    const pos = [];
    const col = [];
    const tri = (a, b, c, color) => {
      for (const order of [[a, b, c], [a, c, b]]) for (const p of order) {
        pos.push(...p);
        col.push(color.r, color.g, color.b);
      }
    };
    const r0 = [0, 0, -0.14];
    const r1 = [0, 0, 0.16];
    const m0 = [0.5, 0.02, -0.12];
    const m1 = [0.5, 0.02, 0.2];
    const t0 = [0.92, 0, 0.02];
    const t1 = [0.86, 0, 0.22];
    tri(r0, m0, m1, deep);
    tri(r0, m1, r1, deep);
    tri(m0, t0, t1, black);
    tri(m0, t1, m1, black);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  })();
  const flamingoFeed = merge([...trunk(), neck([[0, 0.8, -0.24], [0, 0.72, -0.42], [0, 0.45, -0.5], [0, 0.2, -0.47], [0, 0.12, -0.44]]), ...head(0, 0.09, -0.43, Math.PI + 0.35)]);
  // A leg: from the hip (its own middle) straight down, with a foot.
  const leg = merge([painted(at(new THREE.CylinderGeometry(0.014, 0.014, 0.66, 4), 0, -0.33, 0), deep), painted(at(new THREE.BoxGeometry(0.06, 0.014, 0.1), 0, -0.655, -0.03), deep)]);

  // ---- An alligator, its nose to -z, four and a half metres at full size: a long flat snout with a pale line
  // of teeth, a broad head with eyes on top, a low wide body that is light underneath, short legs out to the
  // sides, two rows of ridges down its back. Its tail is its own shape (it swings).
  // (Lighter than the animal is, and a quarter taller: on dark asphalt, seen from a car, a true one is a smear.)
  const top = C(0x7f9450);
  const side = C(0x5f7340);
  const belly = C(0xb9c08a);
  const skin = (x, y) => (y < 0.11 ? belly : y > 0.22 ? top : side);
  const K = 0.8; // (the rings below are drawn a little large)
  const gatorParts = [
    painted(loft([{ z: -2.27, w: 0.04, h: 0.03, y: 0.1 }, { z: -2.2, w: 0.2, h: 0.09, y: 0.07 }, { z: -1.85, w: 0.3, h: 0.13, y: 0.06 }, { z: -1.4, w: 0.34, h: 0.16, y: 0.06 }, { z: -1.18, w: 0.5, h: 0.27, y: 0.05 }, { z: -0.85, w: 0.46, h: 0.26, y: 0.05 }, { z: -0.35, w: 0.64, h: 0.33, y: 0.04 }, { z: 0.3, w: 0.7, h: 0.34, y: 0.04 }, { z: 0.85, w: 0.54, h: 0.29, y: 0.05 }, { z: 1.02, w: 0.46, h: 0.26, y: 0.05 }], 8, 3), skin),
    painted(loft([{ z: -2.24, w: 0.06, h: 0.02, y: 0.075 }, { z: -2.18, w: 0.23, h: 0.035, y: 0.07 }, { z: -1.85, w: 0.335, h: 0.035, y: 0.065 }, { z: -1.42, w: 0.38, h: 0.035, y: 0.065 }, { z: -1.3, w: 0.1, h: 0.02, y: 0.07 }], 6, 4), C(0xe9e5cd)),
  ];
  for (const sx of [-1, 1]) {
    gatorParts.push(painted(at(new THREE.SphereGeometry(0.058, 5, 4), sx * 0.15, 0.31, -1.12), C(0xd9c23a)));
    gatorParts.push(painted(at(new THREE.SphereGeometry(0.03, 4, 3), sx * 0.17, 0.33, -1.14), black));
    gatorParts.push(painted(at(new THREE.SphereGeometry(0.03, 4, 3), sx * 0.06, 0.17, -2.12), side));
    for (const [z, out, turn] of [[-0.5, 0.42, 0.5], [0.62, 0.4, -0.4]]) gatorParts.push(painted(at(new THREE.BoxGeometry(0.36, 0.28, 0.19).rotateY(sx * turn), sx * out, -0.03, z), side));
    for (let i = 0; i < 7; i++) gatorParts.push(painted(at(new THREE.ConeGeometry(0.045, 0.09, 4), sx * 0.1, 0.37 + (i === 0 || i === 6 ? -0.03 : 0), -0.62 + i * 0.24), top));
  }
  const tailParts = [painted(loft([{ z: -0.12, w: 0.46, h: 0.26, y: 0.05 }, { z: 0.5, w: 0.34, h: 0.25, y: 0.05 }, { z: 1.15, w: 0.2, h: 0.22, y: 0.05 }, { z: 1.8, w: 0.1, h: 0.17, y: 0.05 }, { z: 2.35, w: 0.03, h: 0.06, y: 0.07 }], 6, 2.4), skin)];
  for (let i = 0; i < 7; i++) tailParts.push(painted(at(new THREE.ConeGeometry(0.04, 0.1 - i * 0.006, 4), 0, 0.33 - i * 0.022, 0.15 + i * 0.3), top));
  const gator = merge(gatorParts).scale(K, K * 1.25, K);
  const gatorTail = merge(tailParts).scale(K, K * 1.25, K);
  for (const g of [gator, gatorTail]) g.computeBoundingSphere();

  // ---- A bather, standing, facing -z, its feet at 0: a box figure as the town's people are. Three of them: blue
  // trunks, a red swimsuit, yellow trunks. Its arms are their own shape (they paddle, stroke and wave).
  const tan = C(0xe9bb93);
  const box = (w, h, d, x, y, z, col) => painted(at(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z), col);
  const bather = (suit, whole, hair) =>
    merge([
      box(0.15, 0.8, 0.16, -0.1, 0, 0, tan),
      box(0.15, 0.8, 0.16, 0.1, 0, 0, tan),
      box(0.38, 0.2, 0.22, 0, 0.78, 0, suit),
      box(0.4, 0.48, 0.21, 0, 0.98, 0, whole ? suit : tan),
      box(0.2, 0.23, 0.21, 0, 1.5, 0, tan),
      box(0.22, 0.09, 0.23, 0, 1.69, 0.01, hair),
      ...(whole ? [box(0.21, 0.26, 0.07, 0, 1.44, 0.13, hair)] : []),
    ]);
  const bathers = [bather(C(0x2a6fdb), false, C(0x4a3526)), bather(C(0xe8455a), true, C(0x2b2018)), bather(C(0xf2b632), false, C(0xd9b46a))];
  // (An arm hangs from the shoulder, its own top.)
  const arm = merge([box(0.1, 0.56, 0.1, 0, -0.56, 0, tan)]);

  // ---- A dolphin, its beak to -z, two and a half metres, its middle at 0: grey-blue above, pale below, a
  // curved fin on its back, flat flukes, two flippers.
  const fins = (tris, color) => {
    const pos = [];
    const col = [];
    for (const [a, b, c] of tris) {
      for (const order of [[a, b, c], [a, c, b]]) for (const p of order) {
        pos.push(...p);
        col.push(color.r, color.g, color.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    g.computeVertexNormals();
    return g;
  };
  const dBack = C(0x86a9c2);
  const dFin = C(0x7396b0);
  const dBelly = C(0xe6eef3);
  const dolphin = merge([
    painted(loft([{ z: -1.25, w: 0.04, h: 0.04, y: -0.06 }, { z: -1.05, w: 0.1, h: 0.09, y: -0.09 }, { z: -0.86, w: 0.16, h: 0.14, y: -0.11 }, { z: -0.74, w: 0.3, h: 0.31, y: -0.15 }, { z: -0.35, w: 0.46, h: 0.48, y: -0.24 }, { z: 0.1, w: 0.5, h: 0.54, y: -0.27 }, { z: 0.6, w: 0.38, h: 0.42, y: -0.21 }, { z: 1.0, w: 0.18, h: 0.24, y: -0.12 }, { z: 1.2, w: 0.07, h: 0.12, y: -0.06 }], 8, 2.2), (x, y) => (y < -0.07 ? dBelly : dBack)),
    fins([[[0, 0.24, -0.08], [0, 0.24, 0.4], [0, 0.62, 0.44]], [[0, 0, 1.1], [0.44, 0, 1.44], [0, 0, 1.3]], [[0, 0, 1.1], [-0.44, 0, 1.44], [0, 0, 1.3]], [[0.2, -0.15, -0.42], [0.52, -0.32, -0.14], [0.2, -0.17, -0.2]], [[-0.2, -0.15, -0.42], [-0.52, -0.32, -0.14], [-0.2, -0.17, -0.2]]], dFin),
  ]);
  // ---- A shark, its nose to -z, three and a half metres, its middle at 0: grey with a white belly, a tall fin,
  // a tail that stands up. Only the fin and the tail's tip are over the water.
  const sBack = C(0x6b7882);
  const sFin = C(0x586570);
  const shark = merge([
    painted(loft([{ z: -1.7, w: 0.05, h: 0.05, y: -0.05 }, { z: -1.4, w: 0.3, h: 0.22, y: -0.14 }, { z: -0.9, w: 0.52, h: 0.46, y: -0.26 }, { z: -0.2, w: 0.6, h: 0.58, y: -0.31 }, { z: 0.6, w: 0.44, h: 0.46, y: -0.24 }, { z: 1.2, w: 0.2, h: 0.24, y: -0.12 }, { z: 1.5, w: 0.07, h: 0.1, y: -0.05 }], 8, 2.2), (x, y) => (y < -0.09 ? C(0xf1f3f4) : sBack)),
    fins([[[0, 0.25, -0.38], [0, 0.25, 0.24], [0, 0.9, 0.22]], [[0, 0, 1.4], [0, 0.72, 1.96], [0, 0.05, 1.62]], [[0, 0, 1.4], [0, -0.36, 1.76], [0, -0.03, 1.6]], [[0.28, -0.2, -0.5], [0.86, -0.36, -0.04], [0.28, -0.2, -0.1]], [[-0.28, -0.2, -0.5], [-0.86, -0.36, -0.04], [-0.28, -0.2, -0.1]]], sFin),
  ]);
  return { flamingoStand, flamingoFeed, flamingoFly, wing, leg, gator, gatorTail, bathers, arm, dolphin, shark };
}

/**
 * The animals' picture in `scene`. `update(animals, eye, heightAt, splash)` each frame: `animals` the simulation's
 * (sim/animals.js), `eye` where the camera is ({ x, z }), `splash(x, y, z, k)` called where a leaping dolphin
 * breaks the water. `clear()` when the town is left.
 */
export function createAnimalsView(scene, { shadows = true } = {}) {
  const S = animalShapes();
  // (A glow of their own pink: a thin bird in the shade would read as dark red.)
  const matF = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xff5f95, emissiveIntensity: 0.35 });
  const matG = new THREE.MeshLambertMaterial({ vertexColors: true });
  const pool = (geom, mat, n, name) => {
    const m = new THREE.InstancedMesh(geom, mat, n);
    m.count = 0;
    m.frustumCulled = false; // (its animals are wherever the camera is)
    m.castShadow = shadows;
    m.name = name;
    scene.add(m);
    return m;
  };
  const stand = pool(S.flamingoStand, matF, FLAMINGOS, 'flamingo');
  const feed = pool(S.flamingoFeed, matF, FLAMINGOS, 'flamingoFeed');
  const legs = pool(S.leg, matF, FLAMINGOS * 2, 'flamingoLeg');
  const flying = pool(S.flamingoFly, matF, FLAMINGOS, 'flamingoFly');
  const wings = pool(S.wing, matF, FLAMINGOS * 2, 'flamingoWing');
  const mirror = new THREE.Matrix4();
  const SHOULDER = [0.1, 0.86, 0];
  const body = pool(S.gator, matG, GATORS, 'gator');
  const tail = pool(S.gatorTail, matG, GATORS, 'gatorTail');
  const bathers = S.bathers.map((g, i) => pool(g, matG, BATHERS, `bather${i}`));
  const arms = pool(S.arm, matG, BATHERS * 2, 'batherArm');
  // (A fin is seen from both its sides.)
  const matS = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const dolphins = pool(S.dolphin, matS, DOLPHINS, 'dolphin');
  const sharks = pool(S.shark, matS, SHARKS, 'shark');
  const tones = TONES.map(([r, g, b]) => new THREE.Color(r, g, b));
  const lie = new THREE.Matrix4();
  const bodyM = new THREE.Matrix4();
  const X = new THREE.Vector3(1, 0, 0);
  const q2 = new THREE.Quaternion();
  const plain = C(0xffffff);
  const croc = new THREE.Color(1.45, 1.38, 1.12); // a crocodile: paler and sandier
  const base = new THREE.Matrix4();
  const part = new THREE.Matrix4();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const scratch = [];
  const all = [stand, feed, legs, flying, wings, body, tail, ...bathers, arms, dolphins, sharks];

  return {
    range: RANGE,
    update(animals, eye, heightAt, splash = null) {
      const nb = [0, 0, 0];
      let na = 0;
      let nd = 0;
      let nk = 0;
      let ns = 0;
      let nf = 0;
      let nl = 0;
      let ng = 0;
      let nfl = 0;
      let nw = 0;
      if (animals && animals.list.length) {
        for (const a of animals.near(eye.x, eye.z, RANGE, scratch)) {
          const ground = heightAt(a.x, a.z);
          if (a.k === 'flamingo') {
            if (ns + nf + nfl >= FLAMINGOS) continue;
            if (a.state === 'fly') {
              // In the air: the body level, banking a little, the legs trailing, the wings beating.
              p.set(a.x, ground + a.alt * a.s, a.z);
              q.setFromAxisAngle(Y, -a.rot);
              sc.set(a.s, a.s, a.s);
              base.compose(p, q, sc);
              flying.setMatrixAt(nfl++, base);
              const beat = Math.sin(a.gait) * 0.85 + 0.15;
              for (const sx of [-1, 1]) {
                part.makeRotationZ(beat);
                part.setPosition(SHOULDER[0], SHOULDER[1], SHOULDER[2]);
                if (sx < 0) part.premultiply(mirror.makeScale(-1, 1, 1));
                wings.setMatrixAt(nw++, m.multiplyMatrices(base, part));
                part.makeRotationX(-1.45);
                part.setPosition(HIP[0] * sx, HIP[1], HIP[2] + 0.2);
                legs.setMatrixAt(nl++, m.multiplyMatrices(base, part));
              }
              continue;
            }
            // (A walking bird bobs a little; one in the water stands to its knees in it.)
            const bob = a.moving ? Math.abs(Math.sin(a.gait)) * 0.035 : 0;
            p.set(a.x, ground - (a.inWater ? 0.2 : 0) + bob * a.s, a.z);
            q.setFromAxisAngle(Y, -a.rot);
            sc.set(a.s, a.s, a.s);
            base.compose(p, q, sc);
            if (a.pose) feed.setMatrixAt(nf++, base);
            else stand.setMatrixAt(ns++, base);
            // The legs: stepping when it walks; one tucked up when it stands still; both down when it feeds.
            for (const sx of [-1, 1]) {
              let swing = 0;
              let len = 1;
              if (a.moving) swing = Math.sin(a.gait) * 0.55 * sx;
              else if (!a.pose && sx > 0) {
                swing = -1.15;
                len = 0.5;
              }
              part.makeRotationX(swing);
              part.scale(sc.set(1, len, 1));
              part.setPosition(HIP[0] * sx, HIP[1] - bob, HIP[2]);
              legs.setMatrixAt(nl++, m.multiplyMatrices(base, part));
            }
          } else if (a.k === 'bather') {
            const kind = a.look % 3;
            if (nb[0] + nb[1] + nb[2] >= BATHERS || Math.abs(a.x - eye.x) > BATHER_RANGE || Math.abs(a.z - eye.z) > BATHER_RANGE) continue;
            const tone = tones[a.look % tones.length];
            const swims = a.deep >= 0.5 && a.moving;
            const bob = Math.sin(a.gait * (swims ? 1 : 0.8)) * 0.05;
            q.setFromAxisAngle(Y, -a.rot);
            sc.set(a.s, a.s, a.s);
            if (swims) {
              // Swimming: flat on the water, the head a little up, the arms going round.
              p.set(a.x, ground - 0.16 * a.s + bob, a.z);
              base.compose(p, q, sc);
              lie.makeRotationX(-1.4);
              lie.setPosition(0, 0, 0.8);
              bodyM.multiplyMatrices(base, lie);
            } else {
              // Standing in it, to the ankles or to the neck (and bobbing with the waves where it is deep).
              p.set(a.x, ground - a.deep * NECK * a.s + (a.deep > 0.6 ? bob : 0) + (a.moving ? Math.abs(Math.sin(a.gait)) * 0.03 : 0), a.z);
              bodyM.compose(p, q, sc);
            }
            bathers[kind].setMatrixAt(nb[kind], bodyM);
            bathers[kind].setColorAt(nb[kind], tone);
            nb[kind]++;
            for (const sx of [-1, 1]) {
              // An arm: round and round when it swims; out on the water when it stands deep; swinging when it
              // wades; hanging when it stands; and up, waving, now and then.
              let rx = 0;
              let rz = sx * 0.12;
              if (swims) rx = a.gait * 0.9 + (sx > 0 ? Math.PI : 0);
              else if (a.wave > 0 && sx > 0) {
                rx = Math.PI;
                rz = 0.35 + Math.sin(a.gait * 3.2) * 0.4;
              } else if (a.deep > 0.6) {
                // (Its hands in the water in front of it, paddling.)
                rx = -0.75 + Math.sin(a.gait + sx) * 0.22;
                rz = sx * (0.3 + Math.sin(a.gait * 0.7) * 0.12);
              } else if (a.moving) rx = Math.sin(a.gait) * 0.5 * sx;
              q2.setFromAxisAngle(X, rx);
              part.makeRotationFromQuaternion(q2);
              if (rz) part.premultiply(mirror.makeRotationZ(rz));
              part.setPosition(SHOULDER_B[0] * sx, SHOULDER_B[1], SHOULDER_B[2]);
              arms.setMatrixAt(na, m.multiplyMatrices(bodyM, part));
              arms.setColorAt(na, tone);
              na++;
            }
          } else if (a.k === 'dolphin') {
            // Under the water it is not drawn. Up, it rolls its back over the water, or leaps clear of it.
            const up = a.alt > 0.05;
            if (a.leap && splash && up !== !!a.shownUp && a.arc > 0) splash(a.x, ground + 0.1, a.z, a.s);
            a.shownUp = up;
            if (a.alt < -0.62 || nd >= DOLPHINS) continue;
            p.set(a.x, ground + a.alt * a.s, a.z);
            q.setFromAxisAngle(Y, -a.rot);
            q2.setFromAxisAngle(X, a.pitch);
            q.multiply(q2);
            sc.set(a.s, a.s, a.s);
            dolphins.setMatrixAt(nd++, base.compose(p, q, sc));
          } else if (a.k === 'shark') {
            if (a.depth > 0.92 || nk >= SHARKS) continue;
            // Its body just under the water, the fin and the tail's tip over it; its tail sweeps it from side to side.
            p.set(a.x, ground - (0.36 + a.depth * 1.3) * a.s, a.z);
            q.setFromAxisAngle(Y, -a.rot + Math.sin(a.gait) * 0.09);
            sc.set(a.s, a.s, a.s);
            sharks.setMatrixAt(nk++, base.compose(p, q, sc));
          } else {
            if (ng >= GATORS) continue;
            // An alligator: its body sways as it crawls, sinks as it swims; its tail swings behind.
            // (Walking, it lifts its body off the ground on its legs, as they do; lying, its legs are under it.)
            const sway = a.moving ? Math.sin(a.gait) * 0.07 : 0;
            const up = a.moving && a.sunk < 0.5 ? 0.15 : 0;
            a.lift = (a.lift || 0) + Math.max(-0.02, Math.min(0.02, up - (a.lift || 0)));
            p.set(a.x, ground + 0.02 + (a.lift - a.sunk * 0.2) * a.s, a.z);
            q.setFromAxisAngle(Y, -a.rot + sway);
            sc.set(a.s, a.s, a.s);
            base.compose(p, q, sc);
            body.setMatrixAt(ng, base);
            body.setColorAt(ng, a.croc ? croc : plain);
            const swing = a.moving || a.sunk > 0.5 ? Math.sin(a.gait + 1.2) * 0.42 : a.n % 2 ? 0.34 : -0.34;
            part.makeRotationY(swing);
            part.setPosition(0, 0, TAIL_Z);
            tail.setMatrixAt(ng, m.multiplyMatrices(base, part));
            tail.setColorAt(ng, a.croc ? croc : plain);
            ng++;
          }
        }
      }
      stand.count = ns;
      feed.count = nf;
      legs.count = nl;
      flying.count = nfl;
      wings.count = nw;
      body.count = ng;
      tail.count = ng;
      bathers.forEach((b, i) => {
        b.count = nb[i];
      });
      arms.count = na;
      dolphins.count = nd;
      sharks.count = nk;
      for (const mesh of all) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      return ns + nf + nfl + ng + nb[0] + nb[1] + nb[2] + nd + nk;
    },
    clear() {
      for (const mesh of all) mesh.count = 0;
    },
  };
}

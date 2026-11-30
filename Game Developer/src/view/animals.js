// The animals as they are seen (Robin, 2026-11-30: "Nothing moves", "All the shapes are simple ones of mine"): the
// flamingos and alligators near the camera, drawn each frame from the simulation's own (sim/animals.js), so a
// flamingo's legs step as it walks and an alligator's tail swings as it crawls and sinks as it swims. One
// instanced mesh per part for the whole town (a body standing, a body feeding, a leg, an alligator, its tail); only
// those within `RANGE` of the camera are in them. The shapes are rounded ones of mine, stand-ins until
// Walter, AD has drawn the animals.
import * as THREE from 'three';

const RANGE = 300; // how far off an animal is drawn
const FLAMINGOS = 110;
const GATORS = 44;
const HIP = [0.05, 0.68, 0.03]; // where a flamingo's leg hangs from, a side
const TAIL_Z = 0.8; // where an alligator's tail joins its body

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
  return { flamingoStand, flamingoFeed, flamingoFly, wing, leg, gator, gatorTail };
}

/**
 * The animals' picture in `scene`. `update(animals, eye, heightAt)` each frame: `animals` the simulation's
 * (sim/animals.js), `eye` where the camera is ({ x, z }). `clear()` when the town is left.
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
  const all = [stand, feed, legs, flying, wings, body, tail];

  return {
    range: RANGE,
    update(animals, eye, heightAt) {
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
      for (const mesh of all) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      return ns + nf + nfl + ng;
    },
    clear() {
      for (const mesh of all) mesh.count = 0;
    },
  };
}

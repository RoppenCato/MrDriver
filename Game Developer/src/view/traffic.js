// The traffic and the people on screen (step 13 of the plan): the cars as instanced low-poly cars of the line-up,
// one draw a model, painted by the instance; the people as one instanced figure, shirts by the instance, a bob as
// they walk. Moved every frame from the simulation's lists.
import * as THREE from 'three';
import { lowCarGeometry, lowCarMaterial } from './car/low.js';
import { CAR_BY_ID } from '../data/cars.js';
import { MeshBuilder } from './town/kit.js';
import { glowTexture } from './town/materials.js';

const PAINT = [0xf2f3f0, 0xc9ccd1, 0x5a6470, 0x15171a, 0xc8102e, 0x8a1f1f, 0x1d4ed8, 0x1f2f4a, 0x166534, 0xf2b705, 0x7a5c3e, 0x0f766e].map((c) => new THREE.Color(c));
const SHIRTS = [0xd94f4f, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0xf2f3f0, 0x1f2937, 0xec4899, 0x14b8a6, 0xa16207].map((c) => new THREE.Color(c));
const CAP = 48;

/** One figure: legs, a body, arms, a head, in vertex colours (the shirt white, painted by the instance). */
function personGeometry(scared = false) {
  const mb = new MeshBuilder();
  const C = (c) => new THREE.Color(c);
  const skin = C(0xe0b48f);
  const trousers = C(0x2b3440);
  const shirt = C(0xffffff);
  mb.box(-0.11, 0, 0, 0.16, 0.82, 0.2, trousers);
  mb.box(0.11, 0, 0, 0.16, 0.82, 0.2, trousers);
  mb.box(0, 0.8, 0, 0.46, 0.62, 0.26, shirt);
  mb.box(-0.29, 0.86, 0, 0.11, 0.55, 0.14, shirt);
  mb.box(0.29, 0.86, 0, 0.11, 0.55, 0.14, shirt);
  mb.box(0, 1.44, 0, 0.24, 0.26, 0.24, skin);
  mb.box(0, 1.66, 0, 0.26, 0.08, 0.26, C(0x3a2a20));
  // A face (Robin, 2026-11-20: "Pedestrians with expressions"): eyes and a mouth on the front of the head (the
  // nose toward -z); a smile as he walks, wide eyes and an open mouth when a car makes him jump.
  const ink = C(0x1b1b1b);
  const eye = scared ? 0.075 : 0.045;
  mb.box(-0.06, scared ? 1.565 : 1.58, -0.125, eye, eye, 0.02, scared ? C(0xffffff) : ink);
  mb.box(0.06, scared ? 1.565 : 1.58, -0.125, eye, eye, 0.02, scared ? C(0xffffff) : ink);
  if (scared) {
    mb.box(-0.06, 1.585, -0.132, 0.03, 0.03, 0.02, ink);
    mb.box(0.06, 1.585, -0.132, 0.03, 0.03, 0.02, ink);
    mb.box(0, 1.47, -0.125, 0.08, 0.07, 0.02, C(0x5a1a1a));
  } else {
    mb.box(0, 1.495, -0.125, 0.1, 0.022, 0.02, C(0x7a3b2e));
    mb.box(-0.055, 1.51, -0.125, 0.022, 0.022, 0.02, C(0x7a3b2e));
    mb.box(0.055, 1.51, -0.125, 0.022, 0.022, 0.02, C(0x7a3b2e));
  }
  const g = mb.build();
  // The shirt is what the instance paints: a mask by colour (white).
  const col = g.attributes.color.array;
  const mask = [];
  for (let i = 0; i < col.length; i += 3) mask.push(col[i] > 0.99 && col[i + 1] > 0.99 && col[i + 2] > 0.99 ? 1 : 0);
  g.setAttribute('paintMask', new THREE.Float32BufferAttribute(mask, 1));
  return g;
}

export function createStreetLife(scene, { shadows = false } = {}) {
  const mat = lowCarMaterial();
  const carMeshes = new Map();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  function meshFor(model) {
    let m = carMeshes.get(model);
    if (!m) {
      m = new THREE.InstancedMesh(lowCarGeometry(CAR_BY_ID[model]), mat, CAP);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, PAINT[0]);
      m.castShadow = shadows;
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
      carMeshes.set(model, m);
    }
    return m;
  }

  const crowd = (scared) => {
    const m = new THREE.InstancedMesh(personGeometry(scared), lowCarMaterial(), 80);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, SHIRTS[0]);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    return m;
  };
  const people = crowd(false);
  const startled = crowd(true);
  let t = 0;

  // Headlights and tail lights at night (Robin, 2026-11-20: "Other cars needs to be more visible in the night"): two
  // glowing points at each end of every car, seen from far.
  const lamps = (color, size) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CAP * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTexture(), color, size, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false }));
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const heads = lamps(0xfff3d0, 3.4);
  const tails = lamps(0xff2a1a, 2.2);

  return {
    /** The cars' lamps for the night (0..1): lit from dusk. */
    lights(list, heightOf, night) {
      const onNow = night > 0.08;
      heads.visible = onNow;
      tails.visible = onNow;
      if (!onNow) return;
      const hp = heads.geometry.attributes.position;
      const tp = tails.geometry.attributes.position;
      let i = 0;
      for (const car of list) {
        if (i >= CAP) break;
        const fx = Math.sin(car.heading);
        const fz = -Math.cos(car.heading);
        const y = heightOf(car) + 0.68;
        for (const s of [-1, 1]) {
          const sx = fz * -0.58 * s;
          const sz = fx * 0.58 * s;
          hp.setXYZ(i * 2 + (s > 0 ? 1 : 0), car.x + fx * 2.05 + sx, y, car.z + fz * 2.05 + sz);
          tp.setXYZ(i * 2 + (s > 0 ? 1 : 0), car.x - fx * 2.05 + sx, y + 0.1, car.z - fz * 2.05 + sz);
        }
        i++;
      }
      for (const m of [heads, tails]) {
        m.geometry.setDrawRange(0, i * 2);
        m.geometry.attributes.position.needsUpdate = true;
        m.material.opacity = Math.min(1, night * 1.4);
      }
    },
    /** The cars ({ model, color, x, z, heading }) at the heights `heightOf(car)` gives. */
    cars(list, heightOf) {
      const n = new Map();
      for (const car of list) {
        const m = meshFor(car.model);
        const i = n.get(car.model) || 0;
        if (i >= CAP) continue;
        n.set(car.model, i + 1);
        pos.set(car.x, heightOf(car), car.z);
        q.setFromAxisAngle(up, -car.heading);
        m4.compose(pos, q, one);
        m.setMatrixAt(i, m4);
        m.setColorAt(i, PAINT[car.color % PAINT.length]);
      }
      for (const [model, m] of carMeshes) {
        m.count = n.get(model) || 0;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
    /** The people ({ x, z, heading, shirt, walking }) on the ground `groundAt` gives; they bob as they walk. */
    people(list, groundAt, dt) {
      t += dt;
      const n = [0, 0];
      for (const p of list) {
        // Startled (a hop aside, a horn): the other face.
        const k = (p.hop || 0) > 0.02 ? 1 : 0;
        const mesh = k ? startled : people;
        if (n[k] >= 80) continue;
        const bob = p.walking ? Math.abs(Math.sin(t * 7 + p.phase)) * 0.06 : 0;
        pos.set(p.x, groundAt(p.x, p.z) + 0.17 + bob + (p.hop || 0), p.z);
        q.setFromAxisAngle(up, -p.heading);
        m4.compose(pos, q, one);
        mesh.setMatrixAt(n[k], m4);
        mesh.setColorAt(n[k], SHIRTS[p.shirt % SHIRTS.length]);
        n[k]++;
      }
      [people, startled].forEach((m, k) => {
        m.count = n[k];
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
    },
    clear() {
      for (const m of carMeshes.values()) m.count = 0;
      people.count = 0;
      startled.count = 0;
      heads.visible = false;
      tails.visible = false;
    },
  };
}

// The traffic and the people on screen (step 13 of the plan): the cars as instanced low-poly cars of the line-up,
// one draw a model, painted by the instance; the people as the toy figures of view/figures.js (Robin, 2026-11-21:
// "update the human models"), each with its own look from its number. Moved every frame from the simulation's lists.
import { KERB } from './town/roads.js';
import * as THREE from 'three';
import { lowCarGeometry, lowCarMaterial } from './car/low.js';
import { CAR_BY_ID } from '../data/cars.js';
import { createFigures } from './figures.js';
import { lookOf } from '../data/looks.js';
import { glowTexture } from './town/materials.js';

const PAINT = [0xf2f3f0, 0xc9ccd1, 0x5a6470, 0x15171a, 0xc8102e, 0x8a1f1f, 0x1d4ed8, 0x1f2f4a, 0x166534, 0xf2b705, 0x7a5c3e, 0x0f766e].map((c) => new THREE.Color(c));
const CAP = 48;

export function createStreetLife(scene, { shadows = false, outline = true } = {}) {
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

  const figures = createFigures(scene, { shadows, outline });
  const looks = new Map();
  let warm = false; // a warm town: some of its people are Little Havana's (data/looks.js)
  const drawn = [];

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
    /**
     * The people ({ id, x, z, heading, v, walking, hop }) on the ground `groundAt` gives: they walk with their legs
     * and arms; startled (a hop aside, a horn) the hands go up and the face is the frightened one. `eye` is where
     * the camera is, for the dark line round the near ones.
     */
    people(list, groundAt, dt, eye = null) {
      drawn.length = 0;
      for (const p of list) {
        let look = looks.get(p.id);
        if (!look) looks.set(p.id, (look = lookOf(p.id * 13 + 5, { warm })));
        const scared = p.panic || (p.hop || 0) > 0.02;
        // (Thrown, he turns head over heels; down, he lies on his back; back to his pavement he runs.)
        drawn.push({ id: p.id, x: p.x, z: p.z, heading: p.heading, speed: p.walking === false ? 0 : p.back ? 3.4 : p.v || 1.3, look, lift: p.mode === 'fly' || p.lie ? 0.02 : 0.17 + (p.crossing || p.mode ? 0 : KERB * Math.max(0, Math.min(1, ((p.ends ?? 99) - 9) / 8))), hop: p.hop || 0, panic: scared, phase: p.phase, tumble: p.tumble || 0, lie: p.lie || 0 });
      }
      figures.draw(drawn, dt, groundAt, eye);
    },
    figures,
    /** The look a walker was given (null before he was first drawn). */
    look: (id) => looks.get(id) || null,
    /** A warm town or not: who walks its streets. */
    setWarm(on) {
      if (warm !== !!on) looks.clear();
      warm = !!on;
    },
    clear() {
      for (const m of carMeshes.values()) m.count = 0;
      figures.clear();
      heads.visible = false;
      tails.visible = false;
    },
  };
}

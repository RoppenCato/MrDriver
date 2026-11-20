// The traffic and the people on screen (step 13 of the plan): the cars as instanced low-poly cars of the line-up,
// one draw a model, painted by the instance; the people as one instanced figure, shirts by the instance, a bob as
// they walk. Moved every frame from the simulation's lists.
import * as THREE from 'three';
import { lowCarGeometry, lowCarMaterial } from './car/low.js';
import { CAR_BY_ID } from '../data/cars.js';
import { MeshBuilder } from './town/kit.js';

const PAINT = [0xf2f3f0, 0xc9ccd1, 0x5a6470, 0x15171a, 0xc8102e, 0x8a1f1f, 0x1d4ed8, 0x1f2f4a, 0x166534, 0xf2b705, 0x7a5c3e, 0x0f766e].map((c) => new THREE.Color(c));
/** The traffic's paints as hex colours, by a car's `color` (for a car the player takes out of the traffic). */
export const PAINT_HEX = PAINT.map((c) => c.getHex());
const SHIRTS = [0xd94f4f, 0x3b82f6, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0xf2f3f0, 0x1f2937, 0xec4899, 0x14b8a6, 0xa16207].map((c) => new THREE.Color(c));
const CAP = 48;

/** One figure: legs, a body, arms, a head, in vertex colours (the shirt white, painted by the instance). */
function personGeometry() {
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

  // The police cars' blue lights ("På gatan"): two small lamps on the roof of each, blinking in turn.
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.17, 0.3), new THREE.MeshBasicMaterial({ toneMapped: false }), 16);
  lamps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lamps.setColorAt(0, new THREE.Color(0x2f6bff));
  lamps.frustumCulled = false;
  lamps.count = 0;
  scene.add(lamps);
  const LAMP_ON = new THREE.Color(0x3d7bff);
  const LAMP_OFF = new THREE.Color(0x0a1a44);
  const tint = new THREE.Color();
  let blink = 0;

  const people = new THREE.InstancedMesh(personGeometry(), lowCarMaterial(), 80);
  people.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  people.setColorAt(0, SHIRTS[0]);
  people.frustumCulled = false;
  people.count = 0;
  scene.add(people);
  let t = 0;

  return {
    /**
     * The cars ({ model, color, x, z, heading }) at the heights `heightOf(car)` gives. A car with `paint` (a hex
     * colour) wears that and not its `color` of the palette; one with `police` gets the blue lights on its roof.
     */
    cars(list, heightOf, dt = 0) {
      const n = new Map();
      blink += dt;
      let lampN = 0;
      for (const car of list) {
        const m = meshFor(car.model);
        const i = n.get(car.model) || 0;
        if (i >= CAP) continue;
        n.set(car.model, i + 1);
        pos.set(car.x, heightOf(car), car.z);
        q.setFromAxisAngle(up, -car.heading);
        m4.compose(pos, q, one);
        m.setMatrixAt(i, m4);
        m.setColorAt(i, car.paint !== undefined ? tint.setHex(car.paint) : PAINT[car.color % PAINT.length]);
        if (car.police && lampN < 15) {
          const y = pos.y + CAR_BY_ID[car.model].shape.H + 0.08;
          const rx = Math.cos(car.heading);
          const rz = Math.sin(car.heading);
          for (const side of [-1, 1]) {
            pos.set(car.x + rx * 0.3 * side, y, car.z + rz * 0.3 * side);
            m4.compose(pos, q, one);
            lamps.setMatrixAt(lampN, m4);
            // Left and right in turn, four times a second.
            lamps.setColorAt(lampN, (Math.floor(blink * 4) + (side > 0 ? 1 : 0)) % 2 ? LAMP_ON : LAMP_OFF);
            lampN++;
          }
        }
      }
      lamps.count = lampN;
      lamps.instanceMatrix.needsUpdate = true;
      if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
      for (const [model, m] of carMeshes) {
        m.count = n.get(model) || 0;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
    /** The people ({ x, z, heading, shirt, walking }) on the ground `groundAt` gives; they bob as they walk. */
    people(list, groundAt, dt) {
      t += dt;
      let i = 0;
      for (const p of list) {
        if (i >= 80) break;
        const bob = p.walking ? Math.abs(Math.sin(t * 7 + p.phase)) * 0.06 : 0;
        pos.set(p.x, groundAt(p.x, p.z) + 0.17 + bob + (p.hop || 0), p.z);
        q.setFromAxisAngle(up, -p.heading);
        m4.compose(pos, q, one);
        people.setMatrixAt(i, m4);
        people.setColorAt(i, SHIRTS[p.shirt % SHIRTS.length]);
        i++;
      }
      people.count = i;
      people.instanceMatrix.needsUpdate = true;
      if (people.instanceColor) people.instanceColor.needsUpdate = true;
    },
    clear() {
      for (const m of carMeshes.values()) m.count = 0;
      people.count = 0;
      lamps.count = 0;
    },
  };
}

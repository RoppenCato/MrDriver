// The traffic and the people on screen (step 13 of the plan): the cars as instanced low-poly cars of the line-up,
// one draw a model, painted by the instance. Moved every frame from the simulation's lists. (The people were one
// instanced box figure here until "På gatan"; everybody on foot is drawn by view/figures.js now.)
import * as THREE from 'three';
import { lowCarGeometry, lowCarMaterial } from './car/low.js';
import { CAR_BY_ID } from '../data/cars.js';

const PAINT = [0xf2f3f0, 0xc9ccd1, 0x5a6470, 0x15171a, 0xc8102e, 0x8a1f1f, 0x1d4ed8, 0x1f2f4a, 0x166534, 0xf2b705, 0x7a5c3e, 0x0f766e].map((c) => new THREE.Color(c));
/** The traffic's paints as hex colours, by a car's `color` (for a car the player takes out of the traffic). */
export const PAINT_HEX = PAINT.map((c) => c.getHex());
const CAP = 48;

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
    clear() {
      for (const m of carMeshes.values()) m.count = 0;
      lamps.count = 0;
    },
  };
}

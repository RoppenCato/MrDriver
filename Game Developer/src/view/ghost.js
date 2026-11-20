// The ghost (step 8 of the plan): the player's best run of a street race, as a pale see-through car that drives it
// again beside them. One car, its shape from the low-poly line-up (`car/low.js`), lit by nothing: a glow.
import * as THREE from 'three';
import { lowCarGeometry } from './car/low.js';
import { CAR_BY_ID } from '../data/cars.js';

export function createGhost(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
  let mesh = null;
  return {
    /** Shows the ghost in the shape of a car of the line-up. */
    show(model) {
      if (mesh) scene.remove(mesh);
      // (A bicycle's best run is shown as a small car: the low-poly line-up has only cars.)
      mesh = new THREE.Mesh(lowCarGeometry(model.ride ? CAR_BY_ID.up : model), mat);
      mesh.renderOrder = 4;
      scene.add(mesh);
    },
    hide() {
      if (mesh) scene.remove(mesh);
      mesh = null;
    },
    /** Puts it at (x, y, z) facing `heading` (the simulation's: the nose along (sin h, -cos h)). */
    place(x, y, z, heading) {
      if (!mesh) return;
      mesh.position.set(x, y, z);
      mesh.rotation.set(0, -heading, 0);
    },
  };
}

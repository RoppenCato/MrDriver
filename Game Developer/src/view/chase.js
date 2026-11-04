// The chase camera: behind and above the car, looking a little ahead of it, eased so a turn swings the view
// rather than snapping it. A phone held upright sits higher and further back to see more of the street.
import * as THREE from 'three';

export function createChase(camera) {
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const want = new THREE.Vector3();
  let ready = false;

  function update(car, dt, portrait) {
    const fx = Math.sin(car.heading);
    const fz = -Math.cos(car.heading);
    const sp = Math.min(1, Math.abs(car.speed) / 27);
    const dist = (portrait ? 11 : 9) + sp * 3;
    const height = (portrait ? 6.5 : 4.5) + sp * 1.5;
    want.set(car.x - fx * dist, height, car.z - fz * dist);
    pos.lerp(want, ready ? 1 - Math.exp(-dt * 4.5) : 1);
    want.set(car.x + fx * 6, 1.2, car.z + fz * 6);
    look.lerp(want, ready ? 1 - Math.exp(-dt * 7) : 1);
    camera.position.copy(pos);
    camera.lookAt(look);
    ready = true;
  }

  return {
    update,
    reset(car, portrait) {
      ready = false;
      update(car, 1, portrait);
    },
  };
}

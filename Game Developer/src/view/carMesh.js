// The car as boxes: a body, a cabin, four wheels that spin and steer, lights. A stand-in until the Art Director's
// car lands (docs/art-demands.md, wave 1). The group's forward is -z; heading turns it with rotation.y = -heading.
import * as THREE from 'three';

export function createCarMesh() {
  const group = new THREE.Group();
  const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  const body = new THREE.Mesh(box(1.9, 0.55, 4.2), mat(0xe2493b));
  body.position.y = 0.6;
  const cabin = new THREE.Mesh(box(1.6, 0.5, 2.0), mat(0x27333f));
  cabin.position.set(0, 1.1, 0.25);
  const bumperF = new THREE.Mesh(box(1.9, 0.25, 0.3), mat(0x2b2b2b));
  bumperF.position.set(0, 0.4, -2.1);
  const bumperB = bumperF.clone();
  bumperB.position.z = 2.1;
  group.add(body, cabin, bumperF, bumperB);

  const lamp = mat(0xfff2b0, { emissive: 0xfff2b0, emissiveIntensity: 0.6 });
  const tail = mat(0xff3b2e, { emissive: 0xff3b2e, emissiveIntensity: 0.5 });
  for (const sx of [-0.65, 0.65]) {
    const h = new THREE.Mesh(box(0.35, 0.18, 0.12), lamp);
    h.position.set(sx, 0.7, -2.12);
    const t = new THREE.Mesh(box(0.35, 0.18, 0.12), tail);
    t.position.set(sx, 0.7, 2.12);
    group.add(h, t);
  }

  const wheelG = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 10);
  wheelG.rotateZ(Math.PI / 2);
  const wheelM = mat(0x1e1e22);
  const pivots = [];
  const wheels = [];
  for (const [sx, sz] of [
    [-0.85, -1.3],
    [0.85, -1.3],
    [-0.85, 1.3],
    [0.85, 1.3],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.36, sz);
    const wheel = new THREE.Mesh(wheelG, wheelM);
    wheel.castShadow = true;
    pivot.add(wheel);
    group.add(pivot);
    pivots.push(pivot);
    wheels.push(wheel);
  }
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });

  let spin = 0;
  return {
    group,
    update(car, dt) {
      group.position.set(car.x, 0, car.z);
      group.rotation.y = -car.heading;
      // The front wheels point the way the car steers; every wheel rolls with the speed.
      pivots[0].rotation.y = -car.steer * 0.45;
      pivots[1].rotation.y = -car.steer * 0.45;
      spin -= (car.speed * dt) / 0.36;
      for (const w of wheels) w.rotation.x = spin;
      // A hit tilts the body for a moment.
      body.rotation.z = car.crash * 0.08 * Math.sin(spin * 7);
    },
  };
}

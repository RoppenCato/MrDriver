// The car: a small white hatchback in the shape and size of a 2012 Volkswagen Up (Robin, 2026-11-04: "Can you make
// the car into a white volkswagen up 2012?"), built from a side profile pulled across the width, a dark glass
// cabin, a roof, wheels with hubcaps, lights, mirrors. A stand-in in code until the Art Director's model lands
// (docs/art-demands.md, wave 1: this is Robin's reference for it). The group's forward is -z; heading turns it with
// rotation.y = -heading; the body tilts with the ground under it. Sizes in metres: 3.54 long, 1.64 wide, 1.49 high.
import * as THREE from 'three';

const LENGTH = 3.54;
const WIDTH = 1.64;

/** A side profile (x along the car from the rear, y up) pulled across the width and turned so the front is -z. */
function profile(points, width, material) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geom = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geom.rotateY(Math.PI / 2); // the profile's length (x) becomes -z, the extrusion (z) becomes x
  geom.translate(-width / 2, 0, LENGTH / 2);
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  return mesh;
}

export function createCarMesh() {
  const group = new THREE.Group();
  const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const white = mat(0xf2f3f0);
  const glass = mat(0x1a242e);
  const black = mat(0x1c1c1e);

  // The body up to the belt line: a short, high nose, an upright tail.
  const body = profile(
    [
      [0.06, 0.3],
      [0.0, 0.62],
      [0.05, 1.0],
      [2.5, 1.0],
      [3.2, 0.92],
      [3.46, 0.78],
      [3.54, 0.56],
      [3.46, 0.3],
    ],
    WIDTH,
    white,
  );
  // The cabin: the Up's big upright glasshouse, with a wrap-round rear window and a steep windscreen.
  const cabin = profile(
    [
      [0.1, 0.99],
      [0.28, 1.4],
      [0.6, 1.47],
      [1.95, 1.47],
      [2.2, 1.42],
      [2.62, 0.99],
    ],
    WIDTH - 0.08,
    glass,
  );
  const roof = new THREE.Mesh(box(WIDTH - 0.2, 0.05, 1.3), white);
  roof.position.set(0, 1.485, LENGTH / 2 - 1.27);
  group.add(body, cabin, roof);

  // The lights, the grille, the mirrors.
  const lamp = mat(0xfff4c8, { emissive: 0xfff4c8, emissiveIntensity: 0.55 });
  const tail = mat(0xe0352b, { emissive: 0xe0352b, emissiveIntensity: 0.45 });
  for (const sx of [-0.55, 0.55]) {
    const h = new THREE.Mesh(box(0.38, 0.2, 0.1), lamp);
    h.position.set(sx, 0.74, -LENGTH / 2 + 0.03);
    const t = new THREE.Mesh(box(0.26, 0.3, 0.08), tail);
    t.position.set(sx * 1.2, 0.92, LENGTH / 2 - 0.02);
    const m = new THREE.Mesh(box(0.08, 0.1, 0.16), black);
    m.position.set(sx * 1.6, 1.08, LENGTH / 2 - 2.55);
    group.add(h, t, m);
  }
  const grille = new THREE.Mesh(box(1.15, 0.22, 0.08), black);
  grille.position.set(0, 0.42, -LENGTH / 2 + 0.02);
  const sill = new THREE.Mesh(box(WIDTH - 0.1, 0.08, LENGTH - 0.4), black);
  sill.position.set(0, 0.28, 0);
  group.add(grille, sill);

  // The wheels, with a lighter hubcap, at the Up's wheelbase; the front pair steers.
  const tyreG = new THREE.CylinderGeometry(0.3, 0.3, 0.18, 12);
  tyreG.rotateZ(Math.PI / 2);
  const capG = new THREE.CylinderGeometry(0.19, 0.19, 0.2, 8);
  capG.rotateZ(Math.PI / 2);
  const tyreM = mat(0x1e1e22);
  const capM = mat(0xc9cbcf);
  const pivots = [];
  const wheels = [];
  for (const [sx, sz] of [
    [-0.72, -1.21],
    [0.72, -1.21],
    [-0.72, 1.21],
    [0.72, 1.21],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.3, sz);
    const wheel = new THREE.Group();
    wheel.add(new THREE.Mesh(tyreG, tyreM), new THREE.Mesh(capG, capM));
    pivot.add(wheel);
    group.add(pivot);
    pivots.push(pivot);
    wheels.push(wheel);
  }
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });

  // Headlights at night: one spot light ahead of the car (no shadow, cheap), and the lamps glowing brighter.
  const beam = new THREE.SpotLight(0xfff1cf, 0, 55, 0.55, 0.6, 1.2);
  beam.position.set(0, 0.8, -LENGTH / 2);
  beam.target.position.set(0, 0, -LENGTH / 2 - 14);
  group.add(beam, beam.target);

  let spin = 0;
  return {
    group,
    /** Moves the car to its place; `heightAt(x, z)` gives the ground so it sits and tilts on hills. */
    /** The night's light: the beams on and the lamps brighter. */
    setNight(night) {
      beam.intensity = night * 60;
      lamp.emissiveIntensity = 0.55 + night * 2.5;
      tail.emissiveIntensity = 0.45 + night * 1.5;
    },
    update(car, dt, heightAt = () => 0) {
      const fx = Math.sin(car.heading);
      const fz = -Math.cos(car.heading);
      const rx = Math.cos(car.heading);
      const rz = Math.sin(car.heading);
      const y = heightAt(car.x, car.z);
      const ahead = heightAt(car.x + fx * 1.4, car.z + fz * 1.4);
      const behind = heightAt(car.x - fx * 1.4, car.z - fz * 1.4);
      const right = heightAt(car.x + rx * 0.8, car.z + rz * 0.8);
      const left = heightAt(car.x - rx * 0.8, car.z - rz * 0.8);
      group.position.set(car.x, y, car.z);
      const pitch = Math.atan2(ahead - behind, 2.8);
      const roll = Math.atan2(right - left, 1.6);
      group.rotation.set(pitch, -car.heading, roll, 'YXZ');
      // The front wheels point the way the car steers; every wheel rolls with the speed.
      pivots[0].rotation.y = -car.steer * 0.45;
      pivots[1].rotation.y = -car.steer * 0.45;
      spin -= (car.speed * dt) / 0.3;
      for (const w of wheels) w.rotation.x = spin;
      // A hit shivers the body for a moment.
      body.rotation.z = car.crash * 0.08 * Math.sin(spin * 7);
    },
  };
}

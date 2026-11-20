// The small vehicles (Robin, 2026-11-20: "bikes, skateboards, scooters, electric kickbikes ... three models each"):
// a bicycle, a skateboard, a kick-scooter and a moped, each with its rider, built from boxes and wheels. The same
// handle as a car's model (view/car/build.js), so the road and the showroom treat them alike: the group, `roll` for
// the wheels, the bars and the lean into a turn, `fall` when the rider comes off. The looks are mine; Walter, AD may
// redraw them.
import * as THREE from 'three';

const SKIN = 0xe0b48f;

function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function wheel(r, w, mats, x, y, z, parent) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), mats.tyre);
  tyre.castShadow = true;
  const hub = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, r * 1.5, r * 0.22), mats.metal);
  const hub2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, r * 0.22, r * 1.5), mats.metal);
  pivot.add(tyre, hub, hub2);
  parent.add(pivot);
  return pivot;
}

/** The rider: `pose` 'sit' (a saddle), 'stand' (a scooter) or 'side' (a board); the seat or deck's height `y`. */
function rider(pose, y, z, mats, parent) {
  const g = new THREE.Group();
  g.position.set(0, y, z);
  const legs = pose === 'sit' ? 0.5 : 0.82;
  if (pose === 'sit') {
    // Legs down to the pedals, the body leaning to the bars.
    box(0.15, 0.55, 0.2, mats.trousers, -0.13, -0.22, -0.12, g).rotation.x = 0.5;
    box(0.15, 0.55, 0.2, mats.trousers, 0.13, -0.22, -0.12, g).rotation.x = 0.5;
  } else {
    box(0.15, legs, 0.2, mats.trousers, -0.11, legs / 2, pose === 'side' ? -0.18 : 0, g);
    box(0.15, legs, 0.2, mats.trousers, 0.11, legs / 2, pose === 'side' ? 0.18 : 0, g);
  }
  const top = pose === 'sit' ? 0.05 : legs;
  const body = box(0.44, 0.6, 0.26, mats.shirt, 0, top + 0.3, pose === 'sit' ? -0.1 : 0, g);
  if (pose === 'sit') body.rotation.x = -0.35;
  const hz = pose === 'sit' ? -0.24 : 0;
  box(0.24, 0.26, 0.24, mats.skin, 0, top + 0.72, hz, g);
  box(0.3, 0.16, 0.3, mats.helmet, 0, top + 0.86, hz, g);
  // Arms to the bars (or out, on a board).
  for (const s of [-1, 1]) {
    const arm = box(0.1, 0.5, 0.12, mats.shirt, s * 0.28, top + 0.36, pose === 'side' ? 0 : -0.26, g);
    arm.rotation.x = pose === 'side' ? 0 : -1.0;
    if (pose === 'side') arm.rotation.z = s * 0.9;
  }
  if (pose === 'side') g.rotation.y = Math.PI / 2 - 0.25;
  parent.add(g);
  return g;
}

/** A small vehicle's model: `model` its catalog entry (data/cars.js, with `ride`), `look` its paint. */
export function createRideModel(model, look = {}) {
  const sh = model.shape;
  const group = new THREE.Group();
  const body = new THREE.Group(); // leans into a turn; the first child, as a car's body is
  group.add(body);
  group.name = model.id;
  const paint = new THREE.Color(look.paint ?? model.paint);
  const mats = {
    paint: new THREE.MeshLambertMaterial({ color: paint.clone() }),
    metal: new THREE.MeshLambertMaterial({ color: 0xb9bec5 }),
    tyre: new THREE.MeshLambertMaterial({ color: 0x1c1d20 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x24272c }),
    wood: new THREE.MeshLambertMaterial({ color: 0xb98a4e }),
    skin: new THREE.MeshLambertMaterial({ color: SKIN }),
    shirt: new THREE.MeshLambertMaterial({ color: 0x2f6fde }),
    trousers: new THREE.MeshLambertMaterial({ color: 0x2b3440 }),
    helmet: new THREE.MeshLambertMaterial({ color: 0xf2f3f0 }),
    lightF: new THREE.MeshLambertMaterial({ color: 0xfff8ea, emissive: 0xfff2c4, emissiveIntensity: 0.3 }),
    lightR: new THREE.MeshLambertMaterial({ color: 0xa8231b, emissive: 0xff2a18, emissiveIntensity: 0.3 }),
  };
  const wheels = [];
  let fork = null; // what turns with the bars
  const half = sh.wb / 2;
  const r = sh.wr;
  const kind = model.ride;
  if (kind === 'bike') {
    fork = new THREE.Group();
    fork.position.set(0, 0, -half);
    body.add(fork);
    wheels.push(wheel(r, 0.05, mats, 0, r, 0, fork), wheel(r, 0.05, mats, 0, r, half, body));
    box(0.05, 0.75, 0.05, mats.metal, 0, r + 0.36, 0.04, fork).rotation.x = -0.25;
    box(0.5, 0.04, 0.04, mats.dark, 0, r + 0.74, 0.12, fork);
    // The frame: top tube, down tube, seat tube, the stays.
    box(0.05, 0.05, sh.wb * 0.62, mats.paint, 0, r + 0.52, -0.02, body);
    box(0.05, 0.05, sh.wb * 0.66, mats.paint, 0, r + 0.26, -0.1, body).rotation.x = -0.75;
    box(0.05, 0.62, 0.05, mats.paint, 0, r + 0.3, half * 0.42, body).rotation.x = 0.28;
    box(0.04, 0.04, half * 0.62, mats.paint, 0, r + 0.02, half * 0.7, body);
    box(0.2, 0.06, 0.26, mats.dark, 0, r + 0.64, half * 0.5, body);
    rider('sit', r + 0.68, half * 0.5, mats, body);
  } else if (kind === 'moped') {
    fork = new THREE.Group();
    fork.position.set(0, 0, -half);
    body.add(fork);
    wheels.push(wheel(r, 0.12, mats, 0, r, 0, fork), wheel(r, 0.12, mats, 0, r, half, body));
    box(0.07, 0.7, 0.07, mats.metal, 0, r + 0.32, 0.05, fork).rotation.x = -0.3;
    box(0.56, 0.05, 0.05, mats.dark, 0, r + 0.72, 0.16, fork);
    box(0.16, 0.14, 0.06, mats.lightF, 0, r + 0.52, -0.03, fork);
    // A leg shield, the floor, the body under the seat, the seat, the tail lamp.
    box(0.4, 0.62, 0.07, mats.paint, 0, r + 0.3, -half * 0.62, body);
    box(0.34, 0.07, sh.wb * 0.5, mats.paint, 0, r - 0.02, -0.08, body);
    box(0.38, 0.42, sh.wb * 0.52, mats.paint, 0, r + 0.2, half * 0.55, body);
    box(0.34, 0.1, sh.wb * 0.5, mats.dark, 0, r + 0.46, half * 0.5, body);
    box(0.14, 0.08, 0.05, mats.lightR, 0, r + 0.3, half + 0.2, body);
    rider('sit', r + 0.5, half * 0.4, mats, body);
  } else if (kind === 'kick') {
    fork = new THREE.Group();
    fork.position.set(0, 0, -half);
    body.add(fork);
    wheels.push(wheel(r, 0.05, mats, 0, r, 0, fork), wheel(r, 0.05, mats, 0, r, half, body));
    box(0.05, 1.0, 0.05, mats.metal, 0, r + 0.5, 0.03, fork);
    box(0.46, 0.04, 0.04, mats.dark, 0, r + 1.0, 0.03, fork);
    box(0.16, 0.05, sh.wb * 0.9, mats.paint, 0, r + 0.02, 0.05, body);
    rider('stand', r + 0.05, 0.12, mats, body);
  } else {
    // A skateboard: the deck, two trucks, four small wheels.
    box(0.22, 0.03, sh.L, kind === 'board' && model.id !== 'elboard' ? mats.wood : mats.dark, 0, r * 2 + 0.03, 0, body);
    box(0.2, 0.012, sh.L * 0.5, mats.paint, 0, r * 2 + 0.05, 0, body);
    for (const z of [-half, half]) {
      box(0.2, 0.03, 0.05, mats.metal, 0, r * 1.4, z, body);
      for (const s of [-1, 1]) wheels.push(wheel(r, 0.04, mats, s * 0.11, r, z, body));
    }
    rider('side', r * 2 + 0.05, 0, mats, body);
  }

  let spin = 0;
  let fallen = 0;
  const api = {
    group,
    model,
    look,
    materials: mats,
    setNight(night) {
      mats.lightF.emissiveIntensity = 0.3 + night * 3;
      mats.lightR.emissiveIntensity = 0.3 + night * 1.8;
    },
    /** A small vehicle shows no dirt and no scuffs (there is nothing to wash on a skateboard). */
    setDirt() {},
    setCondition() {},
    /** The wheels turn, the bars with the steering, and the whole of it leans into the turn. */
    roll(speed, steer, dt) {
      spin -= (speed * dt) / Math.max(0.05, r);
      for (const w of wheels) w.rotation.x = spin;
      if (fork) fork.rotation.y = -steer * 0.5;
      const lean = -steer * Math.min(1, Math.abs(speed) / 6) * 0.3;
      fallen += ((api.down ? 1 : 0) - fallen) * Math.min(1, dt * 9);
      api.lean = lean * (1 - fallen) + 1.35 * fallen;
    },
    /** The rider comes off (a hard hit) or is up again. */
    fall(on) {
      api.down = !!on;
    },
    down: false,
    lean: 0,
    dispose() {
      group.traverse((o) => {
        if (o.isMesh && o.geometry) o.geometry.dispose();
      });
      for (const m of Object.values(mats)) m.dispose();
    },
  };
  return api;
}

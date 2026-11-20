// The player on foot ("På gatan"): a figure of the same build as the people of the town, with limbs that swing as he
// walks and runs. A stand-in in the game's own boxes until Walter, AD draws him (docs/requests). Moved every frame
// from the simulation's walker (sim/walker.js); hidden while he sits in a car.
import * as THREE from 'three';

export function createWalkerView(scene, { shadows = true } = {}) {
  const group = new THREE.Group();
  group.visible = false;
  const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
  const jacket = mat(0xf2b705);
  const jeans = mat(0x27405e);
  const skin = mat(0xe0b48f);
  const dark = mat(0x1c1f24);
  const cap = mat(0xc8102e);
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadows;
    return mesh;
  };
  // A limb hangs from a pivot (the hip, the shoulder), so it swings from there.
  const limb = (x, y, parts) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    for (const p of parts) g.add(p);
    group.add(g);
    return g;
  };
  const legs = [-1, 1].map((s) => limb(s * 0.115, 0.86, [box(0.17, 0.74, 0.21, jeans, 0, -0.37, 0), box(0.18, 0.12, 0.3, dark, 0, -0.8, -0.04)]));
  const arms = [-1, 1].map((s) => limb(s * 0.31, 1.4, [box(0.12, 0.5, 0.15, jacket, 0, -0.25, 0), box(0.11, 0.1, 0.13, skin, 0, -0.55, 0)]));
  const body = new THREE.Group();
  body.add(box(0.48, 0.6, 0.27, jacket, 0, 1.13, 0));
  body.add(box(0.25, 0.27, 0.25, skin, 0, 1.58, 0));
  body.add(box(0.27, 0.1, 0.28, cap, 0, 1.76, 0));
  body.add(box(0.25, 0.04, 0.16, cap, 0, 1.72, -0.2)); // the cap's peak, to the front
  group.add(body);
  scene.add(group);
  let phase = 0;
  let swing = 0;

  return {
    group,
    /** Shows him at the walker's place, on the ground `heightAt(x, z)` gives; his limbs swing with his pace. */
    update(w, dt, heightAt) {
      group.visible = true;
      const run = w.speed > 3.4;
      // A stride every 1.5 m walking, every 2.3 m running.
      phase += ((w.speed * dt) / (run ? 2.3 : 1.5)) * Math.PI * 2;
      const want = w.speed > 0.1 ? (run ? 0.95 : 0.55) : 0;
      swing += (want - swing) * Math.min(1, dt * 14);
      const a = Math.sin(phase) * swing;
      legs[0].rotation.x = a;
      legs[1].rotation.x = -a;
      arms[0].rotation.x = -a * 0.9;
      arms[1].rotation.x = a * 0.9;
      body.rotation.x = run ? -0.12 : 0;
      const bob = Math.abs(Math.sin(phase)) * swing * (run ? 0.07 : 0.035);
      group.position.set(w.x, heightAt(w.x, w.z) + (w.onRoad ? 0.02 : 0.14) + bob, w.z);
      group.rotation.y = -w.heading;
    },
    hide() {
      group.visible = false;
    },
  };
}

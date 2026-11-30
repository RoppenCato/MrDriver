// The boat stations on screen (sim/marinas.js says where): a wooden jetty out over the water with a head at its
// end, a small hut on the shore with a striped roof, a rack of kayaks beside it, a pennant on a tall pole so the
// place is seen from far off, and a couple of small boats lying at the jetty. One group for the whole town (a
// town has a dozen or so). The look is mine (Arthur, GD); Walter, AD may redraw it.
import * as THREE from 'three';
import { hullGeometry } from './car/extra.js';

export function createMarinasView(scene) {
  let group = null;
  const mats = {
    wood: new THREE.MeshLambertMaterial({ color: 0xb98c58 }),
    post: new THREE.MeshLambertMaterial({ color: 0x6b5236 }),
    white: new THREE.MeshLambertMaterial({ color: 0xf6f6f2, side: THREE.DoubleSide }),
    aqua: new THREE.MeshLambertMaterial({ color: 0x19b5c8 }),
    pink: new THREE.MeshLambertMaterial({ color: 0xff6fa5 }),
    yellow: new THREE.MeshLambertMaterial({ color: 0xffc21f }),
    orange: new THREE.MeshLambertMaterial({ color: 0xff7a1f, side: THREE.DoubleSide }),
    dark: new THREE.MeshLambertMaterial({ color: 0x2b2f36 }),
  };
  const hullGeo = hullGeometry({ L: 4.4, W: 1.7, H: 0.5, bow: 0.45, sheer: 0.3, draft: 0.15 });
  const kayakGeo = hullGeometry({ L: 3.6, W: 0.6, H: 0.2, bow: 0.42, sheer: 0.3, stern: 0.12, draft: 0.05, deck: 0 });

  function clear() {
    if (!group) return;
    scene.remove(group);
    group.traverse((o) => {
      if (o.isMesh && o.geometry !== hullGeo && o.geometry !== kayakGeo) o.geometry.dispose();
    });
    group = null;
  }

  return {
    /** Builds the stations of a town: `marinas` from the sim, `world` for the ground's and the water's heights. */
    build(marinas, world) {
      clear();
      group = new THREE.Group();
      group.name = 'marinas';
      for (const m of marinas || []) {
        const g = new THREE.Group();
        const { x, z, nx, nz } = m.shore;
        // The station's own frame: its z axis runs out over the water (so -z is the land), x along the shore.
        g.position.set(x, 0, z);
        g.rotation.y = Math.atan2(-nx, -nz);
        const water = world.waterAt(m.launch.x, m.launch.z) ?? world.groundAt(x, z);
        const land = world.groundAt(m.x, m.z);
        const add = (geo, mat, px, py, pz) => {
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(px, py, pz);
          mesh.castShadow = true;
          g.add(mesh);
          return mesh;
        };
        const box = (w, h, d, mat, px, py, pz) => add(new THREE.BoxGeometry(w, h, d), mat, px, py, pz);
        // The jetty: planks from the shore out, posts under it, a wider head at the end.
        const J = 16;
        const top = water + 0.55;
        box(2.4, 0.14, J + 2, mats.wood, 0, top, J / 2 - 1);
        box(7, 0.14, 2.6, mats.wood, 0, top, J + 0.3);
        for (let d = 2; d <= J; d += 3.5) for (const s of [-1, 1]) box(0.22, 1.5, 0.22, mats.post, s * 1.1, top - 0.6, d);
        for (const s of [-1, 1]) box(0.22, 1.9, 0.22, mats.post, s * 3.3, top - 0.3, J + 1.4);
        // Two small boats lying at the jetty, and a ring on its head.
        const b1 = add(hullGeo, [mats.white, mats.aqua], -2.4, water, 8);
        b1.rotation.y = 0.08;
        const b2 = add(hullGeo, [mats.white, mats.pink], 2.5, water, 11.5);
        b2.rotation.y = Math.PI - 0.06;
        const ring = add(new THREE.TorusGeometry(0.34, 0.1, 6, 14), mats.orange, 3.3, top + 0.95, J + 1.4);
        ring.rotation.y = Math.PI / 2;
        // The hut on the shore: aqua walls, a white and pink striped roof, a hatch.
        const hy = land;
        box(3.4, 2.5, 3.0, mats.aqua, -4.4, hy + 1.25, -5.5);
        box(1.6, 1.0, 0.1, mats.dark, -4.4, hy + 1.5, -3.98);
        box(2.0, 0.1, 0.5, mats.white, -4.4, hy + 0.98, -3.8);
        for (let i = 0; i < 6; i++) box(0.66, 0.16, 4.0, i % 2 ? mats.pink : mats.white, -6.05 + i * 0.66, hy + 2.6 + 0.0, -5.4);
        // The rack of kayaks, standing on their sides.
        for (let i = 0; i < 3; i++) {
          const kay = add(kayakGeo, [i === 1 ? mats.pink : mats.yellow, mats.dark], 3.2 + i * 0.55, hy + 0.75, -5.4);
          kay.rotation.z = Math.PI / 2 - 0.25;
        }
        box(2.2, 0.08, 0.08, mats.post, 3.75, hy + 0.5, -4.2);
        box(2.2, 0.08, 0.08, mats.post, 3.75, hy + 0.5, -6.6);
        // The pole with its pennant.
        box(0.14, 9, 0.14, mats.white, 0, hy + 4.5, -2.4);
        const flag = new THREE.BufferGeometry();
        flag.setAttribute('position', new THREE.Float32BufferAttribute([0.07, 8.9, 0, 0.07, 7.7, 0, 2.6, 8.3, 0], 3));
        flag.computeVertexNormals();
        add(flag, mats.orange, 0, hy, -2.4);
        group.add(g);
      }
      scene.add(group);
    },
    clear,
  };
}

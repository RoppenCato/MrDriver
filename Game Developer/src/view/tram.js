// The trams on screen (Robin, 2026-11-20: "the tram ... its traditional colours"): Norrköping's yellow trams, a
// cream band under the windows, a grey roof with its pantograph. A few meshes moved from the simulation's list
// (sim/tram.js). The colours are mine from memory of the town's trams; Walter, AD may redraw it.
import * as THREE from 'three';
import { MeshBuilder } from './town/kit.js';
import { TRAM } from '../sim/tram.js';

function tramGeometry() {
  const mb = new MeshBuilder();
  const C = (c) => new THREE.Color(c);
  const L = TRAM.length;
  const W = TRAM.width;
  const yellow = C(0xf2b705);
  const cream = C(0xf3ead2);
  const glass = C(0x22303c);
  const dark = C(0x2a2d31);
  // The nose toward -z, as the cars. Wheels' skirt, the cream band, the yellow body, the windows, the roof.
  mb.box(0, 0.12, 0, W - 0.3, 0.35, L - 1.2, dark);
  mb.box(0, 0.45, 0, W, 0.7, L, cream);
  mb.box(0, 1.15, 0, W, 0.5, L, yellow);
  mb.box(0, 1.65, 0, W + 0.02, 0.85, L - 0.5, glass);
  for (let k = -3; k <= 3; k++) mb.box(0, 1.65, k * (L / 7.4), W + 0.04, 0.85, 0.22, yellow);
  mb.box(0, 2.5, 0, W, 0.4, L, yellow);
  mb.box(0, 2.9, 0, W - 0.3, 0.18, L - 0.6, C(0x8f959c));
  // The front and the back: a window and a lamp each.
  for (const s of [-1, 1]) {
    mb.box(0, 1.6, s * (L / 2 - 0.02), W - 0.5, 0.8, 0.08, glass);
    mb.box(-0.7, 0.75, s * (L / 2 + 0.01), 0.3, 0.2, 0.06, s < 0 ? C(0xfff4c8) : C(0xd22a1f));
    mb.box(0.7, 0.75, s * (L / 2 + 0.01), 0.3, 0.2, 0.06, s < 0 ? C(0xfff4c8) : C(0xd22a1f));
  }
  // The pantograph.
  mb.box(0, 3.05, 0.6, 0.08, 0.75, 0.08, dark);
  mb.box(0, 3.8, 0.6, 1.5, 0.06, 0.1, dark);
  return mb.build();
}

export function createTramView(scene) {
  const geom = tramGeometry();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const meshes = [];
  return {
    /** The trams ({ x, z, heading, dir }) at the ground's height. */
    update(trams, groundAt) {
      while (meshes.length < trams.length) {
        const m = new THREE.Mesh(geom, mat);
        m.castShadow = true;
        m.name = 'tram';
        scene.add(m);
        meshes.push(m);
      }
      meshes.forEach((m, i) => {
        const t = trams[i];
        m.visible = !!t;
        if (!t) return;
        m.position.set(t.x, groundAt(t.x, t.z) + 0.05, t.z);
        m.rotation.set(0, -t.heading, 0);
      });
    },
    clear() {
      for (const m of meshes) m.visible = false;
    },
  };
}

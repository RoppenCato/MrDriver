// The hidden cash on screen (sim/cash.js): a bundle of notes with a band round it, a hand's height over the ground,
// turning slowly, with a thin column of light over it so it catches the eye from across a lawn. It shows only
// from near (it is hidden) and fades in as he comes closer. A few at a time: one instanced mesh for the bundles,
// one for the light. A stand-in of mine (Arthur, GD).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CASH } from '../sim/cash.js';

const CAP = 16;

export function createCashView(scene) {
  const tint = (g, r, gr, b) => {
    const src = g.index ? g.toNonIndexed() : g;
    const n = src.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3);
    src.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return src;
  };
  // The notes green, the band round them pale.
  const bundle = mergeGeometries([tint(new THREE.BoxGeometry(0.46, 0.2, 0.26), 0.33, 0.72, 0.38), tint(new THREE.BoxGeometry(0.12, 0.215, 0.275), 0.96, 0.94, 0.82)]);
  const notes = new THREE.InstancedMesh(bundle, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1d5a2a, emissiveIntensity: 0.6 }), CAP);
  const beamGeo = new THREE.CylinderGeometry(0.16, 0.3, 2.6, 8, 1, true).translate(0, 1.3, 0);
  const beam = new THREE.InstancedMesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xbfffb0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }), CAP);
  for (const m of [notes, beam]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
  }
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const V = new THREE.Vector3();
  const S = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let t = 0;

  return {
    /** Draws the bundles of `list` ({ id, x, z }) that lie within sight of (px, pz), on the ground `groundAt` gives. */
    draw(list, px, pz, dt, groundAt) {
      t += dt;
      let n = 0;
      for (const c of list) {
        if (n >= CAP) break;
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d > CASH.see) continue;
        // It grows out of nothing over the last few metres of its sight.
        const k = Math.min(1, (CASH.see - d) / 6);
        const y = groundAt(c.x, c.z) + 0.55 + Math.sin(t * 2.4 + c.id) * 0.08;
        Q.setFromAxisAngle(UP, t * 1.6 + c.id);
        M.compose(V.set(c.x, y, c.z), Q, S.set(k, k, k));
        notes.setMatrixAt(n, M);
        M.compose(V.set(c.x, y - 0.45, c.z), Q, S.set(k, k, k));
        beam.setMatrixAt(n, M);
        n++;
      }
      notes.count = n;
      beam.count = n;
      notes.instanceMatrix.needsUpdate = true;
      beam.instanceMatrix.needsUpdate = true;
    },
    clear() {
      notes.count = 0;
      beam.count = 0;
    },
    get shown() {
      return notes.count;
    },
  };
}

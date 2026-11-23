// The coins along the roads on screen (sim/coins.js says where): gold discs standing a little over the street,
// turning, the big ones bigger. One instanced mesh, the coins near the car only. The look is mine (Arthur, GD);
// Walter, AD may redraw it.
import * as THREE from 'three';

const CAP = 160;
const REACH = 170;

export function createCoinsView(scene) {
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 14);
  geo.rotateX(Math.PI / 2); // standing on its edge, facing along z
  const mat = new THREE.MeshLambertMaterial({ color: 0xffd23a, emissive: 0xc08a00 });
  const mesh = new THREE.InstancedMesh(geo, mat, CAP);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.name = 'coins';
  scene.add(mesh);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const near = [];
  return {
    /** Each frame: the coins near (x, z) at `time`; `groundAt(x, z)` the ground under them. */
    update(coins, x, z, time, groundAt) {
      if (!coins) {
        mesh.count = 0;
        return;
      }
      let i = 0;
      for (const c of coins.near(x, z, REACH, time, near)) {
        if (i >= CAP) break;
        const s = c.big ? 1.7 : 1;
        pos.set(c.x, groundAt(c.x, c.z) + 0.75 * s + Math.sin(time * 2.2 + c.id) * 0.08, c.z);
        q.setFromAxisAngle(up, time * 2.6 + c.id * 0.7);
        scale.set(s, s, s);
        m4.compose(pos, q, scale);
        mesh.setMatrixAt(i++, m4);
      }
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
    },
    clear() {
      mesh.count = 0;
    },
    get mesh() {
      return mesh;
    },
  };
}

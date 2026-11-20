// The street's furniture on screen (Robin, 2026-11-20: "street details you can knock down"): the signs, bins and
// cones near the car, and whatever lies knocked over (a lamp post too), as instanced meshes moved from the
// simulation's lists (sim/things.js). The standing lamp posts are in the town's tiles with their glow; one knocked
// down is hidden there (`hideLamp` in town/props.js) and drawn here lying. Also the traffic lights' lit lamps.
import * as THREE from 'three';
import { MeshBuilder } from './town/kit.js';

const CAP = 140;
const REACH = 150; // metres round the car the small things are drawn in

function geometries(look) {
  const C = (c) => new THREE.Color(c);
  const pole = C(look.pole ?? 0x6b7078);
  // A lamp post: the pole and its head, as in the tiles.
  const lamp = new MeshBuilder();
  lamp.box(0, 0, 0, 0.16, 5, 0.16, pole);
  lamp.box(0, 4.94, 0, 0.55, 0.22, 0.32, C(look.lamp ?? 0xfff2c4));
  // A road sign: a post and a round plate, yellow with a red rim, facing +z.
  const sign = new MeshBuilder();
  sign.box(0, 0, 0, 0.08, 2.3, 0.08, pole);
  sign.box(0, 2.0, 0.05, 0.74, 0.74, 0.05, C(0xd4212c));
  sign.box(0, 2.11, 0.085, 0.52, 0.52, 0.03, C(0xf6c800));
  // A bin: a green box on a short post, a dark lid.
  const bin = new MeshBuilder();
  bin.box(0, 0, 0, 0.1, 0.5, 0.1, pole);
  bin.box(0, 0.4, 0, 0.42, 0.62, 0.36, C(0x2f6b4a));
  bin.box(0, 1.02, 0, 0.46, 0.06, 0.4, C(0x20242a));
  // A cone: orange, a white band, a black foot.
  const cone = new MeshBuilder();
  cone.box(0, 0, 0, 0.42, 0.05, 0.42, C(0x20242a));
  cone.box(0, 0.05, 0, 0.3, 0.22, 0.3, C(0xf26a1b));
  cone.box(0, 0.27, 0, 0.22, 0.14, 0.22, C(0xf4f4f0));
  cone.box(0, 0.41, 0, 0.14, 0.24, 0.14, C(0xf26a1b));
  return { lamp: lamp.build(), sign: sign.build(), bin: bin.build(), cone: cone.build() };
}

export function createThingsView(scene, look = {}) {
  const geoms = geometries(look);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const meshes = {};
  for (const k of Object.keys(geoms)) {
    const m = new THREE.InstancedMesh(geoms[k], mat, CAP);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    m.name = `things:${k}`;
    scene.add(m);
    meshes[k] = m;
  }
  // The traffic lights' lit lamps: one small bright box a post.
  const lit = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.24, 0.1), new THREE.MeshBasicMaterial({ toneMapped: false }), 96);
  lit.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lit.frustumCulled = false;
  lit.count = 0;
  lit.name = 'signals:lit';
  lit.setColorAt(0, new THREE.Color(0xffffff));
  scene.add(lit);
  const COLORS = { r: new THREE.Color(0xff2a1f), a: new THREE.Color(0xffb000), g: new THREE.Color(0x29e07a) };
  const LAMP_Y = { r: 3.65, a: 3.39, g: 3.13 };

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qt = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const axis = new THREE.Vector3();
  const near = [];
  let standing = { x: Infinity, z: Infinity, version: -1, counts: {} };

  function put(mesh, i, x, y, z, rot, tilt = 0, fx = 0, fz = 0) {
    pos.set(x, y, z);
    q.setFromAxisAngle(up, rot);
    if (tilt) {
      // Tipped over toward (fx, fz).
      axis.set(fz, 0, -fx);
      qt.setFromAxisAngle(axis, tilt);
      q.premultiply(qt);
    }
    m4.compose(pos, q, one);
    mesh.setMatrixAt(i, m4);
  }

  return {
    /** Each frame: the things near (x, z), standing and fallen. `groundAt(x, z)` the ground's height. */
    update(things, x, z, groundAt) {
      if (!things) return;
      // The standing ones are written again only when the car has moved on or something fell.
      const fresh = Math.hypot(x - standing.x, z - standing.z) > 25 || things.version !== standing.version;
      if (fresh) {
        const counts = { lamp: 0, sign: 0, bin: 0, cone: 0 };
        for (const p of things.near(x, z, REACH, near)) {
          if (p.k === 'lamp') continue; // in the tiles
          const i = counts[p.k];
          if (i >= CAP - 40) continue;
          put(meshes[p.k], i, p.x, groundAt(p.x, p.z), p.z, p.rot);
          counts[p.k] = i + 1;
        }
        standing = { x, z, version: things.version, counts };
      }
      const n = { ...standing.counts };
      for (const f of things.fallen()) {
        if (Math.abs(f.x - x) > REACH || Math.abs(f.z - z) > REACH) continue;
        const k = f.p.k;
        if (n[k] >= CAP) continue;
        // Lying, a thing rests on its side: lifted by half its width.
        const lift = (k === 'lamp' ? 0.08 : k === 'sign' ? 0.05 : k === 'bin' ? 0.2 : 0.2) * (f.tilt / (Math.PI / 2));
        put(meshes[k], n[k], f.x, groundAt(f.x, f.z) + lift, f.z, f.p.rot + f.spin, f.tilt, f.fx, f.fz);
        n[k]++;
      }
      for (const k of Object.keys(meshes)) {
        meshes[k].count = n[k];
        meshes[k].instanceMatrix.needsUpdate = true;
      }
    },
    /** The traffic lights near (x, z) at the traffic's time `t`: the one lit lamp of each post. */
    signals(signals, t, x, z, groundAt) {
      let i = 0;
      if (signals) {
        for (const p of signals.poles) {
          if (i >= 96) break;
          if (Math.abs(p.x - x) > 240 || Math.abs(p.z - z) > 240) continue;
          const s = signals.poleState(p, t);
          pos.set(p.x + Math.sin(p.rot) * 0.2, groundAt(p.x, p.z) + LAMP_Y[s] + 0.09, p.z + Math.cos(p.rot) * 0.2);
          q.setFromAxisAngle(up, p.rot);
          m4.compose(pos, q, one);
          lit.setMatrixAt(i, m4);
          lit.setColorAt(i, COLORS[s]);
          i++;
        }
      }
      lit.count = i;
      lit.instanceMatrix.needsUpdate = true;
      if (lit.instanceColor) lit.instanceColor.needsUpdate = true;
    },
    clear() {
      for (const k of Object.keys(meshes)) meshes[k].count = 0;
      lit.count = 0;
      standing = { x: Infinity, z: Infinity, version: -1, counts: {} };
    },
  };
}

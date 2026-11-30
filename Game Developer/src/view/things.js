// The street's furniture on screen (Robin, 2026-11-20: "street details you can knock down"): the signs, bins and
// cones near the car, and whatever lies knocked over (a lamp post too), as instanced meshes moved from the
// simulation's lists (sim/things.js). The standing lamp posts are in the town's tiles with their glow; one knocked
// down is hidden there (`hideLamp` in town/props.js) and drawn here lying. Also the traffic lights' lit lamps.
import * as THREE from 'three';
import { MeshBuilder } from './town/kit.js';
import { glowTexture } from './town/materials.js';
import { moneyIn } from '../sim/furniture.js';

const CAP = 140;
const REACH = 150; // metres round the car the small things are drawn in
const GLITTER = 60; // the things with money in them that glitter at once
const GLITTER_REACH = 110;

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
  // The newer things (Robin, 2026-11-23: "more things you can knock down or trash"). Mine; Walter, AD may redraw.
  // Cardboard boxes: one big, one on it, one beside.
  const box = new MeshBuilder();
  box.box(0, 0, 0, 0.55, 0.5, 0.5, C(0xb8915a));
  box.box(0.03, 0.5, 0.02, 0.42, 0.36, 0.4, C(0xa67f4c));
  box.box(-0.02, 0.24, 0, 0.57, 0.04, 0.1, C(0x8a6a3c));
  // A roadwork barrel: orange with two white bands.
  const barrel = new MeshBuilder();
  barrel.box(0, 0, 0, 0.5, 0.95, 0.5, C(0xf26a1b));
  barrel.box(0, 0.25, 0, 0.53, 0.13, 0.53, C(0xf4f4f0));
  barrel.box(0, 0.6, 0, 0.53, 0.13, 0.53, C(0xf4f4f0));
  barrel.box(0, 0, 0, 0.6, 0.06, 0.6, C(0x20242a));
  // A letter box: yellow on a post, a dark slot.
  const mailbox = new MeshBuilder();
  mailbox.box(0, 0, 0, 0.1, 0.9, 0.1, pole);
  mailbox.box(0, 0.85, 0, 0.44, 0.56, 0.3, C(0xf6c800));
  mailbox.box(0, 1.2, 0.14, 0.3, 0.05, 0.04, C(0x20242a));
  mailbox.box(0, 0.95, 0.14, 0.2, 0.14, 0.03, C(0x1d4ed8));
  // A parking meter: a thin post, a dark head with a light face.
  const meter = new MeshBuilder();
  meter.box(0, 0, 0, 0.08, 1.15, 0.08, pole);
  meter.box(0, 1.1, 0, 0.24, 0.36, 0.16, C(0x2b3038));
  meter.box(0, 1.24, 0.07, 0.16, 0.12, 0.04, C(0x9fe3ff));
  // Rubbish sacks: a black bag with its knot.
  const sack = new MeshBuilder();
  sack.box(0, 0, 0, 0.56, 0.42, 0.5, C(0x1d2126));
  sack.box(0.04, 0.42, 0, 0.3, 0.14, 0.28, C(0x262b31));
  sack.box(0.04, 0.56, 0, 0.1, 0.1, 0.1, C(0x1d2126));
  // A flower pot: terracotta, a green bush, red flowers.
  const pot = new MeshBuilder();
  pot.box(0, 0, 0, 0.5, 0.42, 0.5, C(0xb5562f));
  pot.box(0, 0.42, 0, 0.62, 0.4, 0.62, C(0x3f8f45));
  pot.box(0.12, 0.8, 0.1, 0.16, 0.1, 0.16, C(0xe23d4e));
  pot.box(-0.14, 0.8, -0.08, 0.16, 0.1, 0.16, C(0xf2b705));
  // A fruit crate: wood, oranges and apples on top.
  const crate = new MeshBuilder();
  crate.box(0, 0, 0, 0.64, 0.4, 0.5, C(0xa8743a));
  crate.box(0, 0.16, 0, 0.66, 0.05, 0.52, C(0x80562a));
  crate.box(-0.15, 0.4, 0, 0.28, 0.12, 0.42, C(0xf29a1b));
  crate.box(0.15, 0.4, 0, 0.28, 0.12, 0.42, C(0xd4212c));
  return { lamp: lamp.build(), sign: sign.build(), bin: bin.build(), cone: cone.build(), box: box.build(), barrel: barrel.build(), mailbox: mailbox.build(), meter: meter.build(), sack: sack.build(), pot: pot.build(), crate: crate.build() };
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
  // The glitter over a thing that has money in it (Robin, 2026-11-30: "Saker i världen som man kan köra på för att
  // få pengar borde glittra lite"): three small stars a thing that wink on and off about it, each in a new place
  // every time it comes on. One set of points for all of them near the car.
  const rich = []; // the standing things with money in them, near the car: [x, y, z, its number]
  const glitterPos = new Float32Array(GLITTER * 3 * 3);
  const glitterGeo = new THREE.BufferGeometry();
  glitterGeo.setAttribute('position', new THREE.BufferAttribute(glitterPos, 3));
  const glitter = new THREE.Points(glitterGeo, new THREE.PointsMaterial({ map: glowTexture(), color: 0xfff3b0, size: 0.85, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  glitter.frustumCulled = false;
  glitter.name = 'glitter';
  glitter.renderOrder = 3;
  scene.add(glitter);
  const frac = (v) => v - Math.floor(v);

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
    update(things, x, z, groundAt, time = 0) {
      if (!things) return;
      // The standing ones are written again only when the car has moved on or something fell.
      const fresh = Math.hypot(x - standing.x, z - standing.z) > 25 || things.version !== standing.version;
      if (fresh) {
        const counts = Object.fromEntries(Object.keys(meshes).map((k) => [k, 0]));
        rich.length = 0;
        for (const p of things.near(x, z, REACH, near)) {
          if (rich.length < GLITTER && moneyIn(p) > 0 && Math.hypot(p.x - x, p.z - z) < GLITTER_REACH) rich.push([p.x, groundAt(p.x, p.z), p.z, p.id]);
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
        const lift = (k === 'lamp' ? 0.08 : k === 'sign' || k === 'meter' ? 0.05 : k === 'mailbox' ? 0.15 : 0.22) * (f.tilt / (Math.PI / 2));
        put(meshes[k], n[k], f.x, groundAt(f.x, f.z) + lift, f.z, f.p.rot + f.spin, f.tilt, f.fx, f.fz);
        n[k]++;
      }
      for (const k of Object.keys(meshes)) {
        meshes[k].count = n[k];
        meshes[k].instanceMatrix.needsUpdate = true;
      }
      // The glitter: each star is on for a little over half of its turn, somewhere new about the thing each turn.
      let g = 0;
      for (const [px, py, pz, id] of rich) {
        if (things.isDown(id)) continue;
        for (let s = 0; s < 3; s++) {
          const turn = time * (1.5 + s * 0.35) + frac(id * 0.618 + s * 0.37) * 7;
          const n0 = Math.floor(turn);
          if (turn - n0 > 0.6) continue;
          const h1 = frac(Math.sin(id * 12.9898 + s * 78.233 + n0 * 37.719) * 43758.5453);
          const h2 = frac(Math.sin(id * 93.9898 + s * 67.345 + n0 * 11.135) * 24634.6345);
          const h3 = frac(Math.sin(id * 41.123 + s * 19.871 + n0 * 73.156) * 31415.9265);
          glitterPos[g * 3] = px + (h1 - 0.5) * 0.9;
          glitterPos[g * 3 + 1] = py + 0.25 + h2 * 1.1;
          glitterPos[g * 3 + 2] = pz + (h3 - 0.5) * 0.9;
          g++;
        }
      }
      glitterGeo.setDrawRange(0, g);
      glitterGeo.attributes.position.needsUpdate = true;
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
      rich.length = 0;
      glitterGeo.setDrawRange(0, 0);
      lit.count = 0;
      standing = { x: Infinity, z: Infinity, version: -1, counts: {} };
    },
  };
}

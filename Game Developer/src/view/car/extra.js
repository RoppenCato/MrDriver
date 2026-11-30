// Miami's fun vehicles and everything that floats (Robin, 2026-11-30: "typical fun vehicles that would be in
// Miami, like buggys, tricycles, spyder etc"; "different types of boats and other water vehicles"). Each kind's
// own shape, built into the small vehicles' model (view/car/ride.js, which seats the rider and turns the wheels):
// a builder gets the model's parts and returns where he sits and how (`sit`), what steers and what spins.
// A boat's nose points to -z as a car's does; y 0 is the water it floats on. The looks are mine (Arthur, GD).
import * as THREE from 'three';

/**
 * A boat's hull: `L` long, `W` wide, its sides `H` high over the water at the stern, a V under it, the bow drawn to a
 * point over the last `bow` of its length and its edge rising there by `sheer`; `stern` < 1 narrows the stern too
 * (a kayak). Two groups: the sides and the bottom (0), the deck (1).
 */
export function hullGeometry({ L, W, H, bow = 0.4, sheer = 0.25, stern = 1, draft = 0.25, deck = 0.06, flat = false, N = 12 }) {
  const side = [];
  const top = [];
  const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  const sec = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0 the stern, 1 the bow
    const z = L / 2 - t * L;
    let w = W / 2;
    if (t > 1 - bow) {
      const k = Math.min(1, (t - (1 - bow)) / bow);
      w *= flat ? 1 - 0.25 * k : Math.max(0.03, Math.max(0, Math.cos((k * Math.PI) / 2)) ** 0.8);
    }
    if (stern < 1 && t < 0.3) w *= stern + (1 - stern) * Math.sin((t / 0.3) * Math.PI * 0.5);
    const up = H * (1 + sheer * t * t);
    // The keel comes up to the bow.
    const k = t > 1 - bow ? Math.min(1, (t - (1 - bow)) / bow) : 0;
    const keel = -draft + (flat ? k * (up * 0.75 + draft) : k * k * (up * 0.55 + draft));
    sec.push({ z, w, up, keel, chine: keel + (flat ? 0.02 : (up - keel) * 0.32) });
  }
  for (let i = 0; i < N; i++) {
    const a = sec[i];
    const b = sec[i + 1];
    for (const s of [-1, 1]) {
      const A = [[0, a.keel, a.z], [s * a.w * 0.82, a.chine, a.z], [s * a.w, a.up, a.z]];
      const B = [[0, b.keel, b.z], [s * b.w * 0.82, b.chine, b.z], [s * b.w, b.up, b.z]];
      for (let k = 0; k < 2; k++) {
        if (s > 0) quad(side, A[k], B[k], B[k + 1], A[k + 1]);
        else quad(side, A[k], A[k + 1], B[k + 1], B[k]);
      }
    }
    // The deck, a little under the edge.
    quad(top, [-a.w * 0.96, a.up - deck, a.z], [a.w * 0.96, a.up - deck, a.z], [b.w * 0.96, b.up - deck, b.z], [-b.w * 0.96, b.up - deck, b.z]);
  }
  // The stern's board.
  const s0 = sec[0];
  quad(side, [-s0.w, s0.up, s0.z], [-s0.w * 0.82, s0.chine, s0.z], [0, s0.keel, s0.z], [0, s0.up, s0.z]);
  quad(side, [0, s0.up, s0.z], [0, s0.keel, s0.z], [s0.w * 0.82, s0.chine, s0.z], [s0.w, s0.up, s0.z]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...side, ...top], 3));
  g.addGroup(0, side.length / 3, 0);
  g.addGroup(side.length / 3, top.length / 3, 1);
  g.computeVertexNormals();
  g.userData.sec = sec;
  return g;
}

/** What every builder here is handed, with a few shapes of its own. */
function tools(k) {
  const { body, mats } = k;
  const mesh = (geom, mat, x = 0, y = 0, z = 0, parent = body) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const tube = (r, len, mat, x, y, z, { rx = Math.PI / 2, rz = 0, r2 = r, seg = 10, parent = body } = {}) => {
    const g = new THREE.CylinderGeometry(r2, r, len, seg);
    const m = mesh(g, mat, x, y, z, parent);
    m.rotation.set(rx, 0, rz);
    return m;
  };
  const ball = (r, mat, x, y, z, { sx = 1, sy = 1, sz = 1, parent = body } = {}) => {
    const m = mesh(new THREE.SphereGeometry(r, 12, 9), mat, x, y, z, parent);
    m.scale.set(sx, sy, sz);
    return m;
  };
  if (!mats.white) {
    mats.white = new THREE.MeshLambertMaterial({ color: 0xf6f6f2, side: THREE.DoubleSide });
    mats.deck = new THREE.MeshLambertMaterial({ color: 0xc9a56b });
    mats.glassB = new THREE.MeshLambertMaterial({ color: 0x1e2c3a, transparent: true, opacity: 0.75 });
    mats.seatB = new THREE.MeshLambertMaterial({ color: 0xe9e4d6 });
    mats.rubber = new THREE.MeshLambertMaterial({ color: 0x8d9299 });
    mats.pinkD = new THREE.MeshLambertMaterial({ color: 0x1b1c1f });
  }
  return { ...k, mesh, tube, ball };
}

/** A steering wheel on its column at (x, y, z), leaning back by `tilt`. */
function helm(t, x, y, z, tilt = 0.6, r = 0.15) {
  const col = t.box(0.04, 0.34, 0.04, t.mats.metal, x, y - 0.12, z + 0.08, t.body);
  col.rotation.x = -tilt;
  const sw = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 6, 14), t.mats.dark);
  sw.position.set(x, y, z);
  sw.rotation.x = Math.PI / 2 - tilt;
  t.body.add(sw);
}

/** An outboard motor on the stern at (x, z): a black leg and a cowl in `mat`. */
function outboard(t, x, y, z, mat, s = 1) {
  t.box(0.16 * s, 0.9 * s, 0.2 * s, t.mats.dark, x, y - 0.2 * s, z + 0.14 * s, t.body);
  t.box(0.34 * s, 0.36 * s, 0.5 * s, mat, x, y + 0.36 * s, z + 0.1 * s, t.body);
  t.box(0.36 * s, 0.07 * s, 0.52 * s, t.mats.dark, x, y + 0.2 * s, z + 0.1 * s, t.body);
}

export const EXTRA = {
  // ---- on the road ------------------------------------------------------------------------------------------

  // A quad bike: four fat tyres, a seat astride, bars, a rack front and back, mudguards in its paint.
  quad(k) {
    const t = tools(k);
    const { sh, body, mats, box, wheel, wheels, forks, half, r } = t;
    const W2 = sh.W / 2;
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * (W2 - 0.13), 0, -half);
      body.add(pv);
      forks.push(pv);
      wheels.push(wheel(r, 0.26, mats, 0, r, 0, pv));
      wheels.push(wheel(r, 0.28, mats, s * (W2 - 0.14), r, half, body));
      // Mudguards over each wheel.
      box(0.34, 0.06, 0.62, mats.paint, s * (W2 - 0.14), r * 2 + 0.08, -half, body);
      box(0.36, 0.06, 0.66, mats.paint, s * (W2 - 0.14), r * 2 + 0.08, half, body);
    }
    box(0.46, 0.3, sh.wb * 0.95, mats.dark, 0, r + 0.12, 0, body);
    box(0.5, 0.24, 0.6, mats.paint, 0, r + 0.42, -half * 0.55, body);
    box(0.36, 0.12, 0.7, mats.grip, 0, r + 0.42, half * 0.35, body);
    box(0.7, 0.04, 0.34, mats.metal, 0, r * 2 + 0.16, -half - 0.12, body);
    box(0.7, 0.04, 0.4, mats.metal, 0, r * 2 + 0.16, half + 0.1, body);
    for (const s of [-1, 1]) box(0.12, 0.09, 0.05, mats.lightF, s * 0.16, r + 0.42, -half * 0.55 - 0.32, body);
    box(0.2, 0.07, 0.05, mats.lightR, 0, r + 0.42, half + 0.3, body);
    const bars = new THREE.Group();
    bars.position.set(0, r + 0.72, -half * 0.35);
    body.add(bars);
    box(0.7, 0.045, 0.045, mats.dark, 0, 0, 0, bars);
    box(0.05, 0.3, 0.05, mats.metal, 0, -0.14, -0.04, bars);
    return { seatY: r + 0.5, manZ: half * 0.25, sit: 'astride', fork: bars };
  },

  // A dune buggy: a tub of a body in its paint with no doors and no roof, a roll bar, fat rear tyres, round lamps
  // on stalks, the engine bare at the back.
  buggy(k) {
    const t = tools(k);
    const { sh, body, mats, box, wheel, wheels, forks, half, r, tube, ball } = t;
    const W2 = sh.W / 2;
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * (W2 - 0.12), 0, -half);
      body.add(pv);
      forks.push(pv);
      wheels.push(wheel(r * 0.9, 0.2, mats, 0, r * 0.9, 0, pv));
      wheels.push(wheel(r * 1.12, 0.34, mats, s * (W2 - 0.17), r * 1.12, half, body));
      // The wings: round arches in its paint over each wheel.
      box(0.3, 0.05, 0.8, mats.paint, s * (W2 - 0.14), r * 2 + 0.02, -half, body).rotation.x = 0.12;
      box(0.4, 0.05, 0.9, mats.paint, s * (W2 - 0.2), r * 2.3 + 0.04, half, body).rotation.x = -0.1;
      ball(0.1, mats.metal, s * 0.42, r + 0.62, -half - 0.12, { sz: 0.7 });
      ball(0.075, mats.lightF, s * 0.42, r + 0.62, -half - 0.17, { sz: 0.5 });
    }
    // The tub: low sides, a rounded nose, a flat tail.
    box(sh.W * 0.62, 0.36, sh.wb * 1.05, mats.paint, 0, r + 0.2, 0.05, body);
    const nose = ball(0.5, mats.paint, 0, r + 0.22, -half - 0.05, { sx: 1.05, sy: 0.5, sz: 1.1 });
    nose.rotation.x = 0.1;
    box(sh.W * 0.5, 0.05, 0.9, mats.dark, 0, r + 0.36, 0.2, body);
    // The seats, the screen's frame, the roll bar, the engine.
    for (const s of [-1, 1]) {
      box(0.4, 0.1, 0.42, mats.grip, s * 0.26, r + 0.36, half * 0.25, body);
      box(0.4, 0.44, 0.09, mats.grip, s * 0.26, r + 0.58, half * 0.25 + 0.22, body).rotation.x = -0.15;
      tube(0.03, 0.95, mats.metal, s * 0.5, r + 0.85, half * 0.62, { rx: 0 });
    }
    tube(0.03, 1.06, mats.metal, 0, r + 1.32, half * 0.62, { rx: 0, rz: Math.PI / 2 });
    box(sh.W * 0.56, 0.3, 0.03, mats.glassB, 0, r + 0.62, -half * 0.42, body).rotation.x = 0.4;
    box(0.5, 0.3, 0.44, mats.metal, 0, r + 0.4, half + 0.2, body);
    for (const s of [-1, 1]) tube(0.04, 0.5, mats.metal, s * 0.18, r + 0.5, half + 0.42, { rx: Math.PI / 2 - 0.5 });
    for (const s of [-1, 1]) box(0.1, 0.08, 0.04, mats.lightR, s * 0.34, r + 0.42, half + 0.44, body);
    helm(t, -0.26, r + 0.72, -half * 0.12, 0.7);
    return { seatY: r + 0.42, manZ: half * 0.25, manX: -0.26, sit: 'chair' };
  },

  // A Polaris Slingshot: two wheels in front under a wide low nose, one fat wheel behind, two seats side by side
  // in an open tub, a roll hoop behind each, angular black panels on its paint.
  slingshot(k) {
    const t = tools(k);
    const { sh, body, mats, box, wheel, wheels, forks, half, r, tube } = t;
    const W2 = sh.W / 2;
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * (W2 - 0.12), 0, -half);
      body.add(pv);
      forks.push(pv);
      wheels.push(wheel(r, 0.22, mats, 0, r, 0, pv));
      // The front wings, sharp, over each wheel.
      box(0.34, 0.05, 0.9, mats.paint, s * (W2 - 0.16), r * 2 + 0.04, -half, body).rotation.x = 0.1;
      box(0.2, 0.16, 0.06, mats.lightF, s * (W2 - 0.24), r * 2 - 0.05, -half - 0.46, body);
      tube(0.035, 0.7, mats.dark, s * 0.36, r + 0.9, half * 0.5, { rx: 0 });
    }
    wheels.push(wheel(r * 1.05, 0.36, mats, 0, r * 1.05, half, body));
    // The nose: a wedge between the wheels; the tub; the tail drawn in to the wheel.
    box(0.9, 0.3, 1.5, mats.paint, 0, r + 0.1, -half * 0.75, body).rotation.x = 0.07;
    box(0.5, 0.1, 0.5, mats.dark, 0, r + 0.02, -half - 0.3, body);
    box(1.5, 0.4, sh.wb * 0.5, mats.paint, 0, r + 0.16, half * 0.12, body);
    box(1.34, 0.06, sh.wb * 0.42, mats.dark, 0, r + 0.36, half * 0.14, body);
    box(0.8, 0.34, 0.9, mats.paint, 0, r + 0.2, half * 0.72, body);
    box(0.5, 0.05, 0.6, mats.paint, 0, r * 2.1 + 0.1, half, body);
    box(0.3, 0.06, 0.05, mats.lightR, 0, r * 2 + 0.02, half + 0.36, body);
    for (const s of [-1, 1]) {
      box(0.42, 0.1, 0.44, mats.grip, s * 0.36, r + 0.3, half * 0.2, body);
      box(0.42, 0.5, 0.09, mats.grip, s * 0.36, r + 0.56, half * 0.2 + 0.24, body).rotation.x = -0.2;
      box(0.3, 0.16, 0.5, mats.dark, s * 0.72, r + 0.3, -half * 0.1, body);
    }
    box(1.2, 0.2, 0.03, mats.glassB, 0, r + 0.52, -half * 0.3, body).rotation.x = 0.6;
    helm(t, -0.36, r + 0.62, -half * 0.08, 0.75);
    return { seatY: r + 0.36, manZ: half * 0.2, manX: -0.36, sit: 'kart' };
  },

  // A Can-Am Spyder: two wheels in front under a wide beak, one behind, the rider astride as on a motorcycle
  // with a screen in front of him and a trunk behind.
  spyder(k) {
    const t = tools(k);
    const { sh, body, mats, box, wheel, wheels, forks, half, r } = t;
    const W2 = sh.W / 2;
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * (W2 - 0.1), 0, -half);
      body.add(pv);
      forks.push(pv);
      wheels.push(wheel(r, 0.17, mats, 0, r, 0, pv));
      box(0.24, 0.05, 0.62, mats.paint, s * (W2 - 0.1), r * 2 + 0.04, -half, body);
      box(0.16, 0.1, 0.05, mats.lightF, s * 0.22, r + 0.5, -half - 0.42, body);
      // The arms out to the front wheels.
      box(0.5, 0.05, 0.08, mats.dark, s * 0.4, r + 0.02, -half, body);
    }
    wheels.push(wheel(r * 1.05, 0.26, mats, 0, r * 1.05, half, body));
    box(0.62, 0.34, 0.9, mats.paint, 0, r + 0.36, -half * 0.75, body).rotation.x = 0.16;
    box(0.4, 0.36, sh.wb * 0.8, mats.dark, 0, r + 0.14, half * 0.05, body);
    box(0.42, 0.2, 0.5, mats.paint, 0, r + 0.5, -half * 0.12, body);
    box(0.36, 0.1, 0.7, mats.grip, 0, r + 0.5, half * 0.45, body);
    box(0.5, 0.3, 0.4, mats.paint, 0, r + 0.6, half + 0.08, body);
    box(0.3, 0.06, 0.05, mats.lightR, 0, r + 0.52, half + 0.3, body);
    box(0.46, 0.4, 0.03, mats.glassB, 0, r + 0.92, -half * 0.5, body).rotation.x = 0.5;
    const bars = new THREE.Group();
    bars.position.set(0, r + 0.82, -half * 0.22);
    body.add(bars);
    box(0.66, 0.045, 0.045, mats.dark, 0, 0, 0, bars);
    return { seatY: r + 0.56, manZ: half * 0.4, sit: 'astride', fork: bars };
  },

  // A chopper trike: one wheel far out in front on a long raked fork, two wide ones behind, a low seat with a
  // backrest, high bars, bright pipes.
  trike(k) {
    const t = tools(k);
    const { sh, body, mats, box, wheel, wheels, half, r, tube } = t;
    const W2 = sh.W / 2;
    const fork = new THREE.Group();
    fork.position.set(0, 0, -half);
    body.add(fork);
    wheels.push(wheel(r, 0.12, mats, 0, r, 0, fork));
    for (const s of [-1, 1]) {
      tube(0.03, 1.15, mats.metal, s * 0.09, r + 0.5, 0.26, { rx: -0.5, parent: fork });
      wheels.push(wheel(r * 1.05, 0.34, mats, s * (W2 - 0.17), r * 1.05, half, body));
      box(0.4, 0.05, 0.8, mats.paint, s * (W2 - 0.17), r * 2.1 + 0.06, half, body);
      tube(0.045, 1.3, mats.metal, s * 0.32, r - 0.05, half * 0.55, {});
      box(0.1, 0.07, 0.04, mats.lightR, s * (W2 - 0.17), r * 2 - 0.02, half + 0.42, body);
    }
    box(0.5, 0.04, 0.04, mats.metal, 0, r + 1.02, 0.56, fork);
    for (const s of [-1, 1]) box(0.04, 0.3, 0.04, mats.metal, s * 0.25, r + 1.16, 0.6, fork);
    box(0.14, 0.14, 0.08, mats.lightF, 0, r + 0.72, 0.3, fork);
    // The frame's backbone, the tank, the engine, the seat with its back.
    box(0.1, 0.1, sh.wb * 0.8, mats.dark, 0, r + 0.3, -half * 0.1, body).rotation.x = -0.12;
    box(0.3, 0.2, 0.56, mats.paint, 0, r + 0.52, -half * 0.25, body);
    box(0.34, 0.32, 0.5, mats.metal, 0, r + 0.12, half * 0.05, body);
    box(0.5, 0.1, 0.46, mats.grip, 0, r + 0.3, half * 0.55, body);
    box(0.46, 0.44, 0.08, mats.grip, 0, r + 0.56, half * 0.55 + 0.26, body).rotation.x = -0.2;
    box(sh.W * 0.5, 0.16, 0.3, mats.dark, 0, r + 0.1, half, body);
    return { seatY: r + 0.36, manZ: half * 0.5, sit: 'chopper', fork };
  },

  // An open jeep: a square body with no doors and no roof, a flat upright screen, a roll cage, round lamps
  // beside a slotted grille, a spare wheel behind.
  jeep(k) {
    const t = tools(k);
    const { sh, body, mats, box, wheel, wheels, forks, half, r, tube, ball } = t;
    const W2 = sh.W / 2;
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * (W2 - 0.15), 0, -half);
      body.add(pv);
      forks.push(pv);
      wheels.push(wheel(r, 0.28, mats, 0, r, 0, pv));
      wheels.push(wheel(r, 0.28, mats, s * (W2 - 0.15), r, half, body));
      // Flat black wings over the wheels.
      box(0.4, 0.06, r * 2.5, mats.dark, s * (W2 - 0.18), r * 2 + 0.1, -half, body);
      box(0.4, 0.06, r * 2.5, mats.dark, s * (W2 - 0.18), r * 2 + 0.1, half, body);
      ball(0.11, mats.lightF, s * 0.5, r + 0.72, -half - 0.72, { sz: 0.4 });
      box(0.12, 0.2, 0.05, mats.lightR, s * (W2 - 0.28), r + 0.6, half + 0.86, body);
      // The cage: a post at the screen, one behind the seats, a bar along the top.
      tube(0.035, 1.0, mats.dark, s * (W2 - 0.3), r + 1.42, half * 0.6, { rx: 0 });
      tube(0.035, 1.7, mats.dark, s * (W2 - 0.3), r + 1.9, -0.05, {});
      box(0.42, 0.1, 0.44, mats.grip, s * 0.4, r + 0.62, half * 0.05, body);
      box(0.42, 0.56, 0.1, mats.grip, s * 0.4, r + 0.92, half * 0.05 + 0.24, body);
    }
    tube(0.035, sh.W - 0.6, mats.dark, 0, r + 1.9, half * 0.6, { rx: 0, rz: Math.PI / 2 });
    // The tub and the hood.
    box(sh.W * 0.8, 0.62, sh.L * 0.5, mats.paint, 0, r + 0.5, half * 0.42, body);
    box(sh.W * 0.72, 0.5, sh.L * 0.36, mats.paint, 0, r + 0.56, -half * 0.95, body);
    box(sh.W * 0.66, 0.06, sh.L * 0.3, mats.dark, 0, r + 0.8, half * 0.42, body);
    // The grille: seven slots.
    box(sh.W * 0.5, 0.36, 0.04, mats.dark, 0, r + 0.6, -half - 0.76, body);
    for (let i = -3; i <= 3; i++) box(0.05, 0.3, 0.05, mats.paint, i * 0.1, r + 0.6, -half - 0.77, body);
    box(sh.W * 0.86, 0.14, 0.14, mats.dark, 0, r + 0.2, -half - 0.82, body);
    box(sh.W * 0.86, 0.14, 0.14, mats.dark, 0, r + 0.2, half + 0.86, body);
    // The screen, upright in a frame.
    box(sh.W * 0.74, 0.56, 0.05, mats.dark, 0, r + 1.15, -half * 0.42, body);
    box(sh.W * 0.68, 0.46, 0.06, mats.glassB, 0, r + 1.16, -half * 0.42, body);
    // The spare wheel.
    const spare = tube(r * 0.95, 0.24, mats.tyre, 0, r + 0.72, half + 0.98, { seg: 16 });
    spare.rotation.set(Math.PI / 2, 0, 0);
    helm(t, -0.4, r + 0.98, -half * 0.18, 0.5);
    return { seatY: r + 0.7, manZ: half * 0.05, manX: -0.4, sit: 'chair' };
  },

  // ---- on the water -----------------------------------------------------------------------------------------

  // A kayak: a slim hull pointed at both ends, a cockpit, a paddle he swings from side to side.
  kayak(k) {
    const t = tools(k);
    const { sh, body, mats, mesh, tube, box } = t;
    const g = hullGeometry({ L: sh.L, W: sh.W, H: 0.22, bow: 0.42, sheer: 0.35, stern: 0.12, draft: 0.1, deck: 0.0 });
    mesh(g, [mats.paint, mats.paint]);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 16), mats.dark);
    rim.scale.set(1, 1.5, 1);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.24, 0.15);
    body.add(rim);
    box(0.5, 0.012, 0.3, mats.dark, 0, 0.235, -0.9, body);
    // The paddle, across him: a shaft and a blade at each end.
    const paddle = new THREE.Group();
    paddle.position.set(0, 0.62, -0.18);
    body.add(paddle);
    tube(0.018, 2.1, mats.dark, 0, 0, 0, { rx: 0, rz: Math.PI / 2, parent: paddle, seg: 6 });
    for (const s of [-1, 1]) box(0.36, 0.16, 0.02, mats.paint, s * 1.05, 0, 0, paddle).rotation.x = s * 0.4;
    return { seatY: 0.12, manZ: 0.2, sit: 'paddle', paddle, bob: 0.03, trim: 0.02 };
  },

  // A pedal boat like a flamingo: two floats, a deck with two seats, and the bird's pink body, neck and head
  // up in front.
  pedalo(k) {
    const t = tools(k);
    const { sh, body, mats, mesh, tube, ball, box } = t;
    for (const s of [-1, 1]) {
      const g = hullGeometry({ L: sh.L, W: 0.5, H: 0.3, bow: 0.3, sheer: 0.3, draft: 0.12, N: 8 });
      mesh(g, [mats.white, mats.white], s * (sh.W / 2 - 0.25), 0, 0);
    }
    box(sh.W * 0.9, 0.06, sh.L * 0.62, mats.white, 0, 0.3, 0.2, body);
    for (const s of [-1, 1]) {
      box(0.5, 0.1, 0.46, mats.paint, s * 0.4, 0.4, 0.55, body);
      box(0.5, 0.46, 0.1, mats.paint, s * 0.4, 0.62, 0.8, body).rotation.x = -0.18;
    }
    // The bird: a round body, a neck in three bends, a head, a beak with a black tip.
    ball(0.52, mats.paint, 0, 0.62, -0.75, { sx: 1.25, sy: 0.85, sz: 1.3 });
    tube(0.1, 0.7, mats.paint, 0, 1.2, -1.02, { rx: 0.25 });
    tube(0.095, 0.5, mats.paint, 0, 1.68, -1.0, { rx: -0.5 });
    ball(0.17, mats.paint, 0, 1.95, -1.12, {});
    tube(0.075, 0.26, mats.white, 0, 1.9, -1.32, { rx: Math.PI / 2 + 0.5, r2: 0.05 });
    tube(0.05, 0.14, mats.pinkD, 0, 1.82, -1.46, { rx: Math.PI / 2 + 0.9, r2: 0.01 });
    for (const s of [-1, 1]) ball(0.035, mats.pinkD, s * 0.13, 2.0, -1.2, {});
    // A tail of feathers behind.
    box(0.7, 0.3, 0.1, mats.paint, 0, 0.7, 1.25, body).rotation.x = -0.6;
    return { seatY: 0.46, manZ: 0.5, manX: -0.4, sit: 'pedal', bob: 0.03, trim: 0.01 };
  },

  // An inflatable boat with a hard bottom: grey tubes round a V hull, a console with a wheel, a bench, an outboard.
  rib(k) {
    const t = tools(k);
    const { sh, body, mats, mesh, tube, ball, box } = t;
    const g = hullGeometry({ L: sh.L * 0.96, W: sh.W * 0.78, H: 0.34, bow: 0.42, sheer: 0.4, draft: 0.2 });
    mesh(g, [mats.white, mats.rubber]);
    // The tubes: one along each side, bent in to meet at the bow.
    const R = 0.24;
    for (const s of [-1, 1]) {
      tube(R, sh.L * 0.58, mats.paint, s * (sh.W / 2 - R), 0.4, sh.L * 0.18, { seg: 12 });
      const fwd = tube(R, sh.L * 0.36, mats.paint, s * (sh.W / 4 - R * 0.4), 0.47, -sh.L * 0.27, { seg: 12, r2: R * 0.8 });
      fwd.rotation.set(Math.PI / 2, 0, 0);
      fwd.rotation.y = 0;
      fwd.rotation.z = s * -0.42;
      ball(R, mats.paint, s * (sh.W / 2 - R), 0.4, sh.L * 0.47, {});
    }
    ball(R * 0.9, mats.paint, 0, 0.52, -sh.L * 0.45, {});
    box(0.6, 0.6, 0.5, mats.white, 0, 0.6, -0.2, body);
    box(0.56, 0.3, 0.03, mats.glassB, 0, 1.05, -0.4, body).rotation.x = 0.4;
    box(0.9, 0.36, 0.4, mats.seatB, 0, 0.5, 0.75, body);
    helm(t, 0, 0.98, 0.08, 0.5);
    outboard(t, 0, 0.5, sh.L * 0.47, mats.dark);
    return { seatY: 0.7, manZ: 0.7, sit: 'chair', bob: 0.05, trim: 0.07 };
  },

  // A jet ski: a pointed hull, a hood in its paint with the bars on it, a long saddle, a stripe.
  jetski(k) {
    const t = tools(k);
    const { sh, body, mats, mesh, box } = t;
    const g = hullGeometry({ L: sh.L, W: sh.W, H: 0.36, bow: 0.5, sheer: 0.5, draft: 0.16 });
    mesh(g, [mats.white, mats.dark]);
    // The hood rising to the bars, the saddle behind it, a bumper round the stern.
    box(0.66, 0.34, 1.2, mats.paint, 0, 0.56, -0.5, body).rotation.x = 0.22;
    box(0.5, 0.2, 0.5, mats.paint, 0, 0.82, -0.1, body).rotation.x = 0.35;
    box(0.4, 0.24, 1.25, mats.grip, 0, 0.6, 0.72, body);
    box(0.5, 0.2, 1.3, mats.paint, 0, 0.44, 0.72, body);
    box(sh.W * 0.9, 0.12, 0.2, mats.dark, 0, 0.34, sh.L / 2 - 0.08, body);
    for (const s of [-1, 1]) box(0.08, 0.2, sh.L * 0.5, mats.paint, s * (sh.W / 2 - 0.05), 0.3, 0.3, body);
    box(0.24, 0.08, 0.05, mats.lightF, 0, 0.5, -1.25, body);
    const bars = new THREE.Group();
    bars.position.set(0, 1.0, -0.22);
    body.add(bars);
    box(0.62, 0.05, 0.05, mats.dark, 0, 0, 0, bars);
    return { seatY: 0.74, manZ: 0.55, sit: 'astride', fork: bars, bob: 0.06, trim: 0.14, spray: true };
  },

  // An airboat of the swamps: a flat punt, a high seat on a frame, and a great propeller in a cage behind it,
  // with two rudders in its wind.
  airboat(k) {
    const t = tools(k);
    const { sh, body, mats, mesh, tube, box } = t;
    const g = hullGeometry({ L: sh.L, W: sh.W, H: 0.36, bow: 0.3, sheer: 0.5, draft: 0.08, flat: true });
    mesh(g, [mats.paint, mats.rubber]);
    // The frame and the seats: his high up, a bench low in front.
    for (const s of [-1, 1]) {
      tube(0.035, 1.5, mats.metal, s * 0.4, 1.0, 0.25, { rx: 0.12 });
      tube(0.035, 1.6, mats.metal, s * 0.4, 1.0, 0.9, { rx: -0.25 });
    }
    box(0.7, 0.1, 0.5, mats.seatB, 0, 1.5, 0.35, body);
    box(0.7, 0.5, 0.1, mats.seatB, 0, 1.78, 0.6, body);
    box(1.4, 0.3, 0.45, mats.seatB, 0, 0.5, -0.9, body);
    // The engine and the propeller in its cage.
    const pz = sh.L / 2 - 0.75;
    box(0.5, 0.5, 0.8, mats.dark, 0, 1.5, pz - 0.5, body);
    const prop = new THREE.Group();
    prop.position.set(0, 1.6, pz);
    body.add(prop);
    for (const a of [0, Math.PI / 2]) box(0.16, 2.0, 0.04, mats.wood, 0, 0, 0, prop).rotation.z = a;
    for (const z of [-0.18, 0.18]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.03, 6, 22), mats.metal);
      ring.position.set(0, 1.6, pz + z);
      body.add(ring);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      tube(0.015, 0.4, mats.metal, Math.cos(a) * 1.1, 1.6 + Math.sin(a) * 1.1, pz, { seg: 5 });
      const spoke = box(0.015, 1.1, 0.015, mats.metal, Math.cos(a) * 0.55, 1.6 + Math.sin(a) * 0.55, pz + 0.18, body);
      spoke.rotation.z = a - Math.PI / 2;
    }
    const rudders = new THREE.Group();
    rudders.position.set(0, 1.6, pz + 0.5);
    body.add(rudders);
    for (const s of [-1, 1]) box(0.04, 1.7, 0.5, mats.paint, s * 0.45, 0, 0, rudders);
    // The stick he steers with.
    box(0.04, 0.7, 0.04, mats.metal, -0.5, 1.75, 0.1, body).rotation.x = 0.3;
    return { seatY: 1.58, manZ: 0.36, sit: 'chair', spin: prop, rudder: rudders, bob: 0.04, trim: 0.05 };
  },

  // A motor boat: a white V hull with a stripe of its paint, an open bow, a screen that wraps round, seats, an
  // outboard, a rail at the bow.
  boat(k) {
    const t = tools(k);
    const { sh, body, mats, mesh, tube, box } = t;
    const g = hullGeometry({ L: sh.L, W: sh.W, H: 0.75, bow: 0.45, sheer: 0.3, draft: 0.3 });
    mesh(g, [mats.white, mats.deck]);
    const sec = g.userData.sec;
    // The stripe along each side.
    for (const s of [-1, 1]) box(0.03, 0.14, sh.L * 0.52, mats.paint, s * (sh.W / 2 + 0.005), 0.52, sh.L * 0.2, body);
    // The cockpit's floor lower than the deck, the screen, the seats, the sun pad behind.
    box(sh.W * 0.8, 0.5, 0.06, mats.glassB, 0, 1.0, -sh.L * 0.08, body).rotation.x = 0.45;
    for (const s of [-1, 1]) box(0.05, 0.42, 0.9, mats.glassB, s * sh.W * 0.4, 0.96, sh.L * 0.0, body);
    for (const s of [-1, 1]) {
      box(0.5, 0.12, 0.5, mats.seatB, s * 0.55, 0.74, sh.L * 0.1, body);
      box(0.5, 0.5, 0.12, mats.seatB, s * 0.55, 0.98, sh.L * 0.1 + 0.28, body);
    }
    box(sh.W * 0.8, 0.3, 1.0, mats.seatB, 0, 0.78, sh.L * 0.34, body);
    box(sh.W * 0.5, 0.12, 0.8, mats.seatB, 0, sec[9].up - 0.02, -sh.L * 0.28, body);
    for (const s of [-1, 1]) tube(0.02, sh.L * 0.3, mats.metal, s * sh.W * 0.3, sec[9].up + 0.18, -sh.L * 0.28, { rx: Math.PI / 2 - 0.05, seg: 5 }).rotation.z = s * -0.2;
    helm(t, -0.55, 1.08, -sh.L * 0.02, 0.5);
    outboard(t, 0, 0.75, sh.L / 2, mats.dark, 1.2);
    return { seatY: 0.88, manZ: sh.L * 0.1, manX: -0.55, sit: 'chair', bob: 0.05, trim: 0.09, spray: true };
  },

  // An offshore racing boat (the kind Miami is known for): a long slim deep-V hull, a long closed foredeck with
  // bold stripes of its colours, a small cockpit far back behind a low screen, three big outboards.
  racer(k) {
    const t = tools(k);
    const { sh, body, mats, mesh, box } = t;
    if (!mats.teal) {
      mats.teal = new THREE.MeshLambertMaterial({ color: 0x14b8c4 });
      mats.pink = new THREE.MeshLambertMaterial({ color: 0xff4f9a });
    }
    const g = hullGeometry({ L: sh.L, W: sh.W, H: 0.95, bow: 0.55, sheer: 0.22, draft: 0.4, deck: 0.0, N: 14 });
    mesh(g, [mats.white, mats.white]);
    const sec = g.userData.sec;
    // The stripes: teal and pink, along the sides and across the foredeck.
    for (const s of [-1, 1]) {
      box(0.03, 0.2, sh.L * 0.46, mats.teal, s * (sh.W / 2 + 0.005), 0.66, sh.L * 0.24, body);
      box(0.03, 0.1, sh.L * 0.46, mats.pink, s * (sh.W / 2 + 0.006), 0.46, sh.L * 0.24, body);
    }
    for (const [x, m, w] of [[-0.42, mats.teal, 0.3], [0, mats.pink, 0.16], [0.42, mats.teal, 0.3]]) box(w, 0.02, sh.L * 0.4, m, x * 0.8, sec[7].up + 0.015, -sh.L * 0.1, body).rotation.x = -0.035;
    // The cockpit: a dark well far back, a low raked screen, two seats, the engines' hatch behind.
    box(sh.W * 0.72, 0.06, 2.6, mats.dark, 0, 0.98, sh.L * 0.24, body);
    box(sh.W * 0.74, 0.36, 0.06, mats.glassB, 0, 1.16, sh.L * 0.24 - 1.4, body).rotation.x = 0.9;
    for (const s of [-1, 1]) {
      box(0.5, 0.12, 0.5, mats.seatB, s * 0.5, 1.02, sh.L * 0.22, body);
      box(0.5, 0.7, 0.14, mats.seatB, s * 0.5, 1.36, sh.L * 0.22 + 0.3, body);
    }
    box(sh.W * 0.8, 0.14, 1.8, mats.white, 0, 1.02, sh.L * 0.41, body);
    helm(t, -0.5, 1.4, sh.L * 0.22 - 0.5, 0.5);
    for (const x of [-0.75, 0, 0.75]) outboard(t, x, 0.95, sh.L / 2, mats.dark, 1.5);
    return { seatY: 1.16, manZ: sh.L * 0.22, manX: -0.5, sit: 'chair', bob: 0.04, trim: 0.1, spray: true };
  },

  // A yacht: a long white hull, two decks of cabins with dark bands of windows, a bridge on top under an arch
  // with its radar, an open deck behind, a rail round the bow. He stands at the wheel up on the bridge.
  yacht(k) {
    const t = tools(k);
    const { sh, body, mats, mesh, tube, ball, box } = t;
    const g = hullGeometry({ L: sh.L, W: sh.W, H: 2.2, bow: 0.5, sheer: 0.3, draft: 0.9, N: 14 });
    mesh(g, [mats.white, mats.deck]);
    const L = sh.L;
    const W = sh.W;
    // A stripe of the paint's dark blue at the water, and the name's band higher.
    for (const s of [-1, 1]) box(0.04, 0.3, L * 0.5, mats.paint, s * (W / 2 + 0.01), 0.35, L * 0.22, body);
    // The main deck's house, with its windows; the upper house; the bridge.
    box(W * 0.8, 2.0, L * 0.5, mats.white, 0, 3.15, L * 0.02, body);
    box(W * 0.82, 0.7, L * 0.44, mats.glassB, 0, 3.4, L * 0.0, body);
    box(W * 0.74, 1.0, L * 0.12, mats.white, 0, 3.0, -L * 0.25, body).rotation.x = 0.5;
    box(W * 0.66, 1.7, L * 0.3, mats.white, 0, 4.95, L * 0.04, body);
    box(W * 0.68, 0.6, L * 0.27, mats.glassB, 0, 5.2, L * 0.03, body);
    box(W * 0.6, 0.9, 0.2, mats.glassB, 0, 5.1, -L * 0.115, body).rotation.x = 0.55;
    // The upper deck's floor running aft over the open deck, on two posts.
    box(W * 0.72, 0.14, L * 0.42, mats.white, 0, 5.85, L * 0.1, body);
    for (const s of [-1, 1]) tube(0.07, 3.6, mats.white, s * W * 0.33, 4.0, L * 0.3, { rx: 0 });
    // The arch with the radar, a mast, lamps.
    for (const s of [-1, 1]) box(0.2, 1.5, 0.5, mats.white, s * W * 0.3, 6.6, L * 0.14, body).rotation.x = -0.25;
    box(W * 0.66, 0.16, 0.6, mats.white, 0, 7.3, L * 0.16, body);
    ball(0.42, mats.white, 0, 7.75, L * 0.16, { sy: 0.5 });
    tube(0.03, 1.4, mats.metal, 0, 8.1, L * 0.17, { rx: 0 });
    // The bridge's screen and wheel; sofas on the open deck; the swim step at the stern.
    box(W * 0.6, 0.5, 0.05, mats.glassB, 0, 6.2, -L * 0.08, body).rotation.x = 0.5;
    box(W * 0.6, 0.5, 1.6, mats.seatB, 0, 2.5, L * 0.36, body);
    box(W * 0.9, 0.2, 1.4, mats.deck, 0, 0.6, L * 0.5 + 0.5, body);
    // The bow's rail.
    for (const s of [-1, 1]) {
      const rail = tube(0.04, L * 0.34, mats.metal, s * W * 0.2, 3.25, -L * 0.3, { seg: 5 });
      rail.rotation.set(Math.PI / 2 - 0.06, 0, 0);
      rail.rotation.z = s * -0.36;
    }
    helm(t, 0, 6.75, -L * 0.03, 0.4, 0.2);
    return { seatY: 6.4, manZ: L * 0.0, sit: 'stand', bob: 0.02, trim: 0.015, spray: true };
  },
};

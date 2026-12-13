// The small vehicles (Robin, 2026-11-20: "bikes, skateboards, scooters, electric kickbikes ... three models each"):
// a bicycle, a skateboard, a kick-scooter and a moped, each with its rider. The same handle as a car's model
// (view/car/build.js), so the road and the showroom treat them alike: the group, `roll` for the wheels, the bars
// and the lean into a turn, `fall` when the rider comes off.
//
// The rider is the toy figure of view/figures.js, posed for what he rides (Robin, 2026-11-21: "Skateboard looks and
// feels bad. Have a look at the graphics and feeling of it. Also update the human models"). On a board he stands
// across it with his knees bent and his arms out, sinks lower with the speed, leans into the carve, turns to face
// the way he goes and kicks with his back foot when he pushes, and tucks up in a jump. The board itself is a deck
// with a nose and a tail that turn up, grip tape, two trucks and four wheels a little bigger than life so they are
// seen on a phone. The looks are mine; Walter, AD may redraw them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createDoll, standY, kneeUnder, TOY } from '../figures.js';
import { HERO_LOOK } from '../../data/looks.js';
import { EXTRA } from './extra.js';
import { mergeSimple } from './wheels.js';

// Who wears no helmet: on a board and in what has a seat and a wheel, and in every boat. (A cap.)
const BAREHEADED = new Set(['board', 'mower', 'golf', 'cart', 'tractor', 'buggy', 'slingshot', 'jeep', 'kayak', 'pedalo', 'rib', 'jetski', 'airboat', 'boat', 'racer', 'yacht']);

// (A part of any size has its edges rounded a little, so a moped or a quad is not a pile of sharp boxes; a thin
// plate stays a plain box. Robin, 2026-12-13; how round is mine.)
export function softBox(w, h, d) {
  const least = Math.min(w, h, d);
  return least < 0.05 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(0.045, least * 0.28));
}

function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(softBox(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// The wheels' shapes, made once a size and shared (never disposed with a model: `userData.shared`).
const wheelGeoms = new Map();
function wheelParts(r, w) {
  const key = `${r},${w}`;
  if (wheelGeoms.has(key)) return wheelGeoms.get(key);
  let tyre;
  const metal = [];
  const turn = (g) => g.rotateZ(Math.PI / 2);
  if (r < 0.12) {
    // A caster or a board's wheel: a small drum with a bright middle.
    tyre = turn(new THREE.CylinderGeometry(r, r, w, 12));
    metal.push(turn(new THREE.CylinderGeometry(r * 0.45, r * 0.45, w + 0.008, 8)));
  } else if (w < r * 0.5) {
    // A cycle's wheel: a thin tyre on a bright rim, a hub and spokes (Robin, 2026-12-13: the wheels were a drum
    // with a cross on it).
    tyre = new THREE.TorusGeometry(r - w * 0.5, w * 0.5, 7, 22).rotateY(Math.PI / 2);
    metal.push(new THREE.TorusGeometry(r - w * 1.05, w * 0.22, 5, 22).rotateY(Math.PI / 2));
    metal.push(turn(new THREE.CylinderGeometry(r * 0.1, r * 0.1, w * 1.5, 8)));
    const n = w < 0.08 ? 12 : 6;
    for (let k = 0; k < n; k++) {
      const sp = w < 0.08 ? new THREE.CylinderGeometry(0.004, 0.004, r - w, 4) : new THREE.BoxGeometry(w * 0.3, r - w, r * 0.13);
      sp.translate(((k % 2) - 0.5) * w * 0.5, (r - w) / 2, 0).rotateX((k / n) * Math.PI * 2);
      metal.push(sp);
    }
  } else {
    // A fat wheel: a tyre with round shoulders, a dished rim with five spokes.
    const sh = Math.min(w * 0.3, r * 0.2);
    const ri = r * 0.6;
    const pts = [new THREE.Vector2(ri, -w / 2)];
    for (let k = 0; k <= 3; k++) pts.push(new THREE.Vector2(r - sh + Math.sin((k / 3) * Math.PI / 2) * sh, -w / 2 + sh - Math.cos((k / 3) * Math.PI / 2) * sh));
    for (let k = 0; k <= 3; k++) pts.push(new THREE.Vector2(r - sh + Math.cos((k / 3) * Math.PI / 2) * sh, w / 2 - sh + Math.sin((k / 3) * Math.PI / 2) * sh));
    pts.push(new THREE.Vector2(ri, w / 2));
    tyre = new THREE.LatheGeometry(pts, 16).rotateZ(-Math.PI / 2);
    tyre.computeVertexNormals();
    metal.push(turn(new THREE.CylinderGeometry(ri, ri, w * 0.7, 14)));
    metal.push(turn(new THREE.CylinderGeometry(ri * 0.3, ri * 0.3, w + 0.02, 8)));
    for (let k = 0; k < 5; k++) metal.push(new THREE.BoxGeometry(w * 0.92, ri * 0.8, ri * 0.24).translate(0, ri * 0.5, 0).rotateX((k / 5) * Math.PI * 2));
  }
  const parts = { tyre, metal: mergeSimple(metal) };
  parts.tyre.userData.shared = true;
  parts.metal.userData.shared = true;
  wheelGeoms.set(key, parts);
  return parts;
}

function wheel(r, w, mats, x, y, z, parent, tyre = mats.tyre) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  const g = wheelParts(r, w);
  const t = new THREE.Mesh(g.tyre, tyre);
  t.castShadow = true;
  pivot.add(t, new THREE.Mesh(g.metal, mats.metal));
  parent.add(pivot);
  return pivot;
}

/**
 * A board's deck: `L` long and `W` wide with round ends, `t` thick; the nose (-z) turns up by `nose` and the tail
 * by `tail` beyond the trucks (`flat` from the middle); `taper` narrows it to the tail (a pintail). Two groups: the
 * top (the grip tape) and the rest (the wood's underside and edge).
 */
function deckGeometry(L, W, { t = 0.016, nose = 0.05, tail = 0.05, flat = L * 0.3, taper = 0 } = {}) {
  const N = 28;
  const half = L / 2;
  const r = W / 2;
  const sec = [];
  for (let i = 0; i <= N; i++) {
    const z = -half + (L * i) / N;
    const a = Math.abs(z);
    let w = r;
    if (a > half - r) w = Math.sqrt(Math.max(0, r * r - (a - (half - r)) ** 2));
    if (taper && z > 0) w *= 1 - taper * (z / half) ** 1.5;
    w = Math.max(0.004, w);
    const k = Math.max(0, (a - flat) / (half - flat));
    const y = (z < 0 ? nose : tail) * k * k;
    sec.push([z, w, y]);
  }
  const top = [];
  const rest = [];
  const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < N; i++) {
    const [z0, w0, y0] = sec[i];
    const [z1, w1, y1] = sec[i + 1];
    quad(top, [-w0, y0 + t, z0], [-w1, y1 + t, z1], [w1, y1 + t, z1], [w0, y0 + t, z0]);
    quad(rest, [-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w1, y1, z1]);
    quad(rest, [w0, y0, z0], [w0, y0 + t, z0], [w1, y1 + t, z1], [w1, y1, z1]);
    quad(rest, [-w0, y0, z0], [-w1, y1, z1], [-w1, y1 + t, z1], [-w0, y0 + t, z0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...top, ...rest], 3));
  g.addGroup(0, top.length / 3, 0);
  g.addGroup(top.length / 3, rest.length / 3, 1);
  g.computeVertexNormals();
  return g;
}

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/** A small vehicle's model: `model` its catalog entry (data/cars.js, with `ride`), `look` its paint. */
export function createRideModel(model, look = {}) {
  const sh = model.shape;
  const group = new THREE.Group();
  const body = new THREE.Group(); // leans into a turn; the first child, as a car's body is
  group.add(body);
  const rig = new THREE.Group(); // a board itself, apart from its rider: it turns under his feet in a trick
  body.add(rig);
  group.name = model.id;
  const paint = new THREE.Color(look.paint ?? model.paint);
  const mats = {
    paint: new THREE.MeshLambertMaterial({ color: paint.clone(), side: THREE.DoubleSide }),
    metal: new THREE.MeshLambertMaterial({ color: 0xb9bec5 }),
    tyre: new THREE.MeshLambertMaterial({ color: 0x1c1d20 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x24272c }),
    wood: new THREE.MeshLambertMaterial({ color: 0xc79a5b, side: THREE.DoubleSide }),
    grip: new THREE.MeshLambertMaterial({ color: 0x1b1c1f }),
    urethane: new THREE.MeshLambertMaterial({ color: 0xf3ead2 }),
    lightF: new THREE.MeshLambertMaterial({ color: 0xfff8ea, emissive: 0xfff2c4, emissiveIntensity: 0.3 }),
    lightR: new THREE.MeshLambertMaterial({ color: 0xa8231b, emissive: 0xff2a18, emissiveIntensity: 0.3 }),
  };
  const wheels = [];
  let fork = null; // what turns with the bars
  const forks = []; // on four wheels: each front wheel's own pivot
  const half = sh.wb / 2;
  const r = sh.wr;
  const kind = model.ride;
  const electric = model.engine === 'electric';
  // Him: a cap on a board, a helmet on everything with a saddle or bars.
  const doll = createDoll({ ...HERO_LOOK, ...(model.water ? { pack: false } : {}), ...(BAREHEADED.has(kind) ? {} : { hairStyle: 'helmet', hat: kind === 'mc' || kind === 'trike' ? 0x15171a : kind === 'kart' || kind === 'quad' ? 0xc8102e : 0xf2f3f0 }) });
  const H = HERO_LOOK.h;
  const man = doll.group;
  body.add(man);
  /** Sets his hips `y` over the model's ground, for a pose whose hips are `py` over his own soles. */
  const hipsAt = (y, py) => {
    man.position.y = y - py * H;
  };
  let deckY = 0; // what he stands on
  let seatY = 0; // what he sits on
  // Miami's fun ones and the boats (view/car/extra.js): each builds itself and says where he sits and how.
  let extra = null;

  if (EXTRA[kind]) {
    extra = EXTRA[kind]({ sh, model, body, rig, mats, box, wheel, wheels, forks, half, r });
    fork = extra.fork || null;
    seatY = extra.seatY;
    man.position.z = extra.manZ || 0;
    man.position.x = extra.manX || 0;
  } else if (kind === 'bike') {
    fork = new THREE.Group();
    fork.position.set(0, 0, -half);
    body.add(fork);
    wheels.push(wheel(r, 0.05, mats, 0, r, 0, fork), wheel(r, 0.05, mats, 0, r, half, body));
    box(0.05, 0.62, 0.05, mats.metal, 0, r + 0.3, 0.04, fork).rotation.x = -0.25;
    box(0.5, 0.04, 0.04, mats.dark, 0, r + 0.62, 0.12, fork);
    // The frame: top tube, down tube, seat tube, the stays; low, for a rider with short legs.
    box(0.05, 0.05, sh.wb * 0.62, mats.paint, 0, r + 0.36, -0.02, body).rotation.x = 0.12;
    box(0.05, 0.05, sh.wb * 0.66, mats.paint, 0, r + 0.2, -0.1, body).rotation.x = -0.6;
    box(0.05, 0.5, 0.05, mats.paint, 0, r + 0.22, half * 0.42, body).rotation.x = 0.28;
    box(0.04, 0.04, half * 0.62, mats.paint, 0, r + 0.02, half * 0.7, body);
    box(0.2, 0.06, 0.26, mats.dark, 0, r + 0.5, half * 0.5, body);
    seatY = r + 0.56;
    man.position.z = half * 0.5;
  } else if (kind === 'moped') {
    fork = new THREE.Group();
    fork.position.set(0, 0, -half);
    body.add(fork);
    wheels.push(wheel(r, 0.12, mats, 0, r, 0, fork), wheel(r, 0.12, mats, 0, r, half, body));
    box(0.07, 0.62, 0.07, mats.metal, 0, r + 0.3, 0.05, fork).rotation.x = -0.3;
    box(0.56, 0.05, 0.05, mats.dark, 0, r + 0.64, 0.16, fork);
    box(0.16, 0.14, 0.06, mats.lightF, 0, r + 0.48, -0.03, fork);
    // A leg shield, the floor, the body under the seat, the seat, the tail lamp.
    box(0.4, 0.56, 0.07, mats.paint, 0, r + 0.27, -half * 0.62, body);
    box(0.34, 0.07, sh.wb * 0.5, mats.paint, 0, r - 0.02, -0.08, body);
    box(0.38, 0.36, sh.wb * 0.52, mats.paint, 0, r + 0.17, half * 0.55, body);
    box(0.34, 0.1, sh.wb * 0.5, mats.dark, 0, r + 0.4, half * 0.5, body);
    box(0.14, 0.08, 0.05, mats.lightR, 0, r + 0.3, half + 0.2, body);
    seatY = r + 0.5;
    man.position.z = half * 0.3;
  } else if (kind === 'kick') {
    fork = new THREE.Group();
    fork.position.set(0, 0, -half);
    body.add(fork);
    wheels.push(wheel(r, 0.05, mats, 0, r, 0, fork), wheel(r, 0.05, mats, 0, r, half, body));
    box(0.05, 0.86, 0.05, mats.metal, 0, r + 0.43, 0.03, fork);
    box(0.46, 0.04, 0.04, mats.dark, 0, r + 0.86, 0.03, fork);
    box(0.18, 0.05, sh.wb * 0.9, mats.paint, 0, r + 0.02, 0.05, body);
    if (electric) box(0.16, 0.07, sh.wb * 0.5, mats.dark, 0, r - 0.03, 0.08, body);
    deckY = r + 0.05;
    man.position.z = 0.1;
  } else if (kind === 'mc') {
    // A motorcycle: a fork and bars, a tank in its paint, the engine under it, a seat, a pipe.
    fork = new THREE.Group();
    fork.position.set(0, 0, -half);
    body.add(fork);
    wheels.push(wheel(r, 0.12, mats, 0, r, 0, fork), wheel(r, 0.16, mats, 0, r, half, body));
    box(0.07, 0.7, 0.07, mats.metal, 0, r + 0.3, 0.08, fork).rotation.x = -0.42;
    box(0.6, 0.05, 0.05, mats.dark, 0, r + 0.62, 0.24, fork);
    box(0.16, 0.16, 0.08, mats.lightF, 0, r + 0.42, 0.06, fork);
    box(0.3, 0.3, 0.5, mats.metal, 0, r + 0.08, -0.05, body);
    box(0.3, 0.2, 0.52, mats.paint, 0, r + 0.36, -0.12, body);
    box(0.28, 0.1, 0.6, mats.dark, 0, r + 0.34, half * 0.5, body);
    box(0.2, 0.14, 0.34, mats.paint, 0, r + 0.3, half * 0.95, body);
    box(0.12, 0.07, 0.05, mats.lightR, 0, r + 0.3, half + 0.33, body);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 8).rotateX(Math.PI / 2), mats.metal);
    pipe.position.set(0.2, r + 0.02, half * 0.6);
    body.add(pipe);
    seatY = r + 0.44;
    man.position.z = half * 0.3;
  } else if (kind === 'cart') {
    // A shopping trolley: a wire basket on four small wheels, a handle; he stands on its back and kicks.
    const W2 = sh.W / 2;
    for (const s of [-1, 1]) for (const z of [-half, half]) wheels.push(wheel(r, 0.04, mats, s * (W2 - 0.08), r, z, body));
    box(sh.W * 0.8, 0.03, sh.L * 0.8, mats.metal, 0, r * 2 + 0.12, -0.05, body);
    const by = r * 2 + 0.42;
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) box(0.02, 0.02, sh.L * 0.78, mats.metal, s * (W2 - 0.08), by - 0.26 + k * 0.26, -0.08, body);
      for (let k = 0; k < 5; k++) box(0.02, 0.56, 0.02, mats.metal, s * (W2 - 0.08), by, -0.08 - sh.L * 0.39 + k * sh.L * 0.195, body);
    }
    for (const z of [-0.08 - sh.L * 0.39, -0.08 + sh.L * 0.39]) {
      for (let k = 0; k < 3; k++) box(sh.W - 0.16, 0.02, 0.02, mats.metal, 0, by - 0.26 + k * 0.26, z, body);
      for (let k = -1; k <= 1; k++) box(0.02, 0.56, 0.02, mats.metal, k * 0.2, by, z, body);
    }
    box(sh.W - 0.1, 0.045, 0.045, mats.paint, 0, by + 0.34, sh.L * 0.42, body);
    box(sh.W * 0.7, 0.03, 0.16, mats.dark, 0, r * 2 + 0.04, half + 0.14, body);
    deckY = r * 2 + 0.06;
    man.position.z = half + 0.16;
  } else if (kind === 'tractor') {
    // A tractor: small wheels in front, big ones behind, a long hood, a cab of four posts and a roof, a pipe.
    const W2 = sh.W / 2;
    const rr = r * 1.9;
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * (W2 - 0.3), 0, -half);
      body.add(pv);
      forks.push(pv);
      wheels.push(wheel(r, 0.22, mats, 0, r, 0, pv));
      wheels.push(wheel(rr, 0.36, mats, s * (W2 - 0.18), rr, half * 0.75, body));
    }
    box(0.7, 0.55, sh.L * 0.5, mats.paint, 0, r + 0.55, -half * 0.55, body);
    box(0.62, 0.3, 0.06, mats.dark, 0, r + 0.55, -half * 0.55 - sh.L * 0.25, body);
    for (const s of [-1, 1]) box(0.12, 0.1, 0.05, mats.lightF, s * 0.22, r + 0.72, -half * 0.55 - sh.L * 0.25 - 0.03, body);
    box(0.9, 0.3, sh.L * 0.55, mats.dark, 0, r + 0.3, half * 0.2, body);
    box(0.08, 0.7, 0.08, mats.metal, 0.28, r + 1.15, -half * 0.5, body);
    box(0.5, 0.1, 0.45, mats.dark, 0, r + 0.72, half * 0.6, body);
    box(0.5, 0.4, 0.08, mats.dark, 0, r + 0.95, half * 0.6 + 0.24, body);
    for (const s of [-1, 1]) for (const z of [half * 0.05, half * 0.95]) box(0.06, 1.25, 0.06, mats.dark, s * 0.5, r + 1.3, z, body);
    box(1.2, 0.07, sh.L * 0.42, mats.paint, 0, r + 1.95, half * 0.5, body);
    for (const s of [-1, 1]) box(0.4, 0.06, rr * 1.5, mats.paint, s * (W2 - 0.18), rr * 2 + 0.06, half * 0.75, body);
    const sw = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 14), mats.dark);
    sw.position.set(0, r + 1.1, half * 0.15);
    sw.rotation.x = Math.PI / 2 - 0.6;
    body.add(sw);
    seatY = r + 0.8;
    man.position.z = half * 0.6;
  } else if (kind === 'kart' || kind === 'mower' || kind === 'golf') {
    // On four wheels with a seat and a steering wheel; each front wheel on its own pivot.
    const W2 = sh.W / 2;
    const fw = kind === 'kart' ? 0.13 : 0.14;
    const rr = kind === 'golf' ? r : r * 1.2;
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      pv.position.set(s * (W2 - fw / 2), 0, -half);
      body.add(pv);
      forks.push(pv);
      wheels.push(wheel(kind === 'mower' ? r * 0.75 : r, fw, mats, 0, kind === 'mower' ? r * 0.75 : r, 0, pv));
      wheels.push(wheel(rr, fw * 1.3, mats, s * (W2 - fw * 0.65), rr, half, body));
    }
    const wheelAt = (y, z, tilt) => {
      const col = box(0.04, 0.4, 0.04, mats.metal, 0, y - 0.14, z + 0.1, body);
      col.rotation.x = -tilt;
      const sw = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 14), mats.dark);
      sw.position.set(0, y, z);
      sw.rotation.x = Math.PI / 2 - tilt;
      body.add(sw);
    };
    if (kind === 'kart') {
      // A flat frame near the ground, a nose, two side pods, a seat's back, the engine beside it.
      box(sh.W * 0.5, 0.05, sh.L * 0.9, mats.dark, 0, r + 0.0, 0, body);
      box(0.4, 0.14, 0.45, mats.paint, 0, r + 0.08, -half - 0.1, body);
      for (const s of [-1, 1]) box(0.22, 0.14, sh.wb * 0.55, mats.paint, s * (W2 - 0.36), r + 0.08, 0.02, body);
      box(0.42, 0.42, 0.08, mats.paint, 0, r + 0.26, half * 0.62, body).rotation.x = 0.25;
      box(0.26, 0.24, 0.3, mats.metal, 0.3, r + 0.16, half * 0.75, body);
      box(sh.W * 0.8, 0.06, 0.06, mats.metal, 0, r + 0.05, half + 0.26, body);
      wheelAt(r + 0.42, -0.12, 0.9);
      seatY = r + 0.14;
      man.position.z = half * 0.42;
    } else if (kind === 'mower') {
      // A hood in its paint in front, the cutting deck under it, a seat on a spring behind.
      box(sh.W * 0.62, 0.34, 0.75, mats.paint, 0, r + 0.3, -half * 0.75, body);
      box(0.3, 0.1, 0.06, mats.lightF, 0, r + 0.36, -half * 0.75 - 0.38, body);
      box(sh.W * 0.55, 0.08, sh.L * 0.8, mats.dark, 0, r + 0.08, 0, body);
      box(sh.W * 1.05, 0.1, 0.7, mats.urethane, 0, r * 0.55, -0.05, body);
      box(0.4, 0.08, 0.4, mats.dark, 0, r + 0.42, half * 0.55, body);
      box(0.4, 0.3, 0.07, mats.dark, 0, r + 0.6, half * 0.55 + 0.2, body);
      box(sh.W * 0.5, 0.3, 0.3, mats.paint, 0, r + 0.25, half + 0.05, body);
      wheelAt(r + 0.78, -0.12, 0.6);
      seatY = r + 0.5;
      man.position.z = half * 0.5;
    } else {
      // A golf cart: a floor, a cowl in front, a bench, a roof on four posts, the bags' well behind.
      box(sh.W * 0.9, 0.1, sh.L * 0.92, mats.dark, 0, r + 0.1, 0, body);
      box(sh.W * 0.9, 0.4, 0.5, mats.paint, 0, r + 0.36, -half - 0.05, body);
      for (const s of [-1, 1]) box(0.14, 0.08, 0.05, mats.lightF, s * 0.36, r + 0.42, -half - 0.31, body);
      box(sh.W * 0.86, 0.12, 0.45, mats.urethane, 0, r + 0.5, half * 0.3, body);
      box(sh.W * 0.86, 0.4, 0.1, mats.urethane, 0, r + 0.74, half * 0.3 + 0.24, body);
      box(sh.W * 0.9, 0.36, 0.5, mats.paint, 0, r + 0.36, half + 0.02, body);
      for (const s of [-1, 1]) for (const z of [-half * 0.55, half * 0.75]) box(0.05, 1.25, 0.05, mats.metal, s * (W2 - 0.08), r + 1.0, z, body);
      box(sh.W * 1.02, 0.06, sh.L * 0.7, mats.paint, 0, r + 1.64, half * 0.1, body);
      wheelAt(r + 0.86, -half * 0.45, 0.6);
      seatY = r + 0.58;
      man.position.z = half * 0.3;
      man.position.x = -0.22;
    }
  } else {
    // A board. Three of them: a street board with a nose and a tail turned up; a long pintail that is flat; an
    // electric one, black, with a battery under it and fat wheels.
    const long = model.id === 'longboard';
    const W = long ? 0.25 : 0.23;
    const axle = r;
    deckY = r * 2 + 0.035;
    const geo = deckGeometry(sh.L, W, long ? { nose: 0.012, tail: 0, taper: 0.5 } : electric ? { nose: 0.02, tail: 0.035 } : { nose: 0.06, tail: 0.055, flat: half + 0.03 });
    const deck = new THREE.Mesh(geo, [long ? mats.wood : mats.grip, electric ? mats.dark : long ? mats.paint : mats.paint]);
    deck.position.y = deckY - 0.016;
    deck.castShadow = true;
    rig.add(deck);
    // A stripe of the paint down a long board's wood; a stripe across the grip of the others, so it is his.
    if (long) box(0.05, 0.004, sh.L * 0.7, mats.paint, 0, deckY + 0.001, -0.04, rig);
    else box(W * 0.9, 0.004, 0.05, electric ? mats.paint : mats.urethane, 0, deckY + 0.001, 0.02, rig);
    if (electric) box(W * 0.8, 0.05, sh.wb * 0.55, mats.grip, 0, deckY - 0.045, 0, rig);
    for (const z of [-half, half]) {
      box(0.08, 0.014, 0.1, mats.metal, 0, deckY - 0.024, z, rig);
      box(0.045, deckY - 0.03 - axle, 0.045, mats.metal, 0, (deckY - 0.03 + axle) / 2, z, rig);
      box(W + 0.03, 0.028, 0.03, mats.metal, 0, axle, z, rig);
      for (const s of [-1, 1]) wheels.push(wheel(r, 0.05, mats, s * (W / 2 + 0.012), r, z, rig, electric ? mats.paint : mats.urethane));
    }
  }

  let spin = 0;
  let paddleT = 0;
  let afloat = 0;
  let fallen = 0;
  let pushAmt = 0;
  let airAmt = 0;
  let airT = 0;
  let land = 0;
  let sway = 0;
  // A trick in the air (Robin, 2026-11-21: "do a trick if tapping again while in air"): which, and how far
  // through it he is (seconds). A board turns under his feet; a bicycle or a kick-scooter goes once round with him.
  const TRICKS = kind === 'board' ? [['Kickflip', 0.36], ['Shove-it', 0.34], ['Heelflip', 0.36]] : [['360', 0.42]];
  let trick = null;
  let trickN = 0;
  const P = {};
  const top = (model.stats.top || 20) / 3.6;
  // How far apart his feet stand on a board: over the trucks.
  const spread = Math.asin(Math.max(0.2, Math.min(0.75, (half + 0.05 - TOY.hipX) / (TOY.thigh + TOY.shin))));

  /** The rider's joints for this moment. */
  function pose(speed, steer, dt, ex) {
    const sp = Math.min(1, Math.abs(speed) / top);
    const pushing = !!ex.push && !electric;
    pushAmt += ((pushing ? 1 : 0) - pushAmt) * Math.min(1, dt * 7);
    airAmt += ((ex.flying ? 1 : 0) - airAmt) * Math.min(1, dt * 12);
    if (ex.flying) airT += dt;
    else {
      if (airT > 0.15) land = 1;
      airT = 0;
    }
    land = Math.max(0, land - dt * 3.5);
    sway += dt;
    const p = ex.push || 0;
    // The leg that kicks: back along the ground while it drives, then swung forward bent.
    const kick = p < 0.45 ? lerp(0.6, -0.75, p / 0.45) : lerp(-0.75, 0.6, ease((p - 0.45) / 0.55));
    const kickKnee = p < 0.45 ? 0.05 : Math.sin(((p - 0.45) / 0.55) * Math.PI) * 1.15;
    P.flat = true;
    P.scared = api.down;
    P.lean = 0;
    if (kind === 'board') {
      // Across the board, the knees bent: lower with the speed and in a turn, tucked up in the air, deep on landing.
      const c = 0.32 + 0.22 * sp + 0.16 * Math.abs(steer) * sp + 0.55 * airAmt + 0.5 * land;
      const k = kneeUnder(c);
      const a = 1 - pushAmt;
      const hipL = lerp(0.66, c, a);
      const kneeL = kneeUnder(hipL);
      P.hipL = hipL;
      P.kneeL = kneeL;
      P.hipR = lerp(kick, c, a);
      P.kneeR = lerp(kickKnee, k, a);
      P.spL = spread * a;
      P.spR = lerp(0.14, spread, a);
      P.y = standY(hipL, kneeL, P.spL);
      // The arms out for balance, one up and one down in a carve; swinging while he kicks.
      P.abL = lerp(0.3, 0.95 + steer * 0.4 + airAmt * 0.5, a);
      P.abR = lerp(0.3, 0.95 - steer * 0.4 + airAmt * 0.5, a);
      P.shL = lerp(-kick * 0.7, 0.1, a);
      P.shR = lerp(kick * 0.7, -0.1, a);
      P.elL = lerp(0.6, 0.3, a);
      P.elR = lerp(0.6, 0.3, a);
      P.spine = lerp(0.32, 0.12 + 0.22 * sp + 0.2 * land, a) + Math.sin(sway * 1.9) * 0.015;
      P.twist = 0.4 * a;
      P.headYaw = lerp(0.3, 1.2, a);
      man.rotation.y = lerp(-0.3, -Math.PI / 2 + 0.28, a);
      man.position.x = lerp(0.1, 0, a);
      man.position.z = lerp(-0.1, 0, a);
      man.position.y = deckY;
      // The nose comes up as he pops, and levels out.
      body.rotation.x = ex.flying ? 0.5 * Math.max(0, 1 - airT / 0.28) : 0;
      // The trick: the board alone turns, about its length (a flip) or flat (a shove-it); his feet lift clear.
      const tk = trick ? ease(Math.min(1, trick.t / trick.dur)) : 0;
      rig.rotation.z = trick && trick.name !== 'Shove-it' ? (trick.name === 'Heelflip' ? -1 : 1) * tk * Math.PI * 2 : 0;
      rig.rotation.y = trick && trick.name === 'Shove-it' ? tk * Math.PI : 0;
      if (trick) man.position.y = deckY + 0.16 * Math.sin(Math.min(1, trick.t / trick.dur) * Math.PI);
    } else if (kind === 'kick' || kind === 'cart') {
      // On the deck behind the bars, both hands on them; without a motor one leg kicks.
      const c = 0.18 + 0.1 * sp + 0.4 * land;
      const hipL = lerp(c, 0.5, pushAmt);
      const kneeL = kneeUnder(hipL);
      P.hipL = hipL;
      P.kneeL = kneeL;
      P.hipR = lerp(c + 0.12, kick, pushAmt);
      P.kneeR = lerp(kneeUnder(c + 0.12) + 0.1, kickKnee, pushAmt);
      P.spL = 0;
      P.spR = 0.1 * pushAmt;
      P.y = standY(hipL, kneeL);
      P.shL = 1.15;
      P.shR = 1.15;
      P.elL = 0.25;
      P.elR = 0.25;
      P.abL = 0.1 + steer * 0.2;
      P.abR = 0.1 - steer * 0.2;
      P.spine = 0.16 + 0.1 * sp;
      P.twist = -steer * 0.2;
      P.headYaw = -steer * 0.3;
      man.position.x = 0.09 * pushAmt;
      man.position.y = deckY;
    } else {
      // In a saddle. A bicycle's legs go round with the wheels; a moped's feet rest on its floor. In a go-kart
      // the legs lie out in front; on a mower and in a golf cart he sits as on a chair, his hands on the wheel.
      const bike = kind === 'bike';
      const turn = spin * 0.45;
      P.hipL = bike ? 1.0 + 0.38 * Math.sin(turn) : 1.3;
      P.hipR = bike ? 1.0 - 0.38 * Math.sin(turn) : 1.3;
      P.kneeL = bike ? 1.25 + 0.4 * Math.cos(turn) : 1.25;
      P.kneeR = bike ? 1.25 - 0.4 * Math.cos(turn) : 1.25;
      P.spL = 0.1;
      P.spR = 0.1;
      P.y = TOY.hipY;
      P.spine = bike ? 0.5 + 0.12 * sp : 0.2;
      P.shL = bike ? 1.5 : 1.3;
      P.shR = bike ? 1.5 : 1.3;
      P.elL = 0.2;
      P.elR = 0.2;
      P.abL = 0.12 + steer * 0.15;
      P.abR = 0.12 - steer * 0.15;
      P.twist = -steer * 0.15;
      P.headYaw = -steer * 0.3;
      P.headPitch = bike ? 0.3 : 0.1;
      if (kind === 'kart') {
        P.hipL = 1.5;
        P.hipR = 1.5;
        P.kneeL = 0.35;
        P.kneeR = 0.35;
        P.spine = -0.15;
        P.headPitch = 0;
      } else if (kind === 'mower' || kind === 'golf' || kind === 'tractor') {
        P.hipL = 1.4;
        P.hipR = 1.4;
        P.kneeL = 1.35;
        P.kneeR = 1.35;
        P.spine = 0.05;
        P.headPitch = 0;
      } else if (kind === 'mc') {
        P.spine = 0.45 + 0.2 * sp;
        P.shL = 1.45;
        P.shR = 1.45;
        P.headPitch = 0.35;
      }
      if (model.solid) {
        // Both hands on the wheel, turning with it.
        P.shL = 1.25 + steer * 0.25;
        P.shR = 1.25 - steer * 0.25;
        P.elL = 0.45;
        P.elR = 0.45;
        P.abL = -0.1;
        P.abR = -0.1;
      }
      // Miami's fun ones and the boats: how he sits in each.
      const sit = extra && extra.sit;
      if (sit === 'chair' || sit === 'kart') {
        P.hipL = P.hipR = sit === 'kart' ? 1.5 : 1.4;
        P.kneeL = P.kneeR = sit === 'kart' ? 0.4 : 1.35;
        P.spine = sit === 'kart' ? -0.15 : 0.05;
        P.headPitch = 0;
      } else if (sit === 'astride') {
        P.spine = 0.3 + 0.15 * sp;
        P.shL = 1.35 + steer * 0.2;
        P.shR = 1.35 - steer * 0.2;
        P.elL = P.elR = 0.3;
        P.abL = P.abR = 0.15;
        P.headPitch = 0.25;
      } else if (sit === 'chopper') {
        P.hipL = P.hipR = 1.5;
        P.kneeL = P.kneeR = 0.55;
        P.spine = -0.25;
        P.shL = 1.6 + steer * 0.2;
        P.shR = 1.6 - steer * 0.2;
        P.elL = P.elR = 0.15;
        P.abL = P.abR = 0.25;
        P.headPitch = -0.1;
      } else if (sit === 'paddle') {
        // In a kayak: his legs inside it, the paddle swung from side to side, faster the faster he goes.
        paddleT += dt * (1.6 + 4.5 * sp) * (Math.abs(speed) > 0.2 ? 1 : 0.15);
        const sw = Math.sin(paddleT);
        P.hipL = P.hipR = 1.5;
        P.kneeL = P.kneeR = 0.25;
        P.spine = 0.08;
        P.twist = sw * 0.35;
        P.shL = 1.1 + sw * 0.35;
        P.shR = 1.1 - sw * 0.35;
        P.elL = P.elR = 0.7;
        P.abL = P.abR = 0.25;
        P.headPitch = 0;
        extra.paddle.rotation.z = sw * 0.55;
        extra.paddle.rotation.y = Math.cos(paddleT) * 0.3;
      } else if (sit === 'pedal') {
        // In a pedal boat: he sits back and his legs go round.
        paddleT += dt * (1.5 + 6 * sp) * (Math.abs(speed) > 0.2 ? 1 : 0);
        P.hipL = 1.25 + 0.25 * Math.sin(paddleT);
        P.hipR = 1.25 - 0.25 * Math.sin(paddleT);
        P.kneeL = 0.9 + 0.35 * Math.cos(paddleT);
        P.kneeR = 0.9 - 0.35 * Math.cos(paddleT);
        P.spine = -0.12;
        P.shL = P.shR = 0.5;
        P.elL = P.elR = 0.5;
        P.headPitch = 0;
      } else if (sit === 'stand') {
        // At a yacht's wheel, on his feet.
        P.hipL = P.hipR = 0.08;
        P.kneeL = P.kneeR = 0.1;
        P.spine = 0.05;
        P.y = standY(0.08, 0.1);
        P.headPitch = 0;
      }
      if (sit === 'stand') man.position.y = seatY;
      else hipsAt(seatY, P.y);
    }
    doll.pose(P);
    // Once round, bicycle and all.
    if (kind !== 'board') body.rotation.y = trick ? ease(Math.min(1, trick.t / trick.dur)) * Math.PI * 2 : 0;
    if (trick) {
      trick.t += dt;
      if (trick.t >= trick.dur) {
        api.landed = trick.name;
        trick = null;
      }
    }
  }

  const api = {
    group,
    model,
    look,
    materials: mats,
    doll,
    setNight(night) {
      mats.lightF.emissiveIntensity = 0.3 + night * 3;
      mats.lightR.emissiveIntensity = 0.3 + night * 1.8;
    },
    /** A small vehicle shows no dirt and no scuffs (there is nothing to wash on a skateboard). */
    setDirt() {},
    setCondition() {},
    /**
     * The wheels turn, the bars with the steering, the whole of it leans into the turn, and the rider moves with
     * it. `ex`: { push (0..1 through a kick, 0 when he is not pushing), flying }.
     */
    roll(speed, steer, dt, ex = {}) {
      spin -= (speed * dt) / Math.max(0.05, r);
      for (const w of wheels) w.rotation.x = spin;
      if (fork) fork.rotation.y = -steer * 0.5;
      for (const f of forks) f.rotation.y = -steer * 0.5;
      // A board is steered by leaning: it leans far, and at a walking pace already.
      // What spins by its engine (an airboat's propeller) and what its wind turns (its rudders).
      if (extra && extra.spin) extra.spin.rotation.z += dt * (9 + Math.abs(speed) * 2.5);
      if (extra && extra.rudder) extra.rudder.rotation.y = -steer * 0.5;
      // A boat rides the water: it rocks gently lying still, lifts its bow as it gathers speed and banks into
      // its turns.
      if (model.water) {
        afloat += dt;
        const sp = Math.min(1, Math.abs(speed) / ((model.stats.top || 20) / 3.6));
        const calm = 1 - sp * 0.6;
        body.position.y = Math.sin(afloat * 1.7) * (extra.bob ?? 0.04) * calm + sp * (extra.trim ?? 0.05) * 0.8;
        body.rotation.x = (extra.trim ?? 0.05) * Math.sin(sp * Math.PI * 0.75) * 1.6 + Math.sin(afloat * 1.3 + 1) * 0.012 * calm;
      }
      const lean = model.water
        ? -steer * Math.min(1, Math.abs(speed) / 6) * (kind === 'jetski' ? 0.32 : kind === 'yacht' ? 0.05 : 0.18) + Math.sin(afloat * 1.1) * 0.015
        : model.solid ? 0 : -steer * Math.min(1, Math.abs(speed) / (kind === 'board' ? 3.5 : 6)) * (kind === 'board' ? 0.4 : kind === 'mc' ? 0.45 : 0.3);
      fallen += ((api.down ? 1 : 0) - fallen) * Math.min(1, dt * 9);
      api.lean = lean * (1 - fallen) + 1.35 * fallen;
      pose(speed, steer, dt, ex);
    },
    /** Starts a trick (in the air); returns its name, or null when one is already on. */
    trick() {
      if (trick) return null;
      const [name, dur] = TRICKS[trickN++ % TRICKS.length];
      trick = { name, dur, t: 0 };
      return name;
    },
    /** True while a trick is not yet done; `cancel` drops it (he landed in the middle of it). */
    get tricking() {
      return !!trick;
    },
    /** He is down on the ground: a trick mostly done counts as done (true); one barely begun is dropped (false). */
    cancelTrick() {
      const ok = trick && trick.t / trick.dur >= 0.6;
      if (ok) api.landed = trick.name;
      trick = null;
      return !!ok;
    },
    landed: null, // the name of the trick just done, until read
    /** The rider comes off (a hard hit) or is up again. */
    fall(on) {
      api.down = !!on;
    },
    down: false,
    lean: 0,
    dispose() {
      group.traverse((o) => {
        if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      });
      for (const m of Object.values(mats)) m.dispose();
      doll.dispose();
    },
  };
  pose(0, 0, 0.016, {});
  return api;
}

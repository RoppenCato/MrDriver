// Everybody on foot ("På gatan"; Robin, 2026-11-20: "make a nicer character model and better models for people
// walking around"): the hero, the people of the town and the aliens are one kind of figure, a body with knees and
// elbows, drawn from a look (data/looks.js) and a pose. A figure is some twenty parts; each kind of part is one
// instanced mesh for everybody, so forty people cost sixteen draws, not eight hundred. The pose is plain sums: a
// stride for walking and running, and on top of it a punch, a kick, a blow taken, a fall, an alien's wind-up.
// A stand-in in the game's own shapes until Walter, AD has drawn the hero (docs/requests).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALIENS } from '../data/aliens.js';

const CAP = 72; // figures at once

// The body's measures, metres, for a person of 1.75 m.
const HIP_Y = 0.93;
const HIP_X = 0.095;
const THIGH = 0.43;
const SHIN = 0.42;
const WAIST = 0.05; // from the hips' joint up to where the chest starts
const CHEST = 0.5;
const SHOULDER_X = 0.2;
const SHOULDER_Y = 0.43;
const UPPER = 0.28;
const FORE = 0.25;

function colored(g, r = 1, gr = 1, b = 1) {
  const src = g.index ? g.toNonIndexed() : g;
  const n = src.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    c[i * 3] = r;
    c[i * 3 + 1] = gr;
    c[i * 3 + 2] = b;
  }
  src.setAttribute('color', new THREE.BufferAttribute(c, 3));
  src.deleteAttribute('uv');
  return src;
}
const lathe = (pts, segs = 10) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);

/** The parts, each in a unit size with its joint at the origin; white, so the instance's colour paints it. */
function partGeometries() {
  const g = {};
  // A limb hangs down from its joint, a little thinner at the far end.
  g.limb = colored(lathe([[0, -1], [0.4, -1], [0.5, -0.2], [0.5, 0], [0, 0]], 8));
  g.ball = colored(new THREE.SphereGeometry(0.5, 7, 4));
  // The chest: waist, ribs, shoulders; flatter front to back than side to side.
  g.torso = colored(lathe([[0, 0], [0.4, 0], [0.44, 0.3], [0.5, 0.72], [0.46, 0.9], [0.3, 1], [0, 1]]).scale(1, 1, 0.58));
  g.hips = colored(lathe([[0, -1], [0.38, -1], [0.47, -0.55], [0.43, 0], [0, 0]]).scale(1, 1, 0.64));
  g.skirt = colored(lathe([[0, -1], [0.68, -1], [0.44, 0], [0, 0]]).scale(1, 1, 0.74));
  // The head, chin at the origin, with a neck under it and two dark eyes at the front (-z).
  const eye = (s) => colored(new THREE.SphereGeometry(0.07, 6, 4).scale(1, 1.25, 0.5).translate(s * 0.18, 0.62, -0.47), 0.1, 0.08, 0.08);
  g.head = mergeGeometries([
    colored(new THREE.SphereGeometry(0.5, 10, 8).scale(0.92, 1.1, 1).translate(0, 0.55, 0)),
    colored(new THREE.CylinderGeometry(0.2, 0.23, 0.4, 8).translate(0, -0.1, 0)),
    eye(-1),
    eye(1),
  ]);
  // Hair as a cap of the head's ball, tipped back so the forehead shows; long hair has more down the neck.
  const cap = () => new THREE.SphereGeometry(0.5, 12, 7, 0, Math.PI * 2, 0, 1.85).scale(1.06, 1.2, 1.14).rotateX(0.42).translate(0, 0.57, 0.03);
  g.hairShort = colored(cap());
  g.hairLong = mergeGeometries([colored(cap()), colored(new THREE.SphereGeometry(0.5, 8, 6).scale(0.98, 1.0, 0.5).translate(0, 0.2, 0.34))]);
  g.cap = mergeGeometries([
    colored(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, 1.5).scale(1.07, 1.16, 1.15).translate(0, 0.6, 0)),
    colored(new THREE.BoxGeometry(0.66, 0.05, 0.46).translate(0, 0.7, -0.66)),
  ]);
  // A shoe: the ankle at the origin, the toe forward and lower.
  const shoe = new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, -0.22);
  const sp = shoe.attributes.position;
  for (let i = 0; i < sp.count; i++) if (sp.getZ(i) < -0.5 && sp.getY(i) > -0.5) sp.setY(i, -0.45);
  shoe.computeVertexNormals();
  g.foot = colored(shoe);
  g.pack = colored(new THREE.BoxGeometry(1, 1, 1));
  // An alien's head: wide at the top, a narrow chin; its eyes are their own part, so they can glow.
  const ah = new THREE.SphereGeometry(0.5, 12, 10);
  const ap = ah.attributes.position;
  for (let i = 0; i < ap.count; i++) {
    const y = ap.getY(i) / 0.5;
    const k = y > 0 ? 1 + 0.38 * y : 1 + 0.4 * y;
    ap.setXYZ(i, ap.getX(i) * k, ap.getY(i) * 1.3, ap.getZ(i) * k * 0.95);
  }
  ah.computeVertexNormals();
  g.alienHead = mergeGeometries([colored(ah.translate(0, 0.6, 0)), colored(new THREE.CylinderGeometry(0.14, 0.18, 0.4, 6).translate(0, -0.1, 0))]);
  const alienEye = (s) => colored(new THREE.SphereGeometry(0.5, 8, 6).scale(0.36, 0.2, 0.14).rotateZ(s * -0.5).rotateY(s * -0.45).translate(s * 0.25, 0.64, -0.42));
  g.alienEyes = mergeGeometries([alienEye(-1), alienEye(1)]);
  // Claws: three spikes down from the wrist.
  const spike = (x) => colored(new THREE.ConeGeometry(0.16, 1, 5).rotateX(Math.PI).translate(x, -0.5, 0).rotateZ(x * 0.9));
  g.claw = mergeGeometries([spike(-0.32), spike(0), spike(0.32)]);
  g.shadow = colored(new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2));
  return g;
}

const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * The joints' angles for a figure. `st` is its stride ({ phase, amt (0 standing .. 1 moving), run (0 walk .. 1 run) }),
 * `f` what it does now: act ('jabL', 'jabR', 'kick', 'windup', 'strike', 'hurt' with actT 0..1), guard, panic,
 * morph (0 a person .. 1 an alien). Radians; a limb's angle is positive forward. Pure.
 */
export function poseOf(st, f = {}, out = {}) {
  const s = Math.sin(st.phase);
  const c = Math.cos(st.phase);
  const a = st.amt;
  const run = st.run;
  const A = (0.5 + 0.45 * run) * a;
  const P = out;
  P.hipL = s * A;
  P.hipR = -s * A;
  // A knee bends as its leg swings forward, most in the middle of the swing; a runner's far more.
  const bend = (0.75 + 0.85 * run) * a;
  P.kneeL = Math.max(0, c) ** 1.2 * bend + (0.06 + 0.2 * run) * a;
  P.kneeR = Math.max(0, -c) ** 1.2 * bend + (0.06 + 0.2 * run) * a;
  // The arms swing against the legs; a runner's are bent.
  P.shL = -s * A * 0.8;
  P.shR = s * A * 0.8;
  P.elL = 0.15 + (0.12 + 1.2 * run) * a + Math.max(0, -s) * 0.25 * a;
  P.elR = 0.15 + (0.12 + 1.2 * run) * a + Math.max(0, s) * 0.25 * a;
  P.abL = 0.07;
  P.abR = 0.07;
  P.spine = (0.04 + 0.2 * run) * a + Math.sin(st.breath || 0) * 0.012;
  P.twist = s * (0.07 + 0.08 * run) * a;
  P.headYaw = 0;
  P.headPitch = 0;
  // Up at mid stance, down as the foot lands.
  P.bob = (Math.abs(c) - 0.6) * (0.025 + 0.04 * run) * a;
  const m = f.morph || 0;
  if (m > 0) {
    // An alien goes hunched, its long arms hanging forward.
    P.spine += 0.3 * m;
    P.shL += 0.45 * m;
    P.shR += 0.45 * m;
    P.elL += 0.4 * m;
    P.elR += 0.4 * m;
    P.abL += 0.12 * m;
    P.abR += 0.12 * m;
  }
  if (f.panic) {
    // Hands in the air.
    P.shL = 2.6 + s * 0.2;
    P.shR = 2.6 - s * 0.2;
    P.elL = 0.5;
    P.elR = 0.5;
    P.abL = 0.5;
    P.abR = 0.5;
  }
  if (f.guard) {
    // Fists up.
    P.shL = 0.75;
    P.shR = 0.75;
    P.elL = 1.9;
    P.elR = 1.9;
    P.spine += 0.08;
  }
  const t = clamp01(f.actT || 0);
  if (f.act === 'jabL' || f.act === 'jabR') {
    // Out fast, back slower.
    const e = t < 0.38 ? ease(t / 0.38) : 1 - ease((t - 0.38) / 0.62);
    const right = f.act === 'jabR';
    P[right ? 'shR' : 'shL'] = 0.75 + 0.8 * e;
    P[right ? 'elR' : 'elL'] = 1.9 * (1 - e) + 0.08;
    P.twist = (right ? 0.5 : -0.5) * e;
    P.spine += 0.12 * e;
  } else if (f.act === 'kick') {
    const e = t < 0.4 ? ease(t / 0.4) : 1 - ease((t - 0.4) / 0.6);
    P.hipR = 1.45 * e;
    P.kneeR = 1.3 * (1 - e) * (t < 0.4 ? 1 : 0.3);
    P.hipL = -0.15 * e;
    P.kneeL = 0.2 * e;
    P.spine = -0.28 * e;
    P.abL = 0.6 * e + 0.07;
    P.abR = 0.6 * e + 0.07;
  } else if (f.act === 'windup') {
    // Both arms up and back, the body rearing: the warning before an alien's blow.
    const e = ease(t);
    P.shL = 0.4 + 2.4 * e;
    P.shR = 0.4 + 2.4 * e;
    P.elL = 0.5;
    P.elR = 0.5;
    P.abL = 0.3;
    P.abR = 0.3;
    P.spine = 0.3 - 0.5 * e;
  } else if (f.act === 'strike') {
    const e = ease(t);
    P.shL = 2.8 - 1.9 * e;
    P.shR = 2.8 - 1.9 * e;
    P.elL = 0.2;
    P.elR = 0.2;
    P.spine = -0.2 + 0.75 * e;
  } else if (f.act === 'hurt') {
    const e = 1 - ease(t);
    P.spine -= 0.4 * e;
    P.headPitch = -0.4 * e;
    P.abL += 0.6 * e;
    P.abR += 0.6 * e;
    P.shL -= 0.4 * e;
    P.shR -= 0.4 * e;
  }
  return P;
}

export function createFigures(scene, { shadows = false } = {}) {
  const geoms = partGeometries();
  const body = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const white = new THREE.Color(0xffffff);
  const per = { limb: 8, ball: 8, torso: 1, hips: 1, skirt: 1, head: 1, hairShort: 1, hairLong: 1, cap: 1, foot: 2, pack: 1, alienHead: 1, alienEyes: 1, claw: 2, shadow: 1 };
  const parts = {};
  for (const [name, n] of Object.entries(per)) {
    const mesh = new THREE.InstancedMesh(geoms[name], name === 'alienEyes' ? glow : name === 'shadow' ? dark : body, CAP * n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, white);
    mesh.frustumCulled = false;
    mesh.castShadow = shadows && name !== 'shadow' && name !== 'alienEyes';
    mesh.count = 0;
    scene.add(mesh);
    parts[name] = { mesh, n: 0, cap: CAP * n };
  }

  // The working matrices.
  const E = new THREE.Euler(0, 0, 0, 'YXZ');
  const Q = new THREE.Quaternion();
  const V = new THREE.Vector3();
  const S = new THREE.Vector3();
  const ONE = new THREE.Vector3(1, 1, 1);
  const L = new THREE.Matrix4();
  const M = new THREE.Matrix4();
  const I = new THREE.Matrix4();
  const root = new THREE.Matrix4();
  const pelvis = new THREE.Matrix4();
  const chest = new THREE.Matrix4();
  const headM = new THREE.Matrix4();
  const j1 = new THREE.Matrix4();
  const j2 = new THREE.Matrix4();
  const j3 = new THREE.Matrix4();
  /** out = parent · move(x, y, z) · turn(rx about x, ry about y, rz about z) */
  const joint = (out, parent, x, y, z, rx = 0, ry = 0, rz = 0) => {
    Q.setFromEuler(E.set(rx, ry, rz));
    L.compose(V.set(x, y, z), Q, ONE);
    return out.multiplyMatrices(parent, L);
  };
  const put = (name, parent, sx, sy, sz, color, ox = 0, oy = 0, oz = 0) => {
    const part = parts[name];
    if (part.n >= part.cap) return;
    L.makeScale(sx, sy, sz);
    L.setPosition(ox, oy, oz);
    M.multiplyMatrices(parent, L);
    part.mesh.setMatrixAt(part.n, M);
    part.mesh.setColorAt(part.n, color);
    part.n++;
  };

  // A look's colours as THREE colours, made once.
  const palettes = new WeakMap();
  const paletteOf = (look) => {
    let p = palettes.get(look);
    if (!p) {
      const C = (hex) => new THREE.Color(hex);
      p = { skin: C(look.skin), hair: C(look.hair), hat: C(look.hat), top: C(look.top), bottom: C(look.bottom), shoes: C(look.shoes), pack: C(look.packColor ?? 0x3b3f46) };
      palettes.set(look, p);
    }
    return p;
  };
  const alienSkin = Object.fromEntries(Object.entries(ALIENS).map(([k, v]) => [k, new THREE.Color(v.look.skin)]));
  const EYES = new THREE.Color(0x9dff5a);
  const GOO = new THREE.Color(0x58c43a);
  const skinC = new THREE.Color();
  const topC = new THREE.Color();
  const bottomC = new THREE.Color();
  const tmpC = new THREE.Color();

  const strides = new Map(); // id → { phase, amt, run, lift, breath, seen }
  const P = {};
  let stamp = 0;

  function one(f, dt, groundAt) {
    let st = strides.get(f.id);
    if (!st) {
      st = { phase: (f.phase || 0) * 1.7, amt: 0, run: 0, lift: f.lift ?? 0.02, breath: (f.phase || 0) * 3, y: null };
      strides.set(f.id, st);
    }
    st.seen = stamp;
    const look = f.look;
    const pal = paletteOf(look);
    const speed = Math.abs(f.speed || 0);
    const k = Math.min(1, dt * 12);
    st.amt += ((speed > 0.15 ? 1 : 0) - st.amt) * k;
    st.run += ((speed > 3.2 ? 1 : 0) - st.run) * Math.min(1, dt * 8);
    const h = look.h || 1;
    st.phase += ((speed * dt) / ((1.45 + 1.05 * st.run) * h)) * Math.PI * 2;
    st.breath += dt * 1.7;
    // The kerb is stepped up and down, not jumped.
    st.lift += ((f.lift ?? 0.02) - st.lift) * Math.min(1, dt * 14);
    poseOf(st, f, P);

    const m = clamp01(f.morph || 0);
    const al = f.kind ? ALIENS[f.kind].look : null;
    const grow = al ? 1 + (al.scale - 1) * m : 1;
    const wide = al ? 1 + (al.width - 1) * m : 1;
    const arm = al ? 1 + (al.arm - 1) * m : 1;
    const down = clamp01(f.down || 0);
    const melt = clamp01(f.melt || 0);
    const w = (look.w || 1) * wide * grow * (1 + 0.5 * melt);
    const tall = h * grow * (1 - 0.93 * melt);
    const ground = (f.ground ?? groundAt(f.x, f.z)) + st.lift;
    const y = ground + (f.hop || 0) + P.bob * (1 - down) + 0.1 * down;

    // The colours: an alien's skin comes through, and its clothes go dull; falling apart, all of it goes green.
    skinC.copy(pal.skin);
    topC.copy(pal.top);
    bottomC.copy(pal.bottom);
    if (al && m > 0) {
      skinC.lerp(alienSkin[f.kind], m);
      topC.lerp(tmpC.copy(alienSkin[f.kind]).multiplyScalar(0.45), m * 0.55);
      bottomC.lerp(tmpC.copy(alienSkin[f.kind]).multiplyScalar(0.3), m * 0.5);
    }
    if (f.flash) {
      // A hit taken: white for a moment.
      skinC.lerp(white, f.flash * 0.7);
      topC.lerp(white, f.flash * 0.7);
      bottomC.lerp(white, f.flash * 0.7);
    }
    if (melt > 0) {
      skinC.lerp(GOO, melt);
      topC.lerp(GOO, melt);
      bottomC.lerp(GOO, melt);
    }

    put('shadow', I, 0.85 * w, 1, 0.85 * w, white, f.x, ground + 0.03, f.z);
    // The whole body: at its place, turned to its heading, fallen on its back by `down`.
    Q.setFromEuler(E.set(down * 1.5, -f.heading, 0));
    root.compose(V.set(f.x, y, f.z), Q, S.set(w, tall, w));
    joint(pelvis, root, 0, HIP_Y, 0);
    joint(chest, pelvis, 0, WAIST, 0, -P.spine, P.twist, 0);

    put('hips', pelvis, 0.39, 0.2, 0.39, bottomC, 0, WAIST + 0.02, 0);
    if (look.legs === 'skirt' && m < 0.5) put('skirt', pelvis, 0.38, 0.44, 0.38, bottomC, 0, 0, 0);
    put('torso', chest, 0.43, CHEST, 0.43, topC);
    if (look.pack && m < 0.5) put('pack', chest, 0.27, 0.34, 0.13, pal.pack, 0, 0.25, 0.185);

    // The legs.
    const thighC = look.legs === 'skirt' && m < 0.5 ? skinC : bottomC;
    const shinC = look.legs === 'long' ? bottomC : skinC;
    for (const side of [-1, 1]) {
      const hip = side < 0 ? P.hipL : P.hipR;
      const knee = side < 0 ? P.kneeL : P.kneeR;
      joint(j1, pelvis, side * HIP_X, 0, 0, hip, 0, 0);
      put('limb', j1, 0.175, THIGH, 0.18, thighC);
      joint(j2, j1, 0, -THIGH, 0, -knee, 0, 0);
      put('ball', j2, 0.135, 0.135, 0.14, thighC);
      put('limb', j2, 0.135, SHIN, 0.14, shinC);
      // The foot stays near flat whatever the leg does.
      joint(j3, j2, 0, -SHIN + 0.02, 0, (knee - hip) * 0.75, 0, 0);
      put('foot', j3, 0.105, 0.085, 0.26, pal.shoes);
    }

    // The arms.
    const sleeveC = look.sleeves === 'long' ? topC : skinC;
    for (const side of [-1, 1]) {
      const sh = side < 0 ? P.shL : P.shR;
      const ab = side < 0 ? P.abL : P.abR;
      const el = side < 0 ? P.elL : P.elR;
      joint(j1, chest, side * SHOULDER_X, SHOULDER_Y, 0, sh, 0, side * ab);
      put('ball', j1, 0.112, 0.112, 0.112, topC);
      put('limb', j1, 0.105, UPPER * arm, 0.11, topC);
      joint(j2, j1, 0, -UPPER * arm, 0, el, 0, 0);
      put('ball', j2, 0.088, 0.088, 0.088, sleeveC);
      put('limb', j2, 0.082, FORE * arm, 0.088, sleeveC);
      if (m < 1) put('ball', j2, 0.075 * (1 - m), 0.1 * (1 - m), 0.085 * (1 - m), skinC, 0, -FORE * arm - 0.03, 0);
      if (m > 0) put('claw', j2, 0.13 * m, 0.2 * m, 0.13 * m, skinC, 0, -FORE * arm, 0);
    }

    // The head: it may look at somebody (`headTo`, a bearing in the world), a little way round.
    let yaw = P.headYaw;
    if (f.headTo !== undefined && f.headTo !== null) {
      let d = f.headTo - f.heading;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      yaw = -Math.max(-1.25, Math.min(1.25, d));
    }
    joint(headM, chest, 0, CHEST, 0, P.spine * 0.6 - P.headPitch, yaw - P.twist, 0);
    if (m < 0.999) {
      const s = 1 - m;
      put('head', headM, 0.245 * s, 0.265 * s, 0.255 * s, skinC);
      if (look.hairStyle === 'short') put('hairShort', headM, 0.245 * s, 0.265 * s, 0.255 * s, pal.hair);
      else if (look.hairStyle === 'long') put('hairLong', headM, 0.245 * s, 0.265 * s, 0.255 * s, pal.hair);
      else if (look.hairStyle === 'cap') put('cap', headM, 0.245 * s, 0.265 * s, 0.255 * s, pal.hat);
      else if (look.hairStyle === 'beanie') put('hairShort', headM, 0.252 * s, 0.27 * s, 0.262 * s, pal.hat);
    }
    if (m > 0) {
      put('alienHead', headM, 0.3 * m, 0.3 * m, 0.3 * m, skinC);
      put('alienEyes', headM, 0.3 * m, 0.3 * m, 0.3 * m, melt > 0 ? tmpC.copy(EYES).multiplyScalar(1 - melt) : EYES);
    }
  }

  return {
    /**
     * Draws the figures of `list` this picture. Each: { id, x, z, heading, speed, look, lift (metres over the
     * ground: a pavement's height), ground (its own ground's height, when it is not `groundAt`'s), hop, act, actT, guard, panic, headTo, kind, morph, down, melt, flash, phase }.
     */
    draw(list, dt, groundAt) {
      stamp++;
      for (const p of Object.values(parts)) p.n = 0;
      let n = 0;
      for (const f of list) {
        if (n++ >= CAP) break;
        one(f, dt, groundAt);
      }
      for (const p of Object.values(parts)) {
        p.mesh.count = p.n;
        p.mesh.instanceMatrix.needsUpdate = true;
        if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
      }
      // A figure not drawn for a while forgets its stride.
      if (stamp % 240 === 0) for (const [id, st] of strides) if (stamp - st.seen > 240) strides.delete(id);
    },
    clear() {
      for (const p of Object.values(parts)) p.mesh.count = 0;
      strides.clear();
    },
    /** For the tests and the pane: the meshes by part. */
    parts,
  };
}

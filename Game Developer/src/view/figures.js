// Everybody on foot ("På gatan"; Robin, 2026-11-20: "make a nicer character model and better models for people
// walking around"): the hero, the people of the town and the aliens are one kind of figure, a body with knees and
// elbows, drawn from a look (data/looks.js) and a pose. A figure is some twenty parts; each kind of part is one
// instanced mesh for everybody, so forty people cost a draw a part, not eight hundred. The pose is plain sums: a
// stride for walking and running, and on top of it a punch, a kick, a blow taken, a fall, an alien's wind-up.
//
// The art direction is a style (Robin, same day, of the first figures: "Can you choose some more interesting art
// direction for characters? It looks very old time computer graphics now"). Three, each with its own measures,
// shapes and way of shading; the first is the one the game starts with (my pick, and Robin's when he saw the three:
// "Yeah 1 seems easier to play with also"):
//   toy    "Leksak": a big round head, a small body, mitten hands and big shoes; shaded in flat steps with a dark
//          line round it, like a vinyl toy or a drawn cartoon. It reads at 30 px and has a face.
//   comic  "Serie": a man's measures made bolder (wide shoulders, big fists and shoes), the same steps and an ink line.
//   facet  "Kantig": long and angular, every face flat, no line: cut paper.
// Stand-ins until Walter, AD has drawn the hero and the look (docs/requests): big work, Robin picks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALIENS } from '../data/aliens.js';

const CAP = 72; // figures at once
const OUTLINE_REACH = 46; // metres from the camera a figure still gets its line (further off it is a few pixels)

export const FIGURE_STYLES = ['toy', 'comic', 'facet'];
export const FIGURE_STYLE_NAMES = { toy: 'Leksak', comic: 'Serie', facet: 'Kantig' };

/**
 * A style's measures, metres. Joints: the hips' height and half width, the thigh, the shin, how far the chest
 * starts over the hips and how long it is, the shoulders, the upper arm and the forearm. Then the parts' sizes
 * ([x, z] for a limb's thickness, [x, y, z] for the rest; null: the style has no such part).
 */
const MEASURES = {
  toy: {
    hipY: 0.5, hipX: 0.09, thigh: 0.22, shin: 0.2, ankle: 0.035, waist: 0, chest: 0.47, shX: 0.215, shY: 0.345, upper: 0.19, fore: 0.17,
    thighW: [0.17, 0.18], shinW: [0.15, 0.16], knee: null, foot: [0.16, 0.115, 0.28],
    shoulder: null, upperW: [0.125, 0.13], elbow: null, foreW: [0.115, 0.12], hand: [0.14, 0.15, 0.14], handY: 0.02, claw: [0.17, 0.2, 0.17],
    torso: [0.46, 0.46], hips: null, hipsY: 0, skirt: [0.5, 0.3, 0.5], skirtY: 0.13, pack: [0.27, 0.3, 0.15], packAt: [0.2, 0.215],
    head: [0.6, 0.6, 0.58], headY: -0.035, beanie: 1.03, alien: 0.6, shadow: 0.9, stride: [0.95, 1.7],
    shade: 'toon', line: 0.02, ink: 0x241a2e,
  },
  comic: {
    hipY: 0.93, hipX: 0.105, thigh: 0.44, shin: 0.42, ankle: 0.04, waist: 0.05, chest: 0.5, shX: 0.275, shY: 0.42, upper: 0.28, fore: 0.26,
    thighW: [0.21, 0.215], shinW: [0.165, 0.17], knee: [0.165, 0.16, 0.17], foot: [0.15, 0.11, 0.36],
    shoulder: [0.16, 0.16, 0.16], upperW: [0.135, 0.14], elbow: [0.125, 0.125, 0.125], foreW: [0.135, 0.14], hand: [0.145, 0.165, 0.15], handY: 0.05, claw: [0.17, 0.24, 0.17],
    torso: [0.62, 0.54], hips: [0.4, 0.21, 0.4], hipsY: 0.07, skirt: [0.4, 0.46, 0.4], skirtY: 0, pack: [0.3, 0.36, 0.14], packAt: [0.26, 0.2],
    head: [0.33, 0.33, 0.335], headY: 0, beanie: 1.03, alien: 0.38, shadow: 0.9, stride: [1.45, 2.5],
    shade: 'toon', line: 0.019, ink: 0x0e0e14,
  },
  facet: {
    hipY: 0.99, hipX: 0.085, thigh: 0.48, shin: 0.46, ankle: 0.025, waist: 0.04, chest: 0.5, shX: 0.29, shY: 0.455, upper: 0.3, fore: 0.28,
    thighW: [0.19, 0.19], shinW: [0.14, 0.14], knee: null, foot: [0.11, 0.075, 0.3],
    shoulder: null, upperW: [0.12, 0.12], elbow: null, foreW: [0.1, 0.1], hand: [0.1, 0.13, 0.1], handY: 0.05, claw: [0.14, 0.22, 0.14],
    torso: [0.6, 0.56], hips: [0.34, 0.17, 0.34], hipsY: 0.05, skirt: [0.36, 0.5, 0.36], skirtY: 0, pack: [0.26, 0.34, 0.12], packAt: [0.27, 0.17],
    head: [0.26, 0.29, 0.27], headY: 0.02, beanie: 1.04, alien: 0.36, shadow: 0.75, stride: [1.5, 2.6],
    shade: 'flat', line: 0, ink: 0,
  },
};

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
const ball = (w = 10, h = 8) => new THREE.SphereGeometry(0.5, w, h);
const DARK = [0.05, 0.04, 0.07];

/** A box with rounded edges and corners: a ball blown up and cut to the box. */
function roundBox(k = 1.4) {
  const g = ball(10, 8);
  const p = g.attributes.position;
  const cut = (v) => Math.max(-0.5, Math.min(0.5, v * k));
  for (let i = 0; i < p.count; i++) p.setXYZ(i, cut(p.getX(i)), cut(p.getY(i)), cut(p.getZ(i)));
  g.computeVertexNormals();
  return g;
}

/** A shoe as a rounded lump with a flat sole: the ankle at the origin, the sole one down, the toe forward (-z). */
function sneaker() {
  const g = ball(9, 7);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = Math.max(-0.28, p.getY(i));
    // The toe is lower than the instep.
    const z = p.getZ(i);
    p.setXYZ(i, p.getX(i), ((y + 0.28) / 0.78) * (z < -0.1 ? 0.78 : 1) - 1, z * 1.0 - 0.2);
  }
  g.computeVertexNormals();
  return g;
}

/** An alien's head: wide at the top, a narrow chin, on a thin neck; `sharp` makes it of few flat faces. */
function alienHead(sharp) {
  const g = sharp ? new THREE.IcosahedronGeometry(0.5, 1) : ball(12, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 0.5;
    const k = y > 0 ? 1 + 0.42 * y : 1 + 0.45 * y;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * 1.3, p.getZ(i) * k * 0.95);
  }
  g.computeVertexNormals();
  return mergeGeometries([colored(g.translate(0, 0.6, 0)), colored(new THREE.CylinderGeometry(0.13, 0.17, 0.4, 6).translate(0, -0.1, 0))]);
}

/** The parts of a style, each in a unit size with its joint at the origin; white, so the instance's colour paints it. */
function partGeometries(style) {
  const g = {};
  g.shadow = colored(new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2));
  // The eyes once more, white and a hair in front of the face: lit green when a hidden alien watches him.
  const lit = (s, w, h, x, y, z) => colored(ball(8, 6).scale(w, h, 0.05).rotateY(s * -0.42).translate(s * x, y, z));
  g.glint = style === 'toy' ? mergeGeometries([lit(-1, 0.17, 0.26, 0.2, 0.41, -0.455), lit(1, 0.17, 0.26, 0.2, 0.41, -0.455)])
    : style === 'comic' ? mergeGeometries([lit(-1, 0.15, 0.15, 0.18, 0.6, -0.47), lit(1, 0.15, 0.15, 0.18, 0.6, -0.47)])
    : mergeGeometries([lit(-1, 0.22, 0.1, 0.19, 0.62, -0.45), lit(1, 0.22, 0.1, 0.19, 0.62, -0.45)]);
  if (style === 'facet') {
    // Cut paper: few faces, every one flat.
    g.limb = colored(new THREE.CylinderGeometry(0.5, 0.3, 1, 4).rotateY(Math.PI / 4).translate(0, -0.5, 0));
    g.ball = colored(new THREE.OctahedronGeometry(0.5, 0));
    g.torso = colored(new THREE.CylinderGeometry(0.5, 0.29, 1, 6).translate(0, 0.5, 0).scale(1, 1, 0.52));
    g.hips = colored(new THREE.CylinderGeometry(0.42, 0.5, 1, 6).translate(0, -0.5, 0).scale(1, 1, 0.58));
    g.skirt = colored(new THREE.CylinderGeometry(0.42, 0.85, 1, 6).translate(0, -0.5, 0).scale(1, 1, 0.72));
    g.head = mergeGeometries([
      colored(new THREE.IcosahedronGeometry(0.5, 0).scale(0.92, 1.15, 0.96).translate(0, 0.575, 0)),
      colored(new THREE.CylinderGeometry(0.17, 0.2, 0.4, 4).translate(0, -0.1, 0)),
    ]);
    const eye = (s) => colored(new THREE.OctahedronGeometry(0.5, 0).scale(0.2, 0.08, 0.05).rotateZ(s * -0.2).translate(s * 0.19, 0.62, -0.43), ...DARK);
    g.face = mergeGeometries([eye(-1), eye(1)]);
    const top = () => new THREE.CylinderGeometry(0.4, 0.56, 0.42, 6).translate(0, 0.99, 0.07);
    g.hairShort = colored(top());
    g.hairLong = mergeGeometries([colored(top()), colored(new THREE.BoxGeometry(0.96, 0.85, 0.3).translate(0, 0.5, 0.43))]);
    g.cap = mergeGeometries([colored(new THREE.CylinderGeometry(0.44, 0.55, 0.32, 6).translate(0, 1.0, 0.02)), colored(new THREE.BoxGeometry(0.62, 0.05, 0.46).translate(0, 0.88, -0.66))]);
    const shoe = new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, -0.22);
    const sp = shoe.attributes.position;
    for (let i = 0; i < sp.count; i++) if (sp.getZ(i) < -0.5 && sp.getY(i) > -0.5) sp.setY(i, -0.6);
    g.foot = colored(shoe);
    g.pack = colored(new THREE.BoxGeometry(1, 1, 1));
    g.alienHead = alienHead(true);
    const alienEye = (s) => colored(new THREE.OctahedronGeometry(0.5, 0).scale(0.4, 0.18, 0.12).rotateZ(s * -0.5).rotateY(s * -0.45).translate(s * 0.26, 0.64, -0.42));
    g.alienEyes = mergeGeometries([alienEye(-1), alienEye(1)]);
    const spike = (x) => colored(new THREE.ConeGeometry(0.16, 1, 3).rotateX(Math.PI).translate(x, -0.5, 0).rotateZ(x * 0.9));
    g.claw = mergeGeometries([spike(-0.32), spike(0), spike(0.32)]);
    return g;
  }
  const toy = style === 'toy';
  g.ball = colored(ball(8, 6));
  g.pack = colored(roundBox());
  g.foot = colored(sneaker());
  g.alienHead = alienHead(false);
  const alienEye = (s) => colored(ball(8, 6).scale(toy ? 0.42 : 0.36, toy ? 0.27 : 0.2, 0.14).rotateZ(s * -0.5).rotateY(s * -0.45).translate(s * 0.26, 0.64, -0.42));
  g.alienEyes = mergeGeometries([alienEye(-1), alienEye(1)]);
  const spike = (x) => colored(new THREE.ConeGeometry(toy ? 0.2 : 0.16, 1, 5).rotateX(Math.PI).translate(x, -0.5, 0).rotateZ(x * 0.9));
  g.claw = mergeGeometries([spike(-0.32), spike(0), spike(0.32)]);
  if (toy) {
    // A vinyl toy: every limb a little sausage with round ends, the body a pear, the head a big ball.
    g.limb = colored(lathe([[0, -1.03], [0.28, -1.0], [0.45, -0.9], [0.5, -0.72], [0.5, -0.14], [0.44, -0.03], [0.28, 0.04], [0, 0.06]], 6));
    g.torso = colored(lathe([[0, -0.07], [0.3, -0.05], [0.45, 0.05], [0.5, 0.28], [0.47, 0.6], [0.38, 0.86], [0.22, 0.98], [0, 1]], 8).scale(1, 1, 0.78));
    g.hips = colored(ball(6, 4));
    g.skirt = colored(lathe([[0, -1], [0.72, -1], [0.68, -0.88], [0.42, -0.02], [0, 0]], 10).scale(1, 1, 0.84));
    g.head = colored(ball(12, 8).scale(1, 0.92, 0.95).translate(0, 0.46, 0));
    // Two tall dark eyes with a glint each, set wide and low: that is the face.
    const eye = (s) => colored(ball(8, 6).scale(0.15, 0.235, 0.06).rotateY(s * -0.42).translate(s * 0.2, 0.41, -0.44), ...DARK);
    const glint = (s) => colored(ball(6, 4).scale(0.05, 0.07, 0.025).rotateY(s * -0.42).translate(s * 0.2 + 0.035, 0.48, -0.47));
    g.face = mergeGeometries([eye(-1), eye(1), glint(-1), glint(1)]);
    const hairCap = () => new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, 1.75).scale(1.08, 1.02, 1.05).rotateX(0.5).translate(0, 0.48, 0.035);
    g.hairShort = mergeGeometries([colored(hairCap()), colored(ball(8, 6).scale(0.42, 0.2, 0.34).rotateX(-0.3).translate(0.1, 0.9, -0.24))]);
    g.hairLong = mergeGeometries([colored(hairCap()), colored(ball(10, 7).scale(1.16, 0.8, 0.72).translate(0, 0.3, 0.2))]);
    g.cap = mergeGeometries([
      colored(new THREE.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, 1.42).scale(1.07, 1.02, 1.05).translate(0, 0.5, 0)),
      colored(ball(8, 5).scale(0.62, 0.07, 0.46).translate(0, 0.6, -0.58)),
    ]);
    return g;
  }
  // The comic: a man's shapes made bolder; a chest like a wedge, limbs that taper, a chin.
  g.limb = colored(lathe([[0, -1], [0.34, -1], [0.4, -0.9], [0.5, -0.3], [0.5, -0.05], [0.4, 0.03], [0, 0.05]], 6));
  g.torso = colored(lathe([[0, 0], [0.3, 0], [0.33, 0.22], [0.44, 0.62], [0.5, 0.82], [0.44, 0.95], [0.26, 1], [0, 1]]).scale(1, 1, 0.56));
  g.hips = colored(lathe([[0, -1], [0.38, -1], [0.47, -0.55], [0.43, 0], [0, 0]]).scale(1, 1, 0.64));
  g.skirt = colored(lathe([[0, -1], [0.68, -1], [0.44, 0], [0, 0]]).scale(1, 1, 0.74));
  const skull = ball(12, 9);
  const kp = skull.attributes.position;
  // A jaw: narrower towards the chin.
  for (let i = 0; i < kp.count; i++) {
    const y = kp.getY(i) / 0.5;
    if (y < 0) kp.setX(i, kp.getX(i) * (1 + 0.28 * y));
  }
  skull.computeVertexNormals();
  g.head = mergeGeometries([colored(skull.scale(0.92, 1.1, 1).translate(0, 0.55, 0)), colored(new THREE.CylinderGeometry(0.2, 0.24, 0.4, 8).translate(0, -0.1, 0))]);
  const eye = (s) => colored(ball(8, 6).scale(0.13, 0.13, 0.05).rotateY(s * -0.4).translate(s * 0.18, 0.6, -0.455), ...DARK);
  const brow = (s) => colored(new THREE.BoxGeometry(0.26, 0.055, 0.05).rotateZ(s * -0.22).rotateY(s * -0.4).translate(s * 0.185, 0.76, -0.45), ...DARK);
  g.face = mergeGeometries([eye(-1), eye(1), brow(-1), brow(1)]);
  const cap = () => new THREE.SphereGeometry(0.5, 12, 7, 0, Math.PI * 2, 0, 1.85).scale(1.06, 1.2, 1.14).rotateX(0.42).translate(0, 0.57, 0.03);
  g.hairShort = mergeGeometries([colored(cap()), colored(ball(8, 6).scale(0.5, 0.26, 0.4).rotateX(-0.4).translate(0.08, 1.06, -0.28))]);
  g.hairLong = mergeGeometries([colored(cap()), colored(ball(8, 6).scale(1.02, 1.0, 0.52).translate(0, 0.2, 0.34))]);
  g.cap = mergeGeometries([
    colored(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, 1.5).scale(1.07, 1.16, 1.15).translate(0, 0.6, 0)),
    colored(ball(8, 5).scale(0.66, 0.07, 0.5).translate(0, 0.72, -0.64)),
  ]);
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
  if (f.carry) {
    // Both arms forward round a parcel.
    P.shL = 0.95;
    P.shR = 0.95;
    P.elL = 0.75;
    P.elR = 0.75;
    P.abL = -0.12;
    P.abR = -0.12;
    P.twist *= 0.3;
  }
  if (f.stiff) {
    // A hidden alien has not learnt to swing its arms: they hang still as it walks, and its shoulders do not turn.
    P.shL = 0.03;
    P.shR = 0.03;
    P.elL = 0.08;
    P.elR = 0.08;
    P.twist = 0;
  }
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

/** The line round a figure: each part drawn once more a little bigger, dark, only its inside faces. */
function outlineMaterial(thickness, ink) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { thickness: { value: thickness }, ink: { value: new THREE.Color(ink) } }]),
    vertexShader: `
      uniform float thickness;
      #include <fog_pars_vertex>
      void main() {
        vec3 n = normal;
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          mat3 im = mat3(instanceMatrix);
          n /= vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
          n = im * n;
          p = instanceMatrix * p;
        #endif
        vec4 mvPosition = modelViewMatrix * p;
        // Pushed out along its own way by the line's width, a little more far off so the line stays a line.
        mvPosition.xyz += normalize(normalMatrix * n) * thickness * (0.75 + 0.035 * -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 ink;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(ink, 1.0);
        #include <fog_fragment>
      }`,
    side: THREE.BackSide,
    fog: true,
  });
}

/** Light in three flat steps (a drawn look) for MeshToonMaterial. */
function toonSteps() {
  const t = new THREE.DataTexture(Uint8Array.from([150, 205, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

const PER = { limb: 8, ball: 8, torso: 1, hips: 1, skirt: 1, head: 1, face: 1, glint: 1, hairShort: 1, hairLong: 1, cap: 1, foot: 2, pack: 1, alienHead: 1, alienEyes: 1, claw: 2, shadow: 1 };
const NO_LINE = new Set(['face', 'glint', 'alienEyes', 'shadow']);

/**
 * `style`: 'toy' | 'comic' | 'facet'. `outline`: false leaves the dark line out (the lowest quality).
 */
export function createFigures(scene, { shadows = false, style = 'toy', outline = true } = {}) {
  const white = new THREE.Color(0xffffff);
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const faceMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  let parts = {};
  let Ms = MEASURES.toy;
  let now = null;
  let lines = outline;
  let owned = [];

  function build(name) {
    for (const p of Object.values(parts)) {
      scene.remove(p.mesh);
      if (p.line) scene.remove(p.line);
      p.mesh.dispose();
      if (p.line) p.line.dispose();
    }
    for (const o of owned) o.dispose();
    owned = [];
    now = MEASURES[name] ? name : 'toy';
    Ms = MEASURES[now];
    const geoms = partGeometries(now);
    const steps = Ms.shade === 'toon' ? toonSteps() : null;
    const body = Ms.shade === 'toon' ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const ink = lines && Ms.line > 0 ? outlineMaterial(Ms.line, Ms.ink) : null;
    owned.push(body, ...Object.values(geoms));
    if (steps) owned.push(steps);
    if (ink) owned.push(ink);
    parts = {};
    const make = (geometry, material, count) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    for (const [part, n] of Object.entries(PER)) {
      const mesh = make(geoms[part], part === 'alienEyes' || part === 'glint' ? glow : part === 'face' ? faceMat : part === 'shadow' ? dark : body, CAP * n);
      mesh.setColorAt(0, white);
      mesh.castShadow = shadows && !NO_LINE.has(part);
      // The line is drawn after the bodies, so it never shows through a nearer part.
      const line = ink && !NO_LINE.has(part) ? make(geoms[part], ink, CAP * n) : null;
      parts[part] = { mesh, line, n: 0, ln: 0, cap: CAP * n };
    }
  }
  build(style);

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
  let lined = true; // whether the figure being drawn is near enough for its line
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
    if (part.line && lined) part.line.setMatrixAt(part.ln++, M);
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
  const toneC = new THREE.Color();
  const BOX = new THREE.Color(0xb98a52);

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
    // Short legs take more steps for the same way.
    st.phase += ((speed * dt) / ((Ms.stride[0] + (Ms.stride[1] - Ms.stride[0]) * st.run) * h)) * Math.PI * 2;
    st.breath += dt * 1.7;
    // The kerb is stepped up and down, not jumped.
    st.lift += ((f.lift ?? 0.02) - st.lift) * Math.min(1, dt * 14);
    poseOf(st, f, P);

    const m = clamp01(f.morph || 0);
    const al = f.kind ? ALIENS[f.kind].look : null;
    // `big`: this one is more than its kind (a wanted alien).
    const grow = (al ? 1 + (al.scale - 1) * m : 1) * (f.big || 1);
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
      // `tone`: its own skin (a wanted alien is purple), else its kind's.
      const tone = f.tone ? toneC.setHex(f.tone) : alienSkin[f.kind];
      skinC.lerp(tone, m);
      topC.lerp(tmpC.copy(tone).multiplyScalar(0.45), m * 0.55);
      bottomC.lerp(tmpC.copy(tone).multiplyScalar(0.3), m * 0.5);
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

    put('shadow', I, Ms.shadow * w, 1, Ms.shadow * w, white, f.x, ground + 0.03, f.z);
    // The whole body: at its place, turned to its heading, fallen on its back by `down`.
    Q.setFromEuler(E.set(down * 1.5, -f.heading, 0));
    root.compose(V.set(f.x, y, f.z), Q, S.set(w, tall, w));
    joint(pelvis, root, 0, Ms.hipY, 0);
    joint(chest, pelvis, 0, Ms.waist, 0, -P.spine, P.twist, 0);

    if (Ms.hips) put('hips', pelvis, Ms.hips[0], Ms.hips[1], Ms.hips[2], bottomC, 0, Ms.hipsY, 0);
    if (look.legs === 'skirt' && m < 0.5) put('skirt', pelvis, Ms.skirt[0], Ms.skirt[1], Ms.skirt[2], bottomC, 0, Ms.skirtY, 0);
    put('torso', chest, Ms.torso[0], Ms.chest, Ms.torso[1], topC);
    if (look.pack && m < 0.5) put('pack', chest, Ms.pack[0], Ms.pack[1], Ms.pack[2], pal.pack, 0, Ms.packAt[0], Ms.packAt[1]);
    // A parcel carried in front of him, in both arms.
    if (f.carry) put('pack', chest, Ms.pack[0] * 1.15, Ms.pack[1] * 0.8, Ms.pack[0] * 0.9, BOX, 0, Ms.packAt[0] * 0.9, -Ms.packAt[1] * 1.35);

    // The legs.
    const thighC = look.legs === 'skirt' && m < 0.5 ? skinC : bottomC;
    const shinC = look.legs === 'long' ? bottomC : skinC;
    for (const side of [-1, 1]) {
      const hip = side < 0 ? P.hipL : P.hipR;
      const knee = side < 0 ? P.kneeL : P.kneeR;
      joint(j1, pelvis, side * Ms.hipX, 0, 0, hip, 0, 0);
      put('limb', j1, Ms.thighW[0], Ms.thigh, Ms.thighW[1], thighC);
      joint(j2, j1, 0, -Ms.thigh, 0, -knee, 0, 0);
      if (Ms.knee) put('ball', j2, Ms.knee[0], Ms.knee[1], Ms.knee[2], thighC);
      put('limb', j2, Ms.shinW[0], Ms.shin, Ms.shinW[1], shinC);
      // The foot stays near flat whatever the leg does.
      joint(j3, j2, 0, -Ms.shin + Ms.ankle, 0, (knee - hip) * 0.75, 0, 0);
      put('foot', j3, Ms.foot[0], Ms.foot[1], Ms.foot[2], pal.shoes);
    }

    // The arms.
    const sleeveC = look.sleeves === 'long' ? topC : skinC;
    for (const side of [-1, 1]) {
      const sh = side < 0 ? P.shL : P.shR;
      const ab = side < 0 ? P.abL : P.abR;
      const el = side < 0 ? P.elL : P.elR;
      joint(j1, chest, side * Ms.shX, Ms.shY, 0, sh, 0, side * ab);
      if (Ms.shoulder) put('ball', j1, Ms.shoulder[0], Ms.shoulder[1], Ms.shoulder[2], topC);
      put('limb', j1, Ms.upperW[0], Ms.upper * arm, Ms.upperW[1], topC);
      joint(j2, j1, 0, -Ms.upper * arm, 0, el, 0, 0);
      if (Ms.elbow) put('ball', j2, Ms.elbow[0], Ms.elbow[1], Ms.elbow[2], sleeveC);
      put('limb', j2, Ms.foreW[0], Ms.fore * arm, Ms.foreW[1], sleeveC);
      if (m < 1) put('ball', j2, Ms.hand[0] * (1 - m), Ms.hand[1] * (1 - m), Ms.hand[2] * (1 - m), skinC, 0, -Ms.fore * arm - Ms.handY, 0);
      if (m > 0) put('claw', j2, Ms.claw[0] * m, Ms.claw[1] * m, Ms.claw[2] * m, skinC, 0, -Ms.fore * arm, 0);
    }

    // The head: it may look at somebody (`headTo`, a bearing in the world), a little way round.
    let yaw = P.headYaw;
    if (f.headTo !== undefined && f.headTo !== null) {
      let d = f.headTo - f.heading;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      yaw = -Math.max(-1.25, Math.min(1.25, d));
    }
    joint(headM, chest, 0, Ms.chest + Ms.headY, 0, P.spine * 0.6 - P.headPitch, yaw - P.twist, 0);
    if (m < 0.999) {
      const s = 1 - m;
      const [hx, hy, hz] = Ms.head;
      put('head', headM, hx * s, hy * s, hz * s, skinC);
      if (m < 0.5) put('face', headM, hx * s, hy * s, hz * s, white);
      // A hidden alien's eyes light green for a moment when it watches him: a tell seen from near.
      if (f.glint > 0.02 && m < 0.5) put('glint', headM, hx * s, hy * s, hz * s, tmpC.copy(EYES).multiplyScalar(f.glint));
      if (look.hairStyle === 'short') put('hairShort', headM, hx * s, hy * s, hz * s, pal.hair);
      else if (look.hairStyle === 'long') put('hairLong', headM, hx * s, hy * s, hz * s, pal.hair);
      else if (look.hairStyle === 'cap') put('cap', headM, hx * s, hy * s, hz * s, pal.hat);
      else if (look.hairStyle === 'beanie') put('hairShort', headM, hx * s * Ms.beanie, hy * s * Ms.beanie, hz * s * Ms.beanie, pal.hat);
    }
    if (m > 0) {
      const a = Ms.alien * m;
      put('alienHead', headM, a, a, a, skinC);
      put('alienEyes', headM, a, a, a, melt > 0 ? tmpC.copy(EYES).multiplyScalar(1 - melt) : EYES);
    }
  }

  return {
    /**
     * Draws the figures of `list` this picture. Each: { id, x, z, heading, speed, look, lift (metres over the
     * ground: a pavement's height), ground (its own ground's height, when it is not `groundAt`'s), hop, act, actT,
     * guard, panic, headTo, kind, morph, down, melt, flash, phase }. `eye` is where the camera is ({ x, z }): a
     * figure far from it is drawn without its line.
     */
    draw(list, dt, groundAt, eye = null) {
      stamp++;
      for (const p of Object.values(parts)) {
        p.n = 0;
        p.ln = 0;
      }
      let n = 0;
      for (const f of list) {
        if (n++ >= CAP) break;
        lined = !eye || Math.hypot(f.x - eye.x, f.z - eye.z) < OUTLINE_REACH;
        one(f, dt, groundAt);
      }
      for (const p of Object.values(parts)) {
        p.mesh.count = p.n;
        p.mesh.instanceMatrix.needsUpdate = true;
        if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
        if (p.line) {
          p.line.count = p.ln;
          p.line.instanceMatrix.needsUpdate = true;
        }
      }
      // A figure not drawn for a while forgets its stride.
      if (stamp % 240 === 0) for (const [id, st] of strides) if (stamp - st.seen > 240) strides.delete(id);
    },
    clear() {
      for (const p of Object.values(parts)) {
        p.mesh.count = 0;
        if (p.line) p.line.count = 0;
      }
      strides.clear();
    },
    /** Another art direction, at once ('toy', 'comic', 'facet'); `withLine` false leaves the dark line out. */
    setStyle(name, withLine = lines) {
      if (name === now && withLine === lines) return;
      lines = withLine;
      build(name);
    },
    get style() {
      return now;
    },
    /** For the tests and the pane: the meshes by part. */
    get parts() {
      return parts;
    },
  };
}

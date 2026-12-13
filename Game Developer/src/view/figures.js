// Everybody with a body (Robin, 2026-11-21: "update the human models"): the people on the pavements and the rider of
// a bicycle, a board, a kick-scooter or a moped are one kind of figure. It is the toy look he picked for the street
// game (2026-11-20, of three looks on one page: "Yeah 1 seems easier to play with also"): a big round head, a small
// body, mitten hands and big shoes, shaded in flat steps with a dark line round it, like a vinyl toy. It reads at
// 30 px and it has a face. Brought over from the branch `gatan` (its view/figures.js), without the aliens.
//
// Two ways to draw it from the same parts and the same joints:
//   createFigures  the crowd: each kind of part is one instanced mesh for everybody (forty people, a draw a part).
//   createDoll     one figure as a tree of joints inside another model (the rider on his board), posed by angles.
// Stand-ins until Walter, AD has drawn the people; the measures and the colours are mine (Arthur, GD).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CAP = 80; // figures at once
const OUTLINE_REACH = 46; // metres from the camera a figure still gets its line (further off it is a few pixels)

/**
 * The toy's measures, metres: where the joints are, then each part's size. Slimmer and with a smaller head than
 * the street game's (Robin, 2026-11-21, of the rider on his phone: "Characters need to be a little slimmer and
 * smaller heads"): the head 0.46 where it was 0.6, the body and the limbs a sixth thinner, the legs a little
 * longer. How much is mine.
 */
export const TOY = {
  hipY: 0.58, hipX: 0.075, thigh: 0.26, shin: 0.24, ankle: 0.035, chest: 0.46, shX: 0.18, shY: 0.35, upper: 0.2, fore: 0.18,
  thighW: [0.14, 0.15], shinW: [0.125, 0.13], foot: [0.135, 0.105, 0.25],
  upperW: [0.105, 0.11], foreW: [0.095, 0.1], hand: [0.115, 0.125, 0.115], handY: 0.02,
  torso: [0.37, 0.39], skirt: [0.42, 0.32, 0.42], skirtY: 0.13, pack: [0.23, 0.27, 0.13], packAt: [0.2, 0.18],
  head: [0.46, 0.46, 0.45], headY: -0.03, beanie: 1.03, shadow: 0.72, stride: [1.05, 1.9],
  line: 0.018, ink: 0x241a2e,
};
const Ms = TOY;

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
const MOUTH = [0.42, 0.13, 0.12];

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
    const z = p.getZ(i);
    p.setXYZ(i, p.getX(i), ((y + 0.28) / 0.78) * (z < -0.1 ? 0.78 : 1) - 1, z * 1.0 - 0.2);
  }
  g.computeVertexNormals();
  return g;
}

let GEOMS = null;
/** The parts, each in a unit size with its joint at the origin; white, so its colour paints it. Made once. */
function partGeometries() {
  if (GEOMS) return GEOMS;
  const g = {};
  g.shadow = colored(new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2));
  g.ball = colored(ball(8, 6));
  g.pack = colored(roundBox());
  g.foot = colored(sneaker());
  // A vinyl toy: every limb a little sausage with round ends, the body a pear, the head a big ball.
  g.limb = colored(lathe([[0, -1.03], [0.28, -1.0], [0.45, -0.9], [0.5, -0.72], [0.5, -0.14], [0.44, -0.03], [0.28, 0.04], [0, 0.06]], 6));
  g.torso = colored(lathe([[0, -0.07], [0.3, -0.05], [0.45, 0.05], [0.5, 0.28], [0.47, 0.6], [0.38, 0.86], [0.22, 0.98], [0, 1]], 8).scale(1, 1, 0.78));
  g.skirt = colored(lathe([[0, -1], [0.72, -1], [0.68, -0.88], [0.42, -0.02], [0, 0]], 10).scale(1, 1, 0.84));
  g.head = colored(ball(12, 8).scale(1, 0.92, 0.95).translate(0, 0.46, 0));
  // The face (Robin, 2026-11-20: "Pedestrians with expressions"): two tall dark eyes with a glint each, set wide
  // and low, and a small smile. Startled: round white eyes with a small dark middle, and an open mouth.
  const eye = (s) => colored(ball(8, 6).scale(0.15, 0.235, 0.06).rotateY(s * -0.42).translate(s * 0.2, 0.41, -0.44), ...DARK);
  const glint = (s) => colored(ball(6, 4).scale(0.05, 0.07, 0.025).rotateY(s * -0.42).translate(s * 0.2 + 0.035, 0.48, -0.47));
  const smile = [-1, 0, 1].map((k) => colored(ball(6, 4).scale(0.075, 0.035, 0.03).rotateZ(k * 0.5).translate(k * 0.06, 0.2 + Math.abs(k) * 0.022, -0.475), ...MOUTH));
  g.face = mergeGeometries([eye(-1), eye(1), glint(-1), glint(1), ...smile]);
  const wide = (s) => colored(ball(8, 6).scale(0.22, 0.26, 0.06).rotateY(s * -0.42).translate(s * 0.2, 0.43, -0.44));
  const dot = (s) => colored(ball(6, 4).scale(0.075, 0.09, 0.03).rotateY(s * -0.42).translate(s * 0.2, 0.42, -0.468), ...DARK);
  g.faceScared = mergeGeometries([wide(-1), wide(1), dot(-1), dot(1), colored(ball(8, 6).scale(0.13, 0.15, 0.04).translate(0, 0.19, -0.47), ...MOUTH)]);
  const hairCap = () => new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, 1.75).scale(1.08, 1.02, 1.05).rotateX(0.5).translate(0, 0.48, 0.035);
  g.hairShort = mergeGeometries([colored(hairCap()), colored(ball(8, 6).scale(0.42, 0.2, 0.34).rotateX(-0.3).translate(0.1, 0.9, -0.24))]);
  g.hairLong = mergeGeometries([colored(hairCap()), colored(ball(10, 7).scale(1.16, 0.8, 0.72).translate(0, 0.3, 0.2))]);
  g.cap = mergeGeometries([
    colored(new THREE.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, 1.42).scale(1.07, 1.02, 1.05).translate(0, 0.5, 0)),
    colored(ball(8, 5).scale(0.62, 0.07, 0.46).translate(0, 0.6, -0.58)),
  ]);
  // A straw hat: a low crown with a band's worth of height and a wide flat brim all round.
  g.straw = mergeGeometries([
    colored(new THREE.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, 1.3).scale(1.04, 0.84, 1.04).translate(0, 0.58, 0)),
    colored(new THREE.CylinderGeometry(0.74, 0.8, 0.05, 16).translate(0, 0.64, -0.03)),
  ]);
  // A cigar in the corner of the mouth, its end glowing (the face is to -z).
  g.cigar = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.045, 0.05, 0.42, 6).rotateX(Math.PI / 2).translate(0.12, 0.18, -0.68), 0.36, 0.2, 0.1),
    colored(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 6).rotateX(Math.PI / 2).translate(0.12, 0.18, -0.91), 1.0, 0.45, 0.08),
  ]);
  // A helmet for the saddle: a shell over the top of the head, a small peak.
  g.helmet = mergeGeometries([
    colored(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, 1.6).scale(1.14, 1.1, 1.14).translate(0, 0.47, 0.01)),
    colored(ball(8, 5).scale(0.5, 0.06, 0.26).translate(0, 0.66, -0.55)),
  ]);
  // Shared by every figure: a model that holds one never disposes them.
  for (const x of Object.values(g)) x.userData.shared = true;
  GEOMS = g;
  return g;
}

const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * The joints' angles of somebody walking. `st` is the stride ({ phase, amt (0 standing .. 1 moving), run (0 walk ..
 * 1 run) }); `f.panic`: hands in the air. Radians; a limb's angle is positive forward. Pure.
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
  P.spL = 0;
  P.spR = 0;
  P.spine = (0.04 + 0.2 * run) * a + Math.sin(st.breath || 0) * 0.012;
  P.twist = s * (0.07 + 0.08 * run) * a;
  P.headYaw = 0;
  P.headPitch = 0;
  // Up at mid stance, down as the foot lands.
  P.bob = (Math.abs(c) - 0.6) * (0.025 + 0.04 * run) * a;
  if (f.panic) {
    P.shL = 2.6 + s * 0.2;
    P.shR = 2.6 - s * 0.2;
    P.elL = 0.5;
    P.elR = 0.5;
    P.abL = 0.5;
    P.abR = 0.5;
  }
  return P;
}

/**
 * How high the hips are over the soles for a leg bent so (the thigh `hip` forward, the shin `knee` back from it,
 * the leg `spread` out to its side): what a figure standing on a board is set down by.
 */
export function standY(hip, knee, spread = 0) {
  return (Ms.thigh * Math.cos(hip) + (Ms.shin - Ms.ankle) * Math.cos(hip - knee)) * Math.cos(spread) + Ms.foot[1];
}
/** The knee's bend that keeps the foot under the hip when the thigh goes `hip` forward. */
export function kneeUnder(hip) {
  return hip + Math.asin(Math.min(1, (Ms.thigh * Math.sin(hip)) / (Ms.shin - Ms.ankle)));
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

const PER = { limb: 8, ball: 2, torso: 1, skirt: 1, head: 1, face: 1, faceScared: 1, hairShort: 1, hairLong: 1, cap: 1, straw: 1, cigar: 1, foot: 2, pack: 1, shadow: 1 };
const NO_LINE = new Set(['face', 'faceScared', 'shadow']);

/** The crowd. `outline`: false leaves the dark line out (the lowest quality). */
export function createFigures(scene, { shadows = false, outline = true } = {}) {
  const white = new THREE.Color(0xffffff);
  const faceMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const dark = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const geoms = partGeometries();
  const steps = toonSteps();
  const body = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps });
  const ink = outline ? outlineMaterial(Ms.line, Ms.ink) : null;
  const parts = {};
  const make = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  for (const [part, n] of Object.entries(PER)) {
    const mesh = make(geoms[part], part.startsWith('face') ? faceMat : part === 'shadow' ? dark : body, CAP * n);
    mesh.setColorAt(0, white);
    mesh.castShadow = shadows && !NO_LINE.has(part);
    // The line is drawn after the bodies, so it never shows through a nearer part.
    const line = ink && !NO_LINE.has(part) ? make(geoms[part], ink, CAP * n) : null;
    parts[part] = { mesh, line, n: 0, ln: 0, cap: CAP * n };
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

  const strides = new Map(); // id → { phase, amt, run, breath, seen }
  const P = {};
  let stamp = 0;

  function one(f, dt, groundAt) {
    let st = strides.get(f.id);
    if (!st) {
      st = { phase: (f.phase || 0) * 1.7, amt: 0, run: 0, breath: (f.phase || 0) * 3 };
      strides.set(f.id, st);
    }
    st.seen = stamp;
    const look = f.look;
    const pal = paletteOf(look);
    const speed = Math.abs(f.speed || 0);
    st.amt += ((speed > 0.15 ? 1 : 0) - st.amt) * Math.min(1, dt * 12);
    st.run += ((speed > 3.2 ? 1 : 0) - st.run) * Math.min(1, dt * 8);
    const h = look.h || 1;
    // Short legs take more steps for the same way.
    st.phase += ((speed * dt) / ((Ms.stride[0] + (Ms.stride[1] - Ms.stride[0]) * st.run) * h)) * Math.PI * 2;
    st.breath += dt * 1.7;
    poseOf(st, f, P);

    const w = look.w || 1;
    const ground = groundAt(f.x, f.z) + (f.lift ?? 0.02);
    const y = ground + (f.hop || 0) + P.bob;

    put('shadow', I, Ms.shadow * w, 1, Ms.shadow * w, white, f.x, ground + 0.03, f.z);
    // Head over heels in the air (`tumble`) or on his back (`lie`): turned about the hips, which come down to the
    // ground as he lies.
    const lie = f.lie || 0;
    const turn = (f.tumble || 0) + lie * (Math.PI / 2);
    if (turn) {
      Q.setFromEuler(E.set(turn, -f.heading, 0));
      root.compose(V.set(f.x, y + Ms.hipY * h * (1 - lie) + 0.2 * lie, f.z), Q, S.set(w, h, w));
      root.multiply(L.makeTranslation(0, -Ms.hipY, 0));
    } else {
      Q.setFromEuler(E.set(0, -f.heading, 0));
      root.compose(V.set(f.x, y, f.z), Q, S.set(w, h, w));
    }
    joint(pelvis, root, 0, Ms.hipY, 0);
    joint(chest, pelvis, 0, 0, 0, -P.spine, P.twist, 0);

    if (look.legs === 'skirt') put('skirt', pelvis, Ms.skirt[0], Ms.skirt[1], Ms.skirt[2], pal.bottom, 0, Ms.skirtY, 0);
    put('torso', chest, Ms.torso[0], Ms.chest, Ms.torso[1], pal.top);
    if (look.pack) put('pack', chest, Ms.pack[0], Ms.pack[1], Ms.pack[2], pal.pack, 0, Ms.packAt[0], Ms.packAt[1]);

    const thighC = look.legs === 'skirt' ? pal.skin : pal.bottom;
    const shinC = look.legs === 'long' ? pal.bottom : pal.skin;
    for (const side of [-1, 1]) {
      const hip = side < 0 ? P.hipL : P.hipR;
      const knee = side < 0 ? P.kneeL : P.kneeR;
      joint(j1, pelvis, side * Ms.hipX, 0, 0, hip, 0, 0);
      put('limb', j1, Ms.thighW[0], Ms.thigh, Ms.thighW[1], thighC);
      joint(j2, j1, 0, -Ms.thigh, 0, -knee, 0, 0);
      put('limb', j2, Ms.shinW[0], Ms.shin, Ms.shinW[1], shinC);
      // The foot stays near flat whatever the leg does.
      joint(j3, j2, 0, -Ms.shin + Ms.ankle, 0, (knee - hip) * 0.75, 0, 0);
      put('foot', j3, Ms.foot[0], Ms.foot[1], Ms.foot[2], pal.shoes);
    }

    const sleeveC = look.sleeves === 'long' ? pal.top : pal.skin;
    for (const side of [-1, 1]) {
      const sh = side < 0 ? P.shL : P.shR;
      const ab = side < 0 ? P.abL : P.abR;
      const el = side < 0 ? P.elL : P.elR;
      joint(j1, chest, side * Ms.shX, Ms.shY, 0, sh, 0, side * ab);
      put('limb', j1, Ms.upperW[0], Ms.upper, Ms.upperW[1], pal.top);
      joint(j2, j1, 0, -Ms.upper, 0, el, 0, 0);
      put('limb', j2, Ms.foreW[0], Ms.fore, Ms.foreW[1], sleeveC);
      put('ball', j2, Ms.hand[0], Ms.hand[1], Ms.hand[2], pal.skin, 0, -Ms.fore - Ms.handY, 0);
    }

    joint(headM, chest, 0, Ms.chest + Ms.headY, 0, P.spine * 0.6 - P.headPitch, P.headYaw - P.twist, 0);
    const [hx, hy, hz] = Ms.head;
    put('head', headM, hx, hy, hz, pal.skin);
    put(f.panic ? 'faceScared' : 'face', headM, hx, hy, hz, white);
    if (look.hairStyle === 'short') put('hairShort', headM, hx, hy, hz, pal.hair);
    else if (look.hairStyle === 'long') put('hairLong', headM, hx, hy, hz, pal.hair);
    else if (look.hairStyle === 'cap') put('cap', headM, hx, hy, hz, pal.hat);
    else if (look.hairStyle === 'straw') put('straw', headM, hx, hy, hz, pal.hat);
    else if (look.hairStyle === 'beanie') put('hairShort', headM, hx * Ms.beanie, hy * Ms.beanie, hz * Ms.beanie, pal.hat);
    if (look.cigar) put('cigar', headM, hx, hy, hz, white);
  }

  return {
    /**
     * Draws the figures of `list` this picture. Each: { id, x, z, heading, speed, look, lift (metres over the
     * ground: a pavement's height), hop, panic, phase, tumble (radians head over heels), lie (0..1 on his back) }. `eye` is where the camera is ({ x, z }): a figure far
     * from it is drawn without its line.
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
    /** For the tests and the pane: the meshes by part. */
    get parts() {
      return parts;
    },
  };
}

/**
 * One figure as a tree of joints, to stand inside another model (the rider). `look` as data/looks.js gives it;
 * `hairStyle` may also be 'helmet'. `pose(P)` sets the joints: the angles of `poseOf`, and with them `spL`/`spR`
 * (a leg out to its side), `y` (the hips over the figure's own ground), `lean` (the whole body tipped to its right).
 */
export function createDoll(look, { outline = true, shadows = true } = {}) {
  const geoms = partGeometries();
  const steps = toonSteps();
  const group = new THREE.Group();
  const owned = [steps];
  const mat = (hex) => {
    const m = new THREE.MeshToonMaterial({ color: hex, gradientMap: steps });
    owned.push(m);
    return m;
  };
  const C = { skin: mat(look.skin), hair: mat(look.hair), hat: mat(look.hat), top: mat(look.top), bottom: mat(look.bottom), shoes: mat(look.shoes), pack: mat(look.packColor ?? 0x3b3f46) };
  const faceMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const ink = outline ? outlineMaterial(Ms.line, Ms.ink) : null;
  owned.push(faceMat);
  if (ink) owned.push(ink);
  const node = (parent, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.order = 'YXZ';
    parent.add(g);
    return g;
  };
  const part = (parent, name, material, sx, sy, sz, ox = 0, oy = 0, oz = 0) => {
    const m = new THREE.Mesh(geoms[name], material);
    m.scale.set(sx, sy, sz);
    m.position.set(ox, oy, oz);
    m.castShadow = shadows && !NO_LINE.has(name);
    parent.add(m);
    if (ink && !NO_LINE.has(name)) {
      const l = new THREE.Mesh(geoms[name], ink);
      l.scale.copy(m.scale);
      l.position.copy(m.position);
      parent.add(l);
    }
    return m;
  };
  const root = node(group);
  root.scale.set(look.w || 1, look.h || 1, look.w || 1);
  const pelvis = node(root, 0, Ms.hipY, 0);
  const chest = node(pelvis);
  part(chest, 'torso', C.top, Ms.torso[0], Ms.chest, Ms.torso[1]);
  if (look.pack) part(chest, 'pack', C.pack, Ms.pack[0], Ms.pack[1], Ms.pack[2], 0, Ms.packAt[0], Ms.packAt[1]);
  const legs = [-1, 1].map((side) => {
    const hip = node(pelvis, side * Ms.hipX, 0, 0);
    part(hip, 'limb', C.bottom, Ms.thighW[0], Ms.thigh, Ms.thighW[1]);
    const knee = node(hip, 0, -Ms.thigh, 0);
    part(knee, 'limb', look.legs === 'long' ? C.bottom : C.skin, Ms.shinW[0], Ms.shin, Ms.shinW[1]);
    const foot = node(knee, 0, -Ms.shin + Ms.ankle, 0);
    part(foot, 'foot', C.shoes, Ms.foot[0], Ms.foot[1], Ms.foot[2]);
    return { hip, knee, foot };
  });
  const arms = [-1, 1].map((side) => {
    const sh = node(chest, side * Ms.shX, Ms.shY, 0);
    part(sh, 'limb', C.top, Ms.upperW[0], Ms.upper, Ms.upperW[1]);
    const el = node(sh, 0, -Ms.upper, 0);
    part(el, 'limb', look.sleeves === 'long' ? C.top : C.skin, Ms.foreW[0], Ms.fore, Ms.foreW[1]);
    part(el, 'ball', C.skin, Ms.hand[0], Ms.hand[1], Ms.hand[2], 0, -Ms.fore - Ms.handY, 0);
    return { sh, el };
  });
  const head = node(chest, 0, Ms.chest + Ms.headY, 0);
  const [hx, hy, hz] = Ms.head;
  part(head, 'head', C.skin, hx, hy, hz);
  const face = part(head, 'face', faceMat, hx, hy, hz);
  const scared = part(head, 'faceScared', faceMat, hx, hy, hz);
  scared.visible = false;
  if (look.hairStyle === 'short') part(head, 'hairShort', C.hair, hx, hy, hz);
  else if (look.hairStyle === 'long') part(head, 'hairLong', C.hair, hx, hy, hz);
  else if (look.hairStyle === 'cap') part(head, 'cap', C.hat, hx, hy, hz);
  else if (look.hairStyle === 'straw') part(head, 'straw', C.hat, hx, hy, hz);
  else if (look.hairStyle === 'helmet') part(head, 'helmet', C.hat, hx, hy, hz);
  else if (look.hairStyle === 'beanie') part(head, 'hairShort', C.hat, hx * Ms.beanie, hy * Ms.beanie, hz * Ms.beanie);

  return {
    group,
    pose(P) {
      pelvis.position.y = P.y ?? Ms.hipY;
      root.rotation.z = P.lean || 0;
      chest.rotation.set(-(P.spine || 0), P.twist || 0, 0);
      legs.forEach((l, i) => {
        const side = i ? 1 : -1;
        const hip = (i ? P.hipR : P.hipL) || 0;
        const knee = (i ? P.kneeR : P.kneeL) || 0;
        const sp = (i ? P.spR : P.spL) || 0;
        l.hip.rotation.set(hip, 0, side * sp);
        l.knee.rotation.x = -knee;
        // The foot stays flat: it undoes the leg's angles.
        l.foot.rotation.set(P.flat ? knee - hip : (knee - hip) * 0.75, 0, -side * sp);
      });
      arms.forEach((a, i) => {
        const side = i ? 1 : -1;
        a.sh.rotation.set((i ? P.shR : P.shL) || 0, 0, side * ((i ? P.abR : P.abL) ?? 0.07));
        a.el.rotation.x = (i ? P.elR : P.elL) || 0;
      });
      head.rotation.set((P.spine || 0) * 0.6 - (P.headPitch || 0), (P.headYaw || 0) - (P.twist || 0), 0);
      face.visible = !P.scared;
      scared.visible = !!P.scared;
    },
    dispose() {
      for (const o of owned) o.dispose();
    },
  };
}

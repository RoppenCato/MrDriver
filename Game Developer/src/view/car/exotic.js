// The faces of Miami's sports cars (Robin, 2026-11-30: "Work extra hard on making the sports cars look like they do
// in real life (look up reference pictures)"). The body and the glasshouse come from each car's own lines
// (data/cars.js: `top`, `roof`, `plan`); here is what makes each one itself: the lamps, the grilles and intakes,
// the strakes, the wings, the pipes. Each was drawn against photographs of the real car (the notes at each say
// what was looked for). Built from a few helpers that lay a part on the nose, the tail, the top or the side of
// the body, so it follows the car's shape. The looks are mine (Arthur, GD); Walter, AD may redraw them.
import * as THREE from 'three';
import { createDoll, TOY } from '../figures.js';
import { HERO_LOOK } from '../../data/looks.js';

/** The helpers a car's face is built with, from what `createCarModel` hands over. */
function kit(c) {
  const { add, rounded, mats, sh, lines, hw, lineAt, zOf, L2, front, env } = c;
  if (!mats.amber) {
    mats.amber = new THREE.MeshStandardMaterial({ color: 0xf59a1b, emissive: 0xff8a00, emissiveIntensity: 0.35, roughness: 0.3 });
    mats.lightW = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 0.55, roughness: 0.1 });
    mats.carbon = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.45, metalness: 0.3, envMap: env, envMapIntensity: 0.5 });
    mats.lens = new THREE.MeshStandardMaterial({ color: 0x0c0e11, roughness: 0.12, metalness: 0.3, envMap: env, envMapIntensity: 1.1 });
    mats.cabin = new THREE.MeshLambertMaterial({ color: 0x1c1d21 });
    mats.seat = new THREE.MeshLambertMaterial({ color: 0x2b2d33 });
  }
  const p = sh.p;
  const yBot = (u) => lineAt(lines.bottom, u);
  const yTop = (u) => lineAt(lines.top, u);
  /** The height of the body's upper surface at u, `xs` of the half width out from the middle (0..1). */
  const surfY = (u, xs) => {
    const ny = (1 - Math.min(0.999, Math.abs(xs)) ** p) ** (1 / p);
    return yBot(u) + ((ny + 1) / 2) * (yTop(u) - yBot(u));
  };
  /** How far out the body's side is at u and height y. */
  const sideX = (u, y) => {
    const f = Math.min(1, Math.max(0, (y - yBot(u)) / (yTop(u) - yBot(u) || 1)));
    const ny = 2 * f - 1;
    const nx = (1 - Math.min(0.999, Math.abs(ny)) ** p) ** (1 / p);
    return nx * hw(u) * (0.93 + 0.035 * f);
  };
  const box = (w, h, d, mat, x, y, z, r = 0) => add(r ? rounded(w, h, d, r) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  /** A part on the nose's face (z in front of it by `out`), at x and height y. */
  const nose = (w, h, mat, x, y, { out = 0.012, d = 0.04, r = 0.012 } = {}) => box(w, h, d, mat, x, y, front - out + d / 2 - 0.02, r);
  /** A part on the tail's face. */
  const tail = (w, h, mat, x, y, { out = 0.012, d = 0.04, r = 0.012 } = {}) => box(w, h, d, mat, x, y, L2 + out - d / 2 + 0.02, r);
  /** The same part on both sides of the middle (the left one mirrored). */
  const pair = (fn) => {
    for (const s of [-1, 1]) fn(s);
  };
  /**
   * A flat part lying on the body's top at u (its middle), `xs` of the half width out, `w` across and `len`
   * along the car, tipped to the top's slope there and rolled to the surface's fall to the side.
   */
  const onTop = (u, xs, w, len, mat, { lift = 0.006, h = 0.014, r = 0, yaw = 0 } = {}) => {
    const du = len / sh.L / 2;
    const x = xs * hw(u);
    const y0 = surfY(Math.max(0, u - du), xs);
    const y1 = surfY(Math.min(1, u + du), xs);
    const m = box(w, h, len, mat, x, (y0 + y1) / 2 + lift, zOf(u, sh.L), r);
    // The nose is toward -z: a top that falls to the nose tips the part's front down.
    m.rotation.order = 'YXZ';
    m.rotation.x = Math.atan2(y0 - y1, len) * -1;
    m.rotation.y = yaw;
    if (xs) {
      const yi = surfY(u, Math.max(0, Math.abs(xs) - 0.1));
      const yo = surfY(u, Math.min(0.99, Math.abs(xs) + 0.1));
      m.rotation.z = Math.atan2(yo - yi, 0.2 * hw(u)) * Math.sign(xs);
    }
    return m;
  };
  /** A part on the car's side at u and height y: `len` along, `h` tall, standing `t` proud; on side s (-1, 1). */
  const onSide = (s, u, y, len, h, mat, { t = 0.02, r = 0, pitch = 0 } = {}) => {
    const du = len / sh.L / 2;
    const xa = sideX(Math.max(0, u - du), y);
    const xb = sideX(Math.min(1, u + du), y);
    const m = box(t, h, len, mat, s * ((xa + xb) / 2 + t / 2 - 0.006), y, zOf(u, sh.L), r);
    m.rotation.order = 'YXZ';
    m.rotation.y = Math.atan2(xb - xa, len) * s;
    m.rotation.x = pitch;
    return m;
  };
  /** A round pipe's end at the tail. */
  const pipe = (x, y, r, { len = 0.16, mat = mats.chrome, out = 0.03 } = {}) => {
    add(new THREE.CylinderGeometry(r, r, len, 12).rotateX(Math.PI / 2), mat, x, y, L2 + out - len / 2 + 0.02);
    add(new THREE.CircleGeometry(r * 0.78, 12), mats.trim, x, y, L2 + out + 0.022);
  };
  /** A round lamp facing back (or forward with `fwd`). */
  const round = (x, y, r, mat, { fwd = false, out = 0.02, d = 0.05 } = {}) => add(new THREE.CylinderGeometry(r, r, d, 16).rotateX(Math.PI / 2), mat, x, y, fwd ? front - out + d / 2 : L2 + out - d / 2);
  /** A wing over the tail: a blade `w` wide and `chord` deep at height y, on two posts `at` from the middle. */
  const wing = (w, chord, y, { at = 0.3, mat = mats.paint, z = L2 - 0.2, plates = 0, postMat = mats.trim, fromY = null, tilt = -0.08 } = {}) => {
    const base = fromY ?? yTop(0.04);
    pair((s) => box(0.035, y - base, chord * 0.5, postMat, s * w * at, (y + base) / 2, z));
    const blade = box(w, 0.035, chord, mat, 0, y, z, 0.012);
    blade.rotation.x = tilt;
    if (plates) pair((s) => box(0.025, plates, chord * 1.05, mat, s * (w / 2), y - plates * 0.2, z));
    return blade;
  };
  return { ...c, p, yBot, yTop, surfY, sideX, box, nose, tail, pair, onTop, onSide, pipe, round, wing };
}

/** The driver of an open car: the figure, sitting, his hands on the wheel; and the seats and the wheel. */
function openCabin(k, { seatU = 0.42, x = -0.38, back = 0.3 } = {}) {
  const { add, mats, sh, box, yTop, zOf, hw, body } = k;
  const zc = zOf(seatU, sh.L);
  const floor = yTop(seatU) - 0.02;
  const len = (sh.wb0 - sh.rg - 0.03) * sh.L;
  const zMid = zOf((sh.rg + sh.wb0) / 2 + 0.01, sh.L);
  // The cabin's well: a dark floor let into the body's top, the sills round it in the car's paint.
  box(hw(seatU) * 1.62, 0.05, len, mats.cabin, 0, floor + 0.012, zMid, 0.02);
  // Two seats with their head rests, and the bench behind.
  for (const sx of [x, -x]) {
    box(0.46, 0.12, 0.5, mats.seat, sx, floor + 0.06, zc - 0.02, 0.04);
    const b = box(0.46, 0.62, 0.13, mats.seat, sx, floor + 0.3, zc + back, 0.05);
    b.rotation.x = -0.22;
    box(0.24, 0.17, 0.1, mats.seat, sx, floor + 0.66, zc + back + 0.08, 0.04);
  }
  box(hw(seatU) * 1.5, 0.3, 0.16, mats.seat, 0, floor + 0.12, zOf(sh.rg + 0.03, sh.L), 0.05);
  // The wheel on its column, and the top of the dash.
  box(hw(sh.wb0) * 1.6, 0.1, 0.3, mats.cabin, 0, floor + 0.05, zOf(sh.wb0 - 0.035, sh.L), 0.04);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 16), mats.cabin);
  sw.position.set(x, floor + 0.24, zc - 0.28);
  sw.rotation.x = -0.45;
  body.add(sw);
  // Him: his hips on the seat, his legs under the dash (inside the body), a cap, no helmet.
  const doll = createDoll({ ...HERO_LOOK, pack: false });
  const man = doll.group;
  const H = HERO_LOOK.h;
  man.position.set(x, floor + 0.03 - TOY.hipY * H, zc + 0.2);
  body.add(man);
  doll.pose({ flat: true, hipL: 1.45, hipR: 1.45, kneeL: 0.5, kneeR: 0.5, spL: 0.06, spR: 0.06, y: TOY.hipY, spine: -0.12, shL: 1.2, shR: 1.2, elL: 0.5, elR: 0.5, abL: -0.08, abR: -0.08, twist: 0, headYaw: 0, headPitch: 0 });
  return doll;
}

export const EXOTIC = {
  // Ferrari Testarossa, 1986, in white. Looked for: the five strakes down each door into the side intake, the
  // tail's full-width black grille over the lamps, the black slatted engine deck, the low nose with a black
  // grille between oblong lamps, the lamps that fold into the hood, four pipes.
  testarossa: {
    build(c) {
      const k = kit(c);
      const { mats, sh, box, nose, tail, pair, onTop, onSide, pipe, yTop, zOf, L2 } = k;
      // The nose: a black egg-crate grille low between the lamp units (white inside, amber outside).
      nose(0.86, 0.1, mats.trim, 0, 0.345, { out: 0.03 });
      pair((s) => {
        nose(0.2, 0.075, mats.lightW, s * 0.54, 0.35, { out: 0.032 });
        nose(0.11, 0.075, mats.amber, s * 0.7, 0.35, { out: 0.032 });
        // The folding lamps' covers in the hood, a seam round each.
        onTop(0.945, s * 0.62, 0.34, 0.2, mats.seam, { lift: 0.002, h: 0.006 });
        onTop(0.945, s * 0.62, 0.31, 0.17, mats.paint, { lift: 0.004, h: 0.006 });
      });
      // A black vent across the hood.
      onTop(0.8, 0, 0.62, 0.16, mats.trim, { lift: 0.004, h: 0.01 });
      // The strakes: five black slots along each door from its front edge to the rear wheel's arch, the upper
      // ones a little shorter (the door's edge leans back).
      const lens = [1.2, 1.17, 1.13, 1.08, 1.02];
      const endU = 0.335;
      pair((s) => {
        lens.forEach((len, i) => {
          const y = 0.40 + i * 0.072;
          onSide(s, endU + len / sh.L / 2, y, len, 0.034, mats.trim, { t: 0.014 });
        });
        // The intake's mouth behind them.
        onSide(s, endU - 0.012, 0.545, 0.1, 0.36, mats.trim, { t: 0.018 });
      });
      // The engine deck: black slats across, a painted spine down the middle.
      for (let i = 0; i < 7; i++) onTop(0.045 + i * 0.03, 0, sh.W * 0.62, 0.075, mats.trim, { lift: 0.004, h: 0.01 });
      onTop(0.135, 0, 0.16, 1.0, mats.paint, { lift: 0.008, h: 0.012 });
      // The tail: a black panel the car's width, the red lamps behind five black bars, four pipes under it.
      tail(1.74, 0.25, mats.trim, 0, 0.66, { out: 0.006 });
      pair((s) => tail(0.56, 0.19, mats.lightR, s * 0.56, 0.66, { out: 0.014 }));
      for (let i = 0; i < 5; i++) tail(1.76, 0.017, mats.trim, 0, 0.575 + i * 0.043, { out: 0.03, d: 0.03, r: 0 });
      pair((s) => {
        pipe(s * 0.5, 0.31, 0.04);
        pipe(s * 0.61, 0.31, 0.04);
      });
      // A single flat mirror high on each pillar is the early car's; ours keeps the pair the body gives.
      box(sh.W * 0.8, 0.03, 0.2, mats.trim, 0, sh.sill + 0.01, -L2 + 0.02);
      return null;
    },
  },

  // Lamborghini Countach (the 5000 QV), 1988, in red. Looked for: the single wedge from nose to roof, the black
  // air boxes on its shoulders, the NACA duct cut into each side, the square flares over the wheels, the great
  // V of a wing, the tail's three-part lamps in a black panel, four pipes in a row.
  countach: {
    build(c) {
      const k = kit(c);
      const { mats, sh, box, nose, tail, pair, onTop, onSide, pipe, yTop, zOf, L2, wheelPlaces, sideX } = k;
      const { zf, zr } = wheelPlaces;
      // The nose: a black strip with the white and amber lamps at its ends; the folding lamps' covers above.
      nose(1.2, 0.06, mats.trim, 0, 0.375, { out: 0.03 });
      pair((s) => {
        nose(0.2, 0.05, mats.lightW, s * 0.46, 0.375, { out: 0.034 });
        nose(0.12, 0.05, mats.amber, s * 0.64, 0.375, { out: 0.034 });
        onTop(0.94, s * 0.6, 0.36, 0.22, mats.seam, { lift: 0.002, h: 0.006 });
        onTop(0.94, s * 0.6, 0.33, 0.19, mats.paint, { lift: 0.004, h: 0.006 });
        // A lip on each front corner, and the deep black chin between.
        box(0.3, 0.05, 0.3, mats.trim, s * 0.72, sh.sill + 0.0, -L2 + 0.12);
      });
      box(sh.W * 0.84, 0.06, 0.16, mats.trim, 0, sh.sill + 0.01, -L2 + 0.02);
      // The sides: the NACA duct (a black wedge running back into the air box), and the box itself on the shoulder.
      pair((s) => {
        [[0.56, 0.05], [0.5, 0.1], [0.44, 0.15], [0.38, 0.2], [0.33, 0.25]].forEach(([u, h]) => onSide(s, u, 0.66 - h / 2, 0.062 * sh.L, h, mats.trim, { t: 0.014 }));
        // The air box: black-faced, as high as the roof's shoulder.
        const u = 0.27;
        const y = yTop(u);
        box(0.3, 0.24, 0.62, mats.paint, s * (sh.W / 2 - 0.3), y + 0.07, zOf(u, sh.L), 0.03);
        box(0.26, 0.19, 0.04, mats.trim, s * (sh.W / 2 - 0.3), y + 0.075, zOf(u, sh.L) - 0.31);
        // The flares: flat-topped boxes over each wheel.
        for (const z of [zf, zr]) {
          const wide = z === zr ? 0.11 : 0.08;
          box(wide, 0.09, sh.wr * 2.7, mats.paint, s * (sh.W / 2 - 0.02), sh.wr * 2 + 0.07, z, 0.02);
        }
        // The black sill between them.
        box(0.06, 0.1, sh.wb - sh.wr * 2.9, mats.trim, s * (sideX(0.45, sh.sill + 0.08) + 0.01), sh.sill + 0.05, (zf + zr) / 2);
      });
      // The engine deck's raised middle, with its slats.
      onTop(0.11, 0, 0.7, 0.6, mats.paint, { lift: 0.02, h: 0.05, r: 0.015 });
      for (let i = 0; i < 4; i++) onTop(0.055 + i * 0.036, 0, 0.6, 0.06, mats.trim, { lift: 0.05, h: 0.008 });
      // The tail: a black panel let in, each side red, red and amber lamps in a slanted group; four pipes.
      pair((s) => {
        tail(0.58, 0.19, mats.trim, s * 0.58, 0.62, { out: 0.008, r: 0.02 });
        tail(0.16, 0.14, mats.lightR, s * 0.41, 0.62, { out: 0.016 });
        tail(0.16, 0.14, mats.amber, s * 0.58, 0.62, { out: 0.016 });
        tail(0.16, 0.14, mats.lightR, s * 0.75, 0.62, { out: 0.016 });
      });
      tail(1.7, 0.16, mats.trim, 0, 0.36, { out: 0.008 });
      for (const x of [-0.21, -0.07, 0.07, 0.21]) pipe(x, 0.33, 0.045);
      // The wing: a V, each half tipped up toward its end, on two slanted posts.
      const y = 1.2;
      const z = L2 - 0.24;
      pair((s) => {
        const half = box(0.86, 0.04, 0.34, mats.paint, s * 0.42, y + 0.035, z, 0.012);
        half.rotation.z = s * 0.085;
        half.rotation.x = -0.06;
        const post = box(0.05, y - yTop(0.05), 0.2, mats.paint, s * 0.5, (y + yTop(0.05)) / 2, z + 0.02);
        post.rotation.z = s * -0.12;
        box(0.03, 0.14, 0.38, mats.paint, s * 0.85, y + 0.075, z);
      });
      return null;
    },
  },

  // Chevrolet Corvette Stingray (the C8), 2023, in yellow. Looked for: the pointed nose between two big black
  // intakes, slim lamps lying back along the wings, the black scoop behind each door, the tail's angular lamps
  // in pairs, a pipe pair at each corner, the black vents beside the lamps, the lip across the tail.
  c8: {
    build(c) {
      const k = kit(c);
      const { mats, sh, box, nose, tail, pair, onTop, onSide, yTop, L2 } = k;
      nose(0.5, 0.07, mats.trim, 0, 0.3, { out: 0.03 });
      pair((s) => {
        // The corner intakes, with a bar across each.
        const i = nose(0.42, 0.17, mats.trim, s * 0.52, 0.34, { out: 0.03, r: 0.03 });
        i.rotation.z = s * -0.12;
        nose(0.36, 0.018, mats.carbon, s * 0.52, 0.34, { out: 0.036, r: 0 });
        // The lamps: a dark lens along the wing with the white line of its light.
        onTop(0.915, s * 0.7, 0.2, 0.52, mats.lens, { lift: 0.004, h: 0.02, yaw: s * 0.12 });
        onTop(0.93, s * 0.64, 0.04, 0.4, mats.lightW, { lift: 0.012, h: 0.014, yaw: s * 0.12 });
        // The scoop behind the door: black, with the body's own blade across it.
        onSide(s, 0.37, 0.62, 0.8, 0.42, mats.trim, { t: 0.016, r: 0.006 });
        onSide(s, 0.4, 0.66, 0.66, 0.07, mats.paint, { t: 0.03 }).rotation.x = -0.4;
        // The tail's lamps: two slanted bars a side, and the black vent outside them.
        for (const [x, w] of [[0.42, 0.24], [0.68, 0.24]]) {
          const l = tail(w, 0.1, mats.lightR, s * x, 0.82, { out: 0.016, r: 0.01 });
          l.rotation.z = s * 0.22;
        }
        tail(0.1, 0.2, mats.trim, s * 0.86, 0.74, { out: 0.012 });
        // Two square pipes at each corner, in the black lower tail.
        for (const x of [0.6, 0.72]) tail(0.085, 0.075, mats.chrome, s * x, 0.33, { out: 0.03, d: 0.1, r: 0.012 });
      });
      tail(1.7, 0.26, mats.trim, 0, 0.42, { out: 0.008 });
      // The lip across the tail, and the hood's black vent by the screen.
      box(sh.W * 0.86, 0.035, 0.16, mats.paint, 0, yTop(0.012) + 0.03, L2 - 0.08, 0.012);
      onTop(0.76, 0, 0.5, 0.1, mats.trim, { lift: 0.004, h: 0.01 });
      box(sh.W * 0.84, 0.03, 0.2, mats.trim, 0, sh.sill + 0.005, -L2 + 0.04);
      return null;
    },
  },

  // Ford Mustang GT convertible, 2024, in light blue with white stripes, its top down. Looked for: the long
  // hood and the short tail, the wide black grille, three small lamps a side beside it, the three upright red
  // bars of each tail lamp, four round pipes, the black vents in the hood; and the driver, since the car is open.
  mustang: {
    plateY: 0.3,
    build(c) {
      const k = kit(c);
      const { mats, sh, box, nose, tail, pair, onTop, pipe, yTop, L2 } = k;
      // The grille: a wide black mouth, a lower one under it, the horse a chrome dot.
      nose(1.06, 0.2, mats.trim, 0, 0.6, { out: 0.02, r: 0.03 });
      nose(1.3, 0.1, mats.trim, 0, 0.37, { out: 0.03, r: 0.02 });
      nose(0.1, 0.05, mats.chrome, 0, 0.6, { out: 0.03, r: 0.02 });
      pair((s) => {
        // Three lamps in a dark housing a side.
        nose(0.34, 0.1, mats.lens, s * 0.72, 0.65, { out: 0.02, r: 0.02 });
        for (let i = 0; i < 3; i++) nose(0.06, 0.07, mats.lightW, s * (0.62 + i * 0.1), 0.65, { out: 0.028, r: 0.01 });
        // The hood's vents.
        onTop(0.78, s * 0.3, 0.1, 0.34, mats.trim, { lift: 0.004, h: 0.01 });
        // The tail lamp: three upright red bars, leaning out.
        for (let i = 0; i < 3; i++) {
          const bar = tail(0.055, 0.17, mats.lightR, s * (0.5 + i * 0.085), 0.84, { out: 0.018, r: 0.012 });
          bar.rotation.z = s * -0.1;
        }
        pipe(s * 0.52, 0.31, 0.05);
        pipe(s * 0.64, 0.31, 0.05);
      });
      tail(1.62, 0.22, mats.trim, 0, 0.84, { out: 0.006, r: 0.03 });
      tail(1.5, 0.2, mats.trim, 0, 0.36, { out: 0.008 });
      // A lip on the tail's edge.
      box(sh.W * 0.8, 0.03, 0.12, mats.paint, 0, yTop(0.01) + 0.025, L2 - 0.06, 0.012);
      return openCabin(k, { seatU: 0.43 });
    },
  },

  // Ferrari F8 Tributo, 2021, in red. Looked for: the duct through the hood (a black mouth in it), slim lamps
  // on the wings with a small intake over each, two round tail lamps a side, the black slats over the engine,
  // two big pipes, the scoop in each rear wing, the lip that wraps the tail.
  f8: {
    build(c) {
      const k = kit(c);
      const { mats, sh, box, nose, tail, pair, onTop, onSide, pipe, round, yTop, L2 } = k;
      pair((s) => {
        // The two black mouths low in the nose, a wing of the paint between them.
        nose(0.56, 0.15, mats.trim, s * 0.42, 0.31, { out: 0.03, r: 0.03 });
        // The lamp along the wing, the small black intake ahead of it.
        onTop(0.915, s * 0.7, 0.13, 0.46, mats.lens, { lift: 0.004, h: 0.02, yaw: s * 0.16 });
        onTop(0.925, s * 0.68, 0.045, 0.34, mats.lightW, { lift: 0.012, h: 0.014, yaw: s * 0.16 });
        onTop(0.965, s * 0.62, 0.16, 0.08, mats.trim, { lift: 0.004, h: 0.012 });
        // The scoop high on the rear wing.
        onSide(s, 0.33, 0.74, 0.5, 0.17, mats.trim, { t: 0.016, r: 0.02 });
        // Two round lamps.
        round(s * 0.5, 0.85, 0.082, mats.lightR);
        round(s * 0.72, 0.85, 0.082, mats.lightR);
        pipe(s * 0.3, 0.43, 0.065);
      });
      // The S-duct's mouth in the hood.
      onTop(0.87, 0, 0.62, 0.26, mats.trim, { lift: 0.004, h: 0.012, r: 0.004 });
      onTop(0.9, 0, 0.36, 0.1, mats.paint, { lift: 0.008, h: 0.012 });
      // The engine's cover: three black slats over the glass.
      for (let i = 0; i < 3; i++) onTop(0.2 + i * 0.045, 0, sh.W * 0.44, 0.07, mats.carbon, { lift: 0.25 - i * 0.055, h: 0.012 });
      // The tail: a black mesh between the lamps, the black lower part with its fins, the lip above.
      tail(0.62, 0.13, mats.trim, 0, 0.85, { out: 0.008 });
      tail(1.6, 0.28, mats.trim, 0, 0.44, { out: 0.008 });
      for (const x of [-0.12, 0, 0.12]) box(0.02, 0.14, 0.26, mats.carbon, x, sh.sill + 0.06, L2 - 0.08);
      box(sh.W * 0.88, 0.04, 0.2, mats.paint, 0, yTop(0.03) + 0.035, L2 - 0.1, 0.014);
      box(sh.W * 0.8, 0.03, 0.2, mats.trim, 0, sh.sill + 0.005, -L2 + 0.04);
      return null;
    },
  },

  // McLaren 720S, 2020, in orange. Looked for: the dark hollows the lamps sit in, the glass roof like a bubble,
  // the channel down each door, the thin red lines of the tail lamps, two pipes high in the middle of a black
  // mesh tail, the wing that lies across the whole tail.
  m720s: {
    build(c) {
      const k = kit(c);
      const { mats, sh, box, nose, tail, pair, onTop, onSide, pipe, yTop, L2 } = k;
      nose(1.1, 0.07, mats.trim, 0, 0.3, { out: 0.03, r: 0.02 });
      pair((s) => {
        // The eye: a dark hollow on the wing, the white line of the lamp along its inner edge.
        onTop(0.915, s * 0.62, 0.3, 0.56, mats.lens, { lift: 0.004, h: 0.02, yaw: s * 0.2, r: 0.008 });
        onTop(0.925, s * 0.5, 0.035, 0.42, mats.lightW, { lift: 0.014, h: 0.014, yaw: s * 0.2 });
        // The door's channel, dark, rising to the rear.
        onSide(s, 0.46, 0.75, 1.15, 0.075, mats.carbon, { t: 0.014 });
        onSide(s, 0.5, sh.sill + 0.1, 1.5, 0.1, mats.carbon, { t: 0.014 });
        // The tail lamp: a thin red line that bends down at its end.
        tail(0.5, 0.024, mats.lightR, s * 0.52, 0.89, { out: 0.02, r: 0 });
        tail(0.024, 0.13, mats.lightR, s * 0.78, 0.83, { out: 0.02, r: 0 }).rotation.z = s * 0.25;
        pipe(s * 0.16, 0.78, 0.06);
      });
      // The tail: black mesh nearly all of it, with fins below.
      tail(1.68, 0.36, mats.trim, 0, 0.7, { out: 0.008, r: 0.03 });
      tail(1.5, 0.2, mats.carbon, 0, 0.38, { out: 0.008 });
      for (const x of [-0.3, -0.1, 0.1, 0.3]) box(0.02, 0.15, 0.28, mats.carbon, x, sh.sill + 0.06, L2 - 0.08);
      // The wing, flat across the tail.
      box(sh.W * 0.9, 0.035, 0.3, mats.paint, 0, yTop(0.03) + 0.03, L2 - 0.16, 0.014).rotation.x = -0.05;
      box(sh.W * 0.8, 0.03, 0.2, mats.carbon, 0, sh.sill + 0.005, -L2 + 0.04);
      return null;
    },
  },

  // Lamborghini Aventador SVJ, 2021, in purple. Looked for: the Y of each lamp, front and back, the two black
  // nostrils in the hood, the great intake behind each door, two pipes high in a black six-cornered tail, the
  // fins under it, the wide black wing on its posts, the black slats over the engine.
  svj: {
    build(c) {
      const k = kit(c);
      const { mats, sh, box, nose, tail, pair, onTop, onSide, pipe, wing, yTop, L2 } = k;
      nose(0.5, 0.06, mats.carbon, 0, 0.28, { out: 0.03 });
      pair((s) => {
        nose(0.56, 0.19, mats.trim, s * 0.6, 0.31, { out: 0.03, r: 0.02 }).rotation.z = s * -0.1;
        // The lamp: a dark blade on the wing and a white Y in it.
        onTop(0.915, s * 0.7, 0.2, 0.5, mats.lens, { lift: 0.004, h: 0.02, yaw: s * 0.18 });
        onTop(0.94, s * 0.68, 0.035, 0.24, mats.lightW, { lift: 0.014, h: 0.014, yaw: s * 0.18 });
        onTop(0.9, s * 0.74, 0.03, 0.2, mats.lightW, { lift: 0.014, h: 0.014, yaw: s * 0.55 });
        onTop(0.9, s * 0.64, 0.03, 0.2, mats.lightW, { lift: 0.014, h: 0.014, yaw: s * -0.25 });
        // The nostrils.
        onTop(0.89, s * 0.22, 0.26, 0.2, mats.trim, { lift: 0.004, h: 0.012 });
        // The intake behind the door, the black sill with a fin.
        onSide(s, 0.37, 0.6, 0.78, 0.36, mats.trim, { t: 0.016, r: 0.006 });
        onSide(s, 0.4, 0.74, 0.6, 0.05, mats.paint, { t: 0.03 }).rotation.x = -0.3;
        onSide(s, 0.5, sh.sill + 0.09, 1.7, 0.12, mats.carbon, { t: 0.02 });
        // The tail lamp: three red strokes that make a Y.
        const x = s * 0.66;
        tail(0.2, 0.026, mats.lightR, x - s * 0.1, 0.78, { out: 0.02, r: 0 });
        tail(0.16, 0.026, mats.lightR, x + s * 0.07, 0.83, { out: 0.02, r: 0 }).rotation.z = s * 0.6;
        tail(0.16, 0.026, mats.lightR, x + s * 0.07, 0.73, { out: 0.02, r: 0 }).rotation.z = s * -0.6;
        pipe(s * 0.12, 0.7, 0.07);
      });
      // The tail: black, six-cornered round the pipes, with five fins below.
      tail(1.8, 0.34, mats.trim, 0, 0.62, { out: 0.008, r: 0.04 });
      tail(0.56, 0.24, mats.carbon, 0, 0.7, { out: 0.014, r: 0.06 });
      for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) box(0.022, 0.2, 0.34, mats.carbon, x, sh.sill + 0.08, L2 - 0.1);
      // The wing: black, wide, high, with end plates.
      wing(sh.W * 0.92, 0.36, 1.2, { at: 0.2, mat: mats.carbon, plates: 0.2, z: L2 - 0.2 });
      // The engine's slats, and a scoop on the roof.
      for (let i = 0; i < 4; i++) onTop(0.05 + i * 0.04, 0, sh.W * 0.5, 0.08, mats.carbon, { lift: 0.006, h: 0.012 });
      box(sh.W * 0.86, 0.035, 0.26, mats.carbon, 0, sh.sill + 0.005, -L2 + 0.03);
      return null;
    },
  },

  // Bugatti Chiron, 2020, two blues. Looked for: the horseshoe grille, four square lamps in a row a side, the
  // great C of bright metal round each door (the colours part there), the fin down the middle of the roof,
  // the one red line of light across the whole tail, the wide pipe in the middle of a black mesh tail.
  chiron: {
    build(c) {
      const k = kit(c);
      const { add, mats, sh, box, nose, tail, pair, onTop, sideX, yTop, zOf, L2 } = k;
      // The horseshoe: a bright rim, black inside.
      nose(0.34, 0.26, mats.chrome, 0, 0.5, { out: 0.03, r: 0.11 });
      nose(0.28, 0.2, mats.trim, 0, 0.5, { out: 0.038, r: 0.09 });
      pair((s) => {
        nose(0.5, 0.15, mats.trim, s * 0.56, 0.36, { out: 0.03, r: 0.03 });
        // Four square lamps in a dark strip, lying back round the corner.
        const strip = nose(0.44, 0.075, mats.lens, s * 0.6, 0.6, { out: 0.02, r: 0.01 });
        strip.rotation.y = s * -0.3;
        for (let i = 0; i < 4; i++) {
          const l = nose(0.07, 0.055, mats.lightW, s * (0.45 + i * 0.1), 0.6, { out: 0.03 - i * 0.022, r: 0.006 });
          l.rotation.y = s * -0.3;
        }
        // The C: a bright arc on the side, open to the front, from the roof's edge down to the sill.
        const u = 0.47;
        const R = 0.43;
        const geo = new THREE.TorusGeometry(R, 0.03, 6, 30, 4.5).rotateZ(0.9).rotateY(Math.PI / 2);
        geo.scale(0.5, 1, 1.45);
        const arc = new THREE.Mesh(geo, mats.chrome);
        const xLow = sideX(u, 0.3);
        const xHigh = k.hw(u) * 0.66;
        arc.position.set(s * ((xLow + xHigh) / 2 + 0.045), 0.7, zOf(u, sh.L));
        arc.rotation.z = s * Math.atan2(xLow - xHigh, 2 * R);
        c.body.add(arc);
        // The lamps of the tail's ends are part of the one line; a black vent under each.
        tail(0.3, 0.1, mats.trim, s * 0.7, 0.72, { out: 0.01 });
      });
      // The fin down the middle of the roof and the tail.
      box(0.03, 0.03, sh.L * 0.3, mats.paint, 0, sh.H + 0.008, zOf(0.4, sh.L));
      onTop(0.1, 0, 0.03, sh.L * 0.18, mats.paint2, { lift: 0.012, h: 0.03 });
      // The tail: a black mesh across it, the one red line, the wide pipe, the fins.
      tail(1.74, 0.34, mats.trim, 0, 0.66, { out: 0.008, r: 0.05 });
      tail(1.62, 0.03, mats.lightR, 0, 0.86, { out: 0.02, r: 0 });
      tail(0.5, 0.1, mats.chrome, 0, 0.44, { out: 0.03, d: 0.1, r: 0.03 });
      tail(0.44, 0.06, mats.trim, 0, 0.44, { out: 0.035, d: 0.1, r: 0.02 });
      for (const x of [-0.42, -0.3, 0.3, 0.42]) box(0.02, 0.16, 0.28, mats.carbon, x, sh.sill + 0.07, L2 - 0.08);
      // The wing lying on the tail.
      box(sh.W * 0.8, 0.03, 0.26, mats.paint2, 0, yTop(0.03) + 0.025, L2 - 0.15, 0.012);
      return null;
    },
  },

  // Volkswagen Passat estate, 2017, in white (Robin's own car in the game and the one every new player starts in,
  // 2026-12-13). Looked for, against photographs of white ones from the front, the side and the rear: the grille's
  // four bright bars that run straight on into slim lamps, the round badge in its middle, the wide low intake with
  // a bright line and a small lamp at each end, bumpers in the car's paint, bright roof rails and a bright line low
  // on the doors, the wide flat tail lamps that wrap round the corners, the badge on the tailgate with the plate
  // under it, the lip over the rear window, the dark foot of the rear bumper with a bright line and two flat pipes.
  passat: {
    bumpers: 'paint',
    frontPlate: 0.2,
    plateY: 0.46,
    build(c) {
      const k = kit(c);
      const { add, mats, sh, box, nose, tail, pair, onSide, yTop, zOf, hw, L2, front } = k;
      // The round badge: a bright ring, a dark blue field, the letters in bright strokes.
      const badge = (z, r, back) => {
        add(new THREE.CylinderGeometry(r, r, 0.03, 20).rotateX(Math.PI / 2), mats.chrome, 0, back ? 0.9 : 0.6, z);
        if (typeof document === 'undefined') return;
        const cv = document.createElement('canvas');
        cv.width = 64;
        cv.height = 64;
        const g = cv.getContext('2d');
        g.fillStyle = '#d9dde2';
        g.beginPath();
        g.arc(32, 32, 32, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#12305e';
        g.beginPath();
        g.arc(32, 32, 26, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#eef1f4';
        g.lineWidth = 5;
        g.lineJoin = 'miter';
        g.beginPath();
        for (const [x, y] of [[20, 10], [32, 30], [44, 10]]) g.lineTo(x, y);
        g.stroke();
        g.beginPath();
        for (const [x, y] of [[10, 22], [22, 54], [32, 34], [42, 54], [54, 22]]) g.lineTo(x, y);
        g.stroke();
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace;
        const m = add(new THREE.CircleGeometry(r * 0.94, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.4 }), 0, back ? 0.9 : 0.6, z + (back ? 0.017 : -0.017));
        if (!back) m.rotation.y = Math.PI;
        m.castShadow = false;
      };
      // The face: a dark grille between the lamps, four bright bars across it and on into the lamps.
      nose(0.84, 0.15, mats.trim, 0, 0.6, { out: 0.02, r: 0.02 });
      for (let i = 0; i < 4; i++) nose(0.84, 0.014, mats.chrome, 0, 0.545 + i * 0.037, { out: 0.03, r: 0 });
      badge(front - 0.04, 0.075, false);
      // The low intake, wide and dark, a bright line across it.
      nose(1.2, 0.13, mats.trim, 0, 0.36, { out: 0.03, r: 0.03 });
      nose(1.42, 0.012, mats.chrome, 0, 0.3, { out: 0.036, r: 0 });
      pair((s) => {
        // A slim lamp: its dark housing, the bright lamp in it, a white line under it, the two upper bars run in.
        nose(0.36, 0.115, mats.lens, s * 0.6, 0.618, { out: 0.02, r: 0.03 });
        nose(0.24, 0.045, mats.lightF, s * 0.61, 0.628, { out: 0.03, r: 0.02 });
        nose(0.32, 0.012, mats.lightW, s * 0.59, 0.582, { out: 0.034, r: 0 });
        nose(0.33, 0.01, mats.chrome, s * 0.59, 0.667, { out: 0.034, r: 0 });
        nose(0.05, 0.04, mats.amber, s * 0.75, 0.63, { out: 0.03, r: 0.012 });
        // The small lamp at each end of the intake, a bright hook round it.
        nose(0.2, 0.09, mats.trim, s * 0.64, 0.36, { out: 0.03, r: 0.02 });
        nose(0.1, 0.04, mats.lightW, s * 0.64, 0.365, { out: 0.04, r: 0.012 });
        nose(0.2, 0.012, mats.chrome, s * 0.64, 0.315, { out: 0.04, r: 0 });
        // A bright line low on the doors, and the blinker in the mirror.
        onSide(s, 0.46, sh.sill + 0.17, sh.L * 0.4, 0.022, mats.chrome, { t: 0.014 });
        const um = sh.wb0 - 0.035;
        box(0.1, 0.018, 0.03, mats.amber, s * (hw(um) * 0.95 + 0.1), yTop(um) + 0.07, zOf(um, sh.L) - 0.055);
        // The tail lamp: wide and flat, the brake's strip through it, white for backing at its inner end; round
        // the corner onto the wing.
        tail(0.46, 0.15, mats.lens, s * 0.54, 0.87, { out: 0.02, r: 0.03 });
        tail(0.4, 0.1, mats.lightR, s * 0.55, 0.875, { out: 0.028, r: 0.025 });
        tail(0.36, 0.03, mats.stop, s * 0.55, 0.89, { out: 0.034, r: 0.01 });
        tail(0.07, 0.035, mats.reverse, s * 0.39, 0.84, { out: 0.034, r: 0.01 });
        tail(0.09, 0.035, mats.amber, s * 0.69, 0.84, { out: 0.034, r: 0.01 });
        // A reflector in the bumper, and a flat pipe's bright frame in its dark foot.
        tail(0.16, 0.03, mats.stop, s * 0.66, 0.5, { out: 0.03, r: 0.008 });
        tail(0.2, 0.06, mats.chrome, s * 0.48, 0.325, { out: 0.036, r: 0.015 });
        tail(0.16, 0.035, mats.lens, s * 0.48, 0.325, { out: 0.042, r: 0.01 });
      });
      // The tailgate: the badge, the plate's hollow under it; the bumper's dark foot and its bright line.
      badge(L2 + 0.03, 0.07, true);
      // (A panel in the paint over the tail's middle: the body's end is dark under it.)
      tail(1.44, 0.34, mats.paint, 0, 0.6, { out: 0.004, r: 0.03 });
      tail(0.62, 0.16, mats.seam, 0, sh.sill + 0.46, { out: 0.016, r: 0.02 });
      tail(1.36, 0.13, mats.trim, 0, 0.33, { out: 0.026, r: 0.03 });
      tail(1.4, 0.012, mats.chrome, 0, 0.41, { out: 0.034, r: 0 });
      // The lip over the rear window.
      const lip = box(hw(sh.rr) * 1.3, 0.03, 0.15, mats.paint, 0, sh.H - 0.03, zOf(sh.rr, sh.L) + 0.07, 0.012);
      lip.rotation.x = 0.1;
      return null;
    },
  },

  // Mercedes-AMG G 63, 2023, in black. Looked for: the box of it, round lamps, the grille's upright bright bars
  // with the star, the turn lamps standing on the front wings, the spare wheel on the back door, the black
  // flares, the bright pipes under each side, the strip along the doors.
  g63: {
    plateY: 0.2,
    build(c) {
      const k = kit(c);
      const { add, mats, sh, box, nose, tail, pair, onSide, round, yTop, zOf, L2, front, wheelPlaces } = k;
      const { zf, zr } = wheelPlaces;
      // The grille: black, upright bright bars, the star.
      nose(0.96, 0.34, mats.trim, 0, 1.0, { out: 0.02, r: 0.03 });
      for (let i = -5; i <= 5; i++) if (i) nose(0.022, 0.3, mats.chrome, i * 0.08, 1.0, { out: 0.028, r: 0 });
      add(new THREE.TorusGeometry(0.085, 0.012, 6, 18), mats.chrome, 0, 1.0, front - 0.04);
      nose(1.5, 0.16, mats.trim, 0, 0.66, { out: 0.03, r: 0.02 });
      pair((s) => {
        // Round lamps in bright rings.
        round(s * 0.74, 1.02, 0.115, mats.chrome, { fwd: true, out: 0.03, d: 0.04 });
        round(s * 0.74, 1.02, 0.095, mats.lightW, { fwd: true, out: 0.045, d: 0.04 });
        // The turn lamp standing on the wing.
        box(0.09, 0.06, 0.2, mats.amber, s * (sh.W / 2 - 0.2), yTop(0.9) + 0.035, zOf(0.9, sh.L), 0.02);
        // Black flares over the wheels, the strip along the doors, the step, the pipes.
        for (const z of [zf, zr]) box(0.1, 0.1, sh.wr * 2.6, mats.trim, s * (sh.W / 2 - 0.02), sh.wr * 2 + 0.1, z, 0.03);
        onSide(s, 0.5, 0.98, sh.L * 0.5, 0.06, mats.trim, { t: 0.016 });
        box(0.16, 0.05, sh.wb - sh.wr * 2.8, mats.trim, s * (sh.W / 2 - 0.02), sh.sill + 0.02, (zf + zr) / 2);
        for (const dz of [0, 0.14]) {
          const p = add(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10).rotateZ(Math.PI / 2), mats.chrome, s * (sh.W / 2 - 0.04), sh.sill + 0.0, zr - sh.wr * 1.5 - dz);
          p.rotation.y = 0;
        }
        // The tail lamps: low, oblong.
        tail(0.2, 0.09, mats.lightR, s * 0.78, 0.86, { out: 0.02 });
        // Chrome door handles.
        onSide(s, 0.47, 1.18, 0.16, 0.035, mats.chrome, { t: 0.02 });
      });
      // The spare wheel on the back door: a bright ring round a painted cover.
      add(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 22).rotateX(Math.PI / 2), mats.chrome, 0, 1.08, L2 + 0.1);
      add(new THREE.CylinderGeometry(0.35, 0.35, 0.22, 22).rotateX(Math.PI / 2), mats.paint, 0, 1.08, L2 + 0.105);
      return null;
    },
  },
};

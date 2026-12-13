// A car as a model you can look at (step 4 of the plan, Robin, 2026-11-04: "make a massive graphical update to cars
// so its not just a block"): a rounded body lofted along the car with the wheel arches cut in, a glasshouse with its
// pillars and roof, bumpers, a grille, lights, mirrors, door lines, number plates, wheels with tyres and rims; and the
// parts the garage fits (rims, a spoiler, lowering, tint, stripes, a roof box). Paint in three finishes reflects the
// sky; dirt dulls it; hard hits leave scuffs. The model's nose points to -z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { sideLines, taper, wheelPlaces, loft, bodySections, lineAt, zOf } from './shape.js';
import { makeWheel, isShared } from './wheels.js';
import { plateTexture } from './plate.js';
import { defaultLook } from '../../data/cars.js';
import { EXOTIC } from './exotic.js';
import { createDoll, TOY } from '../figures.js';
import { HERO_LOOK } from '../../data/looks.js';

const PAINT = 0;
const GLASS = 1;
const TRIM = 2;
const PAINT2 = 3; // a second paint (a two-tone car: the Chiron's dark rear)
// (`coat`: the clear lacquer over the paint, which gives a car its sharp highlight; none on matte.)
const FINISH = { gloss: { roughness: 0.3, metalness: 0.05, coat: 1 }, metallic: { roughness: 0.34, metalness: 0.65, coat: 0.85 }, matte: { roughness: 0.78, metalness: 0.0, coat: 0 } };
const DIRT = new THREE.Color(0x7a6a52);

/** A loft's quads and caps into one indexed geometry, a group per material by `classify(vertices)` (per quad, so
 * the edge between paint and glass runs straight along the loft's lines). */
function toGeometry(lo, classify) {
  const groups = [[], [], [], []];
  for (const [a, b, c, d] of lo.quads) groups[classify([a, b, c, d])].push(a, d, c, a, c, b);
  for (const [a, b, c] of lo.caps) groups[classify([a, b, c])].push(a, b, c);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lo.pos, 3));
  const index = [];
  let start = 0;
  groups.forEach((list, m) => {
    for (const v of list) index.push(v);
    if (list.length) g.addGroup(start, list.length, m);
    start += list.length;
  });
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** The body and the glasshouse of a shape, as geometries with paint, glass and trim groups. */
export function shellGeometries(sh, { M = 22, sections = 34, arches = true, pillars = true } = {}) {
  const lines = sideLines(sh);
  const { zf, zr, ra } = wheelPlaces(sh);
  const hw = (u) => (sh.W / 2) * taper(u, sh);
  const bend = arches
    ? (x, y, z, nx, ny) => {
        for (const zw of [zf, zr]) {
          const dz = z - zw;
          if (Math.abs(dz) < ra && ny < 0.45) {
            const yArc = sh.wr + Math.sqrt(ra * ra - dz * dz) * 0.92;
            if (y < yArc) return yArc;
          }
        }
        return y;
      }
    : null;
  const body = loft(
    bodySections(sh, sections, arches),
    (u) => ({ yb: lineAt(lines.bottom, u), yt: lineAt(lines.top, u), hwB: hw(u) * 0.93, hwT: hw(u) * 0.965 }),
    { L: sh.L, M, p: sh.p, bend },
  );
  const avg = (lo, vs, stride, k) => vs.reduce((t, v) => t + lo[v * stride + k], 0) / vs.length;
  const bodyGeom = toGeometry(body, (vs) => {
    const ny = avg(body.par, vs, 2, 1);
    const y = avg(body.pos, vs, 3, 1);
    if (ny < -0.62 || y < sh.sill + 0.07) return TRIM;
    // Two colours (`two`: [the u they part at, how far the line leans back up the side]): the rear in the second.
    if (sh.two) {
      const u = vs.reduce((t, v) => t + body.us[body.sec[v]], 0) / vs.length;
      if (u < sh.two[0] - (y - sh.sill) * sh.two[1]) return PAINT2;
    }
    return PAINT;
  });

  // The glasshouse: from the rear glass's foot to the windscreen's, narrower at the top (the tumblehome).
  const topShare = sh.cabT ?? (sh.style === 'van' ? 0.9 : sh.style === 'suv' || sh.style === 'wagon' ? 0.84 : 0.79);
  const footShare = sh.cabB ?? 0.95;
  const gus = [];
  const gn = pillars ? Math.max(8, Math.round(sections * 0.6)) : 4;
  // (An open car has no roof: the glasshouse is its windscreen alone, from just behind the header.)
  const g0 = sh.open ? sh.rf - 0.03 : sh.rg;
  for (let i = 0; i <= gn; i++) gus.push(g0 + ((sh.wb0 - g0) * i) / gn);
  const uB = sh.style === 'van' ? sh.rf - 0.08 : (sh.rr + sh.rf) / 2 + 0.02;
  if (!sh.open) for (const u of pillars ? [sh.rr, sh.rf, uB - 0.014, uB + 0.014] : [sh.rr, sh.rf]) gus.push(u);
  gus.sort((a, b) => a - b);
  const g2 = [];
  for (const u of gus) if (!g2.length || u - g2[g2.length - 1] > 0.003) g2.push(u);
  const glass = loft(
    g2,
    (u) => {
      const yb = lineAt(lines.top, u) - 0.05;
      return { yb, yt: Math.max(yb + 0.06, lineAt(lines.glass, u)), hwB: hw(u) * footShare, hwT: hw(u) * topShare };
    },
    { L: sh.L, M, p: sh.cabP ?? sh.p },
  );
  const hatchLike = sh.style === 'hatch' || sh.style === 'sedan' || sh.style === 'fastback' || sh.style === 'sports';
  const glassGeom = toGeometry(glass, (vs) => {
    const ny = avg(glass.par, vs, 2, 1);
    const nx = Math.abs(avg(glass.par, vs, 2, 0));
    const u = vs.reduce((t, v) => t + g2[glass.sec[v]], 0) / vs.length;
    if (sh.open) {
      // An open car's windscreen: glass in front and above, its frame at the sides and the header.
      if (ny > 0.7 && u > sh.rf + 0.004) return GLASS;
      if (ny < -0.6) return PAINT;
      return nx > 0.5 ? TRIM : GLASS;
    }
    if (ny > 0.7) {
      // On top: the windscreen and the rear window are glass, the roof between them paint, with a frame round each.
      if (u > sh.rf + 0.012 && u < sh.wb0 - 0.006) return GLASS;
      // (A mid-engined car's rear deck: black slats over the engine, `rearDeck: 'louvre'`.)
      if (u < sh.rr - 0.012 && u > sh.rg + 0.008) return sh.rearDeck === 'louvre' ? TRIM : GLASS;
      return sh.roofGlass ? GLASS : PAINT;
    }
    if (ny < -0.6) return PAINT; // the hidden foot
    if (nx > 0.5) {
      if (u > sh.rf + 0.004) return PAINT; // the A pillar
      if (Math.abs(u - uB) < 0.012) return PAINT; // the B pillar
      if (hatchLike && u < sh.rr - 0.004) return PAINT; // the C pillar
      if (!hatchLike && u < sh.rg + 0.03) return PAINT; // the D pillar
      return GLASS;
    }
    return GLASS;
  });
  return { bodyGeom, glassGeom, lines, hw, uB };
}

// The ready-made decals for the roof (Robin, 2026-11-20: "adding pre-made decals"), each drawn once.
const decals = new Map();
function decalTexture(kind) {
  if (decals.has(kind)) return decals.get(kind);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  // The picture's top is the car's nose.
  if (kind === 'flames') {
    for (const [x, w, h, col] of [[20, 26, 104, '#f5b400'], [50, 28, 122, '#ff7a00'], [82, 26, 96, '#f5b400'], [36, 18, 70, '#e22b12'], [68, 18, 82, '#e22b12']]) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x, 4);
      g.quadraticCurveTo(x + w, 30, x + w / 2 + 6, h);
      g.quadraticCurveTo(x - 4, 40, x, 4);
      g.fill();
    }
  } else if (kind === 'star') {
    g.fillStyle = '#f6c800';
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 5;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 24 : 58;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  } else if (kind === 'seven') {
    g.fillStyle = '#f4f4f0';
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#15171a';
    g.font = '900 88px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('7', 64, 70);
  } else if (kind === 'checker') {
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      g.fillStyle = (x + y) % 2 ? '#f4f4f0' : '#15171a';
      g.fillRect(4 + x * 20, 4 + y * 20, 20, 20);
    }
  } else if (kind === 'bolt') {
    g.fillStyle = '#ffe11a';
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 5;
    g.beginPath();
    for (const [x, y] of [[78, 4], [30, 70], [58, 70], [44, 124], [100, 50], [70, 50]]) g.lineTo(x, y);
    g.closePath();
    g.fill();
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  decals.set(kind, t);
  return t;
}

/** True for a car whose tail is its roof's end (a hatch, an estate, a van, an SUV). */
const roofMountOf = (sh) => sh.style === 'wagon' || sh.style === 'van' || sh.style === 'suv' || sh.style === 'hatch';

/**
 * A closed car's inside, seen through its glass: the floor, two seats, a bench behind when there is room, the
 * steering wheel, and the driver on the left. Returns the driver's doll.
 */
function cabinOf({ add, rounded, mats, sh, lines, hw, body, uB }) {
  const beltAt = (u) => lineAt(lines.top, u);
  // The floor, in four pieces along the cabin so it follows the body's top.
  const u0 = sh.rg + 0.012;
  const u1 = sh.wb0 - 0.012;
  for (let i = 0; i < 4; i++) {
    const u = u0 + ((u1 - u0) * (i + 0.5)) / 4;
    add(new THREE.BoxGeometry(hw(u) * 1.7, 0.03, ((u1 - u0) * sh.L) / 4 + 0.02), mats.cabin, 0, beltAt(u) + 0.012, zOf(u, sh.L)).castShadow = false;
  }
  const seatU = Math.min(sh.wb0 - 0.13, uB + 0.075);
  const zc = zOf(seatU, sh.L);
  const belt = beltAt(seatU);
  const room = sh.H - belt;
  const x = Math.min(0.4, hw(seatU) * 0.46);
  // The seats' backs stand out of the body's top, a head rest on each.
  const back = Math.min(0.3, room * 0.5);
  for (const sx of [-x, x]) {
    add(rounded(0.42, back + 0.1, 0.11, 0.04), mats.seat, sx, belt + back / 2 - 0.04, zc + 0.3).rotation.x = -0.16;
    add(rounded(0.22, 0.15, 0.09, 0.035), mats.seat, sx, belt + back + 0.08, zc + 0.35).castShadow = false;
  }
  // A bench behind, when the roof runs on behind the front seats.
  if (uB - sh.rr > 0.07) {
    const ub = sh.rr + 0.035;
    add(rounded(hw(ub) * 1.5, back + 0.06, 0.12, 0.04), mats.seat, 0, beltAt(ub) + back / 2 - 0.05, zOf(ub, sh.L)).rotation.x = -0.2;
    for (const sx of [-x, x]) add(rounded(0.2, 0.13, 0.08, 0.03), mats.seat, sx, beltAt(ub) + back + 0.05, zOf(ub, sh.L) + 0.04).castShadow = false;
  }
  // The dash's top, and the wheel on the left.
  add(rounded(hw(sh.wb0) * 1.55, 0.07, 0.22, 0.03), mats.cabin, 0, beltAt(sh.wb0 - 0.03) + 0.03, zOf(sh.wb0 - 0.035, sh.L)).castShadow = false;
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 6, 14), mats.cabin);
  sw.position.set(-x, belt + Math.min(0.14, room * 0.3), zc - 0.2);
  sw.rotation.x = -0.4;
  body.add(sw);
  // Him: his head under the roof, his hands on the wheel.
  const doll = createDoll({ ...HERO_LOOK, pack: false }, { shadows: false });
  const Hd = HERO_LOOK.h || 1;
  const k = Math.min(1, (room + 0.42) / ((TOY.chest + TOY.head[1] + 0.06) * Hd)); // a low roof makes him smaller
  const top = (TOY.hipY + TOY.chest + TOY.head[1] + 0.06) * Hd * k;
  doll.group.scale.setScalar(k);
  doll.group.position.set(-x, Math.min(sh.H - 0.07, belt + 0.66) - top, zc + 0.16);
  body.add(doll.group);
  doll.pose({ flat: true, hipL: 1.45, hipR: 1.45, kneeL: 0.5, kneeR: 0.5, spL: 0.06, spR: 0.06, y: TOY.hipY, spine: -0.1, shL: 1.15, shR: 1.15, elL: 0.5, elR: 0.5, abL: -0.08, abR: -0.08, twist: 0, headYaw: 0, headPitch: 0 });
  return doll;
}

function rounded(w, h, d, r = 0.04, seg = 2) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
}

/**
 * The car model. `look` is the car's look (paint, finish, rims, parts; `defaultLook` fills what is missing); `env` an
 * environment map for the paint's reflections. Returns the group and what moves it.
 */
export function createCarModel(model, lookIn = {}, { env = null } = {}) {
  const sh = model.shape;
  const look = { ...defaultLook(model), ...lookIn };
  const group = new THREE.Group();
  const body = new THREE.Group(); // the body sits on the wheels and is lowered by the garage
  group.add(body);
  group.name = model.id;

  const fin = FINISH[look.finish] || FINISH.gloss;
  const paintColor = new THREE.Color(look.paint);
  const mats = {
    paint: new THREE.MeshPhysicalMaterial({ color: paintColor.clone(), roughness: fin.roughness, metalness: fin.metalness, clearcoat: fin.coat, clearcoatRoughness: 0.07, envMap: env, envMapIntensity: 0.9 }),
    // The glass is seen through (Robin, 2026-12-13: "see what graphical updates you can do"): the seats, the wheel
    // and the driver show inside; a darker tint from the garage hides more of them.
    glass: new THREE.MeshStandardMaterial({ color: new THREE.Color(0x1b2633).multiplyScalar(1 - look.tint * 0.28), roughness: 0.08, metalness: 0.2, envMap: env, envMapIntensity: 1.3, transparent: true, opacity: Math.min(0.94, 0.56 + (look.tint || 0) * 0.13) }),
    trim: new THREE.MeshLambertMaterial({ color: 0x16181b }),
    seam: new THREE.MeshLambertMaterial({ color: 0x3a3e44 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd2d6db, roughness: 0.22, metalness: 0.9, envMap: env }),
    lightF: new THREE.MeshStandardMaterial({ color: 0xfff8ea, emissive: 0xfff2c4, emissiveIntensity: 0.4, roughness: 0.1, envMap: env }),
    lightR: new THREE.MeshStandardMaterial({ color: 0xa8231b, emissive: 0xff2a18, emissiveIntensity: 0.35, roughness: 0.2 }),
    rim: new THREE.MeshStandardMaterial({ color: look.rimColor, roughness: 0.28, metalness: 0.85, envMap: env }),
    tyre: new THREE.MeshLambertMaterial({ color: 0x1c1d20 }),
    stripe: new THREE.MeshStandardMaterial({ color: look.stripes ?? 0xffffff, roughness: fin.roughness, metalness: fin.metalness, envMap: env, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    scuff: new THREE.MeshLambertMaterial({ color: 0x3a3a3a, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    // (Shared with the cars that have a face of their own, view/car/exotic.js.)
    amber: new THREE.MeshStandardMaterial({ color: 0xf59a1b, emissive: 0xff8a00, emissiveIntensity: 0.35, roughness: 0.3 }),
    lightW: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 0.55, roughness: 0.1 }),
    carbon: new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.45, metalness: 0.3, envMap: env, envMapIntensity: 0.5 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x0c0e11, roughness: 0.12, metalness: 0.3, envMap: env, envMapIntensity: 1.1 }),
    cabin: new THREE.MeshLambertMaterial({ color: 0x1c1d21 }),
    seat: new THREE.MeshLambertMaterial({ color: 0x33363d }),
    // The lamps that say what the car does: white when it backs, a red strip that lights with the brake.
    reverse: new THREE.MeshStandardMaterial({ color: 0xd9dde2, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2 }),
    stop: new THREE.MeshStandardMaterial({ color: 0x6e1410, emissive: 0xff2010, emissiveIntensity: 0.1, roughness: 0.25 }),
  };
  const add = (geom, mat, x = 0, y = 0, z = 0, parent = body) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  const { bodyGeom, glassGeom, lines, hw, uB } = shellGeometries(sh);
  // (A two-tone car's second paint, from its catalog entry.)
  mats.paint2 = new THREE.MeshPhysicalMaterial({ color: model.paint2 ?? 0x15171a, roughness: fin.roughness, metalness: fin.metalness, clearcoat: fin.coat, clearcoatRoughness: 0.07, envMap: env, envMapIntensity: 0.9 });
  add(bodyGeom, [mats.paint, mats.glass, mats.trim, mats.paint2]);
  add(glassGeom, [mats.paint, mats.glass, mats.trim, mats.paint2]);

  const L2 = sh.L / 2;
  const front = -L2;
  // A car with its own face (`detail`: Miami's sports cars, view/car/exotic.js) gets its lamps, grilles, intakes,
  // wings and pipes from there; the rest get the plain ones below.
  const own = model.detail ? EXOTIC[model.detail] : null;
  // Bumpers, front and rear, in black plastic; a sports car's front lip in its paint.
  // (A car of today with its own face has them in its paint: `bumpers: 'paint'`.)
  const paintBumpers = !!own && own.bumpers === 'paint';
  const bw = sh.W * (sh.style === 'van' ? 0.95 : 0.86);
  add(rounded(bw * taper(0.98, sh), 0.2, 0.26, 0.07, 3), sh.style === 'sports' || paintBumpers ? mats.paint : mats.trim, 0, sh.sill + 0.1, front + 0.1);
  add(rounded(bw * taper(0.02, sh), 0.2, 0.24, 0.07, 3), paintBumpers ? mats.paint : mats.trim, 0, sh.sill + 0.11, L2 - 0.09);
  // The grille (none on an electric car or a mid-engined one), the lights.
  const noseMid = (lineAt(lines.top, 0.99) + sh.sill) / 2;
  const hr = hw(0.015);
  const tall = sh.style === 'wagon' || sh.style === 'van' || sh.style === 'suv';
  if (!own) {
    if (model.cls !== 'electric' && model.cls !== 'super') add(rounded(sh.W * 0.42, (sh.nose - sh.sill) * 0.3, 0.1, 0.03), mats.trim, 0, noseMid + 0.04, front + 0.06);
    const hf = hw(0.985);
    const lampY = sh.nose - (sh.style === 'van' ? 0.16 : sh.style === 'sports' ? 0.07 : 0.11);
    const lampW = sh.style === 'sports' ? 0.3 : sh.style === 'van' ? 0.26 : 0.32;
    const lampH = sh.style === 'sports' ? 0.08 : model.cls === 'classic' ? 0.16 : 0.12;
    for (const s of [-1, 1]) {
      // A lamp in its dark housing, the blinker at its outer end.
      add(rounded(lampW + 0.13, lampH + 0.045, 0.1, 0.035), mats.lens, s * (hf * 0.6 + 0.035), lampY, front + 0.05);
      add(rounded(lampW, lampH, 0.12, 0.035), mats.lightF, s * hf * 0.6, lampY, front + 0.025);
      add(rounded(0.07, lampH * 0.8, 0.1, 0.025), mats.amber, s * (hf * 0.6 + lampW / 2 + 0.05), lampY, front + 0.04);
      // Small round lamps low in the bumper, and a red reflector at each end of the rear one.
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10).rotateX(Math.PI / 2), mats.lightW, s * hf * 0.62, sh.sill + 0.11, front - 0.022);
      add(rounded(0.16, 0.035, 0.03, 0.01), mats.stop, s * hr * 0.66, sh.sill + 0.12, L2 + 0.03);
    }
    for (const s of [-1, 1]) {
      if (tall) {
        add(rounded(0.15, 0.4, 0.07, 0.03), mats.lens, s * hr * 0.86, sh.tail + 0.02, L2 - 0.02);
        add(rounded(0.11, 0.24, 0.08, 0.03), mats.lightR, s * hr * 0.86, sh.tail + 0.08, L2 - 0.01);
        add(rounded(0.1, 0.055, 0.08, 0.02), mats.amber, s * hr * 0.86, sh.tail - 0.075, L2 - 0.01);
        add(rounded(0.1, 0.05, 0.08, 0.02), mats.reverse, s * hr * 0.86, sh.tail - 0.135, L2 - 0.01);
      } else {
        add(rounded(0.4, 0.15, 0.07, 0.03), mats.lens, s * hr * 0.6, sh.tail - 0.1, L2 - 0.02);
        add(rounded(0.22, 0.11, 0.08, 0.03), mats.lightR, s * (hr * 0.6 + 0.06), sh.tail - 0.1, L2 - 0.01);
        add(rounded(0.055, 0.1, 0.08, 0.02), mats.amber, s * (hr * 0.6 - 0.085), sh.tail - 0.1, L2 - 0.01);
        add(rounded(0.045, 0.1, 0.08, 0.02), mats.reverse, s * (hr * 0.6 - 0.14), sh.tail - 0.1, L2 - 0.01);
      }
    }
    // The badge on the nose; a bright frame round an old car's grille.
    if (model.cls === 'classic' || model.cls === 'limo') add(rounded(sh.W * 0.42 + 0.04, (sh.nose - sh.sill) * 0.3 + 0.04, 0.08, 0.03), mats.chrome, 0, noseMid + 0.04, front + 0.075);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12).rotateX(Math.PI / 2), mats.chrome, 0, model.cls !== 'electric' && model.cls !== 'super' ? noseMid + 0.04 : sh.nose - 0.09, front + 0.005);
    if (model.cls === 'electric' || model.cls === 'sports' || model.cls === 'super') add(rounded(hr * 1.5, 0.05, 0.06, 0.02), mats.lightR, 0, sh.tail - 0.1, L2 - 0.02);
  }
  // Mirrors at the windscreen's foot; door lines; an exhaust; roof rails on the estates and the SUV.
  const um = sh.wb0 - 0.035;
  // (Each on a short black foot at the glass's edge: it stood a hand's width out in the air before, 2026-12-13.)
  for (const s of [-1, 1]) {
    const mx = hw(um) * 0.95;
    add(rounded(0.17, 0.11, 0.12, 0.035), mats.paint, s * (mx + 0.075), lineAt(lines.top, um) + 0.07, zOf(um, sh.L));
    add(new THREE.BoxGeometry(0.09, 0.035, 0.06), mats.trim, s * (mx - 0.005), lineAt(lines.top, um) + 0.045, zOf(um, sh.L));
  }
  for (const u of [uB, sh.wb0 - 0.02]) {
    const yTop = lineAt(lines.top, u) - 0.03;
    // (Down to where the side turns under: lower, the line hung in the air beside the sill.)
    const yBot = sh.sill + (yTop - sh.sill) * 0.34;
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.008, yTop - yBot, 0.012), mats.seam, s * (hw(u) * 0.97 + 0.004), (yTop + yBot) / 2, zOf(u, sh.L));
  }
  if (model.cls !== 'electric' && !own) add(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8).rotateX(Math.PI / 2), mats.chrome, hr * 0.55, sh.sill + 0.08, L2 + 0.0);
  if (sh.style === 'wagon' || sh.style === 'suv') {
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.05, (sh.rf - sh.rr) * sh.L * 0.95), sh.rails === 'bright' ? mats.chrome : mats.trim, s * hw(0.4) * 0.72, sh.H + 0.03, zOf((sh.rr + sh.rf) / 2, sh.L));
  }
  // The number plates.
  const tex = plateTexture(look.plate);
  const plateMat = new THREE.MeshLambertMaterial({ map: tex, color: tex ? 0xffffff : 0xf2f2ee });
  const plateGeom = new THREE.PlaneGeometry(0.52, 0.115);
  // (A car with its own face carries no plate in front: Florida asks for none, and the nose is the car.)
  if (!own || own.frontPlate) add(plateGeom, plateMat, 0, sh.sill + (own ? own.frontPlate : 0.25), front - (own ? 0.05 : 0.035)).rotation.y = Math.PI;
  add(plateGeom, plateMat, 0, sh.sill + (own && own.plateY ? own.plateY : 0.36), L2 + (own ? 0.045 : 0.025));
  let doll = null;
  if (own) {
    doll = own.build({ add, rounded, mats, sh, model, look, lines, hw, lineAt, zOf, L2, front, body, group, env, wheelPlaces: wheelPlaces(sh) }) || null;
  }

  // What every car has (Robin, 2026-12-13: "go through all the cars and vehicles and see what graphical updates you
  // can do"; the choice of parts is mine): door handles, wipers, an aerial, a brake light in the rear window.
  const p = sh.p;
  /** How far out the body's side is at u and height y (the loft's own cross-section). */
  const sideX = (u, y) => {
    const yb = lineAt(lines.bottom, u);
    const f = Math.min(1, Math.max(0, (y - yb) / (lineAt(lines.top, u) - yb || 1)));
    const nx = (1 - Math.min(0.999, Math.abs(2 * f - 1)) ** p) ** (1 / p);
    return nx * hw(u) * (0.93 + 0.035 * f);
  };
  const bare = sh.open || model.extra === 'formel' || model.extra === 'raket';
  if (!bare) {
    const handle = model.cls === 'classic' || model.cls === 'limo' ? mats.chrome : mats.seam;
    const doors = [uB + 0.035];
    if (sh.style === 'wagon' || sh.style === 'suv' || sh.style === 'sedan' || sh.style === 'hatch') doors.push(Math.max(sh.rr + 0.02, uB - (sh.wb0 - uB) * 0.62));
    for (const u of doors) {
      const y = lineAt(lines.top, u) - 0.1;
      for (const s of [-1, 1]) add(rounded(0.03, 0.03, 0.16, 0.012), handle, s * (sideX(u, y) + 0.008), y, zOf(u, sh.L));
    }
    // Two wipers at rest on the windscreen's foot.
    const wy = lineAt(lines.top, sh.wb0 - 0.004) + 0.016;
    const wl = hw(sh.wb0) * 0.74;
    for (const [x, turn] of [[-wl * 0.56, 0.06], [wl * 0.5, 0.06]]) {
      const w = add(new THREE.BoxGeometry(wl, 0.014, 0.022), mats.trim, x, wy, zOf(sh.wb0 - 0.006, sh.L));
      w.rotation.y = turn;
      w.castShadow = false;
    }
    if (model.cls === 'electric' || sh.style === 'suv' || sh.fin) add(rounded(0.05, 0.07, 0.2, 0.02), mats.trim, 0, sh.H + 0.03, zOf(sh.rr + 0.02, sh.L));
    else if (model.cls !== 'super' && model.cls !== 'sports') {
      const rod = add(new THREE.CylinderGeometry(0.004, 0.006, 0.4, 5), mats.trim, hw(sh.rr) * 0.5, sh.H + 0.17, zOf(sh.rr + 0.01, sh.L) + 0.1);
      rod.rotation.x = 0.4;
      rod.castShadow = false;
    }
    if (roofMountOf(sh)) add(rounded(hw(sh.rr) * 0.7, 0.03, 0.04, 0.012), mats.stop, 0, sh.H - 0.012, zOf(sh.rr, sh.L) + 0.07);
  }
  // Inside the glass: a dark floor on the body's top, the seats' backs and head rests, the wheel, and the driver
  // (the toy figure, Robin's own hero): his head and shoulders show, the rest of him is inside the body.
  if (!bare && !doll && typeof document !== 'undefined') doll = cabinOf({ add, rounded, mats, sh, lines, hw, body, uB });

  // The parts the garage fits: a spoiler, a roof box, stripes.
  const roofMount = tall || sh.style === 'hatch';
  const mountU = roofMount ? sh.rr : 0.035;
  const mountY = roofMount ? sh.H : lineAt(lines.top, 0.035);
  const mz = zOf(mountU, sh.L) + (roofMount ? 0.05 : 0);
  if (look.spoiler === 'lip') add(rounded(sh.W * 0.7, 0.05, 0.22, 0.02), mats.paint, 0, mountY + 0.02, mz);
  if (look.spoiler === 'wing' || look.spoiler === 'gt') {
    const big = look.spoiler === 'gt';
    const h = big ? 0.36 : 0.22;
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, h, 0.1), mats.trim, s * sh.W * 0.28, mountY + h / 2, mz);
    add(rounded(sh.W * (big ? 0.96 : 0.82), 0.045, big ? 0.42 : 0.3, 0.02), big ? mats.trim : mats.paint, 0, mountY + h, mz + 0.03);
    if (big) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.18, 0.44), mats.trim, s * sh.W * 0.48, mountY + h + 0.02, mz + 0.03);
  }
  if (look.roofbox) add(rounded(sh.W * 0.5, 0.32, (sh.rf - sh.rr) * sh.L * 0.85, 0.12, 3), mats.trim, 0, sh.H + 0.24, zOf((sh.rr + sh.rf) / 2, sh.L));
  if (look.decal && typeof document !== 'undefined') {
    const g = new THREE.PlaneGeometry(sh.W * 0.62, (sh.rf - sh.rr) * sh.L * 0.84).rotateX(-Math.PI / 2);
    add(g, new THREE.MeshStandardMaterial({ map: decalTexture(look.decal), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0, sh.H + 0.018, zOf((sh.rr + sh.rf) / 2, sh.L));
  }
  if (look.stripes !== null && look.stripes !== undefined) {
    const strip = (us, yAt, x0, x1) => {
      const pos = [];
      for (let i = 0; i < us.length - 1; i++) {
        const za = zOf(us[i], sh.L);
        const zb = zOf(us[i + 1], sh.L);
        const ya = yAt(us[i]) + 0.012;
        const yb = yAt(us[i + 1]) + 0.012;
        pos.push(x0, ya, za, x1, ya, za, x1, yb, zb, x0, ya, za, x1, yb, zb, x0, yb, zb);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    };
    const span = (a, b, n = 10) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
    for (const [x0, x1] of [[0.08, 0.22], [-0.22, -0.08]]) {
      add(strip(span(sh.wb0 + 0.01, 0.985), (u) => lineAt(lines.top, u), x0, x1), mats.stripe).material.side = THREE.DoubleSide;
      if (!sh.open) add(strip(span(sh.rr + 0.01, sh.rf - 0.01, 4), () => sh.H, x0, x1), mats.stripe).material.side = THREE.DoubleSide;
      if (sh.rg > 0.04) add(strip(span(0.02, sh.rg - 0.01, 4), (u) => lineAt(lines.top, u), x0, x1), mats.stripe).material.side = THREE.DoubleSide;
    }
  }
  // Scuffs on the sides, shown as the car wears (`setCondition`).
  const scuffs = [];
  for (let k = 0; k < 8; k++) {
    const s = k % 2 ? 1 : -1;
    const u = 0.12 + ((k * 0.37) % 0.76);
    const y = sh.sill + 0.12 + ((k * 0.13) % 0.3);
    const m = add(new THREE.PlaneGeometry(0.28, 0.1 + (k % 3) * 0.04), mats.scuff, s * (hw(u) * 0.955 + 0.006), y, zOf(u, sh.L));
    m.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    m.rotation.z = (k - 4) * 0.12;
    m.visible = false;
    m.castShadow = false;
    scuffs.push(m);
  }

  // The wheels, on pivots so the front ones steer; their own group, not lowered with the body.
  const { zf, zr, track } = wheelPlaces(sh);
  const tw = sh.tw ?? Math.max(0.18, Math.min(0.3, sh.W * 0.12));
  const out = sh.out || 0;
  const pivots = [];
  const wheels = [];
  for (const [s, z] of [[-1, zf], [1, zf], [-1, zr], [1, zr]]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * (track + 0.02 - tw / 2 + 0.04 + out), sh.wr, z);
    const wheel = makeWheel({ r: sh.wr, w: tw, design: look.rim, materials: mats, left: s < 0 });
    pivot.add(wheel);
    group.add(pivot);
    pivots.push(pivot);
    wheels.push(wheel);
  }
  body.position.y = -look.lower * 0.03;
  // Deeper tuning (Robin, 2026-11-21): a louder exhaust shows as bigger pipes, a body kit as a splitter and side
  // skirts (the wide one with flared arches and a diffuser), and a light under the car glows on the road.
  {
    const ex = look.exhaust || 'stock';
    const hr2 = (sh.W / 2) * 0.55;
    if (ex === 'sport' && model.cls !== 'electric') for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10).rotateX(Math.PI / 2), mats.chrome, s * hr2, sh.sill + 0.09, sh.L / 2 + 0.02);
    if (ex === 'race' && model.cls !== 'electric') for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.08, 0.075, 0.3, 12).rotateX(Math.PI / 2), mats.chrome, s * 0.13, sh.sill + 0.12, sh.L / 2 + 0.05);
    const kit = look.kit || 'none';
    if (kit !== 'none') {
      const wide = kit === 'wide';
      // The splitter under the nose, and a skirt along each sill between the wheels.
      add(new THREE.BoxGeometry(sh.W * 0.88, 0.035, 0.34), mats.trim, 0, sh.sill - 0.02, -sh.L / 2 + 0.1);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(wide ? 0.12 : 0.07, 0.1, sh.wb - sh.wr * 2.9), mats.paint, s * (sh.W / 2 * 0.95 - 0.02), sh.sill + 0.02, (zf + zr) / 2);
      if (wide) {
        // Flared arches over each wheel, and a diffuser's fins under the tail.
        for (const s of [-1, 1]) for (const z of [zf, zr]) add(new THREE.BoxGeometry(0.07, 0.07, sh.wr * 2.6), mats.paint, s * (sh.W / 2 * 0.95), sh.wr * 2 + 0.06, z);
        add(new THREE.BoxGeometry(sh.W * 0.7, 0.03, 0.3), mats.trim, 0, sh.sill - 0.01, sh.L / 2 - 0.12);
        for (let k = -2; k <= 2; k++) add(new THREE.BoxGeometry(0.025, 0.1, 0.3), mats.trim, k * sh.W * 0.14, sh.sill + 0.02, sh.L / 2 - 0.1);
      }
    }
    if (look.neon !== null && look.neon !== undefined) {
      mats.neon = new THREE.MeshBasicMaterial({ color: look.neon, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      mats.neonBar = new THREE.MeshBasicMaterial({ color: look.neon, toneMapped: false });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(sh.W * 1.3, sh.L * 1.06).rotateX(-Math.PI / 2), mats.neon);
      glow.position.set(0, 0.04, 0);
      group.add(glow);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.03, sh.wb * 0.8), mats.neonBar, s * sh.W * 0.4, sh.sill - 0.03, (zf + zr) / 2);
    }
  }
  // What a few cars carry (`extra` in the catalog): an EPA tractor's triangle for a slow vehicle on its tail; an
  // ice-cream van's cone on its roof; a formula car's front wing; a rocket car's jet.
  if (model.extra === 'epa') {
    const tri = add(new THREE.CircleGeometry(0.2, 3), mats.lightR, 0, sh.tail - 0.24, sh.L / 2 + 0.03);
    tri.rotation.z = Math.PI / 2;
    const inner = add(new THREE.CircleGeometry(0.11, 3), mats.lightF, 0, sh.tail - 0.25, sh.L / 2 + 0.035);
    inner.rotation.z = Math.PI / 2;
  }
  if (model.extra === 'glass') {
    mats.cone = new THREE.MeshLambertMaterial({ color: 0xd9a55b });
    mats.scoop = new THREE.MeshLambertMaterial({ color: 0xf7a8c8 });
    const z = zOf(0.45, sh.L);
    add(new THREE.ConeGeometry(0.34, 0.8, 10).rotateX(Math.PI), mats.cone, 0, sh.H + 0.38, z);
    add(new THREE.SphereGeometry(0.36, 10, 8), mats.scoop, 0, sh.H + 0.9, z);
    add(new THREE.SphereGeometry(0.1, 8, 6), mats.lightR, 0.05, sh.H + 1.27, z);
  }
  if (model.extra === 'polis') {
    mats.blue = new THREE.MeshLambertMaterial({ color: 0x1d4ed8, emissive: 0x1d4ed8, emissiveIntensity: 0.6 });
    mats.yellow = new THREE.MeshLambertMaterial({ color: 0xf2e21c });
    const z = zOf((sh.rr + sh.rf) / 2 + 0.08, sh.L);
    add(new THREE.BoxGeometry(sh.W * 0.62, 0.05, 0.22), mats.trim, 0, sh.H + 0.03, z);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(sh.W * 0.26, 0.12, 0.2), mats.blue, s * sh.W * 0.17, sh.H + 0.11, z);
    // The blue and yellow squares along the sides.
    for (const s of [-1, 1]) {
      for (let k = 0; k < 8; k++) {
        const u = 0.14 + k * 0.095;
        add(new THREE.BoxGeometry(0.02, 0.2, sh.L * 0.09), k % 2 ? mats.yellow : mats.blue, s * (hw(u) * 0.955 + 0.004), sh.sill + (sh.belt - sh.sill) * 0.55, zOf(u, sh.L));
      }
    }
  }
  if (model.extra === 'formel') {
    add(new THREE.BoxGeometry(1.75, 0.04, 0.34), mats.paint, 0, 0.16, -sh.L / 2 + 0.12);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.22, 0.4), mats.trim, s * 0.87, 0.24, -sh.L / 2 + 0.12);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.42, 0.3, 1.5), mats.paint, s * 0.6, 0.3, 0.3);
  }
  if (model.extra === 'raket') {
    add(new THREE.CylinderGeometry(0.42, 0.34, 1.6, 12).rotateX(Math.PI / 2), mats.chrome, 0, sh.belt + 0.05, sh.L / 2 - 0.5);
    add(new THREE.ConeGeometry(0.3, 0.9, 12).rotateX(Math.PI / 2), mats.lightR, 0, sh.belt + 0.05, sh.L / 2 + 0.7);
    add(new THREE.ConeGeometry(0.16, 0.6, 10).rotateX(Math.PI / 2), mats.lightF, 0, sh.belt + 0.05, sh.L / 2 + 0.55);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.7, 0.9), mats.paint, s * 0.3, sh.belt + 0.55, sh.L / 2 - 0.6).rotation.z = s * -0.35;
  }
  // A monster truck: the axles, the springs up to the body, and a bar of lamps on the roof.
  if (model.cls === 'monster') {
    for (const z of [zf, zr]) {
      add(new THREE.CylinderGeometry(0.11, 0.11, (track + out) * 2, 8).rotateZ(Math.PI / 2), mats.trim, 0, sh.wr, z, group);
      add(new THREE.BoxGeometry(0.5, 0.34, 0.5), mats.trim, 0, sh.wr, z, group);
      for (const s of [-1, 1]) {
        const strut = add(new THREE.CylinderGeometry(0.07, 0.07, sh.sill - sh.wr + 0.25, 8), mats.chrome, s * 0.62, (sh.sill + sh.wr) / 2 + 0.05, z, group);
        strut.rotation.z = s * 0.35;
        add(new THREE.CylinderGeometry(0.12, 0.12, (sh.sill - sh.wr) * 0.55, 8), mats.lightR, s * 0.62, (sh.sill + sh.wr) / 2 + 0.05, z, group).rotation.z = s * 0.35;
      }
    }
    const roofZ = zOf((sh.rr + sh.rf) / 2, sh.L);
    add(new THREE.BoxGeometry(sh.W * 0.6, 0.06, 0.08), mats.trim, 0, sh.H + 0.07, roofZ - 0.2);
    for (let k = -2; k <= 2; k++) add(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10).rotateX(Math.PI / 2), mats.lightF, k * sh.W * 0.13, sh.H + 0.14, roofZ - 0.24);
  }

  let spin = 0;
  let nightNow = 0;
  let brakeNow = 0;
  const paint2Color = mats.paint2.color.clone();
  const api = {
    group,
    model,
    look,
    materials: mats,
    /** The driver seen in an open car (the Mustang), or null. */
    driver: doll,
    /** The night's light: the lamps brighter, the reflections dimmer. */
    setNight(night) {
      nightNow = night;
      mats.lightF.emissiveIntensity = 0.4 + night * 3;
      api.setBrake(brakeNow);
      for (const k of ['lightW', 'amber']) if (mats[k]) mats[k].emissiveIntensity = 0.35 + night * 2.2;
      for (const k of ['paint', 'paint2', 'glass', 'chrome', 'rim']) mats[k].envMapIntensity = (k === 'glass' ? 1.3 : 0.9) * (1 - night * 0.75);
    },
    /** The brake (0..1): the red lamps and the strip in the rear window light up. */
    setBrake(b) {
      brakeNow = b;
      mats.lightR.emissiveIntensity = 0.35 + nightNow * 1.8 + b * 3.2;
      mats.stop.emissiveIntensity = 0.1 + b * 4;
    },
    /** Backing: the white lamps at the tail. */
    setReverse(on) {
      mats.reverse.emissiveIntensity = on ? 2.6 : 0;
    },
    /** Dirt (0..1) dulls and browns the paint. */
    setDirt(d) {
      mats.paint.color.copy(paintColor).lerp(DIRT, d * 0.45);
      mats.paint.roughness = fin.roughness + d * (0.85 - fin.roughness) * 0.8;
      mats.paint.clearcoat = mats.paint2.clearcoat = fin.coat * (1 - d * 0.9);
      mats.paint2.color.copy(paint2Color).lerp(DIRT, d * 0.45);
      mats.glass.roughness = 0.08 + d * 0.4;
    },
    /** The condition (1 new .. 0 battered) shows as scuffs on the sides. */
    setCondition(c) {
      const shown = Math.round((1 - c) * 9);
      scuffs.forEach((m, i) => (m.visible = i < shown));
    },
    /** Spins the wheels and steers the front ones. */
    roll(speed, steer, dt) {
      pivots[0].rotation.y = -steer * 0.45;
      pivots[1].rotation.y = -steer * 0.45;
      spin -= (speed * dt) / sh.wr;
      for (const w of wheels) w.rotation.x = spin;
    },
    dispose() {
      group.traverse((o) => {
        if (o.isMesh && o.geometry && !isShared(o.geometry)) o.geometry.dispose();
      });
      for (const m of Object.values(mats)) m.dispose();
      plateMat.dispose();
      if (doll) doll.dispose();
    },
  };
  return api;
}

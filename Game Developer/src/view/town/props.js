// The town's many small things as instances, per tile (step 3 of the plan: "roundness and ambience"): trees with
// smooth round crowns in several kinds (pine, birch, a leafy one), bushes, flower beds, lamp posts that glow at night,
// parked cars, traffic lights, bus shelters, benches and bins, flagpoles with the Swedish flag, balconies. The trees
// and parked cars stand where the simulation put them (the car bumps into the same ones). `density` (0..1, from the
// quality level) thins the purely visual ones.
import * as THREE from 'three';
import { walkLine, pointInRing, bbox, signedArea } from '../../sim/geom.js';
import { unit, mulberry32, hash } from '../../sim/rand.js';
import { scatterTrees } from '../../sim/trees.js';
import { scatterParked } from '../../sim/parked.js';
import { scatterFurniture } from '../../sim/furniture.js';
import { MeshBuilder, instanced } from './kit.js';
import { glowTexture, blobTexture, dayUniforms } from './materials.js';
import { lowCarGeometry, lowCarMaterial } from '../car/low.js';
import { CAR_BY_ID } from '../../data/cars.js';

const FLAG_TYPES = new Set(['station', 'civic', 'hotel', 'church', 'school', 'culture']);

/** The spots of every prop into the tiles. */
export function addPropSpots(tiles, town, hAt, density, roadIdx, given = {}) {
  const counts = { trees: 0, lamps: 0, parked: 0, bushes: 0, benches: 0, flags: 0, flowers: 0, statues: 0, boats: 0 };
  // `given.trees` and `given.parked`: the world's own (a chunk of a big town draws the ones a car bumps into).
  for (const t of given.trees || scatterTrees(town)) {
    const y = hAt(t.x, t.z) - 0.15;
    const r = unit(`tk${t.x},${t.z}`);
    // A town of palms (Miami): most trees are palms, the rest leafy; along a street nearly all.
    const kind = given.palms
      ? r < (t.kind === 'street' ? 0.88 : 0.6) ? 'palm' : 'leafy'
      : t.kind === 'wood' ? (r < 0.6 ? 'pine' : 'birch') : r < 0.55 ? 'leafy' : r < 0.85 ? 'birch' : 'pine';
    tiles.spot(kind, t.x, t.z, [t.x, y, t.z, kind === 'palm' ? 0.8 + (t.s - 0.7) * 0.75 : t.s, t.rot]);
    counts.trees++;
  }
  // The lamp posts are the world's (sim/furniture.js): the same ones a car knocks over, never in a street. Each
  // carries its number, so one knocked down can be hidden (`hideLamp`); `given.gone(id)` leaves out the fallen.
  for (const f of given.furniture || scatterFurniture(town, (x, z, m, onRoad) => onRoad || !roadIdx.covers(x, z, m))) {
    if (f.k !== 'lamp' || (given.gone && given.gone(f.id))) continue;
    tiles.spot('lamp', f.x, f.z, [f.x, hAt(f.x, f.z), f.z, 1, 0, f.id]);
    counts.lamps++;
  }
  for (const r of town.roads) {
    if (r.k !== 'street' && r.k !== 'major') continue;
    // Bushes in small groups beyond the pavement of residential streets, on the lamps' side, between the lamps.
    if (r.k === 'street') {
      const boff = r.w / 2 + 2.9;
      walkLine(r.p, 11, 6, (x, z, dx, dz, s) => {
        if (unit(`bush${x | 0},${z | 0}`) > 0.45 * density) return;
        if (roadIdx.otherRoadNear(x, z, r, 10)) return;
        const bx = x - dz * boff;
        const bz = z + dx * boff;
        if (roadIdx.covers(bx, bz, 1.2)) return; // a bend, a lane beside: never in a street
        for (let k = 0; k < 3; k++) {
          const ox = dx * (k - 1) * 0.9;
          const oz = dz * (k - 1) * 0.9;
          tiles.spot('bush', bx + ox, bz + oz, [bx + ox, hAt(bx + ox, bz + oz) - 0.1, bz + oz, 0.7 + unit(`bs${s},${k}`) * 0.5, s + k]);
          counts.bushes++;
        }
      });
    }
  }
  for (const c of given.parked || scatterParked(town)) {
    tiles.spot(`parked:${c.m}`, c.x, c.z, [c.x, hAt(c.x, c.z), c.z, 1, -c.heading, c.c]);
    counts.parked++;
  }
  // Flower beds in the parks: a ring of blooms on dark soil; and benches with a bin along the parks' paths.
  const rand = mulberry32(hash(`${town.id}-flowers`));
  for (const a of town.areas) {
    if (a.k !== 'park') continue;
    const area = Math.abs(signedArea(a.p));
    if (area < 600) continue;
    const box = bbox(a.p);
    // Bushes in groups about the park (Robin, 2026-11-20: "trees, bushes, flowers in green areas"), and a statue
    // in the middle of a big one.
    const groups = Math.round(Math.min(10, area / 700) * density);
    for (let k = 0; k < groups; k++) {
      for (let tries = 0; tries < 8; tries++) {
        const x = box.minX + rand() * (box.maxX - box.minX);
        const z = box.minZ + rand() * (box.maxZ - box.minZ);
        if (!pointInRing(x, z, a.p) || roadIdx.covers(x, z, 2)) continue;
        const n = 2 + Math.floor(rand() * 3);
        for (let b = 0; b < n; b++) {
          const bx = x + (rand() - 0.5) * 2.4;
          const bz = z + (rand() - 0.5) * 2.4;
          tiles.spot('bush', bx, bz, [bx, hAt(bx, bz) - 0.1, bz, 0.8 + rand() * 0.7, rand() * 6]);
          counts.bushes++;
        }
        break;
      }
    }
    if (area > 9000) {
      let cx = 0;
      let cz = 0;
      for (let k = 0; k < a.p.length; k += 2) {
        cx += a.p[k];
        cz += a.p[k + 1];
      }
      cx /= a.p.length / 2;
      cz /= a.p.length / 2;
      if (pointInRing(cx, cz, a.p) && !roadIdx.covers(cx, cz, 3)) {
        tiles.spot('statue', cx, cz, [cx, hAt(cx, cz), cz, 1, unit(`st${cx | 0}`) * 6.283]);
        counts.statues++;
      }
    }
    const beds = Math.min(6, Math.floor(area / 1500) + 1);
    for (let k = 0; k < beds; k++) {
      for (let tries = 0; tries < 12; tries++) {
        const x = box.minX + rand() * (box.maxX - box.minX);
        const z = box.minZ + rand() * (box.maxZ - box.minZ);
        if (!pointInRing(x, z, a.p)) continue;
        const y = hAt(x, z);
        tiles.spot('soil', x, z, [x, y + 0.02, z, 1, 0]);
        for (let f = 0; f < 14; f++) {
          const ang = (f / 14) * Math.PI * 2;
          const rr = 0.6 + (f % 2) * 0.7;
          tiles.spot('flower', x, z, [x + Math.cos(ang) * rr, y + 0.05, z + Math.sin(ang) * rr, 0.8 + rand() * 0.4, 0, Math.floor(rand() * 4)]);
        }
        counts.flowers++;
        break;
      }
    }
  }
  // Boats along the quays of the river and the inner harbour in the middle of town (Robin, 2026-11-20: the harbour
  // by Rådhuset): moored four metres out from the water's edge, every 45 m or so, within 1.2 km of the centre.
  for (const a of town.areas) {
    if (a.k !== 'water' || a.sea || Math.abs(signedArea(a.p)) < 3000) continue;
    const sign = signedArea(a.p) > 0 ? 1 : -1;
    walkLine(a.p.concat(a.p[0], a.p[1]), 45, 18, (x, z, dx, dz, s) => {
      if (Math.hypot(x, z) > 1200 || unit(`boat${x | 0},${z | 0}`) > 0.6) return;
      // Into the water: to the side of the edge the water is on.
      for (const side of [sign, -sign]) {
        const bx = x - dz * 4 * side;
        const bz = z + dx * 4 * side;
        if (!pointInRing(bx, bz, a.p) || (a.i || []).some((h) => pointInRing(bx, bz, h))) continue;
        if (roadIdx.covers(bx, bz, 5)) return; // under a bridge
        tiles.spot('boat', bx, bz, [bx, hAt(bx, bz) + 0.05, bz, 0.8 + unit(`bs${s | 0}`) * 0.5, -Math.atan2(dx, -dz), Math.floor(unit(`bc${s | 0}`) * 4)]);
        counts.boats++;
        return;
      }
    });
  }
  for (const r of town.roads) {
    if (r.k !== 'path') continue;
    walkLine(r.p, 45, 20, (x, z, dx, dz, s) => {
      if (unit(`bench${x | 0},${z | 0}`) > 0.55 * density) return;
      const off = r.w / 2 + 0.9;
      const bx = x + dz * off;
      const bz = z - dx * off;
      const rot = Math.atan2(dx, -dz);
      if (roadIdx.covers(bx, bz, 0.8)) return; // where the path meets a street
      tiles.spot('bench', bx, bz, [bx, hAt(bx, bz), bz, 1, -rot]);
      counts.benches++;
    });
  }
  // Benches by the landmarks, and a flagpole with the Swedish flag at the civic ones, the station, the hotels.
  for (const m of town.landmarks || []) {
    const near = roadIdx.nearest(m.x, m.z, 40);
    if (!near) continue;
    const side = Math.sign((m.x - near.cx) * -near.dz + (m.z - near.cz) * near.dx) || 1;
    const nx = -near.dz * side;
    const nz = near.dx * side;
    const off = near.road.w / 2 + 2.2;
    const px = near.cx + nx * off;
    const pz = near.cz + nz * off;
    const rot = -Math.atan2(near.dz, near.dx);
    if (density > 0.4 && !roadIdx.covers(px + near.dx * 3, pz + near.dz * 3, 0.8)) {
      tiles.spot('bench', px + near.dx * 3, pz + near.dz * 3, [px + near.dx * 3, hAt(px, pz), pz + near.dz * 3, 1, rot + Math.PI / 2 * 0 + (side > 0 ? Math.PI : 0)]);
      counts.benches++;
    }
    if (FLAG_TYPES.has(m.t)) {
      const fx = px - near.dx * 5 + nx * 1.5;
      const fz = pz - near.dz * 5 + nz * 1.5;
      if (roadIdx.covers(fx, fz, 0.6)) continue;
      tiles.spot('flag', fx, fz, [fx, hAt(fx, fz), fz, 1, rot]);
      counts.flags++;
    }
  }
  return counts;
}

function smooth(geom, y = 0, sx = 1, sy = 1, sz = 1) {
  const g = geom.clone();
  g.scale(sx, sy, sz);
  g.translate(0, y, 0);
  g.computeVertexNormals();
  return g;
}

function flat(geom, y = 0) {
  const g = geom.toNonIndexed();
  g.translate(0, y, 0);
  g.computeVertexNormals();
  return g;
}

/** A tuft of grass: four blades leaning out from a point, lit as the ground is (their normals point up). */
function tuftGeom() {
  const pos = [];
  const nor = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + i * 0.4;
    const out = 0.12 + (i % 3) * 0.09;
    const h = 0.42 + ((i * 7) % 5) * 0.07;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const w = 0.12;
    pos.push(cx * 0.04 - cz * w, 0, cz * 0.04 + cx * w, cx * 0.04 + cz * w, 0, cz * 0.04 - cx * w, cx * (0.04 + out), h, cz * (0.04 + out));
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.computeBoundingSphere();
  return g;
}

/** The shared geometries and materials of the props, made once per town. */
export function propKit(look, lite) {
  const C = (h) => new THREE.Color(h);
  const lambert = (opts) => new THREE.MeshLambertMaterial(opts);
  const vc = lambert({ vertexColors: true });
  // A leafy tree: three soft blobs; a birch: a white trunk and a tall oval crown; a pine: three stacked cones.
  // The main blob round (detail 1), the two small ones plain (detail 0); on the low level all plain.
  const main = lite ? 0 : 1;
  const blobs = [smooth(new THREE.IcosahedronGeometry(1.7, main), 3.4), smooth(new THREE.IcosahedronGeometry(1.25, 0), 3.0), smooth(new THREE.IcosahedronGeometry(1.1, 0), 4.3)];
  blobs[1].translate(0.9, 0, 0.3);
  blobs[2].translate(-0.5, 0, -0.5);
  const leafyGeom = mergeIndexed(blobs);
  const pineGeom = mergeIndexed([
    smooth(new THREE.ConeGeometry(1.8, 2.4, 8), 2.4),
    smooth(new THREE.ConeGeometry(1.4, 2.2, 8), 3.6),
    smooth(new THREE.ConeGeometry(0.95, 2.0, 8), 4.8),
  ]);
  const birchCrown = smooth(new THREE.IcosahedronGeometry(1.25, main), 4.0, 1, 1.45, 1);
  // A palm (Miami, 2026-11-30): a tall slim trunk that leans a little, and a crown of nine fronds that arch out
  // and droop, with a tuft in the middle. The trunk in four lengths, the top 0.9 m off the foot.
  const PALM_H = 7.6;
  const palmAt = (t) => [0.9 * t * t, PALM_H * t]; // the trunk's middle line: [x, y] at t 0..1
  const palmTrunk = (() => {
    const pos = [];
    const ring = (t) => {
      const [x, y] = palmAt(t);
      const r = 0.24 - 0.1 * t + (t < 0.08 ? 0.08 : 0);
      const out = [];
      for (let k = 0; k < 6; k++) out.push([x + Math.cos((k / 6) * 6.2832) * r, y, Math.sin((k / 6) * 6.2832) * r]);
      return out;
    };
    const rings = [0, 0.06, 0.35, 0.7, 1].map(ring);
    for (let s = 0; s + 1 < rings.length; s++) {
      for (let k = 0; k < 6; k++) {
        const a = rings[s][k];
        const b = rings[s][(k + 1) % 6];
        const c = rings[s + 1][(k + 1) % 6];
        const d = rings[s + 1][k];
        pos.push(...a, ...d, ...c, ...a, ...c, ...b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    return g;
  })();
  const palmCrown = (() => {
    const pos = [];
    const [tx, ty] = palmAt(1);
    const FRONDS = lite ? 7 : 9;
    for (let f = 0; f < FRONDS; f++) {
      const a = (f / FRONDS) * 6.2832 + (f % 2) * 0.2;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const len = 3.3 + (f % 3) * 0.35;
      const lift = f % 2 ? 0.95 : 0.55; // every other frond stands higher
      // Along the frond: how far out, how high, how wide.
      const along = [[0, 0, 0.3], [0.38, lift, 1.0], [0.72, lift * 0.75 - 0.15, 0.8], [1, lift * 0.75 - 1.25, 0.08]];
      const pts = along.map(([u, h, w]) => {
        const cx = tx + dx * len * u;
        const cz = dz * len * u;
        return [[cx - dz * w * 0.5, ty + h - w * 0.12, cz + dx * w * 0.5], [cx, ty + h + 0.05, cz], [cx + dz * w * 0.5, ty + h - w * 0.12, cz - dx * w * 0.5]];
      });
      for (let s = 0; s + 1 < pts.length; s++) {
        for (let k = 0; k < 2; k++) {
          const p0 = pts[s][k];
          const p1 = pts[s][k + 1];
          const p2 = pts[s + 1][k + 1];
          const p3 = pts[s + 1][k];
          pos.push(...p0, ...p3, ...p2, ...p0, ...p2, ...p1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    const tuft = new THREE.IcosahedronGeometry(0.42, 0).toNonIndexed();
    tuft.translate(tx, ty + 0.1, 0);
    tuft.computeVertexNormals();
    return mergeIndexed([g, tuft]);
  })();
  const parked = new MeshBuilder();
  const white = C(0xffffff);
  parked.box(0, 0.3, 0, 1.6, 0.55, 3.6, white);
  parked.box(0, 0.85, 0.15, 1.42, 0.5, 1.9, look.carGlass);
  parked.box(0, 0.05, 0, 1.5, 0.27, 3.3, C(0x15171a));
  const signal = new MeshBuilder();
  signal.box(0, -0.2, 0, 0.14, 3.9, 0.14, look.pole);
  signal.box(0, 3.0, 0, 0.3, 0.95, 0.3, look.signal.head);
  // The three lamps dark; the lit one is drawn over it (view/things.js), by the lights' clock.
  const dark = (c) => new THREE.Color(c).multiplyScalar(0.22);
  signal.box(0, 3.65, 0.16, 0.18, 0.18, 0.06, dark(look.signal.red));
  signal.box(0, 3.39, 0.16, 0.18, 0.18, 0.06, dark(look.signal.amber));
  signal.box(0, 3.13, 0.16, 0.18, 0.18, 0.06, dark(look.signal.green));
  // A bus shelter: a glass back, a roof, a bench, the blue sign on its pole.
  const shelter = new MeshBuilder();
  shelter.box(0, 0, 0.75, 3.2, 2.3, 0.08, C(0x9fb8c8));
  shelter.box(-1.6, 0, 0, 0.08, 2.3, 1.6, C(0x9fb8c8));
  shelter.box(1.6, 0, 0, 0.08, 2.3, 1.6, C(0x9fb8c8));
  shelter.box(0, 2.3, 0.1, 3.5, 0.12, 1.8, C(0x3b4250));
  shelter.box(0, 0.45, 0.45, 2.4, 0.08, 0.45, C(0x7a5a3a));
  shelter.box(2.2, -0.2, -0.5, 0.1, 3.0, 0.1, look.pole);
  shelter.box(2.2, 2.25, -0.5, 0.6, 0.6, 0.06, look.bus.sign);
  shelter.box(2.2, 2.45, -0.48, 0.6, 0.14, 0.06, look.bus.band);
  const bench = new MeshBuilder();
  const wood = C(0x8a5a35);
  const iron = C(0x2f3238);
  bench.box(0, 0, 0, 1.7, 0.42, 0.4, iron);
  bench.box(0, 0.42, 0, 1.8, 0.07, 0.45, wood);
  bench.box(0, 0.5, 0.22, 1.8, 0.4, 0.06, wood);
  // A statue: a stone plinth and a bronze figure, green with age.
  const statue = new MeshBuilder();
  const stone = C(0xa9a59a);
  const bronze = C(0x4d7a68);
  statue.box(0, 0, 0, 1.5, 0.3, 1.5, stone);
  statue.box(0, 0.3, 0, 1.0, 1.3, 1.0, stone);
  statue.box(-0.14, 1.6, 0, 0.2, 0.95, 0.24, bronze);
  statue.box(0.14, 1.6, 0, 0.2, 0.95, 0.24, bronze);
  statue.box(0, 2.5, 0, 0.56, 0.75, 0.32, bronze);
  statue.box(-0.36, 2.6, 0, 0.14, 0.62, 0.18, bronze);
  statue.box(0.4, 2.95, 0.1, 0.14, 0.14, 0.6, bronze);
  statue.box(0, 3.28, 0, 0.3, 0.32, 0.3, bronze);
  // A moored boat: a white hull, a wooden deck, a small cabin (painted by the instance).
  const boat = new MeshBuilder();
  boat.box(0, 0, 0, 2.0, 0.55, 5.6, C(0xf2f2ee));
  boat.box(0, 0.25, -3.2, 1.2, 0.3, 1.0, C(0xf2f2ee));
  boat.box(0, 0.55, 0, 1.8, 0.06, 5.2, C(0x9a6b3f));
  boat.box(0, 0.6, 0.6, 1.4, 0.75, 1.9, C(0xffffff));
  boat.box(0, 0.95, 0.6, 1.44, 0.28, 1.6, C(0x22303c));
  const bin = new MeshBuilder();
  bin.box(0, 0, 0, 0.45, 0.85, 0.45, C(0x2e5e3e));
  bin.box(0, 0.85, 0, 0.5, 0.06, 0.5, iron);
  // A flagpole with the Swedish flag: blue with a yellow cross.
  const flag = new MeshBuilder();
  const blue = C(0x006aa7);
  const yellow = C(0xfecc00);
  flag.box(0, 0, 0, 0.12, 9, 0.12, C(0xf2f2f2));
  const F = (x0, x1, y0, y1, col) => {
    flag.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], col, [0, 0, 1]);
    flag.quad([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], col, [0, 0, -1]);
  };
  if (look.flag === 'us') {
    // An American town's flag: seven stripes, red and white, and the blue corner by the pole.
    for (let s = 0; s < 7; s++) F(0.06, 2.46, 7.0 + (s * 1.5) / 7, 7.0 + ((s + 1) * 1.5) / 7 + 0.002, C(s % 2 ? 0xf2f2f2 : 0xb22234));
    F(0.06, 1.06, 7.0 + (3 * 1.5) / 7, 8.5, C(0x3c3b6e));
  } else {
    F(0.06, 2.46, 7.0, 8.5, blue);
    F(0.66, 0.96, 7.0, 8.5, yellow);
    F(0.06, 2.46, 7.6, 7.9, yellow);
  }
  // A balcony: a slab and a railing on three sides.
  const balcony = new MeshBuilder();
  const rail = C(0x59616b); // a dark railing reads as a balcony, a light one as a box
  // A slab and its railing as one box: the railing's front face, the slab's light top, 10 triangles.
  balcony.box(0, 0, 0.05, 2.6, 1.05, 1.0, rail, 0, C(0xcdc9bf));

  return {
    shadows: !lite,
    lite,
    trunk: { geom: flat(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), 1.1), mat: lambert({ color: look.trunk }) },
    birchTrunk: { geom: flat(new THREE.CylinderGeometry(0.12, 0.18, 3.4, 6), 1.7), mat: lambert({ color: look.birch }) },
    leafy: { geom: leafyGeom, mat: lambert({ color: 0xffffff }) },
    pine: { geom: pineGeom, mat: lambert({ color: 0xffffff }) },
    birchCrown: { geom: birchCrown, mat: lambert({ color: 0xffffff }) },
    palmTrunk: { geom: palmTrunk, mat: lambert({ color: 0x9c8a70 }) },
    palmCrown: { geom: palmCrown, mat: lambert({ color: 0xffffff, side: THREE.DoubleSide }) },
    bush: { geom: smooth(new THREE.IcosahedronGeometry(0.6, 0), 0.45, 1, 0.8, 1), mat: lambert({ color: 0xffffff }) },
    soil: { geom: flat(new THREE.CylinderGeometry(1.7, 1.8, 0.1, 14), 0.05), mat: lambert({ color: 0x5a4030 }) },
    flower: { geom: smooth(new THREE.IcosahedronGeometry(0.22, 0), 0.15), mat: lambert({ color: 0xffffff }) },
    tuft: { geom: tuftGeom(), mat: lambert({ color: 0xffffff, side: THREE.DoubleSide }) },
    // Longer grass: two darker greens, a lighter one and a dry one, from the ground's own colour.
    tuftColors: [0.72, 0.84, 1.12, 0].map((f) => (f ? new THREE.Color(look.ground.r * f, look.ground.g * f, look.ground.b * f) : new THREE.Color(look.ground.r * 1.12, look.ground.g * 0.98, look.ground.b * 0.7))),
    pole: { geom: flat(new THREE.CylinderGeometry(0.07, 0.1, 5, 6), 2.5), mat: lambert({ color: look.pole }) },
    head: { geom: new THREE.BoxGeometry(0.55, 0.22, 0.32).translate(0, 5.05, 0), mat: lambert({ color: look.lamp, emissive: look.lamp, emissiveIntensity: 0.3 }) },
    glow: new THREE.PointsMaterial({ map: glowTexture(), size: 7, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
    blob: { geom: new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2).translate(0, 0.08, 0), mat: new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, color: 0x000000, opacity: 1 }) },
    parked: { geom: parked.build(), mat: lambert({ vertexColors: true }) },
    carMat: lowCarMaterial(),
    signal: { geom: signal.build(), mat: vc },
    bus: { geom: shelter.build(), mat: vc },
    bench: { geom: bench.build(), mat: vc },
    bin: { geom: bin.build(), mat: vc },
    statue: { geom: statue.build(), mat: vc },
    boat: { geom: boat.build(), mat: lambert({ vertexColors: true }) },
    boatColors: [0xffffff, 0x9fc5e8, 0xf4b6a6, 0xcfe3b0].map((c) => new THREE.Color(c)),
    flag: { geom: flag.build(), mat: lambert({ vertexColors: true, side: THREE.DoubleSide }) },
    balcony: { geom: balcony.build(), mat: vc },
    canopy: look.canopy,
    bushColors: look.bush,
    flowers: look.flowers,
    cars: look.cars,
  };
}

/** Indexed geometries (positions and normals) merged into one, keeping their smooth normals. */
function mergeIndexed(geoms) {
  let count = 0;
  for (const g of geoms) count += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of geoms) {
    const ng = g.index ? g.toNonIndexed() : g;
    pos.set(ng.attributes.position.array, o * 3);
    nor.set(ng.attributes.normal.array, o * 3);
    o += ng.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.computeBoundingSphere();
  return out;
}

function named(name, mesh) {
  mesh.name = name;
  return mesh;
}

/** The instanced meshes of one tile's spots (and the lamps' glow as points). */
export function propMeshes(spots, kit) {
  const out = [];
  const get = (k) => spots.get(k) || [];
  const leafy = get('leafy');
  const pine = get('pine');
  const birch = get('birch');
  const woody = leafy.concat(pine);
  const canopy = (sp) => kit.canopy[Math.floor(unit(`c${sp[0] | 0},${sp[2] | 0}`) * kit.canopy.length)];
  if (woody.length) out.push(named('trunk', instanced(kit.trunk.geom, kit.trunk.mat, woody)));
  if (leafy.length) out.push(named('leafy', instanced(kit.leafy.geom, kit.leafy.mat, leafy, canopy, kit.shadows)));
  if (pine.length) out.push(named('pine', instanced(kit.pine.geom, kit.pine.mat, pine, (sp) => kit.canopy[2].clone().lerp(kit.canopy[0], unit(`p${sp[0] | 0}`)), kit.shadows)));
  if (birch.length) {
    out.push(named('birchTrunk', instanced(kit.birchTrunk.geom, kit.birchTrunk.mat, birch)));
    out.push(named('birchCrown', instanced(kit.birchCrown.geom, kit.birchCrown.mat, birch, (sp) => kit.canopy[4].clone().lerp(kit.canopy[1], unit(`b${sp[2] | 0}`)), kit.shadows)));
  }
  const palms = get('palm');
  if (palms.length) {
    out.push(named('palmTrunk', instanced(kit.palmTrunk.geom, kit.palmTrunk.mat, palms)));
    out.push(named('palmCrown', instanced(kit.palmCrown.geom, kit.palmCrown.mat, palms, (sp) => kit.canopy[Math.floor(unit(`pc${sp[0] | 0},${sp[2] | 0}`) * 3)], kit.shadows)));
  }
  if (kit.lite) {
    const trees = woody.concat(birch, palms);
    if (trees.length) out.push(named('blob', instanced(kit.blob.geom, kit.blob.mat, trees)));
  }
  const bushes = get('bush');
  if (bushes.length) out.push(named('bush', instanced(kit.bush.geom, kit.bush.mat, bushes, (sp) => kit.bushColors[Math.floor(unit(`bu${sp[0]},${sp[2]}`) * kit.bushColors.length)])));
  const soil = get('soil');
  if (soil.length) out.push(named('soil', instanced(kit.soil.geom, kit.soil.mat, soil)));
  const tufts = get('tuft');
  if (tufts.length) out.push(named('tuft', instanced(kit.tuft.geom, kit.tuft.mat, tufts, (sp) => kit.tuftColors[sp[5]])));
  const flowers = get('flower');
  if (flowers.length) out.push(named('flower', instanced(kit.flower.geom, kit.flower.mat, flowers, (sp) => kit.flowers[sp[5]])));
  const lamps = get('lamp');
  if (lamps.length) {
    const ids = lamps.map((l) => l[5]);
    for (const part of ['pole', 'head']) {
      const mesh = named(part, instanced(kit[part].geom, kit[part].mat, lamps));
      mesh.userData.lampIds = ids;
      out.push(mesh);
    }
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(lamps.length * 3);
    lamps.forEach((l, i) => {
      pos[i * 3] = l[0];
      pos[i * 3 + 1] = l[1] + 4.9;
      pos[i * 3 + 2] = l[2];
    });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    const pts = new THREE.Points(g, kit.glow);
    pts.name = 'glow';
    pts.userData.lampIds = ids;
    out.push(pts);
  }
  for (const [kind, list] of spots) {
    if (!kind.startsWith('parked:') || !list.length) continue;
    const model = CAR_BY_ID[kind.slice(7)];
    out.push(named('parked', instanced(lowCarGeometry(model), kit.carMat, list, (sp) => kit.cars[sp[5]], kit.shadows)));
  }
  const boats = get('boat');
  if (boats.length) out.push(named('boat', instanced(kit.boat.geom, kit.boat.mat, boats, (sp) => kit.boatColors[sp[5] || 0])));
  for (const k of ['signal', 'bus', 'bench', 'flag', 'balcony', 'statue']) {
    const list = get(k);
    if (list.length) out.push(named(k, instanced(kit[k].geom, kit[k].mat, list, null, k === 'balcony' && kit.shadows)));
  }
  return out;
}

/** A lamp post knocked down: taken out of the tile it stands in (its pole, its head, its glow). */
export function hideLamp(group, id) {
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  group.traverse((o) => {
    const ids = o.userData && o.userData.lampIds;
    if (!ids) return;
    const i = ids.indexOf(id);
    if (i < 0) return;
    if (o.isInstancedMesh) {
      o.setMatrixAt(i, zero);
      o.instanceMatrix.needsUpdate = true;
    } else if (o.isPoints) {
      o.geometry.attributes.position.setY(i, -1000);
      o.geometry.attributes.position.needsUpdate = true;
    }
  });
}

/** The night's touch on the props: the lamps' heads and their glow. */
export function setPropsNight(kit, night) {
  kit.head.mat.emissiveIntensity = 0.3 + night * 2.2;
  kit.glow.opacity = Math.min(1, night * 1.2);
  kit.glow.visible = night > 0.05;
}

export { dayUniforms };

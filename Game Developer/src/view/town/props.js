// The town's many small things as instances, per tile (step 3 of the plan: "roundness and ambience"): trees with
// smooth round crowns in several kinds (pine, birch, a leafy one), bushes, flower beds, lamp posts that glow at night,
// parked cars, traffic lights, bus shelters, benches and bins, flagpoles with the Swedish flag, balconies. The trees
// and parked cars stand where the simulation put them (the car bumps into the same ones). `density` (0..1, from the
// quality level) thins the purely visual ones.
import * as THREE from 'three';
import { walkLine, pointInRing, bbox, signedArea } from '../../sim/geom.js';
import { unit, mixed, mulberry32, hash } from '../../sim/rand.js';
import { scatterTrees } from '../../sim/trees.js';
import { scatterParked } from '../../sim/parked.js';
import { scatterFurniture } from '../../sim/furniture.js';
import { MeshBuilder, instanced } from './kit.js';
import { glowTexture, blobTexture, dayUniforms } from './materials.js';
import { lowCarGeometry, lowCarMaterial } from '../car/low.js';
import { CAR_BY_ID } from '../../data/cars.js';
import { DOMINO_SEATS } from '../../sim/florida.js';

const FLAG_TYPES = new Set(['station', 'civic', 'hotel', 'church', 'school', 'culture']);

/** The spots of every prop into the tiles. */
export function addPropSpots(tiles, town, hAt, density, roadIdx, given = {}) {
  const counts = { trees: 0, lamps: 0, parked: 0, bushes: 0, benches: 0, flags: 0, flowers: 0, statues: 0, boats: 0, plants: 0, flamingos: 0, gators: 0, mangroves: 0, tables: 0, reeds: 0, camps: 0, towers: 0, thicket: 0 };
  // A warm town (Miami, the Keys): its gardens grow palmettos and banana plants among the bushes.
  const warm = given.palms === true;
  const plant = (key) => {
    if (!warm) return 'bush';
    const r = mixed(`pl${key}`);
    return r < 0.36 ? 'palmetto' : r < 0.5 ? 'banana' : 'bush';
  };
  // A warm town's own life (sim/florida.js): flamingos in the shallows, alligators on the banks, mangroves at the
  // wild shores, a domino table outside a café.
  for (const w of given.wild || []) {
    // (The flamingos, the alligators, the bathers, the dolphins and the sharks live: sim/animals.js moves them,
    // view/animals.js draws them. The surf is the whole town's: view/town/ground.js.)
    if (w.k === 'flamingo' || w.k === 'gator' || w.k === 'bather' || w.k === 'dolphin' || w.k === 'shark' || w.k === 'surf') continue;
    const y = hAt(w.x, w.z);
    if (w.k === 'camp') {
      tiles.spot(`camp${w.v}`, w.x, w.z, [w.x, y + 0.02, w.z, 1, w.rot]);
      counts.camps++;
    } else if (w.k === 'tower') {
      tiles.spot(`tower${w.c}`, w.x, w.z, [w.x, y, w.z, 1, w.rot]);
      counts.towers++;
    } else if (w.k === 'dune') {
      tiles.spot('dune', w.x, w.z, [w.x, y - 0.03, w.z, w.s, w.rot, w.c]);
    } else if (w.k === 'bpalm') {
      tiles.spot('palm', w.x, w.z, [w.x, y - 0.15, w.z, w.s, w.rot]);
      counts.trees++;
    } else if (w.k === 'mangrove') {
      tiles.spot('mangrove', w.x, w.z, [w.x, y - 0.1, w.z, w.s, w.rot]);
      counts.mangroves++;
    } else if (w.k === 'domino') {
      tiles.spot('domino', w.x, w.z, [w.x, y, w.z, 1, w.rot]);
      counts.tables++;
    } else if (w.k === 'reed') {
      tiles.spot('reed', w.x, w.z, [w.x, y - 0.05, w.z, w.s, w.rot, w.c || 0]);
    } else if (w.k === 'lily') {
      tiles.spot('lily', w.x, w.z, [w.x, y + 0.075, w.z, w.s, w.rot]);
    }
  }
  // `given.trees` and `given.parked`: the world's own (a chunk of a big town draws the ones a car bumps into).
  for (const t of given.trees || scatterTrees(town)) {
    const y = hAt(t.x, t.z) - 0.15;
    const r = unit(`tk${t.x},${t.z}`);
    // A town of palms (Miami): most trees are palms, the rest leafy; along a street nearly all.
    // (`palms`: true, or the share of them: the Everglades has a palm among the leafy trees of its islands.)
    const kind = given.palms
      ? r < (typeof given.palms === 'number' ? given.palms : t.kind === 'street' ? 0.88 : 0.6) ? 'palm' : 'leafy'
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
  // A swamp's sawgrass (the Everglades): clumps standing in the shallow water as far as he can see, everywhere but
  // in the open pools (the map's own ponds and the airboats' trails), where a lily pad lies here and there. Laid on
  // a grid of the whole town's, so the squares the picture is built in meet without a seam.
  if (town.swamp && given.inSea) {
    const b = town.bounds;
    // (Thinner where the thickets stand all over it: the trees are the picture there.)
    const step = (given.thicket ? 8 : 6.5) / Math.sqrt(Math.max(0.3, density));
    const pools = (town.areas || []).filter((a) => a.k === 'pool').map((a) => ({ a, box: bbox(a.p) }));
    const inPool = (x, z) => pools.some(({ a, box }) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ && pointInRing(x, z, a.p));
    for (let j = Math.floor(b.minZ / step); j < Math.ceil(b.maxZ / step); j++) {
      for (let i = Math.floor(b.minX / step); i < Math.ceil(b.maxX / step); i++) {
        const key = `${i},${j}`;
        const x = (i + mixed(`x${key}`)) * step;
        const z = (j + mixed(`z${key}`)) * step;
        if (x < b.minX || x >= b.maxX || z < b.minZ || z >= b.maxZ) continue;
        if (!given.inSea(x, z) || roadIdx.covers(x, z, 2.5)) continue;
        // (Little grass under a thicket's crowns: dark water among the roots.)
        if (given.thicket && given.thicket.wall(x, z) && mixed(`w${key}`) < 0.75) continue;
        const r = mixed(`k${key}`);
        if (inPool(x, z)) {
          if (r < 0.14) tiles.spot('lily', x, z, [x, hAt(x, z) + 0.075, z, 0.7 + r * 4, r * 40]);
          continue;
        }
        if (r < 0.08) continue; // a gap in the grass here and there
        tiles.spot('reed', x, z, [x, hAt(x, z) - 0.05, z, 0.8 + mixed(`s${key}`) * 0.7, r * 6.283, Math.floor(mixed(`c${key}`) * 4)]);
        counts.reeds++;
      }
    }
  }
  // A swamp's mangrove thickets (sim/thicket.js): the walls of the channels he boats through.
  if (given.thicket) {
    const b = town.bounds;
    const c = given.thicket.cell;
    for (let j = Math.floor(b.minZ / c); j <= Math.floor(b.maxZ / c); j++) {
      for (let i = Math.floor(b.minX / c); i <= Math.floor(b.maxX / c); i++) {
        const t = given.thicket.at(i, j);
        if (!t || t.x < b.minX || t.x >= b.maxX || t.z < b.minZ || t.z >= b.maxZ) continue;
        tiles.spot('thicket', t.x, t.z, [t.x, hAt(t.x, t.z) - 0.1, t.z, t.s, t.rot]);
        counts.thicket++;
      }
    }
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
          const ox = dx * (k - 1) * (warm ? 1.5 : 0.9);
          const oz = dz * (k - 1) * (warm ? 1.5 : 0.9);
          const kind = plant(`${k}:${x | 0},${z | 0}`);
          tiles.spot(kind, bx + ox, bz + oz, [bx + ox, hAt(bx + ox, bz + oz) - 0.1, bz + oz, 0.7 + unit(`bs${s},${k}`) * 0.5, s + k]);
          if (kind === 'bush') counts.bushes++;
          else counts.plants++;
        }
      });
      // And on the trees' side in a warm town: a palmetto or a banana plant between the palms, further from the kerb.
      if (warm) {
        walkLine(r.p, 17, 13, (x, z, dx, dz, s) => {
          if (mixed(`gp${x | 0},${z | 0}`) > 0.5 * density) return;
          if (roadIdx.otherRoadNear(x, z, r, 10)) return;
          const px = x + dz * (r.w / 2 + 4.4);
          const pz = z - dx * (r.w / 2 + 4.4);
          if (roadIdx.covers(px, pz, 1.4)) return;
          const kind = mixed(`gk${x | 0},${z | 0}`) < 0.62 ? 'palmetto' : 'banana';
          tiles.spot(kind, px, pz, [px, hAt(px, pz) - 0.1, pz, 0.8 + mixed(`gs${s | 0}`) * 0.5, s]);
          counts.plants++;
        });
      }
    }
  }
  // (A tile's parked cars are drawn in two shapes at most: each shape is a batch of its own for the phone to draw,
  // and a town that mixes eleven models had four batches of parked cars a tile. The cars stand where they stood,
  // in their own colours; the next tile has two other shapes. 2026-11-30.)
  const bayColor = new THREE.Color(0xe9e6dc);
  const shapesOf = new Map(); // a tile → the two models its parked cars are drawn as
  for (const c of given.parked || scatterParked(town)) {
    const key = `${Math.floor(c.x / tiles.size)},${Math.floor(c.z / tiles.size)}`;
    let shapes = shapesOf.get(key);
    if (!shapes) shapesOf.set(key, (shapes = []));
    let m = c.m;
    if (!shapes.includes(m)) {
      if (shapes.length < 2) shapes.push(m);
      else m = shapes[Math.floor(mixed(`pk${Math.round(c.x)},${Math.round(c.z)}`) * 2)];
    }
    tiles.spot(`parked:${m}`, c.x, c.z, [c.x, hAt(c.x, c.z), c.z, 1, -c.heading, c.c]);
    // Its bay painted on the road: a line at each end and one along the traffic's side.
    {
      const fx = Math.sin(c.heading);
      const fz = -Math.cos(c.heading);
      const sx = -fz;
      const sz = fx;
      const mb = tiles.mb('roads', c.x, c.z);
      const at = (f, o) => [c.x + fx * f + sx * o, hAt(c.x + fx * f + sx * o, c.z + fz * f + sz * o) + 0.181, c.z + fz * f + sz * o];
      const bar = (f0, f1, o0, o1) => mb.quad(at(f0, o0), at(f1, o0), at(f1, o1), at(f0, o1), bayColor);
      bar(-2.6, -2.5, -1.0, 1.0);
      bar(2.5, 2.6, -1.0, 1.0);
      bar(-2.6, 2.6, -1.05, -0.95);
      bar(-2.6, 2.6, 0.95, 1.05);
    }
    counts.parked++;
  }
  // Flower beds in the parks: a ring of blooms on dark soil; and benches with a bin along the parks' paths.
  const rand = mulberry32(hash(`${town.id}-flowers`));
  for (const a of town.areas) {
    if (a.k !== 'park') continue;
    const area = Math.abs(signedArea(a.p));
    if (area < 600) continue;
    const box = bbox(a.p);
    // (A park's holes are not park: a yard or a pitch inside it gets no bush, bed or statue.)
    const inHole = (x, z) => (a.i || []).some((h) => pointInRing(x, z, h));
    // Bushes in groups about the park (Robin, 2026-11-20: "trees, bushes, flowers in green areas"), and a statue
    // in the middle of a big one.
    const groups = Math.round(Math.min(10, area / 700) * density);
    for (let k = 0; k < groups; k++) {
      for (let tries = 0; tries < 8; tries++) {
        const x = box.minX + rand() * (box.maxX - box.minX);
        const z = box.minZ + rand() * (box.maxZ - box.minZ);
        if (!pointInRing(x, z, a.p) || inHole(x, z) || roadIdx.covers(x, z, 2)) continue;
        const n = 2 + Math.floor(rand() * 3);
        for (let b = 0; b < n; b++) {
          const bx = x + (rand() - 0.5) * (warm ? 4 : 2.4);
          const bz = z + (rand() - 0.5) * (warm ? 4 : 2.4);
          tiles.spot(plant(`${b}:${bx | 0},${bz | 0}`), bx, bz, [bx, hAt(bx, bz) - 0.1, bz, 0.8 + rand() * 0.7, rand() * 6]);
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
      if (pointInRing(cx, cz, a.p) && !inHole(cx, cz) && !roadIdx.covers(cx, cz, 3)) {
        tiles.spot('statue', cx, cz, [cx, hAt(cx, cz), cz, 1, unit(`st${cx | 0}`) * 6.283]);
        counts.statues++;
      }
    }
    const beds = Math.min(6, Math.floor(area / 1500) + 1);
    for (let k = 0; k < beds; k++) {
      for (let tries = 0; tries < 12; tries++) {
        const x = box.minX + rand() * (box.maxX - box.minX);
        const z = box.minZ + rand() * (box.maxZ - box.minZ);
        if (!pointInRing(x, z, a.p) || inHole(x, z) || roadIdx.covers(x, z, 2)) continue;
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

/**
 * Lets the wind move what grows (my idea 5 of the eight, Robin, 2026-12-13): everything above `y0` leans to and
 * fro, more the higher it is (`amp` metres a metre), each plant in its own time by where it stands. In the vertex
 * shader, so it costs the processor nothing; the shadow stays still.
 */
function sway(mat, y0, amp) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = dayUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 swP = instanceMatrix[3].xz;
        #else
          vec2 swP = vec2(0.0);
        #endif
        float swK = max(0.0, transformed.y - ${y0.toFixed(2)}) * ${amp.toFixed(3)};
        float swG = 0.6 + 0.4 * sin(uTime * 0.37 + swP.x * 0.011 + swP.y * 0.013);
        transformed.x += (sin(uTime * 1.3 + swP.x * 0.21 + swP.y * 0.17) + 0.5 * sin(uTime * 2.9 + swP.y * 0.4)) * swK * swG;
        transformed.z += cos(uTime * 1.1 + swP.x * 0.13 - swP.y * 0.19) * swK * swG * 0.7;`,
      );
  };
  mat.customProgramCacheKey = () => `sway-${y0}-${amp}`;
  return mat;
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
      for (let k = 0; k < 5; k++) out.push([x + Math.cos((k / 5) * 6.2832) * r, y, Math.sin((k / 5) * 6.2832) * r]);
      return out;
    };
    // (Three lengths of five sides and a crown of eight fronds in two lengths each: a hundred triangles a palm,
    // where it was a hundred and seventy-six. A warm town has a palm every few metres. 2026-11-30.)
    const rings = [0, 0.06, 0.5, 1].map(ring);
    for (let s = 0; s + 1 < rings.length; s++) {
      for (let k = 0; k < 5; k++) {
        const a = rings[s][k];
        const b = rings[s][(k + 1) % 5];
        const c = rings[s + 1][(k + 1) % 5];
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
    const FRONDS = lite ? 6 : 8;
    for (let f = 0; f < FRONDS; f++) {
      const a = (f / FRONDS) * 6.2832 + (f % 2) * 0.2;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const len = 3.3 + (f % 3) * 0.35;
      const lift = f % 2 ? 0.95 : 0.55; // every other frond stands higher
      // Along the frond: how far out, how high, how wide.
      const along = [[0, 0, 0.3], [0.45, lift, 1.05], [1, lift * 0.75 - 1.25, 0.1]];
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
    const tuft = new THREE.OctahedronGeometry(0.42, 0);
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

  // ---- A warm town's own (Robin, 2026-11-30: "cubans smoking cigars, flamingos, aligators, lots of plantation").
  // (The animals themselves are view/animals.js's.)
  // A mangrove: a low wide crown over the water on a ring of stilt roots.
  const mangroveRoots = new MeshBuilder();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.2832 + 0.3;
    const rr = 0.7 + (i % 2) * 0.5;
    mangroveRoots.box(Math.cos(a) * rr, -0.4, Math.sin(a) * rr, 0.08, 1.7 - (i % 2) * 0.3, 0.08, C(0x6a5a44));
  }
  // A thicket's mangrove (sim/thicket.js): a trunk on stilt roots under a wide flat crown that leans out over the
  // channel beside it. Light: there are thousands.
  const thicketRoots = new MeshBuilder();
  thicketRoots.box(0, 0, 0, 0.42, 5.2, 0.42, C(0x6a5a44));
  // A palmetto: nine stiff fans from one point, some upright, some lying out.
  const leaves = (make) => {
    const pos = [];
    make(pos);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };
  const palmetto = leaves((pos) => {
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * 6.2832 + (f % 2) * 0.25;
      const up = [0.95, 0.6, 0.3][f % 3];
      const len = 1.15 + (f % 2) * 0.25;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const out = len * Math.sqrt(1 - up * up * 0.8);
      const h = len * up * 0.9 + 0.15;
      const w = 0.42;
      const mid = [dx * out * 0.62, 0.12 + h * 0.7, dz * out * 0.62];
      pos.push(dx * 0.08, 0.12, dz * 0.08, mid[0] - dz * w, mid[1], mid[2] + dx * w, dx * out, 0.12 + h, dz * out);
      pos.push(dx * 0.08, 0.12, dz * 0.08, dx * out, 0.12 + h, dz * out, mid[0] + dz * w, mid[1], mid[2] - dx * w);
    }
  });
  // A banana plant: six big leaves that rise from a short stem and bend over.
  const banana = leaves((pos) => {
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * 6.2832 + 0.3 * (f % 2);
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const len = 1.9 + (f % 3) * 0.25;
      const rise = f % 2 ? 2.5 : 2.0;
      const pts = [[0.05, 0.9, 0.08], [0.45, rise, 0.36], [1, rise - 0.8, 0.05]].map(([u, h, w]) => [[dx * len * u - dz * w, h, dz * len * u + dx * w], [dx * len * u + dz * w, h, dz * len * u - dx * w]]);
      for (let s = 0; s + 1 < pts.length; s++) pos.push(...pts[s][0], ...pts[s + 1][0], ...pts[s + 1][1], ...pts[s][0], ...pts[s + 1][1], ...pts[s][1]);
    }
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * 6.2832;
      const a1 = ((k + 1) / 4) * 6.2832;
      const p = (a, y) => [Math.cos(a) * 0.1, y, Math.sin(a) * 0.1];
      pos.push(...p(a0, 0), ...p(a1, 0), ...p(a1, 1.0), ...p(a0, 0), ...p(a1, 1.0), ...p(a0, 1.0));
    }
  });
  // Sawgrass standing in the swamp's water: seven long blades from one foot. A lily pad: a flat round leaf.
  const reed = leaves((pos) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.2832 + i * 0.5;
      const out = 0.25 + (i % 3) * 0.22;
      const h = 1.3 + ((i * 5) % 4) * 0.28;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const w = 0.13;
      pos.push(cx * 0.1 - cz * w, 0, cz * 0.1 + cx * w, cx * 0.1 + cz * w, 0, cz * 0.1 - cx * w, cx * (0.1 + out), h, cz * (0.1 + out));
    }
  });
  // A domino table (the seats are sim/florida.js's): four old men round a small table on the pavement, straw
  // hats, light shirts, a cigar with a glowing end between two of them.
  const domino = new MeshBuilder();
  {
    const shirts = [0xffffff, 0xbfe3f7, 0xfff2a8, 0xc9f0dc].map(C);
    const skins = [0xb97a57, 0x8d5a3b, 0xd9a47c, 0xa9714b].map(C);
    const slacks = [0xcbb994, 0x4a4e57, 0xe8e1cf, 0x6b5a48].map(C);
    const straw = C(0xf2e3b3);
    const dark = C(0x3a2c22);
    const chair = C(0xb9895a);
    domino.box(0, 0, 0, 0.1, 0.7, 0.1, dark);
    domino.box(0, 0.7, 0, 0.82, 0.05, 0.82, C(0x7a4e2e), 0, C(0x2f7d4f));
    for (const [tx, tz, tr] of [[-0.12, 0.05, 0.3], [0.1, -0.08, 1.2], [0.02, 0.16, 2.0], [-0.2, -0.16, 0.8]]) domino.box(tx, 0.75, tz, 0.1, 0.02, 0.05, C(0xf4f1e6), tr);
    DOMINO_SEATS.forEach(([a, hat, smokes], i) => {
      const sn = Math.sin(a);
      const cs = Math.cos(a);
      // A box in the man's own frame: lx to his side, lz behind him (he faces the table).
      const put = (lx, y0, lz, w, h, d, col, top) => domino.box(sn * 0.8 + lx * cs + lz * sn, y0, cs * 0.8 - lx * sn + lz * cs, w, h, d, col, a, top);
      // (A light folding chair: a seat on a slim leg, a back.)
      put(0, 0, 0.08, 0.12, 0.4, 0.12, chair);
      put(0, 0.4, 0.06, 0.4, 0.05, 0.4, chair);
      put(0, 0.45, 0.25, 0.4, 0.42, 0.04, chair);
      put(0, 0.44, -0.18, 0.36, 0.14, 0.46, slacks[i]);
      put(0, 0, -0.4, 0.34, 0.46, 0.14, slacks[i]);
      put(0, 0.5, 0.03, 0.42, 0.52, 0.24, shirts[i]);
      for (const sx of [-1, 1]) put(sx * 0.25, 0.74, -0.2, 0.1, 0.1, 0.44, skins[i], shirts[i]);
      put(0, 1.05, -0.01, 0.2, 0.23, 0.22, skins[i], hat ? skins[i] : C(0xd8d8d4));
      if (hat) {
        put(0, 1.27, -0.01, 0.4, 0.03, 0.4, straw);
        put(0, 1.3, -0.01, 0.22, 0.1, 0.22, straw);
      }
      if (smokes) {
        put(0.05, 1.11, -0.2, 0.035, 0.035, 0.14, C(0x6b3f22));
        put(0.05, 1.105, -0.285, 0.045, 0.045, 0.04, C(0xff7a1a));
      }
    });
  }

  // ---- A beach's own (Robin, 2026-11-30: "Make the beaches look nice, people tanning, chilling, bathing").
  // A camp of sunbathers, its +z toward the sea: box people as the town's are, lying with their feet to the water
  // or sitting up looking at it, on a sunbed or a towel, most under a striped parasol. Four of them.
  const SKINS = [0xe9bb93, 0xc98f63, 0x9c6b46, 0xf2cba8, 0x7b5337, 0xd9a47c].map(C);
  const SUITS = [0xe8455a, 0x2a6fdb, 0xf2b632, 0x19b5a5, 0xf07db0, 0xffffff, 0x222831, 0x7ed957].map(C);
  const HAIRS = [0x2b2018, 0x4a3526, 0xd9b46a, 0x8a5a33, 0x1c1c1c].map(C);
  const linen = C(0xf7f5ef);
  /** Someone lying along z at (px, pz), the head toward -z: `up` on the back, else face down; `whole` a swimsuit. */
  const lying = (mb, px, pz, y0, n, up, whole) => {
    const skin = SKINS[n % SKINS.length];
    const suit = SUITS[(n * 3 + 1) % SUITS.length];
    const hair = HAIRS[n % HAIRS.length];
    mb.box(px, y0, pz - 0.74, 0.2, 0.2, 0.22, hair, 0, up ? skin : hair);
    mb.box(px, y0, pz - 0.36, 0.4, 0.19, 0.5, whole ? suit : skin);
    mb.box(px, y0, pz - 0.02, 0.38, 0.19, 0.2, suit);
    for (const sx of [-1, 1]) {
      mb.box(px + sx * 0.1, y0, pz + 0.5, 0.15, 0.15, 0.84, skin);
      mb.box(px + sx * 0.27, y0, pz - 0.3, 0.1, 0.1, 0.56, skin);
    }
  };
  /** Someone sitting on the sand at (px, pz), legs out toward the sea, leaning back on the hands. */
  const sitting = (mb, px, pz, y0, n, whole) => {
    const skin = SKINS[n % SKINS.length];
    const suit = SUITS[(n * 3 + 1) % SUITS.length];
    const hair = HAIRS[n % HAIRS.length];
    mb.box(px, y0, pz, 0.38, 0.2, 0.26, suit);
    mb.box(px, y0 + 0.2, pz - 0.03, 0.4, 0.46, 0.2, whole ? suit : skin);
    mb.box(px, y0 + 0.69, pz - 0.03, 0.2, 0.22, 0.21, skin, 0, hair);
    for (const sx of [-1, 1]) {
      mb.box(px + sx * 0.1, y0, pz + 0.52, 0.15, 0.15, 0.8, skin);
      mb.box(px + sx * 0.27, y0, pz - 0.2, 0.1, 0.52, 0.1, skin);
    }
  };
  const sunbed = (mb, px, pz) => {
    mb.box(px, 0.2, pz, 0.66, 0.08, 1.95, linen);
    for (const dz of [-0.7, 0.7]) mb.box(px, 0, pz + dz, 0.6, 0.2, 0.06, C(0xd9d4c7));
  };
  const towel = (mb, px, pz, a, b, rot = 0) => {
    mb.box(px, 0, pz, 0.85, 0.03, 1.9, a, rot);
    mb.box(px, 0.005, pz, 0.87, 0.03, 0.5, b, rot);
  };
  /** A parasol at (px, pz): a linen pole, eight gores in `a` and linen. */
  const parasol = (mb, px, pz, a, r = 1.55) => {
    mb.box(px, 0, pz, 0.07, 2.25, 0.07, linen);
    const top = [px, 2.55, pz];
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * 6.2832;
      const a1 = ((i + 1) / 8) * 6.2832;
      const p0 = [px + Math.cos(a0) * r, 2.08, pz + Math.sin(a0) * r];
      const p1 = [px + Math.cos(a1) * r, 2.08, pz + Math.sin(a1) * r];
      const col = i % 2 ? linen : a;
      mb.tri(top, p0, p1, [0, 1, 0], col);
      mb.tri(top, p0, p1, [0, -1, 0], C(i % 2 ? 0xc9c6bd : 0x8a8a8a).lerp(col, 0.5)); // (its shaded underside)
    }
  };
  const cooler = (mb, px, pz, col) => mb.box(px, 0, pz, 0.5, 0.34, 0.34, col, 0.3, linen);
  /** A beach ball: six gores. */
  const ball = (mb, px, pz, r = 0.24) => {
    const cols = [0xe8455a, 0xffffff, 0x2a6fdb, 0xf2b632, 0xffffff, 0x19b5a5].map(C);
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * 6.2832;
      const a1 = ((i + 1) / 6) * 6.2832;
      const e0 = [px + Math.cos(a0) * r, r, pz + Math.sin(a0) * r];
      const e1 = [px + Math.cos(a1) * r, r, pz + Math.sin(a1) * r];
      const out1 = [Math.cos((a0 + a1) / 2), 0.6, Math.sin((a0 + a1) / 2)];
      mb.tri([px, r * 2, pz], e0, e1, out1, cols[i]);
      mb.tri([px, 0, pz], e0, e1, [out1[0], -0.6, out1[2]], cols[i]);
    }
  };
  /** A sand castle with a red bucket beside it. */
  const castle = (mb, px, pz) => {
    const s = C(0xd9c48f);
    mb.box(px, 0, pz, 0.8, 0.22, 0.8, s);
    mb.box(px, 0.22, pz, 0.34, 0.34, 0.34, s);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) mb.box(px + dx * 0.34, 0, pz + dz * 0.34, 0.2, 0.42, 0.2, s);
    mb.box(px + 0.7, 0, pz + 0.3, 0.2, 0.22, 0.2, C(0xe8455a));
  };
  const camps = [0, 1, 2, 3].map(() => new MeshBuilder());
  // 0: two sunbeds under a red parasol, one on the back, one face down.
  parasol(camps[0], 0, -0.5, C(0xe8455a));
  sunbed(camps[0], -0.85, 0.2);
  sunbed(camps[0], 0.85, 0.2);
  lying(camps[0], -0.85, 0.25, 0.28, 0, true, false);
  lying(camps[0], 0.85, 0.25, 0.28, 1, false, true);
  // 1: a turquoise parasol, one on a sunbed, one sitting on a towel beside it, a cooler.
  parasol(camps[1], -0.3, -0.6, C(0x19b5a5));
  sunbed(camps[1], -0.9, 0.2);
  lying(camps[1], -0.9, 0.25, 0.28, 2, true, true);
  towel(camps[1], 0.75, 0.3, C(0xf2b632), linen);
  sitting(camps[1], 0.75, -0.1, 0.03, 3, false);
  cooler(camps[1], 0.1, -0.9, C(0x2a6fdb));
  // 2: no parasol: two towels in the sun, two tanning, a beach ball.
  towel(camps[2], -0.65, 0, C(0xf07db0), linen, 0.12);
  towel(camps[2], 0.7, 0.1, C(0x2a6fdb), C(0xf2b632), -0.1);
  lying(camps[2], -0.65, 0.05, 0.035, 4, false, true);
  lying(camps[2], 0.7, 0.15, 0.035, 5, true, false);
  ball(camps[2], 0.05, 1.35);
  // 3: a yellow parasol, two sitting in its shade looking at the sea, a cooler, a sand castle in front.
  parasol(camps[3], 0, -0.3, C(0xf2b632), 1.7);
  towel(camps[3], -0.6, 0.1, C(0x7ed957), linen);
  towel(camps[3], 0.6, 0.1, C(0xe8455a), linen);
  sitting(camps[3], -0.6, -0.2, 0.03, 6, true);
  sitting(camps[3], 0.6, -0.2, 0.03, 7, false);
  cooler(camps[3], 0, -1.0, C(0xe8455a));
  castle(camps[3], 0.3, 1.9);

  // A lifeguard's tower, its front (+z) to the sea: a painted hut on stilts with a wide roof, a deck with a rail,
  // steps down the back, a flag. Miami Beach's are every colour: three of them here.
  const tower = (body, roof, trim) => {
    const mb = new MeshBuilder();
    const wood = C(0xb99870);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mb.box(sx * 1.2, 0, sz * 1.2 + 0.2, 0.18, 1.5, 0.18, wood);
    mb.box(0, 1.5, 0.3, 3.4, 0.14, 3.8, trim, 0, C(0xe9dcc4));
    mb.box(0, 1.64, -0.3, 2.5, 1.9, 2.3, body);
    mb.box(0, 2.35, 0.86, 1.5, 0.7, 0.04, C(0x2c3e50));
    mb.box(0.8, 1.64, 0.86, 0.5, 1.5, 0.04, trim);
    mb.box(0, 3.54, -0.15, 3.3, 0.18, 3.2, roof, 0, roof);
    mb.box(0, 3.72, -0.15, 2.3, 0.14, 2.2, roof);
    // The rail round the front of the deck: posts and a top bar.
    for (const [x, z] of [[-1.62, 2.1], [1.62, 2.1], [0, 2.1], [-1.62, 0.9], [1.62, 0.9]]) mb.box(x, 1.64, z, 0.08, 0.85, 0.08, trim);
    mb.box(0, 2.45, 2.1, 3.32, 0.08, 0.08, trim);
    for (const sx of [-1, 1]) mb.box(sx * 1.62, 2.45, 1.5, 0.08, 0.08, 1.28, trim);
    // The steps down the back.
    for (let i = 0; i < 4; i++) mb.box(0, 0, -1.75 - i * 0.42, 1.0, 1.3 - i * 0.34, 0.42, trim, 0, C(0xe9dcc4));
    mb.box(1.3, 3.86, -1.1, 0.05, 1.5, 0.05, linen);
    mb.box(1.62, 4.9, -1.1, 0.6, 0.42, 0.03, C(0xe8455a));
    return mb.build();
  };
  const towers = [tower(C(0xf7a8c4), C(0x35c9c0), linen), tower(C(0x5fd3c6), C(0xf7d154), linen), tower(C(0xf7dc6f), C(0xb48be0), C(0xf7a8c4))];

  return {
    shadows: !lite,
    lite,
    camps: camps.map((mb) => ({ geom: mb.build(), mat: vc })),
    towers: towers.map((geom) => ({ geom, mat: vc })),
    trunk: { geom: flat(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), 1.1), mat: lambert({ color: look.trunk }) },
    birchTrunk: { geom: flat(new THREE.CylinderGeometry(0.12, 0.18, 3.4, 6), 1.7), mat: lambert({ color: look.birch }) },
    leafy: { geom: leafyGeom, mat: lite ? lambert({ color: 0xffffff }) : sway(lambert({ color: 0xffffff }), 1.8, 0.035) },
    pine: { geom: pineGeom, mat: lite ? lambert({ color: 0xffffff }) : sway(lambert({ color: 0xffffff }), 1.5, 0.018) },
    birchCrown: { geom: birchCrown, mat: lite ? lambert({ color: 0xffffff }) : sway(lambert({ color: 0xffffff }), 2.5, 0.04) },
    palmTrunk: { geom: palmTrunk, mat: lambert({ color: 0x9c8a70 }) },
    palmCrown: { geom: palmCrown, mat: lite ? lambert({ color: 0xffffff, side: THREE.DoubleSide }) : sway(lambert({ color: 0xffffff, side: THREE.DoubleSide }), 6.0, 0.07) },
    bush: { geom: smooth(new THREE.IcosahedronGeometry(0.6, 0), 0.45, 1, 0.8, 1), mat: lite ? lambert({ color: 0xffffff }) : sway(lambert({ color: 0xffffff }), 0.15, 0.035) },
    mangrove: { geom: smooth(new THREE.IcosahedronGeometry(1, lite ? 0 : 1), 1.75, 2.3, 0.95, 2.3), mat: lambert({ color: 0xffffff }) },
    mangroveRoots: { geom: mangroveRoots.build(), mat: vc },
    // (Leaves from the water up: a low thick skirt about the roots, and the crown over it that leans out.)
    thicket: { geom: mergeIndexed([smooth(new THREE.IcosahedronGeometry(1, 0), 6.3, 4.4, 2.1, 4.4), smooth(new THREE.IcosahedronGeometry(1, 0).rotateY(0.6), 1.5, 3.1, 2.2, 3.1)]), mat: lambert({ color: 0xffffff }) },
    thicketRoots: { geom: thicketRoots.build(), mat: vc },
    palmetto: { geom: palmetto, mat: lite ? lambert({ color: 0xffffff, side: THREE.DoubleSide }) : sway(lambert({ color: 0xffffff, side: THREE.DoubleSide }), 0.2, 0.05) },
    banana: { geom: banana, mat: lite ? lambert({ color: 0xffffff, side: THREE.DoubleSide }) : sway(lambert({ color: 0xffffff, side: THREE.DoubleSide }), 0.3, 0.045) },
    reed: { geom: reed, mat: lite ? lambert({ color: 0xffffff, side: THREE.DoubleSide }) : sway(lambert({ color: 0xffffff, side: THREE.DoubleSide }), 0.1, 0.09) },
    reedColors: [0xa9b04a, 0x8fa33c, 0xc2b65a, 0x7f9a3a].map((c) => new THREE.Color(c)),
    // (Beach grass at the back of the sand: the same blades, paler and drier.)
    duneColors: [0xb7c47c, 0x9fb568, 0xd3cb8e].map((c) => new THREE.Color(c)),
    lily: { geom: new THREE.CircleGeometry(0.55, 7).rotateX(-Math.PI / 2), mat: lambert({ color: 0x4f9a4a }) },
    domino: { geom: domino.build(), mat: vc },
    leafColors: look.canopy,
    soil: { geom: flat(new THREE.CylinderGeometry(1.7, 1.8, 0.1, 14), 0.05), mat: lambert({ color: 0x5a4030 }) },
    flower: { geom: smooth(new THREE.IcosahedronGeometry(0.22, 0), 0.15), mat: lambert({ color: 0xffffff }) },
    tuft: { geom: tuftGeom(), mat: lite ? lambert({ color: 0xffffff, side: THREE.DoubleSide }) : sway(lambert({ color: 0xffffff, side: THREE.DoubleSide }), 0.02, 0.16) },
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
  // A warm town's own: the garden plants, the mangroves, the animals, the domino tables.
  const leaf = (sp) => kit.leafColors[Math.floor(mixed(`lf${sp[0]},${sp[2]}`) * kit.leafColors.length)];
  for (const k of ['palmetto', 'banana']) {
    const list = get(k);
    if (list.length) out.push(named(k, instanced(kit[k].geom, kit[k].mat, list, leaf)));
  }
  const mangroves = get('mangrove');
  if (mangroves.length) {
    out.push(named('mangrove', instanced(kit.mangrove.geom, kit.mangrove.mat, mangroves, (sp) => kit.leafColors[2].clone().lerp(kit.leafColors[0], mixed(`mc${sp[0]},${sp[2]}`)), kit.shadows)));
    if (!kit.lite) out.push(named('mangroveRoots', instanced(kit.mangroveRoots.geom, kit.mangroveRoots.mat, mangroves)));
  }
  const thicket = get('thicket');
  if (thicket.length) {
    out.push(named('thicket', instanced(kit.thicket.geom, kit.thicket.mat, thicket, (sp) => kit.leafColors[2].clone().lerp(kit.leafColors[0], mixed(`tc${sp[0]},${sp[2]}`)).multiplyScalar(0.82 + mixed(`tb${sp[0]},${sp[2]}`) * 0.3), kit.shadows)));
    out.push(named('thicketRoots', instanced(kit.thicketRoots.geom, kit.thicketRoots.mat, thicket)));
  }
  const reeds = get('reed');
  if (reeds.length) out.push(named('reed', instanced(kit.reed.geom, kit.reed.mat, reeds, (sp) => kit.reedColors[sp[5] || 0])));
  const dunes = get('dune');
  if (dunes.length) out.push(named('dune', instanced(kit.reed.geom, kit.reed.mat, dunes, (sp) => kit.duneColors[sp[5] || 0])));
  const lilies = get('lily');
  if (lilies.length) out.push(named('lily', instanced(kit.lily.geom, kit.lily.mat, lilies)));
  const tables = get('domino');
  if (tables.length) out.push(named('domino', instanced(kit.domino.geom, kit.domino.mat, tables, null, kit.shadows)));
  // A beach's camps and its lifeguards' towers.
  kit.camps.forEach((c, i) => {
    const list = get(`camp${i}`);
    if (list.length) out.push(named('camp', instanced(c.geom, c.mat, list, null, kit.shadows)));
  });
  kit.towers.forEach((c, i) => {
    const list = get(`tower${i}`);
    if (list.length) out.push(named('tower', instanced(c.geom, c.mat, list, null, kit.shadows)));
  });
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

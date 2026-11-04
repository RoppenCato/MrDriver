// The town's many small things as instances, per tile: trees (where the simulation put them, so the car bumps into
// the same ones), lamp posts, parked cars, traffic lights, bus stops. `density` (0..1, from the quality level) thins
// the purely visual ones; the ones the car collides with are always all drawn.
import * as THREE from 'three';
import { walkLine } from '../../sim/geom.js';
import { unit } from '../../sim/rand.js';
import { scatterTrees } from '../../sim/trees.js';
import { scatterParked } from '../../sim/parked.js';
import { MeshBuilder, instanced } from './kit.js';

/** The spots of trees, lamps and parked cars into the tiles. */
export function addPropSpots(tiles, town, hAt, density = 1) {
  const counts = { trees: 0, lamps: 0, parked: 0 };
  for (const t of scatterTrees(town)) {
    tiles.spot(t.kind === 'wood' ? 'treePointed' : 'treeRound', t.x, t.z, [t.x, hAt(t.x, t.z) - 0.15, t.z, t.s, t.rot]);
    counts.trees++;
  }
  for (const r of town.roads) {
    if (r.k !== 'street' && r.k !== 'major') continue;
    const off = r.w / 2 + 1.2;
    walkLine(r.p, 35, 12, (x, z, dx, dz, s) => {
      if (unit(`lamp${x | 0},${z | 0},${s | 0}`) > density) return;
      const lx = x - dz * off;
      const lz = z + dx * off;
      tiles.spot('lamp', lx, lz, [lx, hAt(lx, lz), lz, 1, 0]);
      counts.lamps++;
    });
  }
  for (const c of scatterParked(town)) {
    tiles.spot('parked', c.x, c.z, [c.x, hAt(c.x, c.z), c.z, 1, -c.heading, c.c]);
    counts.parked++;
  }
  return counts;
}

/** The shared geometries and materials of the props, made once per town. */
export function propKit(look, lite) {
  const g = (geom, y) => {
    const ng = geom.toNonIndexed();
    ng.translate(0, y, 0);
    ng.computeVertexNormals();
    return ng;
  };
  const parked = new MeshBuilder();
  const white = new THREE.Color(0xffffff);
  parked.box(0, 0.3, 0, 1.6, 0.55, 3.6, white);
  parked.box(0, 0.85, 0.15, 1.42, 0.5, 1.9, look.carGlass);
  parked.box(0, 0.05, 0, 1.5, 0.27, 3.3, new THREE.Color(0x15171a));
  const signal = new MeshBuilder();
  signal.box(0, -0.2, 0, 0.14, 3.9, 0.14, look.pole);
  signal.box(0, 3.0, 0, 0.3, 0.95, 0.3, look.signal.head);
  signal.box(0, 3.65, 0.16, 0.18, 0.18, 0.06, look.signal.red);
  signal.box(0, 3.39, 0.16, 0.18, 0.18, 0.06, look.signal.amber);
  signal.box(0, 3.13, 0.16, 0.18, 0.18, 0.06, look.signal.green);
  const bus = new MeshBuilder();
  bus.box(0, -0.2, 0, 0.1, 3.0, 0.1, look.pole);
  bus.box(0, 2.25, 0, 0.6, 0.6, 0.06, look.bus.sign);
  bus.box(0, 2.45, 0.02, 0.6, 0.14, 0.06, look.bus.band);
  const vc = new THREE.MeshLambertMaterial({ vertexColors: true });
  return {
    shadows: !lite,
    trunk: { geom: g(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 5), 0.8), mat: new THREE.MeshLambertMaterial({ color: look.trunk }) },
    cone: { geom: g(new THREE.ConeGeometry(1.7, 4.4, 6), 3.4), mat: new THREE.MeshLambertMaterial({ color: 0xffffff }) },
    ball: { geom: g(new THREE.IcosahedronGeometry(2.0, 0), 3.2), mat: new THREE.MeshLambertMaterial({ color: 0xffffff }) },
    pole: { geom: g(new THREE.CylinderGeometry(0.07, 0.1, 5, 5), 2.5), mat: new THREE.MeshLambertMaterial({ color: look.pole }) },
    head: { geom: new THREE.BoxGeometry(0.55, 0.22, 0.32).translate(0, 5.05, 0), mat: new THREE.MeshLambertMaterial({ color: look.lamp, emissive: look.lamp, emissiveIntensity: 0.5 }) },
    parked: { geom: parked.build(), mat: new THREE.MeshLambertMaterial({ vertexColors: true }) },
    signal: { geom: signal.build(), mat: vc },
    bus: { geom: bus.build(), mat: vc },
    canopy: look.canopy,
    cars: look.cars,
  };
}

/** The instanced meshes of one tile's spots. */
export function propMeshes(spots, kit) {
  const out = [];
  const pointed = spots.get('treePointed') || [];
  const round = spots.get('treeRound') || [];
  const trees = pointed.concat(round);
  if (trees.length) out.push(instanced(kit.trunk.geom, kit.trunk.mat, trees, null, false));
  if (pointed.length) out.push(instanced(kit.cone.geom, kit.cone.mat, pointed, kit.canopy, kit.shadows));
  if (round.length) out.push(instanced(kit.ball.geom, kit.ball.mat, round, kit.canopy, kit.shadows));
  const lamps = spots.get('lamp') || [];
  if (lamps.length) {
    out.push(instanced(kit.pole.geom, kit.pole.mat, lamps));
    out.push(instanced(kit.head.geom, kit.head.mat, lamps));
  }
  const parked = spots.get('parked') || [];
  if (parked.length) out.push(instanced(kit.parked.geom, kit.parked.mat, parked, (sp) => kit.cars[sp[5]], kit.shadows));
  const signals = spots.get('signal') || [];
  if (signals.length) out.push(instanced(kit.signal.geom, kit.signal.mat, signals));
  const buses = spots.get('bus') || [];
  if (buses.length) out.push(instanced(kit.bus.geom, kit.bus.mat, buses));
  return out;
}

// A town file (docs/state/towns.md) into a group of tiles (step 2 of the plan): each tile of 200 m holds one mesh
// per kind (ground, water, roads, pavements, walls, roofs) and its instanced props and signs. Tiles beyond the draw
// distance are hidden each frame (`updateTiles`); the rest are culled by the camera's view as usual.
import * as THREE from 'three';
import { decodeTerrain, heightAt } from '../../sim/terrain.js';
import { roadIndex } from '../../sim/geom.js';
import { Tiles, HAS_DOM } from './kit.js';
import { addGround, addWater } from './ground.js';
import { addRoads, addSpots } from './roads.js';
import { addBuildings, addBarriers } from './buildings.js';
import { addSigns, signSprites } from './signs.js';
import { addPropSpots, propKit, propMeshes } from './props.js';
import { getLook } from '../look.js';

export const TILE = 200;

/**
 * The one window texture every wall wears: a tile of 3 m with a dark window in it, white round it, multiplied by the
 * wall's colour. Null without a DOM (tests in Node).
 */
let windowTex = null;
export function windowTexture() {
  if (windowTex || !HAS_DOM) return windowTex;
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#d8dbde';
  ctx.fillRect(34, 24, 60, 72);
  ctx.fillStyle = '#2a3644';
  ctx.fillRect(38, 28, 52, 64);
  ctx.fillStyle = '#c3c8cd';
  ctx.fillRect(62, 28, 4, 64);
  ctx.fillRect(38, 56, 52, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(40, 30, 20, 24);
  windowTex = new THREE.CanvasTexture(canvas);
  windowTex.wrapS = THREE.RepeatWrapping;
  windowTex.wrapT = THREE.RepeatWrapping;
  windowTex.colorSpace = THREE.SRGBColorSpace;
  windowTex.anisotropy = 8;
  return windowTex;
}

/** The materials of the tiled meshes, one per kind, shared by every tile. */
function materials(look) {
  const vc = (extra = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
  return {
    ground: vc(),
    areas: vc(),
    water: vc(),
    // The pavements a little behind in depth, so where a pavement and a road overlap the road always wins.
    paves: vc({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }),
    roads: vc(),
    walls: vc({ map: windowTexture() }),
    roofs: vc(),
  };
}
const CASTS = new Set(['walls', 'roofs']);
const RECEIVES = new Set(['ground', 'areas', 'water', 'paves', 'roads', 'walls', 'roofs']);

/**
 * The whole town. Options: `quality` (a level of `quality.js`), `heightAt` (the world's, which knows the bridges).
 * Returns `{ group, tiles, stats }`; `stats` counts what was built, for the HUD's log and the budget tests.
 */
export function buildTownGroup(town, { quality = { shadows: true, density: 1 }, heightAt: hAtOverride = null, lookName = 'varm' } = {}) {
  const look = getLook(lookName);
  const group = new THREE.Group();
  const terrain = decodeTerrain(town.terrain);
  const hAt = hAtOverride || ((x, z) => heightAt(terrain, x, z));
  const tiles = new Tiles(TILE);
  const index = roadIndex(town);
  const stats = { buildings: town.buildings.length, roads: 0, barriers: 0, spots: 0, landmarks: 0, trees: 0, lamps: 0, parked: 0, tiles: 0, meshes: 0, triangles: 0 };

  addGround(tiles, group, town, terrain, look);
  addWater(tiles, town, hAt, look);
  stats.roads = addRoads(tiles, town, hAt, look, index);
  stats.spots = addSpots(tiles, town, hAt, look);
  const tops = addBuildings(tiles, town, hAt, look);
  stats.barriers = addBarriers(tiles, town, hAt, look);
  stats.landmarks = addSigns(tiles, town, tops, hAt, look);
  Object.assign(stats, addPropSpots(tiles, town, hAt, quality.density ?? 1));

  const mats = materials(look);
  const kit = propKit(look, !quality.shadows);
  const tileList = [];
  for (const t of tiles.tiles.values()) {
    const tg = new THREE.Group();
    tg.name = `tile ${t.key}`;
    for (const [kind, mb] of t.builders) {
      if (!mb.count) continue;
      const mesh = new THREE.Mesh(mb.build(), mats[kind] || mats.roofs);
      mesh.castShadow = CASTS.has(kind) && quality.shadows;
      mesh.receiveShadow = RECEIVES.has(kind);
      mesh.name = kind;
      tg.add(mesh);
      stats.triangles += mb.count;
      stats.meshes++;
    }
    for (const m of propMeshes(t.spots, kit)) {
      tg.add(m);
      stats.triangles += (m.geometry.attributes.position.count / 3) * m.count;
      stats.meshes++;
    }
    for (const s of signSprites(t.spots.get('sign') || [])) {
      tg.add(s);
      stats.meshes++;
    }
    group.add(tg);
    tileList.push({ group: tg, cx: t.cx, cz: t.cz });
  }
  stats.tiles = tileList.length;
  group.userData.stats = stats;
  group.userData.tiles = tileList;
  return { group, tiles: tileList, stats, look };
}

/** Hides the tiles further than `distance` (plus half a tile's diagonal) from (x, z). Returns how many are shown. */
export function updateTiles(tiles, x, z, distance) {
  const reach = distance + TILE * 0.71;
  const r2 = reach * reach;
  let shown = 0;
  for (const t of tiles) {
    const dx = t.cx - x;
    const dz = t.cz - z;
    const v = dx * dx + dz * dz <= r2;
    t.group.visible = v;
    if (v) shown++;
  }
  return shown;
}

/** Frees the GPU memory of a town group. */
export function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (o.material.map && o.material.map !== windowTex) o.material.map.dispose();
      o.material.dispose();
    }
  });
}

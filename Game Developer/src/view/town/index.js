// A town file (docs/state/towns.md) into a group of tiles (step 2 of the plan): each tile of 200 m holds one mesh
// per kind (ground, water, roads, pavements, walls, roofs, shade) and its instanced props and signs. Tiles beyond the
// draw distance are hidden each frame (`updateTiles`); the rest are culled by the camera's view as usual. The time of
// day reaches the town through `setTownNight` (lit windows, lamps) and the water's clock.
import * as THREE from 'three';
import { decodeTerrain, heightAt } from '../../sim/terrain.js';
import { roadIndex, openGround } from '../../sim/geom.js';
import { Tiles } from './kit.js';
import { addGround, addWater } from './ground.js';
import { addRoads, addSpots } from './roads.js';
import { addBuildings, addBarriers } from './buildings.js';
import { addSigns, signSprites } from './signs.js';
import { addPropSpots, propKit, propMeshes, setPropsNight } from './props.js';
import { townMaterials, dayUniforms, windowMask } from './materials.js';
import { getLook } from '../look.js';

export const TILE = 200;
const CASTS = new Set(['walls', 'roofs']);
const RECEIVES = new Set(['ground', 'areas', 'water', 'paves', 'roads', 'walls', 'roofs']);

/**
 * The whole town. Options: `quality` (a level of `quality.js`), `heightAt` (the world's, which knows the bridges),
 * `lookName`. Returns `{ group, tiles, stats, kit }`; `stats` counts what was built, for the log and the budget tests.
 */
export function buildTownGroup(town, { quality = { shadows: true, density: 1 }, heightAt: hAtOverride = null, lookName = 'varm', look: lookIn = null, kit: kitIn = null, far = true, water = true, rect = null, accept = null, trees = null, parked = null, furniture = null, gone = null, signals = null, openSea = null, wild = null, inSea = null, thicket = null } = {}) {
  const look = lookIn || getLook(lookName);
  const group = new THREE.Group();
  const terrain = decodeTerrain(town.terrain);
  const hAt = hAtOverride || ((x, z) => heightAt(terrain, x, z));
  // A chunk of a big town (view/town/chunks.js) keeps only its own tiles, shares the props' kit, and is given the
  // world's trees and parked cars.
  const tiles = new Tiles(TILE, accept);
  const index = roadIndex(town);
  const density = quality.density ?? 1;
  const stats = { buildings: town.buildings.length, roads: 0, barriers: 0, spots: 0, landmarks: 0, tiles: 0, meshes: 0, triangles: 0 };

  const open = density > 0.5 ? openGround(town) : null; // no tufts on the low level
  addGround(tiles, group, town, terrain, look, { far, rect, tufts: open ? { density: density * (look.tufts ?? 1), hAt, clear: open.clear } : null, openSea });
  if (water) addWater(tiles, town, hAt, look);
  stats.roads = addRoads(tiles, town, hAt, look, index);
  stats.spots = addSpots(tiles, town, hAt, look, signals);
  const tops = addBuildings(tiles, town, hAt, look, index, { ao: density >= 0.45, balconies: density >= 0.6 ? density : 0 });
  stats.barriers = addBarriers(tiles, town, hAt, look);
  stats.landmarks = addSigns(tiles, town, tops, hAt, look, Math.max(3, Math.round(6 * density)));
  Object.assign(stats, addPropSpots(tiles, town, hAt, density, index, { trees, parked, furniture, gone, palms: look.palms || false, wild, inSea, thicket }));

  const mats = townMaterials(look, density > 0.5);
  const kit = kitIn || propKit(look, !quality.shadows);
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
      if (kind === 'ao') mesh.renderOrder = 1;
      tg.add(mesh);
      stats.triangles += mb.count;
      stats.meshes++;
    }
    for (const m of propMeshes(t.spots, kit)) {
      tg.add(m);
      if (m.isInstancedMesh) stats.triangles += (m.geometry.attributes.position.count / 3) * m.count;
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
  group.userData.kit = kit;
  return { group, tiles: tileList, stats, look, kit };
}

/** The time of day on the town: lit windows, lamps, the water's clock. */
export function setTownNight(kit, night, time) {
  dayUniforms.uNight.value = night;
  dayUniforms.uTime.value = time;
  if (kit) setPropsNight(kit, night);
}

/** The weather on the town: how wet the roads are (0..1) and the sky they mirror. */
export function setTownWeather(wet, sky) {
  dayUniforms.uWet.value = wet;
  if (sky) dayUniforms.uSky.value.copy(sky);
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

/** Frees the GPU memory of a town group (the shared textures stay). */
export function disposeGroup(group) {
  const keep = new Set([windowMask()]);
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (o.material.map && !keep.has(o.material.map) && o.isSprite) o.material.map.dispose();
      o.material.dispose();
    }
  });
}

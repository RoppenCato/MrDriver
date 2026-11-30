// A big town, built a square at a time (Robin, 2026-11-20: "we need to expand the map. You should be able to drive
// all the way to Haga, Hageby, Ingelsta, stadiumlagret, eneby"). The whole of Norrköping is ten thousand houses:
// built at once it was six million triangles and over a gigabyte in memory. So the town's file is read whole (the
// walls, the road network and the places are small), but its picture is made in chunks of 600 m as the camera
// comes near, a chunk a frame at most, and a chunk left far behind is freed. Each chunk is built by the same
// `buildTownGroup` as before, from the features that reach into its square; only the 200 m tiles inside the square
// are kept, so nothing is drawn twice. The water is flat and cheap and is built once for the whole town. Trees and
// parked cars come from the world (the same ones a car bumps into), not scattered again.
import * as THREE from 'three';
import { bbox } from '../../sim/geom.js';
import { buildTownGroup, disposeGroup, TILE } from './index.js';
import { Tiles } from './kit.js';
import { addWater, surfMesh } from './ground.js';
import { propKit } from './props.js';
import { townMaterials, groundMaterial } from './materials.js';
import { getLook } from '../look.js';

export const CHUNK = 600; // metres a side: three tiles
const MARGIN = 40; // features this near a chunk's square are given to its builder (a house's street, a kerb)

/**
 * `town` the whole map; `opts`: quality, heightAt, look, `trees` and `parked` (the world's: [{ x, z, … }]).
 * Returns { group, kit, stats, update(x, z, distance) → tiles shown, ensure(x, z, distance), dispose() }.
 */
export function createTownChunks(town, { quality = { shadows: true, density: 1 }, heightAt = () => 0, look: lookIn = null, trees = null, parked = null, furniture = null, gone = null, signals = null, openSea = null, wild = null, inSea = null, thicket = null } = {}) {
  const look = lookIn || getLook('varm');
  const group = new THREE.Group();
  const kit = propKit(look, !quality.shadows);
  const stats = { buildings: town.buildings.length, roads: town.roads.length, barriers: 0, spots: 0, landmarks: 0, tiles: 0, meshes: 0, triangles: 0, chunks: 0, built: 0 };
  // Each feature's box, once.
  const boxes = (list) => list.map((f) => bbox(f.p));
  const feats = {
    roads: { list: town.roads, box: boxes(town.roads) },
    buildings: { list: town.buildings, box: boxes(town.buildings) },
    // (The sea is one area over the whole town: it is drawn once, below, and no chunk is given it.)
    areas: { list: town.areas.filter((a) => !a.sea), box: boxes(town.areas.filter((a) => !a.sea)) },
    barriers: { list: town.barriers || [], box: boxes(town.barriers || []) },
    rails: { list: town.rails || [], box: boxes(town.rails || []) },
  };
  const chunks = new Map(); // "cx,cz" → { key, cx, cz, group, tiles } while built

  // The far ground under everything, and the water of the whole town.
  const b = town.bounds;
  const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 2400;
  const far = new THREE.Mesh(new THREE.PlaneGeometry(size, size), groundMaterial({ color: look.ground }));
  far.rotation.x = -Math.PI / 2;
  far.position.set((b.minX + b.maxX) / 2, town.terrain ? (town.terrain.min ?? 0) - 0.6 : 0, (b.minZ + b.maxZ) / 2);
  far.receiveShadow = true;
  far.name = 'far-ground';
  group.add(far);
  {
    const wt = new Tiles(TILE);
    addWater(wt, town, heightAt, look);
    const mats = townMaterials(look);
    for (const t of wt.tiles.values()) {
      for (const [kind, mb] of t.builders) {
        if (!mb.count) continue;
        const mesh = new THREE.Mesh(mb.build(), mats[kind] || mats.roofs);
        mesh.receiveShadow = true;
        mesh.name = kind;
        group.add(mesh);
        stats.triangles += mb.count;
        stats.meshes++;
      }
    }
    // The surf along the beaches, the whole town's in one.
    const surf = surfMesh((wild || []).filter((w) => w.k === 'surf'), heightAt, look, inSea);
    if (surf) {
      group.add(surf);
      stats.triangles += surf.geometry.attributes.position.count / 3;
      stats.meshes++;
    }
  }

  function build(cx, cz) {
    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    const rect = { minX: x0, minZ: z0, maxX: x0 + CHUNK, maxZ: z0 + CHUNK };
    const near = (bx) => bx.maxX >= rect.minX - MARGIN && bx.minX <= rect.maxX + MARGIN && bx.maxZ >= rect.minZ - MARGIN && bx.minZ <= rect.maxZ + MARGIN;
    const pick = (f) => f.list.filter((_, i) => near(f.box[i]));
    const inside = (p) => p.x >= rect.minX && p.x < rect.maxX && p.z >= rect.minZ && p.z < rect.maxZ;
    // The chunk's houses, and where each was in the whole town's list (a landmark names its house by that).
    const where = new Map();
    const buildings = [];
    feats.buildings.list.forEach((f, i) => {
      if (!near(feats.buildings.box[i])) return;
      where.set(i, buildings.length);
      buildings.push(f);
    });
    const sub = {
      ...town,
      bounds: rect,
      roads: pick(feats.roads),
      buildings,
      areas: pick(feats.areas),
      barriers: pick(feats.barriers),
      rails: pick(feats.rails),
      spots: (town.spots || []).filter(inside),
      landmarks: (town.landmarks || []).filter(inside).map((m) => ({ ...m, b: where.has(m.b) ? where.get(m.b) : -1 })),
    };
    const t0 = Math.floor(rect.minX / TILE);
    const t1 = Math.floor((rect.maxX - 1) / TILE);
    const u0 = Math.floor(rect.minZ / TILE);
    const u1 = Math.floor((rect.maxZ - 1) / TILE);
    const built = buildTownGroup(sub, {
      quality,
      heightAt,
      look,
      kit,
      far: false,
      water: false,
      rect,
      accept: (tx, tz) => tx >= t0 && tx <= t1 && tz >= u0 && tz <= u1,
      trees: trees ? trees.filter(inside) : null,
      parked: parked ? parked.filter(inside) : null,
      furniture: furniture ? furniture.filter(inside) : null,
      gone,
      signals: signals ? signals.filter(inside) : null,
      openSea,
      wild: wild ? wild.filter(inside) : null,
      inSea,
      thicket,
    });
    group.add(built.group);
    const c = { key: `${cx},${cz}`, cx: x0 + CHUNK / 2, cz: z0 + CHUNK / 2, group: built.group, tiles: built.tiles, triangles: built.stats.triangles, meshes: built.stats.meshes };
    chunks.set(c.key, c);
    stats.built++;
    stats.triangles += c.triangles;
    stats.meshes += c.meshes;
    stats.tiles += c.tiles.length;
    // What was put out in it, counted up (the log, the budget's tests).
    for (const k of ['lamps', 'trees', 'parked', 'bushes', 'benches', 'flags', 'flowers', 'statues', 'boats', 'landmarks', 'spots', 'barriers', 'plants', 'flamingos', 'gators', 'mangroves', 'tables', 'reeds', 'camps', 'towers', 'thicket']) stats[k] = (stats[k] || 0) + (built.stats[k] || 0);
    return c;
  }

  function drop(c) {
    group.remove(c.group);
    disposeGroup(c.group);
    chunks.delete(c.key);
    stats.triangles -= c.triangles;
    stats.meshes -= c.meshes;
    stats.tiles -= c.tiles.length;
  }

  /** The chunks whose square comes within `reach` of (x, z), nearest first, inside the town's bounds. */
  function wanted(x, z, reach) {
    const out = [];
    const c0 = Math.floor((x - reach) / CHUNK);
    const c1 = Math.floor((x + reach) / CHUNK);
    const d0 = Math.floor((z - reach) / CHUNK);
    const d1 = Math.floor((z + reach) / CHUNK);
    for (let cz = d0; cz <= d1; cz++) {
      for (let cx = c0; cx <= c1; cx++) {
        const x0 = cx * CHUNK;
        const z0 = cz * CHUNK;
        if (x0 > b.maxX + 240 || x0 + CHUNK < b.minX - 240 || z0 > b.maxZ + 240 || z0 + CHUNK < b.minZ - 240) continue;
        const dx = Math.max(x0 - x, 0, x - (x0 + CHUNK));
        const dz = Math.max(z0 - z, 0, z - (z0 + CHUNK));
        const d = Math.hypot(dx, dz);
        if (d <= reach) out.push({ cx, cz, d });
      }
    }
    return out.sort((p, q) => p.d - q.d);
  }

  const api = {
    group,
    kit,
    stats,
    chunks,
    /**
     * Once a picture: at most `most` chunks built (the nearest missing ones), chunks far behind freed, and the
     * tiles beyond the draw distance hidden. Returns how many tiles show.
     */
    update(x, z, distance, most = 1) {
      const reach = distance + 60;
      let made = 0;
      for (const w of wanted(x, z, reach)) {
        if (made >= most) break;
        if (chunks.has(`${w.cx},${w.cz}`)) continue;
        build(w.cx, w.cz);
        made++;
      }
      // Freed once well out of reach (a car turning round does not rebuild what it just left).
      for (const c of [...chunks.values()]) {
        const dx = Math.max(Math.abs(c.cx - x) - CHUNK / 2, 0);
        const dz = Math.max(Math.abs(c.cz - z) - CHUNK / 2, 0);
        if (Math.hypot(dx, dz) > reach + CHUNK) drop(c);
      }
      const r = distance + TILE * 0.71;
      const r2 = r * r;
      let shown = 0;
      for (const c of chunks.values()) {
        for (const t of c.tiles) {
          const dx = t.cx - x;
          const dz = t.cz - z;
          const v = dx * dx + dz * dz <= r2;
          t.group.visible = v;
          if (v) shown++;
        }
      }
      stats.chunks = chunks.size;
      return shown;
    },
    /** Everything within the draw distance of (x, z), now (a start, a jump across town). */
    ensure(x, z, distance) {
      return api.update(x, z, distance, 999);
    },
    dispose() {
      for (const c of [...chunks.values()]) drop(c);
      disposeGroup(group);
    },
  };
  group.userData.stats = stats;
  group.userData.kit = kit;
  return api;
}

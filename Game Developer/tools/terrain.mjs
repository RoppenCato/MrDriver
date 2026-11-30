// The ground's heights for a town (Robin, 2026-11-04: "is it possible to get height difference"): OpenStreetMap
// has none, so they come from the Terrain Tiles dataset on AWS Open Data (Mapzen's "terrarium" PNG tiles, free, no
// key: https://registry.opendata.aws/terrain-tiles/). Zoom 15 gives about 2.4 m per pixel at this latitude, from
// sources of 25 to 30 m over Sweden. Each tile is cached in tools/cache/tiles/ and asked for once. The result is a
// grid every `step` metres over the town's square plus a margin, decimetres as little-endian Int16 in base64
// (docs/state/towns.md; src/sim/terrain.js reads it).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

const ZOOM = 15;
const TILE = 256;
const URL = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
export const TERRAIN_SOURCE = 'Terrain Tiles (AWS Open Data, Mapzen terrarium)';

/** Web Mercator tile coordinates (fractional) of a latitude and longitude at ZOOM. */
function tileXY(lat, lon) {
  const n = 2 ** ZOOM;
  const r = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n];
}

async function fetchTile(cacheDir, x, y) {
  const file = join(cacheDir, `${ZOOM}-${x}-${y}.png`);
  if (!existsSync(file)) {
    const res = await fetch(URL(ZOOM, x, y), { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`terrain tile ${ZOOM}/${x}/${y}: ${res.status}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return PNG.sync.read(readFileSync(file));
}

/** Level ground for a town (`flat` metres everywhere): the grid's size and nothing else; src/sim/terrain.js fills it in. */
export function flatTerrain(cfg, level = 0, { margin = 240, step = 10 } = {}) {
  const half = cfg.radius + margin;
  const cols = Math.round((2 * half) / step) + 1;
  return { x0: -half, z0: -half, step, cols, rows: cols, flat: level, min: level, max: level, source: 'level ground (mine)' };
}

/**
 * The terrain block for a town config: the grid covers the square of (radius + margin) round the centre.
 * Prints nothing; the caller prints the numbers.
 */
export async function fetchTerrain(cfg, cacheDir, { margin = 240, step = 10 } = {}) {
  mkdirSync(cacheDir, { recursive: true });
  const [lat0, lon0] = cfg.center;
  const mx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const mz = 110574;
  const half = cfg.radius + margin;
  const cols = Math.round((2 * half) / step) + 1;
  const rows = cols;
  const x0 = -half;
  const z0 = -half;
  const toLatLon = (x, z) => [lat0 - z / mz, lon0 + x / mx];

  // The tiles under the four corners (the grid is a square, so these bound it).
  let tx0 = Infinity;
  let ty0 = Infinity;
  let tx1 = -Infinity;
  let ty1 = -Infinity;
  for (const [x, z] of [
    [x0, z0],
    [x0 + 2 * half, z0],
    [x0, z0 + 2 * half],
    [x0 + 2 * half, z0 + 2 * half],
  ]) {
    const [tx, ty] = tileXY(...toLatLon(x, z));
    tx0 = Math.min(tx0, Math.floor(tx));
    ty0 = Math.min(ty0, Math.floor(ty));
    tx1 = Math.max(tx1, Math.floor(tx));
    ty1 = Math.max(ty1, Math.floor(ty));
  }
  const tilesX = tx1 - tx0 + 1;
  const tilesY = ty1 - ty0 + 1;
  const W = tilesX * TILE;
  const H = tilesY * TILE;
  const mosaic = new Float32Array(W * H);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const png = await fetchTile(cacheDir, tx, ty);
      if (png.width !== TILE || png.height !== TILE) throw new Error(`terrain tile ${tx}/${ty} is ${png.width} by ${png.height}`);
      for (let py = 0; py < TILE; py++) {
        for (let px = 0; px < TILE; px++) {
          const i = (py * TILE + px) * 4;
          const h = png.data[i] * 256 + png.data[i + 1] + png.data[i + 2] / 256 - 32768;
          mosaic[(ty - ty0) * TILE * W + (tx - tx0) * TILE + py * W + px] = h;
        }
      }
    }
  }

  // Each grid point read between the four nearest pixels of the mosaic.
  const heights = new Int16Array(cols * rows);
  let min = Infinity;
  let max = -Infinity;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [tx, ty] = tileXY(...toLatLon(x0 + i * step, z0 + j * step));
      let u = (tx - tx0) * TILE - 0.5;
      let v = (ty - ty0) * TILE - 0.5;
      u = Math.max(0, Math.min(W - 1.0001, u));
      v = Math.max(0, Math.min(H - 1.0001, v));
      const ui = Math.floor(u);
      const vi = Math.floor(v);
      const fu = u - ui;
      const fv = v - vi;
      const a = mosaic[vi * W + ui];
      const b = mosaic[vi * W + ui + 1];
      const c = mosaic[(vi + 1) * W + ui];
      const d = mosaic[(vi + 1) * W + ui + 1];
      const h = (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
      const dm = Math.round(h * 10);
      // Nothing under 2 m below the sea: the source has a few cells of nonsense (a pit of 185 m north of
      // Norrköping), and the ground of a town by the water is never lower than its shore.
      heights[j * cols + i] = Math.max(-20, Math.min(32767, dm));
      if (Math.max(-2, h) < min) min = Math.max(-2, h);
      if (h > max) max = h;
    }
  }
  return {
    x0,
    z0,
    step,
    cols,
    rows,
    h: Buffer.from(heights.buffer).toString('base64'),
    min: Math.round(min * 10) / 10,
    max: Math.round(max * 10) / 10,
    source: TERRAIN_SOURCE,
    tiles: tilesX * tilesY,
  };
}

// The ground's heights: a grid every `step` metres from (x0, z0), decimetres as little-endian Int16 in base64
// (docs/state/towns.md). `heightAt` reads on the same two triangles a cell is drawn with, so a road laid with it
// sits exactly on the ground mesh. The relief is drawn and felt `scale` times its real size (Robin, 2026-11-04,
// round 2: "hills feel too mild"; mine: 1.5). Pure: no screen, no clock.

export const TERRAIN_SCALE = 1.5;

/** The town file's terrain block decoded, or null when the town has none (then everything is flat at 0). */
export function decodeTerrain(t, scale = TERRAIN_SCALE) {
  // Level ground (a town by the sea, tools/terrain.mjs `flatTerrain`): the grid's size and one height.
  if (t && t.flat !== undefined && !t.h) {
    const n = t.cols * t.rows;
    const y = new Float32Array(n).fill(t.flat);
    return { x0: t.x0, z0: t.z0, step: t.step, cols: t.cols, rows: t.rows, h: null, y, scale, min: t.flat, max: t.flat, flat: true };
  }
  if (!t || !t.h) return null;
  const bin = atob(t.h);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const h = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
  if (h.length !== t.cols * t.rows) throw new Error(`terrain: ${h.length} heights for ${t.cols} by ${t.rows}`);
  // The heights in metres, the relief stretched from the lowest point.
  let low = Infinity;
  for (let i = 0; i < h.length; i++) if (h[i] < low) low = h[i];
  low /= 10;
  const y = new Float32Array(h.length);
  for (let i = 0; i < h.length; i++) y[i] = low + (h[i] / 10 - low) * scale;
  return { x0: t.x0, z0: t.z0, step: t.step, cols: t.cols, rows: t.rows, h, y, scale, min: low, max: low + (t.max - low) * scale };
}

/** The height in metres at (x, z), read on the cell's two triangles; the edge's height beyond the grid. */
export function heightAt(terrain, x, z) {
  if (!terrain) return 0;
  const { x0, z0, step, cols, rows, y } = terrain;
  let u = (x - x0) / step;
  let v = (z - z0) / step;
  if (!(u >= 0)) u = 0;
  if (!(v >= 0)) v = 0;
  if (u > cols - 1.0001) u = cols - 1.0001;
  if (v > rows - 1.0001) v = rows - 1.0001;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const a = y[j * cols + i];
  const b = y[j * cols + i + 1];
  const c = y[(j + 1) * cols + i];
  const d = y[(j + 1) * cols + i + 1];
  // The cell is split along the diagonal from (i+1, j) to (i, j+1), as the ground mesh draws it.
  if (fu + fv <= 1) return a + (b - a) * fu + (c - a) * fv;
  return d + (c - d) * (1 - fu) + (b - d) * (1 - fv);
}

/** A terrain block from a function of (x, z), for tests and tools: heights rounded to decimetres. */
export function makeTerrain(x0, z0, step, cols, rows, fn) {
  const h = new Int16Array(cols * rows);
  let min = Infinity;
  let max = -Infinity;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const v = Math.round(fn(x0 + i * step, z0 + j * step) * 10);
      h[j * cols + i] = Math.max(-32768, Math.min(32767, v));
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const bytes = new Uint8Array(h.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return { x0, z0, step, cols, rows, h: btoa(bin), min: min / 10, max: max / 10 };
}

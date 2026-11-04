// The ground's heights: a grid every `step` metres from (x0, z0), decimetres as little-endian Int16 in base64
// (docs/state/towns.md). `heightAt` reads between the grid's points. Pure: no screen, no clock.

/** The town file's terrain block decoded, or null when the town has none (then everything is flat at 0). */
export function decodeTerrain(t) {
  if (!t || !t.h) return null;
  const bin = atob(t.h);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const h = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
  if (h.length !== t.cols * t.rows) throw new Error(`terrain: ${h.length} heights for ${t.cols} by ${t.rows}`);
  return { x0: t.x0, z0: t.z0, step: t.step, cols: t.cols, rows: t.rows, h, min: t.min, max: t.max };
}

/** The height in metres at (x, z), read between the four nearest grid points; the edge's height beyond the grid. */
export function heightAt(terrain, x, z) {
  if (!terrain) return 0;
  const { x0, z0, step, cols, rows, h } = terrain;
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
  const a = h[j * cols + i];
  const b = h[j * cols + i + 1];
  const c = h[(j + 1) * cols + i];
  const d = h[(j + 1) * cols + i + 1];
  return ((a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv) / 10;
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

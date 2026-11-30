// The swamp of a town in the marsh (`swamp` in its config: the Everglades; Robin, 2026-11-30: "Needs to be swampy").
// The map draws the Everglades as a few roads, a levee and some ponds; the marsh itself, shallow water with grass
// from horizon to horizon, is not on it as water. So it is made here: everything that is not a road's bank, a
// levee, a house's yard, a car park or a wood is water. Worked out on a grid of four-metre cells (the land is
// stamped in, the water that the open marsh cannot reach is filled, each piece of land is walked round its edge),
// and given out as the sea is (tools/sea.mjs): one water area with `sea: 1`, the land as holes in it. So the game's
// own sea does the rest: a boat runs on it, a car is held on the land, a bridge stands over it.
//
// The marsh's tree islands are not on the map one by one, so some are made up (`hammocks`), from the town's id:
// long drops of land lying north to south, as the water flows. Mine.
import { simplify } from './sea.mjs';

const hashOf = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** A stream of numbers 0..1 from a seed. */
function stream(seed) {
  let a = hashOf(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inRing(x, z, p) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
  }
  return inside;
}

/**
 * The swamp round a town. `map`: { roads [{ p, w, b }], buildings [{ p }], areas [{ k, p }] } in the town's metres;
 * `rect` the square to fill (the town and a margin); `town` the town's own square (the made-up islands stand in
 * it). Returns { areas: [the swamp, …the islands' woods], islands, hammocks, cell }.
 */
export function swampAreas(map, rect, town, { cell = 4, roadBank = 7, yard = 9, tolerance = 2.3, minIsland = 120, hammocks = 70, seed = 'swamp' } = {}) {
  const cols = Math.ceil((rect.maxX - rect.minX) / cell);
  const rows = Math.ceil((rect.maxZ - rect.minZ) / cell);
  const land = new Uint8Array(cols * rows);
  const ci = (x) => Math.floor((x - rect.minX) / cell);
  const cj = (z) => Math.floor((z - rect.minZ) / cell);
  const set = (i, j) => {
    // (The outermost cells stay water: no land reaches the square's edge.)
    if (i > 0 && j > 0 && i < cols - 1 && j < rows - 1) land[j * cols + i] = 1;
  };
  const disc = (x, z, r) => {
    const i0 = ci(x - r);
    const i1 = ci(x + r);
    const j0 = cj(z - r);
    const j1 = cj(z + r);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cx = rect.minX + (i + 0.5) * cell;
        const cz = rect.minZ + (j + 0.5) * cell;
        if ((cx - x) * (cx - x) + (cz - z) * (cz - z) <= r * r) set(i, j);
      }
    }
  };
  const line = (p, r) => {
    for (let k = 2; k < p.length; k += 2) {
      const len = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
      const n = Math.max(1, Math.ceil(len / (cell / 2)));
      for (let s = 0; s <= n; s++) disc(p[k - 2] + ((p[k] - p[k - 2]) * s) / n, p[k - 1] + ((p[k + 1] - p[k - 1]) * s) / n, r);
    }
  };
  const fill = (p, grow = 0) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let k = 0; k < p.length; k += 2) {
      minX = Math.min(minX, p[k]);
      maxX = Math.max(maxX, p[k]);
      minZ = Math.min(minZ, p[k + 1]);
      maxZ = Math.max(maxZ, p[k + 1]);
    }
    for (let j = cj(minZ); j <= cj(maxZ); j++) {
      for (let i = ci(minX); i <= ci(maxX); i++) {
        if (inRing(rect.minX + (i + 0.5) * cell, rect.minZ + (j + 0.5) * cell, p)) set(i, j);
      }
    }
    if (grow > 0) line(p.concat(p[0], p[1]), grow);
  };

  // The land the map has: a bank along every road and track (not under a bridge), a yard round every house, the
  // car parks and the woods.
  for (const r of map.roads || []) if (!r.b) line(r.p, r.w / 2 + roadBank);
  for (const b of map.buildings || []) fill(b.p, yard);
  for (const a of map.areas || []) if (a.k !== 'water' && a.k !== 'pool') fill(a.p, a.k === 'parking' || a.k === 'plaza' ? 5 : 0);

  // The made-up tree islands: drops of land in the open marsh, well away from the roads and from each other.
  const rand = stream(seed);
  const made = [];
  const isLand = (x, z) => {
    const i = ci(x);
    const j = cj(z);
    return i >= 0 && j >= 0 && i < cols && j < rows && land[j * cols + i] === 1;
  };
  for (let tries = 0; tries < hammocks * 30 && made.length < hammocks; tries++) {
    const x = town.minX + 120 + rand() * (town.maxX - town.minX - 240);
    const z = town.minZ + 120 + rand() * (town.maxZ - town.minZ - 240);
    const long = 22 + rand() * 46; // half its length, north to south
    const wide = long * (0.3 + rand() * 0.25);
    const lean = (rand() - 0.5) * 0.5;
    if (made.some((m) => Math.hypot(m.x - x, m.z - z) < m.long + long + 90)) continue;
    // (No land within thirty-five metres of where its edge will be: looked for along sixteen lines out from it.)
    let near = false;
    for (let a = 0; a < 16 && !near; a++) for (let d = 0; d <= long * 1.25 + 35 && !near; d += 6) if (isLand(x + Math.cos(a * 0.3927) * d, z + Math.sin(a * 0.3927) * d)) near = true;
    if (near) continue;
    // A drop: blunt to the north, drawn out to the south.
    const p = [];
    for (let k = 0; k < 14; k++) {
      const t = (k / 14) * Math.PI * 2;
      const along = -Math.cos(t) * long * (Math.cos(t) < 0 ? 1.25 : 0.8); // south is +z
      const across = Math.sin(t) * wide * (0.85 + 0.3 * rand());
      p.push(Math.round((x + across * Math.cos(lean) - along * Math.sin(lean)) * 10) / 10, Math.round((z + across * Math.sin(lean) + along * Math.cos(lean)) * 10) / 10);
    }
    made.push({ x, z, long, p });
  }
  for (const m of made) fill(m.p, 3);

  // The water the open marsh cannot reach (a pond shut in by banks) is land: reached from the square's corner.
  const reached = new Uint8Array(cols * rows);
  const stack = [0];
  reached[0] = 1;
  while (stack.length) {
    const k = stack.pop();
    const i = k % cols;
    const j = (k - i) / cols;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const nk = nj * cols + ni;
      if (reached[nk] || land[nk]) continue;
      reached[nk] = 1;
      stack.push(nk);
    }
  }
  for (let k = 0; k < land.length; k++) if (!reached[k]) land[k] = 1;

  // Every piece of land, walked round its edge: the cell sides with land on one hand and water on the other,
  // joined end to end. (At a corner where two pieces touch by their tips the walk turns to keep to its own.)
  const L = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && land[j * cols + i] === 1;
  const next = new Map(); // "i,j" of a side's start → [its end …], land on the right hand
  const add = (i0, j0, i1, j1) => {
    const k = `${i0},${j0}`;
    if (!next.has(k)) next.set(k, []);
    next.get(k).push([i1, j1]);
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (!land[j * cols + i]) continue;
      if (!L(i, j - 1)) add(i, j, i + 1, j);
      if (!L(i + 1, j)) add(i + 1, j, i + 1, j + 1);
      if (!L(i, j + 1)) add(i + 1, j + 1, i, j + 1);
      if (!L(i - 1, j)) add(i, j + 1, i, j);
    }
  }
  const islands = [];
  for (const [startKey, ends] of next) {
    while (ends.length) {
      const [si, sj] = startKey.split(',').map(Number);
      const loop = [[si, sj]];
      let [pi, pj] = [si, sj];
      let [qi, qj] = ends.pop();
      for (let guard = 0; guard < 4e6; guard++) {
        if (qi === si && qj === sj) break;
        loop.push([qi, qj]);
        const outs = next.get(`${qi},${qj}`);
        if (!outs || !outs.length) break;
        // Of two ways on, the one that turns right keeps to this piece of land.
        let pick = 0;
        if (outs.length > 1) {
          const dx = qi - pi;
          const dz = qj - pj;
          pick = outs.findIndex(([ni, nj]) => (ni - qi) * -dz + (nj - qj) * dx > 0 === true);
          if (pick < 0) pick = 0;
        }
        const [ni, nj] = outs.splice(pick, 1)[0];
        pi = qi;
        pj = qj;
        qi = ni;
        qj = nj;
      }
      if (loop.length < 4) continue;
      // To metres; the corners on one straight line dropped; then the staircase of a slanting bank made straight.
      const pts = [];
      for (let k = 0; k < loop.length; k++) {
        const a = loop[(k + loop.length - 1) % loop.length];
        const b = loop[k];
        const c = loop[(k + 1) % loop.length];
        if ((b[0] - a[0]) * (c[1] - b[1]) === (b[1] - a[1]) * (c[0] - b[0])) continue;
        pts.push([rect.minX + b[0] * cell, rect.minZ + b[1] * cell]);
      }
      if (pts.length < 3) continue;
      const closed = simplify(pts.concat([pts[0]]), tolerance);
      closed.pop();
      if (closed.length < 3) continue;
      let area = 0;
      for (let k = 0; k < closed.length; k++) {
        const a = closed[k];
        const b = closed[(k + 1) % closed.length];
        area += a[0] * b[1] - b[0] * a[1];
      }
      if (Math.abs(area) / 2 < minIsland) continue;
      islands.push(closed.flatMap(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]));
    }
  }
  const ring = [rect.minX, rect.minZ, rect.maxX, rect.minZ, rect.maxX, rect.maxZ, rect.minX, rect.maxZ];
  return {
    areas: [{ k: 'water', sea: 1, swamp: 1, p: ring, i: islands }, ...made.map((m) => ({ k: 'wood', made: 1, p: m.p }))],
    islands: islands.length,
    hammocks: made.length,
    cell,
  };
}

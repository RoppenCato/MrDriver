// Where the trees stand: scattered in the woods and the parks, and along the residential streets, from a stream
// seeded by the town's id, so the view draws them and the world stops the car at the same places on every device.
// Pure.
import { bbox, pointInRing, signedArea, walkLine, roadIndex } from './geom.js';
import { mulberry32, hash, unit, mixed } from './rand.js';
import { isWarm } from './florida.js';

/** The trees of a town: [{ x, z, s (size 0.75..1.35), rot, kind: 'wood' | 'park' | 'street' }], at most `cap`. */
export function scatterTrees(town, cap = 4000, free = null) {
  const rand = mulberry32(hash(town.id || 'town'));
  const warm = isWarm(town);
  const out = [];
  for (const a of town.areas || []) {
    if (a.k !== 'wood' && a.k !== 'park') continue;
    const area = Math.abs(signedArea(a.p));
    const want = a.k === 'wood' ? Math.min(400, Math.round(area / 140)) : Math.min(120, Math.round(area / 600));
    const box = bbox(a.p);
    let placed = 0;
    let tries = want * 8;
    while (placed < want && tries-- > 0 && out.length < cap) {
      const x = box.minX + rand() * (box.maxX - box.minX);
      const z = box.minZ + rand() * (box.maxZ - box.minZ);
      if (!pointInRing(x, z, a.p)) continue;
      let inHole = false;
      for (const h of a.i || []) if (pointInRing(x, z, h)) inHole = true;
      if (inHole) continue;
      // Never in a street, a house or the water (Robin, 2026-11-20: things that "clip into" the streets).
      if (free && !free(x, z, 1.2)) continue;
      out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, s: 0.75 + rand() * 0.6, rot: rand() * 6.283, kind: a.k });
      placed++;
    }
    if (out.length >= cap) break;
  }
  // Street trees: on the left side of residential streets (the lamps stand on the right), every 22 m, most of the
  // time, never in a junction.
  const index = roadIndex(town);
  (town.roads || []).forEach((r, ri) => {
    if (r.k !== 'street' || r.b || out.length >= cap) return;
    const off = r.w / 2 + 2.6;
    walkLine(r.p, 22, 9, (x, z, dx, dz, s) => {
      if (out.length >= cap || unit(`t${ri}-${Math.round(s)}`) > 0.6) return;
      if (index.otherRoadNear(x, z, r, 12)) return;
      const tx = x + dz * off;
      const tz = z - dx * off;
      if (free && !free(tx, tz, 0.9)) return;
      out.push({ x: Math.round(tx * 10) / 10, z: Math.round(tz * 10) / 10, s: 0.7 + unit(`s${ri}-${Math.round(s)}`) * 0.35, rot: unit(`r${ri}-${Math.round(s)}`) * 6.283, kind: 'street' });
    });
    // A warm town's streets are lined on both sides (Robin, 2026-11-30: "lots of plantation"): palms on the
    // lamps' side too, half a step along from the others and a metre further from the kerb.
    if (!warm) return;
    walkLine(r.p, 22, 20, (x, z, dx, dz, s) => {
      if (out.length >= cap || mixed(`u${ri}-${Math.round(s)}`) > 0.5) return;
      if (index.otherRoadNear(x, z, r, 12)) return;
      const tx = x - dz * (off + 1);
      const tz = z + dx * (off + 1);
      if (free && !free(tx, tz, 0.9)) return;
      out.push({ x: Math.round(tx * 10) / 10, z: Math.round(tz * 10) / 10, s: 0.7 + mixed(`s${ri}-${Math.round(s)}`) * 0.35, rot: mixed(`r${ri}-${Math.round(s)}`) * 6.283, kind: 'street' });
    });
  });
  return out;
}

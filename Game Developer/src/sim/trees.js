// Where the trees stand: scattered in the woods and the parks from a stream seeded by the town's id, so the view
// draws them and the world stops the car at the same places on every device. Pure.
import { bbox, pointInRing, signedArea } from './geom.js';
import { mulberry32, hash } from './rand.js';

/** The trees of a town: [{ x, z, s (size 0.75..1.35), rot, kind: 'wood' | 'park' }], at most `cap`. */
export function scatterTrees(town, cap = 3500) {
  const rand = mulberry32(hash(town.id || 'town'));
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
      out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, s: 0.75 + rand() * 0.6, rot: rand() * 6.283, kind: a.k });
      placed++;
    }
    if (out.length >= cap) break;
  }
  return out;
}

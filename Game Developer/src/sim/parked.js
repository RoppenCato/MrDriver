// Where the parked cars stand: along the right edge of residential streets, now and then, from a stream seeded
// by the street, so the view draws them and the world stops the car at the same places on every device. None
// near the spawn, so the player's car starts clear, and none in a junction. Pure.
import { walkLine, roadIndex } from './geom.js';
import { unit } from './rand.js';

export const PARKED = { length: 3.6, width: 1.6 };

/** The parked cars of a town: [{ x, z, heading, c (colour 0..7) }], at most `cap`. */
export function scatterParked(town, cap = 1500) {
  const out = [];
  const spawn = town.spawn || { x: 0, z: 0 };
  const index = roadIndex(town);
  (town.roads || []).forEach((r, ri) => {
    if (r.k !== 'street' || r.b || !r.d || r.w < 6 || out.length >= cap) return;
    const off = r.w / 2 - 1.0;
    walkLine(r.p, 14, 7, (x, z, dx, dz, s) => {
      if (out.length >= cap) return;
      const key = `${ri}-${Math.round(s)}`;
      if (unit(`p${key}`) > 0.4) return;
      const px = x - dz * off;
      const pz = z + dx * off;
      if (Math.hypot(px - spawn.x, pz - spawn.z) < 20) return;
      if (index.otherRoadNear(x, z, r, 12)) return; // a junction is nobody's parking
      out.push({ x: Math.round(px * 10) / 10, z: Math.round(pz * 10) / 10, heading: Math.atan2(dx, -dz), c: Math.floor(unit(`c${key}`) * 8) });
    });
  });
  return out;
}

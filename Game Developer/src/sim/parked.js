// Where the parked cars stand: along the right edge of residential streets, now and then, from a stream seeded
// by the street, so the view draws them and the world stops the car at the same places on every device. None
// near the spawn, so the player's car starts clear, and none in a junction. Each is a car of the line-up (step 4 of
// the plan), the everyday ones far more often than the rare ones. Pure.
import { walkLine, roadIndex } from './geom.js';
import { unit } from './rand.js';

export const PARKED = { length: 3.6, width: 1.6 };
// The models parked cars are drawn from, with how often each turns up.
export const PARKED_MODELS = [
  ['up', 3], ['golf', 3], ['v70', 3], ['v240', 2], ['xc90', 2], ['polestar2', 1], ['saab900', 1], ['transporter', 1], ['model3', 1], ['modely', 1],
];
// A town with its own cars (Miami, 2026-11-30: Teslas, big square Mercedes, Mustangs with the top down, now and
// then a Corvette or a Porsche). Mine.
export const TOWN_MODELS = {
  miami: [['model3', 3], ['modely', 3], ['xc90', 2], ['g63', 2], ['mustang', 2], ['golf', 2], ['polestar2', 1], ['v70', 1], ['transporter', 1], ['c8', 1], ['p911', 1], ['up', 1], ['cybertruck', 1], ['raggar', 1]],
  // The Everglades: big cars and vans on the Trail, an old American one now and then.
  everglades: [['xc90', 3], ['transporter', 3], ['g63', 2], ['raggar', 2], ['v70', 2], ['mustang', 1], ['golf', 1], ['cybertruck', 1]],
  // The Seven Mile Bridge: people out for the drive, tops down, and the vans that carry the Keys' goods.
  sevenmile: [['mustang', 4], ['c8', 2], ['p911', 1], ['model3', 2], ['modely', 2], ['xc90', 2], ['g63', 1], ['transporter', 2], ['raggar', 1]],
  // Key West: fewer of the dear ones, more open Mustangs and small cars.
  keywest: [['mustang', 4], ['up', 3], ['golf', 3], ['model3', 2], ['modely', 2], ['xc90', 2], ['transporter', 2], ['v70', 1], ['g63', 1], ['raggar', 1], ['cybertruck', 1]],
};
/** The models a town's parked cars and traffic are drawn from: its own, or everybody's. */
export const modelsOf = (townId) => TOWN_MODELS[townId] || PARKED_MODELS;

export function parkedModel(key, townId = null) {
  const list = modelsOf(townId);
  let r = unit(key) * list.reduce((t, [, w]) => t + w, 0);
  for (const [id, w] of list) {
    r -= w;
    if (r < 0) return id;
  }
  return list[0][0];
}

/** The parked cars of a town: [{ x, z, heading, c (colour 0..7), m (model id) }], at most `cap`. */
export function scatterParked(town, cap = 1200, free = null) {
  const out = [];
  const spawn = town.spawn || { x: 0, z: 0 };
  const index = roadIndex(town);
  (town.roads || []).forEach((r, ri) => {
    if (r.k !== 'street' || r.b || !r.d || r.w < 6 || out.length >= cap) return;
    const off = r.w / 2 - 1.0;
    walkLine(r.p, 14, 7, (x, z, dx, dz, s) => {
      if (out.length >= cap) return;
      const key = `${ri}-${Math.round(s)}`;
      if (unit(`p${key}`) > 0.32) return;
      const px = x - dz * off;
      const pz = z + dx * off;
      if (Math.hypot(px - spawn.x, pz - spawn.z) < 20) return;
      if (index.otherRoadNear(x, z, r, 12)) return; // a junction is nobody's parking
      if (free && !free(px, pz)) return; // a house's corner, a fence, a tree
      out.push({ x: Math.round(px * 10) / 10, z: Math.round(pz * 10) / 10, heading: Math.atan2(dx, -dz), c: Math.floor(unit(`c${key}`) * 8), m: parkedModel(`m${key}`, town.id) });
    });
  });
  return out;
}

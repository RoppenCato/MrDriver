// The street's furniture: lamp posts, road signs, bins and cones, where they stand (Robin, 2026-11-20: "there are
// lampposts in the streets", "street details you can knock down"). One list for the whole town, from streams seeded
// by the road, so the view draws them and the car knocks them over at the same places on every phone. Nothing is
// put where `free(x, z, margin)` says no: on a road's surface, in a house, in the water. The cones alone stand on the
// road's own edge (a small roadwork), which is the point of them. Pure.
import { walkLine, roadIndex } from './geom.js';
import { unit } from './rand.js';

/**
 * What each thing is to a car: `r` its radius (m), `mass` against a car of 1 (about 1100 kg), `min` the speed (m/s)
 * under which it stands firm and stops the car, `falls` when it tips over where it stands (a post) and does not fly.
 * Mine until Robin has felt them.
 */
export const THINGS = {
  lamp: { r: 0.14, mass: 0.14, min: 7, falls: true },
  sign: { r: 0.1, mass: 0.035, min: 3, falls: true },
  bin: { r: 0.3, mass: 0.02, min: 1.5, falls: false },
  cone: { r: 0.22, mass: 0.003, min: 0.5, falls: false },
};

/** The furniture of a town: [{ id, k: 'lamp' | 'sign' | 'bin' | 'cone', x, z, rot }], at most `cap`. */
export function scatterFurniture(town, free = () => true, cap = 9000) {
  const out = [];
  const index = roadIndex(town);
  const round = (v) => Math.round(v * 10) / 10;
  const put = (k, x, z, rot, margin, onRoad = false) => {
    if (out.length >= cap) return false;
    x = round(x);
    z = round(z);
    if (!free(x, z, margin, onRoad)) return false;
    out.push({ id: out.length, k, x, z, rot: Math.round(rot * 100) / 100 });
    return true;
  };
  (town.roads || []).forEach((r, ri) => {
    if (r.b || !r.d) return;
    if (r.k !== 'street' && r.k !== 'major') return;
    // Lamp posts on the right of the street, every 35 m.
    walkLine(r.p, 35, 12, (x, z, dx, dz) => {
      const off = r.w / 2 + 1.2;
      put('lamp', x - dz * off, z + dx * off, 0, 0.5);
    });
    // A road sign now and then, on the right, facing the cars that come.
    walkLine(r.p, 90, 31, (x, z, dx, dz, s) => {
      if (unit(`sg${ri}-${Math.round(s)}`) > 0.5) return;
      const off = r.w / 2 + 0.8;
      put('sign', x - dz * off, z + dx * off, Math.atan2(-dx, -dz), 0.4);
    });
    if (r.k !== 'street') return;
    // A bin on the left, between the trees.
    walkLine(r.p, 66, 44, (x, z, dx, dz, s) => {
      if (unit(`bn${ri}-${Math.round(s)}`) > 0.4) return;
      const off = r.w / 2 + 1.5;
      put('bin', x + dz * off, z - dx * off, 0, 0.5);
    });
    // A small roadwork: four cones along the left edge of a wide street, away from a junction.
    if (r.w < 6) return;
    walkLine(r.p, 170, 70, (x, z, dx, dz, s) => {
      if (unit(`cn${ri}-${Math.round(s)}`) > 0.14) return;
      if (index.otherRoadNear(x, z, r, 16)) return;
      const off = r.w / 2 - 0.45;
      for (let k = 0; k < 4; k++) put('cone', x + dz * off + dx * k * 2.4, z - dx * off + dz * k * 2.4, 0, 0.3, true);
    });
  });
  // A bin by the benches along the parks' paths (the benches are the view's: `view/town/props.js`).
  (town.roads || []).forEach((r) => {
    if (r.k !== 'path') return;
    walkLine(r.p, 45, 20, (x, z, dx, dz) => {
      if (unit(`bench${x | 0},${z | 0}`) > 0.3) return;
      const off = r.w / 2 + 0.9;
      put('bin', x + dz * off + dx * 1.6, z - dx * off + dz * 1.6, 0, 0.5);
    });
  });
  return out;
}

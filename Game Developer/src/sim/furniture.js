// The street's furniture: lamp posts, road signs, bins and cones, where they stand (Robin, 2026-11-20: "there are
// lampposts in the streets", "street details you can knock down"). One list for the whole town, from streams seeded
// by the road, so the view draws them and the car knocks them over at the same places on every phone. Nothing is
// put where `free(x, z, margin)` says no: on a road's surface, in a house, in the water. The cones alone stand on the
// road's own edge (a small roadwork), which is the point of them. Pure.
import { walkLine, roadIndex, pointInRing } from './geom.js';
import { unit } from './rand.js';

/**
 * What each thing is to a car: `r` its radius (m), `mass` against a car of 1 (about 1100 kg), `min` the speed (m/s)
 * under which it stands firm and stops the car, `falls` when it tips over where it stands (a post) and does not fly.
 * Mine until Robin has felt them.
 */
export const THINGS = {
  lamp: { r: 0.14, mass: 0.14, min: 7, falls: true, money: 0.06 },
  sign: { r: 0.1, mass: 0.035, min: 3, falls: true, money: 0.1 },
  bin: { r: 0.3, mass: 0.02, min: 1.5, falls: false, money: 0.25 },
  cone: { r: 0.22, mass: 0.003, min: 0.5, falls: false, money: 0 },
  // More to knock down (Robin, 2026-11-23: "Add more things you can knock down or trash with your vehicles. Make
  // them occasionally drop money"): cardboard boxes, a roadwork barrel, a letter box, a parking meter, rubbish
  // sacks, a flower pot, fruit crates on the squares. `money`: how often one drops some (a parking meter is full
  // of coins). All mine.
  box: { r: 0.36, mass: 0.004, min: 0.5, falls: false, money: 0.3 },
  barrel: { r: 0.3, mass: 0.012, min: 1, falls: false, money: 0.1 },
  mailbox: { r: 0.2, mass: 0.03, min: 3, falls: true, money: 0.45 },
  meter: { r: 0.1, mass: 0.02, min: 2.5, falls: true, money: 0.8 },
  sack: { r: 0.3, mass: 0.006, min: 0.5, falls: false, money: 0.15 },
  pot: { r: 0.3, mass: 0.014, min: 1, falls: false, money: 0.12 },
  crate: { r: 0.34, mass: 0.008, min: 0.8, falls: false, money: 0.35 },
};
/** The money a thing drops when it goes down, kronor: 0 for most, 20 to 150 for some (a meter up to 250). */
export function moneyIn(p) {
  const T = THINGS[p.k];
  if (!T || !T.money || unit(`$${p.k}${p.id}`) >= T.money) return 0;
  return Math.round((20 + unit(`$a${p.id}`) * (p.k === 'meter' ? 230 : 130)) / 10) * 10;
}

/** The furniture of a town: [{ id, k (a key of THINGS), x, z, rot }], at most `cap`. */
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
  // The newer things, after all the old ones (whose numbers the tiles' lamp posts go by, so they must not move).
  (town.roads || []).forEach((r, ri) => {
    if (r.b || !r.d) return;
    if (r.k !== 'street' && r.k !== 'major') return;
    const rot = (dx, dz) => Math.atan2(-dx, -dz);
    // A parking meter and a letter box on the right, between the lamp posts.
    if (r.k === 'street') {
      walkLine(r.p, 70, 29, (x, z, dx, dz, s) => {
        if (unit(`pm${ri}-${Math.round(s)}`) > 0.3) return;
        const off = r.w / 2 + 0.9;
        put('meter', x - dz * off, z + dx * off, rot(dx, dz) + Math.PI / 2, 0.4);
      });
      walkLine(r.p, 190, 83, (x, z, dx, dz, s) => {
        if (unit(`mb${ri}-${Math.round(s)}`) > 0.5) return;
        const off = r.w / 2 + 1.4;
        put('mailbox', x - dz * off, z + dx * off, rot(dx, dz) + Math.PI / 2, 0.5);
      });
      // Cardboard boxes and rubbish sacks put out on the left, a flower pot now and then.
      walkLine(r.p, 58, 17, (x, z, dx, dz, s) => {
        const u = unit(`lf${ri}-${Math.round(s)}`);
        if (u > 0.5) return;
        const off = r.w / 2 + 1.3;
        const k = u < 0.2 ? 'box' : u < 0.36 ? 'sack' : 'pot';
        put(k, x + dz * off, z - dx * off, unit(`lr${ri}-${Math.round(s)}`) * 6.28, 0.5);
        if (k !== 'pot' && u < 0.28) put(k, x + dz * (off + 0.2) + dx * 0.9, z - dx * (off + 0.2) + dz * 0.9, u * 40, 0.5);
      });
    }
    // Roadwork barrels in a row of three on the edge of a big road.
    if (r.k === 'major' && r.w >= 6) {
      walkLine(r.p, 210, 120, (x, z, dx, dz, s) => {
        if (unit(`br${ri}-${Math.round(s)}`) > 0.3) return;
        if (index.otherRoadNear(x, z, r, 16)) return;
        const off = r.w / 2 - 0.5;
        for (let k = 0; k < 3; k++) put('barrel', x - dz * off + dx * k * 3, z + dx * off + dz * k * 3, 0, 0.3, true);
      });
    }
  });
  // Fruit crates on the squares: a market's corner, three to six crates.
  (town.areas || []).forEach((a, ai) => {
    if (a.k !== 'plaza' || !a.p || a.p.length < 6) return;
    let minX = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < a.p.length; i += 2) {
      minX = Math.min(minX, a.p[i]);
      maxX = Math.max(maxX, a.p[i]);
      minZ = Math.min(minZ, a.p[i + 1]);
      maxZ = Math.max(maxZ, a.p[i + 1]);
    }
    if ((maxX - minX) * (maxZ - minZ) < 150) return;
    for (let g = 0; g < 2; g++) {
      const gx = minX + (0.2 + 0.6 * unit(`cx${ai}-${g}`)) * (maxX - minX);
      const gz = minZ + (0.2 + 0.6 * unit(`cz${ai}-${g}`)) * (maxZ - minZ);
      if (!pointInRing(gx, gz, a.p)) continue;
      const n = 3 + Math.floor(unit(`cn2${ai}-${g}`) * 4);
      for (let k = 0; k < n; k++) {
        const x = gx + (k % 3) * 0.85;
        const z = gz + Math.floor(k / 3) * 0.8;
        if (pointInRing(x, z, a.p)) put('crate', x, z, 0, 0.4, true);
      }
    }
  });
  return out;
}

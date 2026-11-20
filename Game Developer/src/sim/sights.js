// The town's sights (Robin, 2026-11-20: "more Norrköping places of interest", "local missions") and the made-up
// villa in Lindö ("Joakim Lundell's house in Lindö with a green lambo"; decided the same day as a made-up villa with
// no name on it: no real person's home is marked). A sight is a real, public place of the map (the town hall, a
// museum, a church, the stadium) with a ring of its own: stopping in it the first time is a find, with a reward, and
// finding them all is the town's own mission. Pure: the same places for every player of the town.
import { spotFor } from './places.js';
import { signedArea } from './geom.js';

/** The sights by town, by the names the map has for them. */
export const SIGHTS = {
  norrkoping: ['Rådhuset', 'Louis De Geer Konsert', 'Arbetets Museum', 'Visualiseringscenter C', 'Norrköpings stadsmuseum', 'Stora teatern', 'Sankt Olai kyrka', 'Hedvigs kyrka', 'Matteus kyrka', 'Idrottsparken', 'Stadium Arena', 'Lindö kapell', 'Östra Eneby kyrka', 'Cnema'],
};
/** Where the made-up villa stands, by town: near this point, in a big house with no name of its own. */
export const VILLA = { norrkoping: { near: [3250, -1800], name: 'Villan i Lindö', car: 'huracan' } };

/** The sights as places of kind 'sight': { id, kind, name, x, z, sx, sz, heading, road, services, always }. */
export function sightsOf(town, graph, free = () => true) {
  const out = [];
  for (const name of SIGHTS[town.id] || []) {
    const p = (town.places || town.landmarks || []).find((m) => m.n === name);
    if (!p) continue;
    const spot = spotFor(graph, p.x, p.z, 140);
    if (!spot || !free(spot.x, spot.z)) continue;
    // Not on top of another sight's ring.
    if (out.some((o) => Math.hypot(o.sx - spot.x, o.sz - spot.z) < 12)) continue;
    out.push({ id: `sight:${town.id}:${out.length}`, kind: 'sight', name, x: p.x, z: p.z, sx: spot.x, sz: spot.z, heading: spot.heading, road: spot.road, services: ['sight'], always: true });
  }
  return out;
}

/** The made-up villa as a place of kind 'villa', with where its car stands (between the ring and the house), or null. */
export function villaOf(town, graph, free = () => true) {
  const v = VILLA[town.id];
  if (!v) return null;
  let best = null;
  town.buildings.forEach((b, i) => {
    if (b.n || b.t || b.o) return;
    const area = Math.abs(signedArea(b.p));
    if (area < 220 || area > 700) return;
    let cx = 0;
    let cz = 0;
    for (let k = 0; k < b.p.length; k += 2) {
      cx += b.p[k];
      cz += b.p[k + 1];
    }
    cx /= b.p.length / 2;
    cz /= b.p.length / 2;
    const d = Math.hypot(cx - v.near[0], cz - v.near[1]);
    if (d > 600 || (best && d >= best.d)) return;
    const spot = spotFor(graph, cx, cz, 70);
    if (!spot || !free(spot.x, spot.z)) return;
    best = { d, i, cx, cz, spot };
  });
  if (!best) return null;
  const { spot, cx, cz, i } = best;
  // The car: a third of the way from the ring to the house, clear of the street.
  const l = Math.hypot(cx - spot.x, cz - spot.z) || 1;
  const out = Math.min(l * 0.45, spot.road.w / 2 + 3.5);
  const carAt = { x: spot.x + ((cx - spot.x) / l) * out, z: spot.z + ((cz - spot.z) / l) * out, heading: spot.heading };
  return { id: `villa:${town.id}`, kind: 'villa', name: v.name, x: cx, z: cz, b: i, sx: spot.x, sz: spot.z, heading: spot.heading, road: spot.road, services: ['villaDrive'], always: true, madeUp: true, car: v.car, carAt };
}

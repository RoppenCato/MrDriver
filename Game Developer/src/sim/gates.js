// The roads between towns (Robin, 2026-11-30: "Jag vill att man ska kunna åka ner till The keys också"): where a
// town's map ends on the road to another town there is a ring on the road. Stop in it and drive on: he comes in on
// the other town's own gate, on the road, with the town in front of him. It costs nothing: he drives himself.
// The points are the town file's `gates` (tools/towns.config.mjs). Pure.
import { snapToRoad } from './roads.js';

// The words of each road, from → to. Mine. (Miami to Key West is 265 km by road: 26 mil.)
export const ROAD_WORDS = {
  // Down the Keys by way of the Seven Mile Bridge, which he drives (Miami to Marathon 18 mil, the bridge to Key
  // West 6 mil).
  'miami>sevenmile': { name: 'Vägen till The Keys', label: 'Kör ner till The Keys', note: 'Över Sjumilabron till Key West, där vägen tar slut. 26 mil söderut.' },
  'sevenmile>keywest': { name: 'Vägen till Key West', label: 'Kör vidare till Key West', note: 'De sista sex milen, över de små öarna.' },
  'keywest>sevenmile': { name: 'Vägen till Miami', label: 'Kör upp längs The Keys', note: 'Över Sjumilabron, och sedan vidare till Miami.' },
  'sevenmile>miami': { name: 'Vägen till Miami', label: 'Kör upp till Miami', note: '18 mil norrut, över de sista broarna.' },
  // (Miami to the airboat parks on the Tamiami Trail is 40 km: 4 mil.)
  'miami>everglades': { name: 'Vägen till Everglades', label: 'Kör ut till Everglades', note: 'Träsket väster om stan: sumpbåtar och alligatorer. 4 mil västerut.' },
  'everglades>miami': { name: 'Vägen till Miami', label: 'Kör in till Miami', note: '4 mil österut, tillbaka till stan.' },
};

/** A point on the road nearest (x, z): { x, z, heading, road }, in a lane of it, or null. */
function onRoad(graph, x, z, toward = null) {
  const s = snapToRoad(graph, x, z, 80, { mainOnly: true }) || snapToRoad(graph, x, z, 80);
  if (!s) return null;
  const e = graph.edges[s.e];
  const j = s.i * 2;
  let dx = e.pts[j + 2] - e.pts[j];
  let dz = e.pts[j + 3] - e.pts[j + 1];
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  // A one-way road runs along its points; on any other he faces `toward` (the town's middle, coming in).
  if (!e.oneway && toward && dx * (toward[0] - s.x) + dz * (toward[1] - s.z) < 0) {
    dx = -dx;
    dz = -dz;
  }
  // In the right-hand lane of a road with two ways, the middle of a one-way one.
  const off = e.oneway ? 0 : Math.max(0, e.road.w / 4);
  return { x: s.x - dz * off, z: s.z + dx * off, heading: Math.atan2(dx, -dz), road: e.road };
}

/**
 * A town's gates as places of kind 'road': { id: 'road:<town>:<to>', kind, to, name, label, note, x, z, sx, sz,
 * heading (the ring, on the way out), road, services: ['road'], always, madeUp, b: -1, arrive: { x, z, heading }
 * (where he comes in from there) }. `names` gives the other towns' names for a road with no words of its own.
 */
export function gatesOf(town, graph, names = {}) {
  const out = [];
  for (const g of town.gates || []) {
    const ring = onRoad(graph, g.x, g.z, [g.x * 2, g.z * 2]);
    const arrive = onRoad(graph, g.ix, g.iz, [0, 0]);
    if (!ring || !arrive) continue;
    const to = names[g.to] || g.to;
    const w = ROAD_WORDS[`${town.id}>${g.to}`] || { name: `Vägen till ${to}`, label: `Kör till ${to}`, note: 'Du kör själv, det kostar inget.' };
    out.push({
      id: `road:${town.id}:${g.to}`,
      kind: 'road',
      kindName: 'Väg till en annan stad',
      to: g.to,
      name: w.name,
      label: w.label,
      note: w.note,
      // (The sign stands at the roadside, right of the way out.)
      x: Math.round((ring.x + Math.cos(ring.heading) * (ring.road.w / 2 + 2.5)) * 10) / 10,
      z: Math.round((ring.z + Math.sin(ring.heading) * (ring.road.w / 2 + 2.5)) * 10) / 10,
      sx: ring.x,
      sz: ring.z,
      heading: ring.heading,
      road: ring.road,
      services: ['road'],
      always: true,
      madeUp: true,
      b: -1,
      arrive: { x: arrive.x, z: arrive.z, heading: arrive.heading },
    });
  }
  return out;
}

// The town's sights (Robin, 2026-11-20: "more Norrköping places of interest", "local missions") and the made-up
// villa in Lindö ("Joakim Lundell's house in Lindö with a green lambo"; decided the same day as a made-up villa with
// no name on it: no real person's home is marked). A sight is a real, public place of the map (the town hall, a
// museum, a church, the stadium) with a ring of its own: stopping in it the first time is a find, with a reward, and
// finding them all is the town's own mission. Pure: the same places for every player of the town.
import { spotFor } from './places.js';
import { signedArea } from './geom.js';

/** The sights by town, by the names the map has for them. */
export const SIGHTS = {
  // The first fourteen (group 9), then more of the town he knows (Robin, 2026-11-21: "For 13 i want you to look up
  // intersting things in norrköping"): only added at the end, so a place found keeps its number in a save.
  norrkoping: ['Rådhuset', 'Louis De Geer Konsert', 'Arbetets Museum', 'Visualiseringscenter C', 'Norrköpings stadsmuseum', 'Stora teatern', 'Sankt Olai kyrka', 'Hedvigs kyrka', 'Matteus kyrka', 'Idrottsparken', 'Stadium Arena', 'Lindö kapell', 'Östra Eneby kyrka', 'Cnema',
    'Hällristningsmuséet', 'Färgargården', 'Campus Norrköping', 'Norrköpings synagoga', 'Stadsbiblioteket', 'Himmelstalundshallen', 'Medley Centralbadet', 'Raceland Gokart', 'Norrköpings Skatehall', 'Mässhallen', 'Vrinnevisjukhuset', 'Polishuset', 'IKEA', 'Ingelsta Shopping', 'Bergsbrogården', 'Lilla teatern', 'Curlinghallen', 'Racketstadion'],
};
/**
 * A line about a place, shown when he stops there. Looked up 2026-11-21 (the town's tourist pages, Wikipedia,
 * travel guides); only what the sources agreed on, and nothing about a place where they did not.
 */
export const SIGHT_FACTS = {
  'Rådhuset': 'Stadens rådhus. Högst upp på tornet står Sankt Olof, stadens skyddshelgon.',
  'Louis De Geer Konsert': 'Konserthuset i Industrilandskapet ligger i ett gammalt pappersbruk.',
  'Arbetets Museum': 'Huset kallas Strykjärnet och har sju kanter. Det var ett väveri och är museum sedan 1991.',
  'Visualiseringscenter C': 'Här finns en domteater där filmen visas runt hela taket.',
  'Norrköpings stadsmuseum': 'Stadens egen historia, i de gamla fabrikerna vid Motala ström.',
  'Hedvigs kyrka': 'Kallas också Tyska kyrkan.',
  'Idrottsparken': 'IFK Norrköpings hemmaplan.',
  'Stadium Arena': 'Här spelar Norrköping Dolphins basket.',
  'Hällristningsmuséet': 'Vid Himmelstalund finns över 1 600 hällristningar från bronsåldern.',
  'Färgargården': 'En gammal färgargård i Åbackarna, vid Motala ström.',
  'Campus Norrköping': 'Linköpings universitet finns här, i gamla fabrikshus mitt i stan.',
  'Himmelstalundshallen': 'Ishallen där Vita Hästen spelar hockey.',
  'Medley Centralbadet': 'Stadens badhus.',
  'Raceland Gokart': 'Gokart inomhus. Du kan köpa en egen i bilhallen.',
  'Norrköpings Skatehall': 'Skate inomhus. Ute finns Skateparken på kartan.',
  'Vrinnevisjukhuset': 'Stadens sjukhus.',
  'Stadsbiblioteket': 'Stadens bibliotek.',
};
// Miami and Key West (2026-11-30, mine: the towns had none to find). By the names the map has for them (a long
// name is cut on its sign, and so here). A line only where I am sure of it; nothing about a living person's home.
Object.assign(SIGHTS, {
  miami: ['Freedom Tower at Miami', 'Adrienne Arsht Center', 'Bass Museum of Art', 'The Wolfsonian - FIU', 'HistoryMiami Museum', "Miami Children's Museum", 'Jewish Museum of Florida', 'Olympia Theater', 'Art Deco Museum', 'New World Symphony', 'Miami Beach City Hall', 'Trinity Cathedral', 'Gesu Church', 'Colony Theatre / Miami'],
  keywest: ['The Ernest Hemingway', 'Truman Little White', 'Mel Fisher Maritime', 'Audubon House', 'Oldest House Museum', 'Fort East Martello', 'USCGC Ingham Maritime', 'Key West Museum', 'Shipwreck Treasures', 'Tennesse Williams Fine', 'Key West City Hall', 'Key West Tropical Forest'],
});
Object.assign(SIGHT_FACTS, {
  'Freedom Tower at Miami': 'Byggt 1925 som tidningshus. På 1960-talet togs flyktingar från Kuba emot här.',
  'Adrienne Arsht Center': 'Stadens stora hus för opera, balett och konserter.',
  'Bass Museum of Art': 'Konstmuseet i Miami Beach.',
  'The Wolfsonian - FIU': 'Ett museum för konst och design från 1850 till 1950.',
  'HistoryMiami Museum': 'Stadens eget museum om sin historia.',
  'Jewish Museum of Florida': 'Museet ligger i två gamla synagogor.',
  'Olympia Theater': 'En teater från 1926 med en stjärnhimmel målad i taket.',
  'Art Deco Museum': 'Husen i pastell längs Ocean Drive är från 1930-talet. Stilen heter art deco.',
  'New World Symphony': 'Ibland visas orkesterns konserter på husets yttervägg, för publiken i parken.',
  'Gesu Church': 'Miamis äldsta katolska församling.',
  'The Ernest Hemingway': 'Här bodde författaren Ernest Hemingway på 1930-talet. Katterna i trädgården har sex tår.',
  'Truman Little White': 'President Truman tillbringade många vintrar här.',
  'Mel Fisher Maritime': 'Guld och silver från ett spanskt skepp som sjönk 1622.',
  'Audubon House': 'Hus och trädgård till minne av fågelmålaren Audubon.',
  'Oldest House Museum': 'Öns äldsta hus, från 1829.',
  'Fort East Martello': 'Ett fort från inbördeskriget. Här finns den hemsökta dockan Robert.',
  'USCGC Ingham Maritime': 'Ett kustbevakningsskepp från 1936, nu museum.',
  'Key West Museum': 'Konst och historia i det gamla tullhuset.',
  'Shipwreck Treasures': 'Om vrakbärgarna som gjorde Key West rikt på 1800-talet.',
  'Tennesse Williams Fine': 'Teatern har namn efter författaren Tennessee Williams, som bodde i Key West.',
  'Key West Tropical Forest': 'En botanisk trädgård på Stock Island.',
});

/** Where the made-up villa stands, by town: near this point, in a big house with no name of its own. */
// Örnsköldsvik (Robin, 2026-11-30: "Inkludera minst allt kring Tranvägen 7, Willys, Mcdonalds, badhuset, Candy
// World, Nolaskolan"). The map names neither the bath house nor Nolaskolan, so they are placed here (`PLACED`,
// in the town's own metres): Nolaskolan at the house the map has as Viktoriaesplanaden 31, its address by the
// town's own pages; the bath house, Paradiset, Lasarettsgatan 15, at the large house on that side of that street
// by the sports hall, which is mine. The rest are the map's own names.
export const PLACED = {
  ornskoldsvik: [
    { n: 'Paradiset', t: 'sport', x: -221, z: 860 },
    { n: 'Nolaskolan', t: 'school', x: -9, z: 492 },
  ],
};
Object.assign(SIGHTS, { ornskoldsvik: ['Paradiset', 'Nolaskolan', 'Arkenbiblioteket', 'Hans Hedberg museum', 'Folkan Teater', 'Örnsköldsviks sporthall', 'Palladium'] });
Object.assign(SIGHT_FACTS, { Paradiset: 'Stadens badhus, ett äventyrsbad mitt i stan.', Nolaskolan: 'En av gymnasiets två skolor. Den andra är Parkskolan.' });
export const VILLA = { norrkoping: { near: [3250, -1800], name: 'Villan i Lindö', car: 'huracan' } };

/** The sights as places of kind 'sight': { id, kind, name, x, z, sx, sz, heading, road, services, always }. */
export function sightsOf(town, graph, free = () => true) {
  const out = [];
  for (const name of SIGHTS[town.id] || []) {
    const p = (town.places || town.landmarks || []).find((m) => m.n === name) || (PLACED[town.id] || []).find((m) => m.n === name);
    if (!p) continue;
    const spot = spotFor(graph, p.x, p.z, 140);
    if (!spot || !free(spot.x, spot.z)) continue;
    // Not on top of another sight's ring.
    if (out.some((o) => Math.hypot(o.sx - spot.x, o.sz - spot.z) < 12)) continue;
    out.push({ id: `sight:${town.id}:${out.length}`, kind: 'sight', name, fact: SIGHT_FACTS[name] || null, x: p.x, z: p.z, sx: spot.x, sz: spot.z, heading: spot.heading, road: spot.road, services: ['sight'], always: true });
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

/**
 * The vehicles hidden in the town (Robin, 2026-11-21: "Finding certain fun vehicles on the map (that are a bit
 * hidden and out of the way) could make them unlock"): one place each of kind 'hidden', far from the centre, with
 * where the vehicle stands (`carAt`, beside the ring, off the street). The mower by the park furthest out, the golf
 * cart by a golf course (or the biggest sports ground far out), the ice-cream van at the end of the dead-end
 * street furthest out. `models`: the ids, in that order. The same places for every player of the town; not on the
 * map until found. Pure.
 */
export function hiddenOf(town, graph, free = () => true, models = ['mower', 'golfbil', 'glassbil', 'kundvagn', 'traktor', 'polis']) {
  const c = town.spawn || { x: 0, z: 0 };
  const far = (x, z) => Math.hypot(x - c.x, z - c.z);
  const centre = (a) => {
    let x = 0;
    let z = 0;
    for (let k = 0; k < a.p.length; k += 2) {
      x += a.p[k];
      z += a.p[k + 1];
    }
    return [x / (a.p.length / 2), z / (a.p.length / 2)];
  };
  const areas = (town.areas || []).filter((a) => a.p && a.p.length >= 6).map((a) => ({ k: a.k, c: centre(a), size: Math.abs(signedArea(a.p)) }));
  const out = [];
  const R = town.radius || 2000;
  const apart = (x, z) => out.every((o) => Math.hypot(o.x - x, o.z - z) > Math.min(900, R * 0.6));
  const place = (model, x, z, reach) => {
    const spot = spotFor(graph, x, z, reach);
    if (!spot || !free(spot.x, spot.z) || !apart(spot.x, spot.z) || far(spot.x, spot.z) < Math.min(700, R * 0.5)) return false;
    // The vehicle: off the street on the side of what it stands by, where there is room.
    const l = Math.hypot(x - spot.x, z - spot.z) || 1;
    const ux = (x - spot.x) / l;
    const uz = (z - spot.z) / l;
    let carAt = null;
    for (const d of [spot.road.w / 2 + 3.5, spot.road.w / 2 + 5.5, spot.road.w / 2 + 2]) {
      const px = spot.x + ux * d;
      const pz = spot.z + uz * d;
      if (free(px, pz)) {
        carAt = { x: px, z: pz, heading: spot.heading + 0.5 };
        break;
      }
    }
    if (!carAt) return false;
    out.push({ id: `hidden:${town.id}:${model}`, kind: 'hidden', model, name: 'Ett gömt fordon', x: carAt.x, z: carAt.z, sx: spot.x, sz: spot.z, heading: spot.heading, road: spot.road, services: ['hiddenDrive'], always: true, carAt });
    return true;
  };
  const tryAreas = (model, kinds, score) => {
    const list = areas.filter((a) => kinds.includes(a.k)).sort((a, b) => score(b) - score(a));
    for (const a of list.slice(0, 40)) if (place(model, a.c[0], a.c[1], 220)) return true;
    return false;
  };
  // The mower: by a park, the further out the better.
  if (!tryAreas(models[0], ['park', 'garden', 'allotments'], (a) => far(a.c[0], a.c[1]))) tryAreas(models[0], ['grass', 'meadow', 'recreation'], (a) => far(a.c[0], a.c[1]));
  // The golf cart: by a golf course, else by the biggest pitch far out.
  if (!tryAreas(models[1], ['golf'], (a) => a.size)) tryAreas(models[1], ['pitch', 'recreation', 'grass', 'meadow'], (a) => far(a.c[0], a.c[1]) + Math.sqrt(a.size));
  // The ice-cream van: at the end of a dead-end street, the furthest out there is.
  const ends = graph.nodes.filter((n) => n.out.length === 1).sort((a, b) => far(b.x, b.z) - far(a.x, a.z));
  for (const n of ends.slice(0, 200)) if (place(models[2], n.x, n.z, 30)) break;
  // The shopping trolley: by the food shop furthest out.
  if (models[3]) {
    const shops = (town.places || town.landmarks || []).filter((p) => p.t === 'supermarket').sort((a, b) => far(b.x, b.z) - far(a.x, a.z));
    for (const p of shops.slice(0, 30)) if (place(models[3], p.x, p.z, 160)) break;
  }
  // The tractor: by a field, the furthest out.
  if (models[4] && !tryAreas(models[4], ['farm'], (a) => far(a.c[0], a.c[1]))) tryAreas(models[4], ['wood', 'meadow', 'grass'], (a) => far(a.c[0], a.c[1]));
  // The police car: at the end of another dead-end street far out, away from all the others.
  if (models[5]) for (const n of ends.slice(0, 400)) if (place(models[5], n.x, n.z, 30)) break;
  return out;
}

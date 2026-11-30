// OpenStreetMap elements (an Overpass answer with `out geom`) into a town file: roads, rails, buildings with a
// height and a colour, parks and water, the landmarks (the station, the shops, the church …), the bounds and the
// spawn. Pure: fetch-town.mjs does the network and the files. The town file's form is docs/state/towns.md; the game
// reads it with src/sim/world.js and src/view/townMesh.js.
import { signedArea, dedupe, distPointSeg, bbox } from '../src/sim/geom.js';
import { unit } from '../src/sim/rand.js';
import { seaAreas } from './sea.mjs';
import { swampAreas } from './swamp.mjs';

export const TOWN_VERSION = 1;

/** Metres east and south of the centre from a latitude and longitude (a flat earth round one town is fine). */
export function projector([lat0, lon0]) {
  const mx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const mz = 110574;
  return {
    toLocal(lat, lon) {
      return [round1((lon - lon0) * mx), round1(-(lat - lat0) * mz)];
    },
    metresPerDegree: { lon: mx, lat: mz },
  };
}

/** The Overpass bounding box [south, west, north, east] of the square of 2 × radius round the centre. */
export function bboxOf([lat, lon], radius) {
  const dLat = radius / 110574;
  const dLon = radius / (111320 * Math.cos((lat * Math.PI) / 180));
  return [lat - dLat, lon - dLon, lat + dLat, lon + dLon];
}

/** The Overpass query for a town: everything the game draws, with geometry. */
export function overpassQuery(cfg) {
  const [s, w, n, e] = bboxOf(cfg.center, cfg.radius);
  return `[out:json][timeout:180][bbox:${s},${w},${n},${e}];
(
  way[highway];
  way[building];
  relation[building][type=multipolygon];
  way[railway~"^(rail|tram|light_rail)$"];
  way[natural=water];
  relation[natural=water][type=multipolygon];
  way[waterway=riverbank];
  way[leisure~"^(park|garden|playground|pitch|track|golf_course|dog_park|nature_reserve|stadium)$"];
  relation[leisure=park][type=multipolygon];
  way[landuse~"^(grass|meadow|forest|orchard|village_green|recreation_ground|cemetery|allotments|farmland|farmyard)$"];
  relation[landuse=forest][type=multipolygon];
  way[natural~"^(wood|scrub|heath|grassland)$"];
  way[amenity=parking];
  node[shop];
  way[shop~"^(car|car_repair|tyres|supermarket)$"];
  node[amenity~"^(fuel|pharmacy|hospital|library|townhall|police|fire_station|cinema|theatre|bank|fast_food|restaurant|cafe|post_office|bus_station|place_of_worship|school|university|college|community_centre|car_wash)$"];
  way[amenity=car_wash];
  node[office=estate_agent];
  node["addr:housenumber"]["addr:street"];
  node[railway~"^(station|halt)$"];
  node[public_transport=station];
  node[tourism~"^(hotel|museum|attraction)$"];
  node[leisure~"^(sports_centre|stadium|swimming_pool|ice_rink)$"];
  way[railway=station];
  way[public_transport=station];
  way[amenity=fuel];
  way[barrier~"^(fence|wall|hedge|retaining_wall|city_wall)$"];
  node[highway~"^(crossing|traffic_signals|bus_stop)$"];
  way[natural~"^(beach|sand)$"];
  relation[natural=beach][type=multipolygon];
  way[leisure=marina];
  node[leisure=marina];
  way[aeroway~"^(aerodrome|terminal)$"];
  node[aeroway~"^(aerodrome|terminal)$"];
);
out geom;`;
}

/**
 * The coastline round a town by the sea (`cfg.sea`), asked for `margin` metres wider than the town so the sea
 * runs on past its edge. The map has no polygon for the sea: tools/sea.mjs makes one from these ways.
 */
export const SEA_MARGIN = 1500;
export function coastQuery(cfg, margin = SEA_MARGIN + 300) {
  const [s, w, n, e] = bboxOf(cfg.center, cfg.radius + margin);
  return `[out:json][timeout:120][bbox:${s},${w},${n},${e}];
way[natural=coastline];
out geom;`;
}

// The roads: highway value → kind, width in metres, drivable. Paths are drawn but count as off the road.
const ROADS = {
  motorway: ['major', 12, true],
  trunk: ['major', 10, true],
  primary: ['major', 10, true],
  secondary: ['major', 9, true],
  tertiary: ['street', 8, true],
  motorway_link: ['major', 8, true],
  trunk_link: ['major', 7, true],
  primary_link: ['major', 7, true],
  secondary_link: ['street', 7, true],
  tertiary_link: ['street', 6, true],
  residential: ['street', 6, true],
  unclassified: ['street', 6, true],
  living_street: ['street', 5, true],
  service: ['service', 4, true],
  pedestrian: ['path', 4, false],
  footway: ['path', 2, false],
  path: ['path', 1.8, false],
  cycleway: ['path', 2.4, false],
  steps: ['path', 1.8, false],
  track: ['path', 2.5, false],
  bridleway: ['path', 2, false],
};

export function classifyRoad(tags, { lanes = false } = {}) {
  const r = ROADS[tags.highway];
  if (!r) return null;
  if (tags.tunnel && tags.tunnel !== 'no') return null;
  let width = r[1];
  // An American town's wide streets (`lanes` in the town's config): the map's count of lanes, 3.3 m each, where
  // that is wider than the kind's usual width. Never over 20 m.
  if (lanes && r[2]) {
    const n = parseInt(tags.lanes, 10);
    if (n >= 2) width = Math.min(20, Math.max(width, Math.round(n * 3.3 * 10) / 10));
  }
  return { kind: r[0], width, drivable: r[2] };
}

// The buildings: a usual height per kind, and a colour group (0..3 homes, 4..5 shops, 6 work, 7 civic).
const HEIGHTS = {
  house: 5.5, detached: 5.5, semidetached_house: 5.5, terrace: 6, bungalow: 3.5, residential: 7, apartments: 12, dormitory: 10,
  commercial: 9, retail: 6, office: 12, hotel: 14, supermarket: 6, kiosk: 3,
  industrial: 8, warehouse: 8, factory: 9, garage: 3, garages: 3, shed: 2.8, hut: 2.8, carport: 2.8, roof: 3.5, service: 3.5,
  greenhouse: 3.5, barn: 7, farm_auxiliary: 5, stable: 4, parking: 9, hangar: 10,
  church: 14, chapel: 8, cathedral: 25, school: 8, kindergarten: 4.5, university: 12, college: 10, hospital: 14, civic: 10,
  public: 10, government: 12, train_station: 9, transportation: 6, sports_hall: 10, sports_centre: 10, fire_station: 8,
  museum: 10, library: 9,
};
const HOME = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'residential', 'apartments', 'dormitory']);
const SHOP = new Set(['commercial', 'retail', 'office', 'hotel', 'supermarket', 'kiosk']);
const WORK = new Set(['industrial', 'warehouse', 'factory', 'garage', 'garages', 'shed', 'hut', 'carport', 'roof', 'service', 'greenhouse', 'barn', 'farm_auxiliary', 'stable', 'parking', 'hangar']);
const CIVIC = new Set(['church', 'chapel', 'cathedral', 'school', 'kindergarten', 'university', 'college', 'hospital', 'civic', 'public', 'government', 'train_station', 'transportation', 'sports_hall', 'sports_centre', 'fire_station', 'museum', 'library']);

/** The height (metres) and colour index of a building from its tags; `area` in m² guesses for a plain "yes". */
export function classifyBuilding(tags, id, area = 100, maxH = 90) {
  const kind = tags.building === 'yes' || !tags.building ? null : tags.building;
  let h = parseMetres(tags.height);
  if (h == null) {
    const levels = parseFloat(tags['building:levels']);
    if (levels > 0) h = levels * 3.2 + 0.6;
  }
  const r = unit(`h${id}`);
  if (h == null) {
    let base = kind && HEIGHTS[kind];
    if (!base) base = area < 60 ? 3 : area < 220 ? 6 : 9;
    h = base * (0.85 + 0.3 * r);
  }
  h = Math.min(maxH, Math.max(2.5, h));
  let c;
  if (kind && HOME.has(kind)) c = Math.floor(unit(`c${id}`) * 4);
  else if (kind && SHOP.has(kind)) c = 4 + Math.floor(unit(`c${id}`) * 2);
  else if (kind && WORK.has(kind)) c = 6;
  else if (kind && CIVIC.has(kind)) c = 7;
  else c = area < 60 ? 6 : Math.floor(unit(`c${id}`) * 4);
  return { h: round1(h), c };
}

function parseMetres(s) {
  if (s == null) return null;
  const v = parseFloat(String(s).replace(',', '.'));
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** What flat thing a way or relation is, from its tags, or null. */
export function classifyArea(tags) {
  if (tags.natural === 'water' || tags.waterway === 'riverbank' || tags.landuse === 'reservoir' || tags.landuse === 'basin') return 'water';
  if (['park', 'garden', 'playground', 'dog_park', 'nature_reserve'].includes(tags.leisure)) return 'park';
  if (['grass', 'meadow', 'village_green', 'recreation_ground', 'cemetery', 'allotments'].includes(tags.landuse)) return 'park';
  if (tags.landuse === 'forest' || tags.landuse === 'orchard' || ['wood', 'scrub', 'heath'].includes(tags.natural)) return 'wood';
  if (tags.natural === 'grassland') return 'park';
  if (tags.natural === 'beach' || tags.natural === 'sand') return 'sand';
  if (['pitch', 'track', 'golf_course', 'stadium'].includes(tags.leisure)) return 'pitch';
  if (tags.amenity === 'parking' && (!tags.parking || tags.parking === 'surface')) return 'parking';
  if (tags.landuse === 'farmland' || tags.landuse === 'farmyard') return 'farm';
  return null;
}

// The landmarks (Robin, 2026-11-04: "obvious landmarks like trainstation, Ica, Willys etc."): a kind, the priority
// (lower first when a town has more than the cap), and the sign's word when the map gives no name (Swedish towns,
// Swedish signs; mine).
const LANDMARKS = {
  station: { pr: 0, word: 'Station' },
  airport: { pr: 0, word: 'Flygplats' }, // a town's airport (Key West, 2026-11-30): where the flights leave from
  supermarket: { pr: 1, word: null }, // a nameless shop is noise, not a landmark
  // The car places (step 5 of the plan): where cars are bought, fixed and washed, and where houses are sold.
  dealer: { pr: 1, word: 'Bilhandlare' },
  garage: { pr: 2, word: 'Bilverkstad' },
  carwash: { pr: 2, word: 'Biltvätt' },
  estate: { pr: 3, word: 'Mäklare' },
  fuel: { pr: 2, word: 'Bensin' },
  pharmacy: { pr: 3, word: 'Apotek' },
  hospital: { pr: 3, word: 'Sjukhus' },
  church: { pr: 4, word: 'Kyrka' },
  school: { pr: 5, word: null }, // a nameless school building is a shed on the grounds
  civic: { pr: 5, word: null },
  hotel: { pr: 6, word: 'Hotell' },
  food: { pr: 6, word: null },
  culture: { pr: 6, word: null },
  sport: { pr: 7, word: null },
  shop: { pr: 8, word: null },
  marina: { pr: 2, word: 'Marina' },
};
// The same words on an English-speaking town's signs (`lang: 'en'` in the town's config; Miami, 2026-11-30).
const WORDS_EN = { station: null, airport: 'Airport', dealer: 'Car dealer', garage: 'Auto repair', carwash: 'Car wash', estate: 'Realtor', fuel: 'Gas', pharmacy: 'Pharmacy', hospital: 'Hospital', church: 'Church', hotel: 'Hotel', marina: 'Marina' };
export const LANDMARK_CAP = 110;

/** The landmark kind and the sign's text for a thing's tags, or null when it is not one worth a sign. */
export function landmarkOf(tags, lang = 'sv') {
  let t = null;
  // (An airport people fly from: not the navy's, not a helicopter pad.)
  if ((tags.aeroway === 'aerodrome' || tags.aeroway === 'terminal') && !tags.military && tags.landuse !== 'military' && tags['aerodrome:type'] !== 'military' && tags.access !== 'private') t = 'airport';
  else if (tags.railway === 'station' || tags.railway === 'halt' || tags.public_transport === 'station' || tags.building === 'train_station') t = 'station';
  else if (tags.shop === 'car') t = 'dealer';
  else if (tags.shop === 'car_repair' || tags.shop === 'tyres') t = 'garage';
  else if (tags.amenity === 'car_wash') t = 'carwash';
  else if (tags.office === 'estate_agent') t = 'estate';
  // (Where the airboats go out from in the marsh: a boat station's own place, as a marina is.)
  else if (tags.leisure === 'marina' || (tags.tourism === 'attraction' && /airboat/i.test(tags.name || ''))) t = 'marina';
  else if (['supermarket', 'convenience', 'department_store', 'mall'].includes(tags.shop)) t = 'supermarket';
  else if (tags.shop) t = ['alcohol', 'doityourself', 'hardware', 'furniture', 'sports', 'electronics', 'clothes', 'kiosk', 'bakery'].includes(tags.shop) ? 'shop' : null;
  else if (tags.amenity === 'fuel') t = 'fuel';
  else if (tags.amenity === 'pharmacy') t = 'pharmacy';
  else if (tags.amenity === 'hospital' || tags.building === 'hospital') t = 'hospital';
  else if (tags.amenity === 'place_of_worship' || ['church', 'chapel', 'cathedral'].includes(tags.building)) t = 'church';
  else if (['school', 'university', 'college'].includes(tags.amenity) || ['school', 'university', 'college'].includes(tags.building)) t = 'school';
  else if (['library', 'townhall', 'police', 'fire_station', 'post_office', 'bus_station', 'community_centre', 'bank'].includes(tags.amenity)) t = 'civic';
  else if (['cinema', 'theatre'].includes(tags.amenity) || ['museum', 'attraction'].includes(tags.tourism)) t = 'culture';
  else if (['fast_food', 'restaurant', 'cafe'].includes(tags.amenity)) t = 'food';
  else if (tags.tourism === 'hotel' || tags.building === 'hotel') t = 'hotel';
  else if (['sports_centre', 'stadium', 'swimming_pool', 'ice_rink'].includes(tags.leisure) || ['sports_hall', 'sports_centre'].includes(tags.building)) t = 'sport';
  if (!t) return null;
  const name = tags.brand || tags.name || tags['name:sv'] || null;
  // (A nameless station in an American town is a stop of the elevated railway: no sign.)
  const label = name || (lang === 'en' && t in WORDS_EN ? WORDS_EN[t] : LANDMARKS[t].word);
  if (!label) return null;
  const n = shorten(label);
  return { t, n, pr: LANDMARKS[t].pr, cut: n !== label };
}

/** A sign holds about 24 characters: a long name keeps its first words, never ending on "i", "av", "och". */
function shorten(label) {
  let s = String(label).trim();
  if (s.length <= 24) return s;
  const words = s.split(/\s+/);
  const kept = [words[0]];
  for (let i = 1; i < words.length && (kept.join(' ') + ' ' + words[i]).length <= 24; i++) kept.push(words[i]);
  while (kept.length > 1 && kept[kept.length - 1].replace(/[,.]$/, '').length <= 3) kept.pop();
  s = kept.join(' ').replace(/[,.]$/, '');
  return s.length > 24 ? s.slice(0, 23) + '…' : s;
}

/**
 * Moves every building corner that lies inside a drivable road (within its half width and 0.3 m) out to that edge,
 * along the road's normal. Bridges are left alone (a building may stand under one). Returns how many corners moved.
 */
export function clearStreets(buildings, roads) {
  const cell = 20;
  const grid = new Map();
  const segs = [];
  for (const r of roads) {
    if (!r.d || r.b) continue;
    const half = r.w / 2 + 0.3;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const s = { ax: r.p[i], az: r.p[i + 1], bx: r.p[i + 2], bz: r.p[i + 3], half };
      segs.push(s);
      const x0 = Math.floor((Math.min(s.ax, s.bx) - half) / cell);
      const x1 = Math.floor((Math.max(s.ax, s.bx) + half) / cell);
      const z0 = Math.floor((Math.min(s.az, s.bz) - half) / cell);
      const z1 = Math.floor((Math.max(s.az, s.bz) + half) / cell);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const k = `${cx},${cz}`;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(s);
        }
      }
    }
  }
  let moved = 0;
  for (const b of buildings) {
    const p = b.p;
    for (let i = 0; i < p.length; i += 2) {
      // A few rounds: pushed out of one road, a corner may land in another (a corner at a crossing).
      for (let round = 0; round < 3; round++) {
        const list = grid.get(`${Math.floor(p[i] / cell)},${Math.floor(p[i + 1] / cell)}`) || [];
        let worst = null;
        for (const s of list) {
          const c = distPointSeg(p[i], p[i + 1], s.ax, s.az, s.bx, s.bz);
          if (c.d < s.half && (!worst || s.half - c.d > worst.depth)) worst = { c, s, depth: s.half - c.d };
        }
        if (!worst) break;
        const { c, s } = worst;
        let nx = p[i] - c.cx;
        let nz = p[i + 1] - c.cz;
        let l = Math.hypot(nx, nz);
        if (l < 0.05) {
          // On the middle line itself: out to the side the building's middle is on.
          const dx = s.bx - s.ax;
          const dz = s.bz - s.az;
          const dl = Math.hypot(dx, dz) || 1;
          nx = -dz / dl;
          nz = dx / dl;
          const [mx, mz] = centroid(p);
          if ((mx - c.cx) * nx + (mz - c.cz) * nz < 0) {
            nx = -nx;
            nz = -nz;
          }
          l = 1;
        }
        p[i] = round1(c.cx + (nx / l) * s.half);
        p[i + 1] = round1(c.cz + (nz / l) * s.half);
        moved++;
      }
    }
  }
  return moved;
}

/** "Östra Promenaden 9" from a thing's address tags, or null. */
export function addressOf(tags, numberFirst = false) {
  const street = tags['addr:street'];
  const nr = tags['addr:housenumber'];
  if (!street || !nr) return null;
  const n = String(nr).split(/[;,]/)[0].trim();
  // An American address has its number first ("1020 Ocean Drive").
  return numberFirst ? `${n} ${street}` : `${street} ${n}`;
}

/** 1 when a road is one-way along its points, -1 when against them, 0 when both ways. */
export function onewayOf(tags) {
  const o = tags.oneway;
  if (o === 'yes' || o === 'true' || o === '1') return 1;
  if (o === '-1' || o === 'reverse') return -1;
  if (o === 'no') return 0;
  if (tags.junction === 'roundabout' || tags.junction === 'circular' || tags.highway === 'motorway') return 1;
  return 0;
}

function reversePoints(p) {
  const out = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i], p[i + 1]);
  return out;
}

const RAIL = new Set(['rail', 'tram', 'light_rail']);
// The barriers the car cannot cross: the map's value → the kind drawn (fence, hedge, wall).
const BARRIERS = { fence: 'fence', hedge: 'hedge', wall: 'wall', retaining_wall: 'wall', city_wall: 'wall' };
// The street's small things, from the map's points: the value → the kind drawn.
const SPOTS = { crossing: 'crossing', traffic_signals: 'signal', bus_stop: 'bus' };

/** Chains the member ways of a multipolygon into closed rings, outer and inner, in (lat, lon). */
export function assembleRings(members) {
  const byRole = { outer: [], inner: [] };
  for (const m of members || []) {
    if (m.type !== 'way' || !m.geometry || m.geometry.length < 2) continue;
    const role = m.role === 'inner' ? 'inner' : 'outer';
    byRole[role].push(m.geometry.map((g) => [g.lat, g.lon]));
  }
  return { outers: chain(byRole.outer), inners: chain(byRole.inner) };
}

function chain(segments) {
  const pool = segments.map((s) => s.slice());
  const rings = [];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (pool.length) {
    const ring = pool.pop();
    let guard = 0;
    while (!same(ring[0], ring[ring.length - 1]) && guard++ < 5000) {
      const end = ring[ring.length - 1];
      let found = -1;
      let reverse = false;
      for (let i = 0; i < pool.length; i++) {
        if (same(pool[i][0], end)) {
          found = i;
          break;
        }
        if (same(pool[i][pool[i].length - 1], end)) {
          found = i;
          reverse = true;
          break;
        }
      }
      if (found < 0) break;
      const next = pool.splice(found, 1)[0];
      if (reverse) next.reverse();
      for (let i = 1; i < next.length; i++) ring.push(next[i]);
    }
    if (same(ring[0], ring[ring.length - 1]) && ring.length >= 4) rings.push(ring.slice(0, -1));
  }
  return rings;
}

function toFlat(points, proj) {
  const out = [];
  for (const [lat, lon] of points) out.push(...proj.toLocal(lat, lon));
  return dedupe(out);
}

/** A closed way's points as a ring (the repeated last point dropped), or null if it is not closed. */
function wayRing(el, pts) {
  const g = el.geometry;
  const closed = g.length >= 4 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
  if (!closed) return null;
  const ring = pts.slice(0, -2);
  return ring.length >= 6 ? ring : null;
}

function pointInRingFlat(px, pz, p) {
  let inside = false;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[2 * i];
    const zi = p[2 * i + 1];
    const xj = p[2 * j];
    const zj = p[2 * j + 1];
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function centroid(p) {
  let x = 0;
  let z = 0;
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    x += p[2 * i];
    z += p[2 * i + 1];
  }
  return [round1(x / n), round1(z / n)];
}

/** The elements of an Overpass answer into a town file. */
export function processOsm(elements, cfg, { fetched = null, coast = null } = {}) {
  const proj = projector(cfg.center);
  const lang = cfg.lang || 'sv';
  const numberFirst = lang === 'en';
  const maxH = cfg.maxHeight || 90;
  const roads = [];
  const rails = [];
  const buildings = [];
  const areas = [];
  const barriers = []; // the fences, hedges and walls: drawn thin, and walls for the car
  const spots = []; // the street's small things: zebra crossings, traffic lights, bus stops
  const marks = []; // { n, t, pr, x, z, b } with b the building's index or -1
  const points = []; // landmark nodes and non-building landmark ways, placed after the buildings are known

  const addresses = []; // { a, x, z }: the address points, put on the building they stand in
  const addBuilding = (tags, id, outer, holes) => {
    const b = { ...classifyBuilding(tags, id, Math.abs(signedArea(outer)), maxH), p: outer };
    if (holes && holes.length) b.i = holes;
    const a = addressOf(tags, numberFirst);
    if (a) b.a = a;
    // An open roof: a petrol station's canopy, a carport, a shelter's roof. `o` is its underside (the map's
    // min_height, else 0.6 m under its top); the game draws a slab on posts and the car drives under it. A part of
    // a building mapped from higher up stays a block from the ground, as before.
    const mh = parseMetres(tags.min_height);
    if (tags.building === 'roof' || tags.building === 'carport') {
      b.o = round1(mh != null && mh >= 2 ? mh : Math.max(2.4, b.h - 0.6));
      b.h = round1(Math.max(b.h, b.o + 0.4));
    }
    const lm = landmarkOf(tags, lang);
    if (lm) {
      b.n = lm.n;
      b.t = lm.t;
      const [x, z] = centroid(outer);
      marks.push({ n: lm.n, t: lm.t, pr: lm.pr, cut: lm.cut, x, z, b: buildings.length });
    }
    buildings.push(b);
  };

  const addRelationRings = (el, make) => {
    const { outers, inners } = assembleRings(el.members);
    for (const o of outers) {
      const outer = toFlat(o, proj);
      if (outer.length < 6) continue;
      const holes = inners.map((i) => toFlat(i, proj)).filter((i) => i.length >= 6 && pointInRingFlat(i[0], i[1], outer));
      make(outer, holes);
    }
  };

  for (const el of elements) {
    const tags = el.tags || {};
    if (el.type === 'node') {
      if (!Number.isFinite(el.lat)) continue;
      const [x, z] = proj.toLocal(el.lat, el.lon);
      if (SPOTS[tags.highway]) spots.push({ k: SPOTS[tags.highway], x, z });
      const a = addressOf(tags, numberFirst);
      if (a) addresses.push({ a, x, z });
      const lm = landmarkOf(tags, lang);
      if (lm) points.push({ ...lm, x, z });
    } else if (el.type === 'way') {
      if (!el.geometry || el.geometry.length < 2) continue;
      const pts = toFlat(el.geometry.map((g) => [g.lat, g.lon]), proj);
      if (pts.length < 4) continue;
      const ring = wayRing(el, pts);
      if (tags.highway) {
        if (tags.area === 'yes' && ring) {
          areas.push({ k: 'plaza', p: ring });
          continue;
        }
        const r = classifyRoad(tags, { lanes: !!cfg.lanes });
        if (!r) continue;
        // A town whose every pavement is mapped as its own way (Miami): those are left out, the game lays its own.
        if (cfg.noSidewalks && tags.highway === 'footway' && (tags.footway === 'sidewalk' || tags.footway === 'crossing')) continue;
        const one = r.drivable ? onewayOf(tags) : 0;
        // A one-way street runs along its points (o: 1); one drawn against its traffic is turned round.
        const road = { k: r.kind, w: r.width, d: r.drivable ? 1 : 0, p: one < 0 ? reversePoints(pts) : pts };
        if (one) road.o = 1;
        if (tags.junction === 'roundabout' || tags.junction === 'circular') road.r = 1;
        if (tags.name) road.n = tags.name;
        if (tags.bridge && tags.bridge !== 'no') road.b = 1; // a bridge: flat between its ends, over the water
        roads.push(road);
        continue;
      }
      if (RAIL.has(tags.railway)) {
        if (cfg.noRails && cfg.noRails.includes(tags.railway)) continue;
        const rail = { k: tags.railway === 'tram' ? 'tram' : 'rail', p: pts };
        if (tags.bridge && tags.bridge !== 'no') rail.b = 1;
        rails.push(rail);
        continue;
      }
      if (BARRIERS[tags.barrier] && !tags.building) {
        barriers.push({ k: BARRIERS[tags.barrier], p: pts });
        continue;
      }
      if (tags.building && tags.building !== 'no' && ring) {
        addBuilding(tags, el.id, ring, null);
        continue;
      }
      const a = classifyArea(tags);
      if (a && ring) areas.push({ k: a, p: ring });
      const lm = landmarkOf(tags, lang);
      if (lm) {
        const [x, z] = ring ? centroid(ring) : [pts[Math.floor(pts.length / 4) * 2], pts[Math.floor(pts.length / 4) * 2 + 1]];
        points.push({ ...lm, x, z });
      }
    } else if (el.type === 'relation') {
      if (tags.building && tags.building !== 'no') {
        addRelationRings(el, (outer, holes) => addBuilding(tags, el.id, outer, holes));
      } else {
        const a = classifyArea(tags);
        if (a) {
          addRelationRings(el, (outer, holes) => {
            const item = { k: a, p: outer };
            if (holes.length) item.i = holes;
            areas.push(item);
          });
        }
      }
    }
  }

  // Buildings traced from aerial photos often reach a metre or two into the street: a wall in the lane the car runs
  // into, a house drawn over the road. Every corner inside a drivable road (to its kerb) moves back to the kerb.
  const clearedCorners = clearStreets(buildings, roads);
  // The landmark points: into the building they stand in, if it has no sign yet; else a sign of their own.
  const boxes = buildings.map((b) => bbox(b.p));
  // The address points: the first one in a building without its own address names it (Swedish homes carry the
  // address on the entrance, not on the building).
  for (const ad of addresses) {
    for (let i = 0; i < buildings.length; i++) {
      const box = boxes[i];
      if (ad.x < box.minX || ad.x > box.maxX || ad.z < box.minZ || ad.z > box.maxZ) continue;
      if (pointInRingFlat(ad.x, ad.z, buildings[i].p)) {
        if (!buildings[i].a) buildings[i].a = ad.a;
        break;
      }
    }
  }
  // A place in the marsh has houses and not one address on the map (`houseNumbers` in its config: the Everglades).
  // Each house by a named road gets a number on it, counted from the map's east edge as the county counts along
  // the Trail (`from` there, one more every `per` metres west), even to the south of the road and odd to the
  // north. Made up, and close to the real ones.
  if (cfg.houseNumbers) {
    const used = new Set(buildings.filter((b) => b.a).map((b) => b.a));
    const named = roads.filter((r) => r.d && r.n && r.k !== 'service');
    for (const b of buildings) {
      if (b.a || b.o) continue;
      const [x, z] = centroid(b.p);
      let best = null;
      let bestD = 170;
      let south = true;
      for (const r of named) {
        for (let i = 2; i < r.p.length; i += 2) {
          const d = distPointSeg(x, z, r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]).d;
          if (d >= bestD) continue;
          bestD = d;
          best = r;
          south = z > (r.p[i - 1] + r.p[i + 1]) / 2;
        }
      }
      if (!best) continue;
      let n = Math.round(cfg.houseNumbers.from + (cfg.radius - x) / cfg.houseNumbers.per);
      if ((n % 2 === 0) !== south) n += 1;
      let a = numberFirst ? `${n} ${best.n}` : `${best.n} ${n}`;
      while (used.has(a)) {
        n += 2;
        a = numberFirst ? `${n} ${best.n}` : `${best.n} ${n}`;
      }
      used.add(a);
      b.a = a;
    }
  }
  for (const pt of points) {
    let bi = -1;
    for (let i = 0; i < buildings.length; i++) {
      const box = boxes[i];
      if (pt.x < box.minX || pt.x > box.maxX || pt.z < box.minZ || pt.z > box.maxZ) continue;
      if (pointInRingFlat(pt.x, pt.z, buildings[i].p)) {
        bi = i;
        break;
      }
    }
    if (bi >= 0) {
      const b = buildings[bi];
      if (b.n) {
        if (b.n.toLowerCase() === pt.n.toLowerCase() || b.t === pt.t) {
          // The building already says it; a whole name beats a cut one ("Norrköping C" over "Norrköpings …").
          const mine = marks.find((m) => m.b === bi);
          if (mine && mine.cut && !pt.cut) {
            mine.n = pt.n;
            mine.cut = false;
            b.n = pt.n;
          }
          continue;
        }
        marks.push({ n: pt.n, t: pt.t, pr: pt.pr, cut: pt.cut, x: pt.x, z: pt.z, b: -1 });
        continue;
      }
      b.n = pt.n;
      b.t = pt.t;
      const [x, z] = centroid(b.p);
      marks.push({ n: pt.n, t: pt.t, pr: pt.pr, cut: pt.cut, x, z, b: bi });
    } else {
      marks.push({ n: pt.n, t: pt.t, pr: pt.pr, cut: pt.cut, x: pt.x, z: pt.z, b: -1 });
    }
  }
  // The same sign twice within 60 m (a node and an area for one shop) is one sign, and a station is one sign within
  // 200 m whatever its names (the node, the building and the area are all "the station"); the one on a building wins.
  marks.sort((a, b) => a.pr - b.pr || (a.b >= 0 ? -1 : 1) - (b.b >= 0 ? -1 : 1));
  const landmarks = [];
  for (const m of marks) {
    const twin = landmarks.find((k) => {
      const d = Math.hypot(k.x - m.x, k.z - m.z);
      // (An airport is one place however many of its buildings carry the name.)
      return (k.n.toLowerCase() === m.n.toLowerCase() && d < 60) || (k.t === 'station' && m.t === 'station' && d < 200) || (k.t === 'airport' && m.t === 'airport' && d < 2500);
    });
    if (twin) {
      // (An airport's own name beats its terminal's bare "Airport".)
      if (twin.t === 'airport' && m.t === 'airport' && m.n.length > twin.n.length) {
        twin.n = m.n;
        if (twin.b >= 0) buildings[twin.b].n = m.n;
      } else if (twin.cut && !m.cut) {
        twin.n = m.n;
        twin.cut = false;
        if (twin.b >= 0) buildings[twin.b].n = m.n;
      }
      continue;
    }
    landmarks.push(m);
  }
  // An airport whose terminal has no name on the map takes the one the town's config gives (`airport`).
  if (cfg.airport) {
    for (const m of landmarks) {
      if (m.t !== 'airport' || (m.n !== 'Airport' && m.n !== 'Flygplats')) continue;
      m.n = cfg.airport;
      if (m.b >= 0) buildings[m.b].n = cfg.airport;
    }
  }
  const kept = landmarks.slice(0, Math.round(LANDMARK_CAP * Math.max(1, ((cfg.radius * 2) ** 2) / 5e6))).map(({ n, t, x, z, b }) => ({ n, t, x, z, b }));
  // Every named place, signed or not (the jobs start and end at them: a café's food, a shop's parcel), up to 300.
  // A big town has room for more of everything capped below (the caps were set for 5 km²).
  const roomy = Math.max(1, ((cfg.radius * 2) ** 2) / 5e6);
  const places = landmarks.slice(0, Math.round(300 * roomy)).map(({ n, t, x, z }) => ({ n, t, x: round1(x), z: round1(z) }));
  const keptBuildings = new Set(kept.filter((m) => m.b >= 0).map((m) => m.b));
  buildings.forEach((b, i) => {
    if (b.n && !keptBuildings.has(i)) {
      delete b.n;
      delete b.t;
    }
  });

  const half = cfg.radius;
  const bounds = { minX: -half, maxX: half, minZ: -half, maxZ: half };
  // The start: the street nearest the centre, or nearest the place the config names (`spawn: [lat, lon]`).
  const spawn = pickSpawn(roads, cfg.spawn ? proj.toLocal(cfg.spawn[0], cfg.spawn[1]) : [0, 0]);

  // The sea (`coast`: the coastline ways of a town by the sea): the town's square and SEA_MARGIN beyond it, as
  // water with the islands as holes. Put first, so the lakes and canals of the map are painted over it.
  let seaDropped = 0;
  if (coast) {
    const ways = [];
    for (const el of coast) {
      if (el.type !== 'way' || !el.geometry || el.geometry.length < 2 || !(el.tags && el.tags.natural === 'coastline')) continue;
      ways.push(el.geometry.map((g) => proj.toLocal(g.lat, g.lon)));
    }
    const m = half + SEA_MARGIN;
    const sea = seaAreas(ways, { minX: -m, maxX: m, minZ: -m, maxZ: m });
    seaDropped = sea.dropped;
    areas.unshift(...sea.areas);
  }

  // A town in the marsh (`swamp`): the map's own waters (ponds, canals, the airboats' trails) become open pools
  // in it, and the marsh itself is made (tools/swamp.mjs): water wherever there is no bank, yard or wood.
  let swamp = null;
  if (cfg.swamp) {
    const m = half + SEA_MARGIN;
    for (const a of areas) if (a.k === 'water') a.k = 'pool';
    const made = swampAreas({ roads, buildings, areas }, { minX: -m, maxX: m, minZ: -m, maxZ: m }, bounds, { seed: cfg.id });
    swamp = { islands: made.islands, hammocks: made.hammocks };
    areas.unshift(...made.areas);
  }

  return {
    v: TOWN_VERSION,
    id: cfg.id,
    name: cfg.name,
    country: cfg.country,
    ...(cfg.lang ? { lang: cfg.lang } : {}),
    ...(cfg.look ? { look: cfg.look } : {}),
    ...(maxH !== 90 ? { maxHeight: maxH } : {}),
    ...(coast ? { sea: { areas: areas.filter((a) => a.sea).length, dropped: seaDropped } } : {}),
    ...(swamp ? { swamp } : {}),
    ...(cfg.only ? { only: cfg.only } : {}),
    center: cfg.center,
    radius: cfg.radius,
    bounds,
    spawn,
    // The roads to other towns (`gates` in the config): where he drives out (x, z) and where he comes in (ix, iz).
    ...(cfg.gates ? { gates: cfg.gates.map((g) => { const [x, z] = proj.toLocal(g.out[0], g.out[1]); const [ix, iz] = proj.toLocal(g.in[0], g.in[1]); return { to: g.to, x, z, ix, iz }; }) } : {}),
    roads,
    rails,
    buildings,
    areas,
    barriers,
    spots: spots.slice(0, Math.round(600 * roomy)),
    landmarks: kept,
    places,
    stats: { clearedCorners, roads: roads.length, drivable: roads.filter((r) => r.d).length, oneway: roads.filter((r) => r.o).length, rails: rails.length, buildings: buildings.length, addresses: buildings.filter((b) => b.a).length, areas: areas.length, barriers: barriers.length, spots: Math.min(spots.length, Math.round(600 * roomy)), landmarks: kept.length, places: places.length },
    source: 'OpenStreetMap via the Overpass API',
    attribution: '© OpenStreetMap contributors (ODbL)',
    fetched,
  };
}

/** The spawn: on the drivable street whose middle is closest to the centre, heading along it. */
export function pickSpawn(roads, [cx, cz] = [0, 0]) {
  let best = null;
  let bestD = Infinity;
  for (const r of roads) {
    if (!r.d || r.k === 'service') continue;
    const p = r.p;
    for (let i = 2; i < p.length; i += 2) {
      const mx = (p[i - 2] + p[i]) / 2;
      const mz = (p[i - 1] + p[i + 1]) / 2;
      const d = Math.hypot(mx - cx, mz - cz);
      if (d < bestD) {
        bestD = d;
        const dx = p[i] - p[i - 2];
        const dz = p[i + 1] - p[i - 1];
        best = { x: round1(mx), z: round1(mz), heading: round3(Math.atan2(dx, -dz)), road: r.n || null };
      }
    }
  }
  return best || { x: 0, z: 0, heading: 0, road: null };
}

function round1(v) {
  return Math.round(v * 10) / 10 + 0; // + 0 turns a -0 into 0
}

function round3(v) {
  return Math.round(v * 1000) / 1000 + 0;
}

// distPointSeg is re-exported for the tests that check a spawn sits on its road.
export { distPointSeg };

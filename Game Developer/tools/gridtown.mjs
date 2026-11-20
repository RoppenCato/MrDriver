// A made-up town, from numbers: streets in a grid, blocks of houses with yards, a park with a pond, a square, a
// station on a railway, gentle hills. It is here to prove that the game plays any map in the form of
// docs/map-format.md, not only towns from OpenStreetMap (Robin, 2026-11-20: "the system needs to be separated from
// the maps so that any maps can be used"), and it is a small, quick town to test in. Pure and seeded: the same
// numbers give the same town. Every name in it is made up (mine, Arthur, GD).

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STREETS_EW = ['Norra vägen', 'Skolgatan', 'Kungsgatan', 'Storgatan', 'Drottninggatan', 'Parkgatan', 'Södra vägen', 'Åvägen', 'Bruksgatan'];
const STREETS_NS = ['Västra allén', 'Björkgatan', 'Smedjegatan', 'Torggatan', 'Lindgatan', 'Kvarngatan', 'Östra allén', 'Ringvägen', 'Ängsvägen'];
const r1 = (v) => Math.round(v * 10) / 10;
const rect = (x0, z0, x1, z1) => [r1(x0), r1(z0), r1(x1), r1(z0), r1(x1), r1(z1), r1(x0), r1(z1)];

/**
 * The town for `cfg`: { id, name, country?, seed?, blocks? (a side, 4 to 8), pitch? (metres from street to street) }.
 * Returns a map file's object (version 1).
 */
export function makeGridTown(cfg) {
  const rng = mulberry32(cfg.seed || 7);
  const N = Math.max(4, Math.min(8, cfg.blocks || 6));
  const P = cfg.pitch || 100;
  const half = (N * P) / 2;
  const line = (i) => (i - N / 2) * P;
  const mid = Math.floor(N / 2);
  const roads = [];
  const buildings = [];
  const areas = [];
  const spots = [];
  const landmarks = [];
  const rails = [];

  // The streets: one line each across the town, with a point at every crossing so they join.
  for (let j = 0; j <= N; j++) {
    const big = j === mid;
    const p = [];
    for (let i = 0; i <= N; i++) p.push(line(i), line(j));
    roads.push({ k: big ? 'major' : 'street', w: big ? 10 : 7, d: 1, n: STREETS_EW[j % STREETS_EW.length], p });
  }
  for (let i = 0; i <= N; i++) {
    const big = i === mid;
    const p = [];
    for (let j = 0; j <= N; j++) p.push(line(i), line(j));
    roads.push({ k: big ? 'major' : 'street', w: big ? 10 : 7, d: 1, n: STREETS_NS[i % STREETS_NS.length], p });
  }
  // Two roads out of town, so it does not end at a kerb.
  roads.push({ k: 'major', w: 10, d: 1, n: STREETS_EW[mid], p: [line(N), line(mid), half + 150, line(mid)] });
  roads.push({ k: 'major', w: 10, d: 1, n: STREETS_EW[mid], p: [-half - 150, line(mid), line(0), line(mid)] });

  // Zebra crossings where streets meet the two big ones; lights in the very middle.
  for (let k = 0; k <= N; k++) {
    if (k === mid) continue;
    spots.push({ k: 'crossing', x: line(k) + 9, z: line(mid) }, { k: 'crossing', x: line(mid), z: line(k) + 9 });
  }
  spots.push({ k: 'signal', x: line(mid), z: line(mid) });

  // What each block is: the park, the square, houses round a yard, or small houses at the edge.
  const kindOf = new Map();
  const key = (i, j) => `${i},${j}`;
  kindOf.set(key(mid, mid), 'square');
  kindOf.set(key(mid - 1, mid - 1), 'park');
  if (N >= 6) kindOf.set(key(mid + 1, mid - 2 < 0 ? 0 : mid - 2), 'park');
  const numbers = new Map(); // street name → the next house number on it
  const addressOn = (street) => {
    const n = (numbers.get(street) || 0) + 1;
    numbers.set(street, n);
    return `${street} ${n}`;
  };
  const house = (x0, z0, x1, z1, h, c, street) => {
    buildings.push({ h: r1(h), c, p: rect(x0, z0, x1, z1), a: addressOn(street) });
    return buildings.length - 1;
  };
  const sign = (b, n, t) => {
    const p = buildings[b].p;
    Object.assign(buildings[b], { n, t });
    landmarks.push({ n, t, x: r1((p[0] + p[2]) / 2), z: r1((p[1] + p[5]) / 2), b });
  };
  const wanted = [
    ['Matboden', 'supermarket'], ['Apoteket Svalan', 'pharmacy'], ['Stadshotellet', 'hotel'], ['Rutskolan', 'school'],
    ['Café Kringlan', 'food'], ['Pizzeria Fyrkanten', 'food'], ['Grillen på hörnet', 'food'], ['Biblioteket', 'culture'],
  ];
  const inset = 9.5; // from a street's middle to a house's wall: the road's half and a pavement
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x0 = line(i) + inset + (i === mid ? 1.5 : 0);
      const x1 = line(i + 1) - inset - (i + 1 === mid ? 1.5 : 0);
      const z0 = line(j) + inset + (j === mid ? 1.5 : 0);
      const z1 = line(j + 1) - inset - (j + 1 === mid ? 1.5 : 0);
      const north = STREETS_EW[j % STREETS_EW.length];
      const south = STREETS_EW[(j + 1) % STREETS_EW.length];
      const west = STREETS_NS[i % STREETS_NS.length];
      const east = STREETS_NS[(i + 1) % STREETS_NS.length];
      const kind = kindOf.get(key(i, j)) || (i === 0 || j === 0 || i === N - 1 || j === N - 1 ? 'villas' : 'houses');
      const centre = 1 - Math.min(1, Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2));
      if (kind === 'park') {
        areas.push({ k: 'park', p: rect(x0, z0, x1, z1) });
        areas.push({ k: 'wood', p: rect(x0 + 6, z0 + 6, x0 + 30, z1 - 8) });
        // A pond, eight-sided.
        const cx = (x0 + x1) / 2 + 12;
        const cz = (z0 + z1) / 2;
        const pond = [];
        for (let a = 0; a < 8; a++) pond.push(r1(cx + Math.cos((a / 8) * Math.PI * 2) * 15), r1(cz + Math.sin((a / 8) * Math.PI * 2) * 11));
        areas.push({ k: 'water', p: pond });
        continue;
      }
      if (kind === 'square') {
        areas.push({ k: 'plaza', p: rect(x0, z0, x1, z1 - 34) });
        areas.push({ k: 'parking', p: rect(x0 + 2, z1 - 30, x1 - 2, z1 - 2) });
        const b = house(x0 + 4, z0 + 4, x0 + 30, z0 + 22, 9, 7, north);
        sign(b, 'Stadshuset', 'civic');
        continue;
      }
      if (kind === 'villas') {
        // Four small houses with gardens.
        areas.push({ k: 'park', p: rect(x0, z0, x1, z1) });
        const w = 11 + rng() * 3;
        const d = 9 + rng() * 3;
        house(x0 + 5, z0 + 5, x0 + 5 + w, z0 + 5 + d, 5 + rng() * 1.5, Math.floor(rng() * 4), north);
        house(x1 - 5 - w, z0 + 5, x1 - 5, z0 + 5 + d, 5 + rng() * 1.5, Math.floor(rng() * 4), north);
        house(x0 + 5, z1 - 5 - d, x0 + 5 + w, z1 - 5, 5 + rng() * 1.5, Math.floor(rng() * 4), south);
        house(x1 - 5 - w, z1 - 5 - d, x1 - 5, z1 - 5, 5 + rng() * 1.5, Math.floor(rng() * 4), south);
        continue;
      }
      // Houses round a yard: a row to the north and one to the south, one each to the west and the east.
      const deep = 13;
      const tall = () => r1(6.5 + centre * 10 + rng() * 4);
      const shop = () => (rng() < 0.35 ? 4 + Math.floor(rng() * 2) : Math.floor(rng() * 4));
      const row = (za, zb, street) => {
        const parts = rng() < 0.5 ? 2 : 3;
        const w = (x1 - x0 - (parts - 1) * 4) / parts;
        for (let k = 0; k < parts; k++) {
          const b = house(x0 + k * (w + 4), za, x0 + k * (w + 4) + w, zb, tall(), shop(), street);
          if (wanted.length && rng() < 0.3) sign(b, ...wanted.shift());
        }
      };
      row(z0, z0 + deep, north);
      row(z1 - deep, z1, south);
      house(x0, z0 + deep + 4, x0 + deep, z1 - deep - 4, tall(), shop(), west);
      house(x1 - deep, z0 + deep + 4, x1, z1 - deep - 4, tall(), shop(), east);
      areas.push({ k: rng() < 0.5 ? 'parking' : 'park', p: rect(x0 + deep + 3, z0 + deep + 3, x1 - deep - 3, z1 - deep - 3) });
    }
  }
  // Whatever was not given a house yet goes on the first plain ones.
  for (let b = 0; wanted.length && b < buildings.length; b++) {
    if (!buildings[b].n && buildings[b].h > 6.4) sign(b, ...wanted.shift());
  }

  // The railway north of the town, the station beside it, and a road up to it.
  const railZ = -half - 46;
  rails.push({ k: 'rail', p: [-half - 240, railZ, half + 240, railZ] }, { k: 'rail', p: [-half - 240, railZ - 4, half + 240, railZ - 4] });
  roads.push({ k: 'street', w: 7, d: 1, n: 'Stationsgatan', p: [line(mid), line(0), line(mid), railZ + 26] });
  const st = house(line(mid) + 10, railZ + 8, line(mid) + 44, railZ + 20, 7.5, 7, 'Stationsgatan');
  sign(st, `${cfg.name} C`, 'station');

  // Fields and woods round the town.
  const out = half + 150;
  areas.push({ k: 'farm', p: rect(-out, half + 12, out, out) });
  areas.push({ k: 'farm', p: rect(half + 12, -half, out, half - 20) });
  areas.push({ k: 'wood', p: rect(-out, -half, -half - 12, half) });

  // Gentle hills: a point every 10 m, 240 m past the bounds, in decimetres.
  const bounds = { minX: -half - 160, maxX: half + 160, minZ: -half - 160, maxZ: half + 160 };
  const step = 10;
  const x0 = bounds.minX - 240;
  const z0 = bounds.minZ - 240;
  const cols = Math.round((bounds.maxX + 240 - x0) / step) + 1;
  const rows = Math.round((bounds.maxZ + 240 - z0) / step) + 1;
  const grid = new Int16Array(cols * rows);
  let min = Infinity;
  let max = -Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * step;
      const z = z0 + r * step;
      const h = 14 + 4.5 * Math.sin(x / 170) * Math.cos(z / 210) + 2.5 * Math.sin((x + z) / 120);
      grid[r * cols + c] = Math.round(h * 10);
      min = Math.min(min, h);
      max = Math.max(max, h);
    }
  }
  const terrain = { x0, z0, step, cols, rows, h: Buffer.from(grid.buffer).toString('base64'), min: r1(min), max: r1(max), source: 'made up' };

  const places = landmarks.map((m) => ({ n: m.n, t: m.t, x: m.x, z: m.z }));
  return {
    v: 1,
    id: cfg.id,
    name: cfg.name,
    country: cfg.country || '',
    kind: 'made-up',
    radius: Math.round(half + 160),
    bounds,
    spawn: { x: r1(line(mid) + P / 2), z: line(mid), heading: Math.PI / 2, road: STREETS_EW[mid] },
    roads,
    rails,
    buildings,
    areas,
    barriers: [],
    spots,
    landmarks,
    places,
    terrain,
    rules: cfg.rules || {},
    stats: { roads: roads.length, drivable: roads.length, oneway: 0, rails: rails.length, buildings: buildings.length, addresses: buildings.length, areas: areas.length, barriers: 0, spots: spots.length, landmarks: landmarks.length, places: places.length },
    source: 'tools/gridtown.mjs',
    attribution: 'A made-up town',
    fetched: cfg.made || null,
  };
}

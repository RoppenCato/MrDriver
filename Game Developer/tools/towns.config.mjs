// The maps of MrDriver. One line per map: its id (the file's name) and the name shown, and where it comes from:
//   - a real place: the country, the centre (latitude, longitude) and the radius in metres (the map is the square of
//     2 × radius round the centre: 700 m gives 1.4 km by 1.4 km, about 2 km²), fetched from OpenStreetMap;
//   - `make: 'grid'`: a made-up town from tools/gridtown.mjs (seed, blocks a side, metres from street to street);
//   - `given: true`: a file already in public/towns, made by hand or by another program (docs/map-format.md).
// `npm run town <id>` makes the file public/towns/<id>.json (or checks a given one) and lists it in
// public/towns/index.json; the map select screen reads that index. `start: true` marks the map a new game starts in.
// `rules` is what is special to one map: streets with a house always for sale, addresses never for sale.
// Robin, 2026-11-04: Knivsta to start, then Norrköping. The centres are mine (the town centre, about a station).

export const TOWNS = [
  { id: 'knivsta', name: 'Knivsta', country: 'Sweden', center: [59.7256, 17.7876], radius: 700 },
  // Norrköping is bigger (Robin, 2026-11-04: "There needs to be more of the Norrköping map"): a 2.2 km square from
  // the station in the north-west to Lindövägen in the east, so Östra Promenaden is well inside. A house on that
  // street is always for sale (his brother lives there); the family's own address never is, and is never marked.
  {
    id: 'norrkoping',
    name: 'Norrköping',
    country: 'Sweden',
    center: [58.5912, 16.192],
    radius: 1100,
    start: true,
    rules: { featuredStreets: ['Östra Promenaden'], neverForSale: ['Östra Promenaden 37'] },
  },
  // A made-up town (mine, 2026-11-20): it proves the game plays a map that is not from OpenStreetMap, and it is
  // small and quick to test in. The name is a working name.
  { id: 'rutstad', name: 'Rutstad', country: '', make: 'grid', seed: 7, blocks: 6, pitch: 100, made: '2026-11-20' },
];

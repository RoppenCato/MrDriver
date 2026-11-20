// The towns of MrDriver. One line per town: its id (the file's name), the name shown, the country, the centre
// (latitude, longitude) and the radius in metres: the town is the square of 2 × radius round the centre
// (700 m gives 1.4 km by 1.4 km, about 2 km²). Then `npm run town <id>` fetches it from OpenStreetMap into
// public/towns/<id>.json and lists it in public/towns/index.json; the map select screen reads that index.
// Robin, 2026-11-04: Knivsta to start, then Norrköping. The centres are mine (the town centre, about a station).

export const TOWNS = [
  { id: 'knivsta', name: 'Knivsta', country: 'Sweden', center: [59.7256, 17.7876], radius: 700 },
  // Norrköping, the whole town (Robin, 2026-11-20: "we need to expand the map. You should be able to drive all the
  // way to Haga, Hageby, Ingelsta, stadiumlagret, eneby"): a 7.2 km square round the same centre as before (so
  // every place keeps its coordinates), from Eneby and Haga in the west to Ingelsta in the north and Hageby in the
  // south. The game builds its picture a 600 m square at a time (src/view/town/chunks.js). Lindö, further east,
  // is not in yet. Before: 1 100 m (2026-11-04, "There needs to be more of the Norrköping map").
  { id: 'norrkoping', name: 'Norrköping', country: 'Sweden', center: [58.5912, 16.192], radius: 3600 },
];

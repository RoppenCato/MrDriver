// The towns of MrDriver. One line per town: its id (the file's name), the name shown, the country, the centre
// (latitude, longitude) and the radius in metres: the town is the square of 2 × radius round the centre
// (700 m gives 1.4 km by 1.4 km, about 2 km²). Then `npm run town <id>` fetches it from OpenStreetMap into
// public/towns/<id>.json and lists it in public/towns/index.json; the map select screen reads that index.
// Robin, 2026-11-04: Knivsta to start, then Norrköping. The centres are mine (the town centre, about a station).

export const TOWNS = [
  { id: 'knivsta', name: 'Knivsta', country: 'Sweden', center: [59.7256, 17.7876], radius: 700 },
  // Norrköping's centre sits a little north of the old town so the station (Norrköping C) is inside the square.
  { id: 'norrkoping', name: 'Norrköping', country: 'Sweden', center: [58.5918, 16.1850], radius: 700 },
];
